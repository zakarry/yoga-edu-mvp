import { TRAIN_YOGA_ACTION } from './trainYogaIntent';
import type { TeacherContext } from './teacherContextService';
import type { ConversationContext, TeacherResponse } from './teacherResponseService';
import { buildSourceLabel, choiceFromPreviousQuestion, CHOICE_PRACTICE_WORDS, GENERAL_EXPLANATION_LABEL, type ConversationTurn } from './conversationHistory';
import type { AITeacherLLMRequest, LLMKnowledgeItem, LLMPersona, LLMSessionContext } from '../types/aiTeacherLLM';
import { fetchLLMExplanation } from './llmExplanationService';
import { classifyIntent, resolveEntity, isConversationRepair } from './safetyAndIntent';
import { assessCurrentTurn, cureAnswer, safetyMessage } from '../../supabase/functions/_shared/currentTurnPolicy';
import { retrieveConversationKnowledge, clearRetrievalTrace } from './conversationKnowledge';
import { sanitizeKnowledgePayload } from './knowledgeGuardService';
import { startConversationTrace, updateConversationTrace } from './conversationTrace';
import { buildPoseSpecificResponse, buildBreathworkSpecificResponse, buildMeditationSpecificResponse, buildSequenceSpecificResponse } from './teacherResponseService';
import { getCatalogEntry } from '../lib/poseCatalog';
import { getBreathworkEntry } from '../lib/breathworkCatalog';
import { getMeditationEntry } from '../lib/meditationCatalog';
import { getSequenceEntry } from '../lib/sequenceCatalog';
import { pickDirectPracticeFromMessage } from '../lib/directPracticePick';
import { pickPracticesFromTeacherReply } from '../lib/teacherReplyPractice';

function getPracticeMetadata(message: string, context: TeacherContext, previous?: ConversationContext): TeacherResponse | undefined {
  const entity = resolveEntity(message, previous?.lastPracticeDomain, previous?.lastPoseId, previous?.lastBreathworkId, previous?.lastMeditationId);
  const sequence = entity.sequenceId && getSequenceEntry(entity.sequenceId);
  if (sequence) return buildSequenceSpecificResponse(sequence, entity.questionType, context, previous);
  const breathwork = entity.breathworkId && getBreathworkEntry(entity.breathworkId);
  if (breathwork) return buildBreathworkSpecificResponse(breathwork, entity.questionType, context, previous);
  const meditation = entity.meditationId && getMeditationEntry(entity.meditationId);
  if (meditation) return buildMeditationSpecificResponse(meditation, entity.questionType, context, previous, message);
  const pose = entity.poseId && getCatalogEntry(entity.poseId);
  if (pose) return buildPoseSpecificResponse(pose, entity.questionType, context, previous);
}

export async function generateConversationResponse(
  context: TeacherContext,
  userMessage: string,
  turns: ConversationTurn[],
  prevContext?: ConversationContext,
): Promise<TeacherResponse> {
  startConversationTrace(turns.length);
  updateConversationTrace({ outcome: 'safety' });
  const name = context.persona?.name ?? 'AI先生';
  clearRetrievalTrace();
  const assessment = assessCurrentTurn(userMessage);
  updateConversationTrace({intent:assessment.intent,safety:assessment.safety,repair:false});
  // Current-turn Safety → Intent → Repair → Knowledge → General Conversation.
  // The server independently repeats this gate before any provider request.
  if (assessment.safety !== 'none') {
    const text = `${name}です。${safetyMessage(assessment.safety)}`;
    return { text, isSafety: true, responseSource: 'safety_gate', updatedContext: {
      ...prevContext, lastUserMessage:userMessage, lastTeacherText:text,
      safetyHoldActive:true, safetyHoldReason:assessment.safety, safetyActiveSignals:[assessment.safety],
      lastAssistantMode:'safety_red_flag', lastTeacherSuggestion:undefined,
    }};
  }
  if (assessment.intent === 'cure_question') {
    const text = `${name}です。${cureAnswer()}`;
    return { text, responseSource: 'conversation_template', updatedContext: { ...prevContext, lastUserMessage: userMessage, lastTeacherText: text } };
  }
  const legacyIntent = classifyIntent(userMessage);
  const pickedChoice = choiceFromPreviousQuestion(userMessage, turns);
  const intent = pickedChoice ? 'contextual_followup'
    : assessment.intent === 'prevention' ? 'prevention'
    : legacyIntent.startsWith('safety_') ? 'knowledge_question'
    : legacyIntent;
  updateConversationTrace({intent,repair:isConversationRepair(userMessage) && turns.length>=2});
  // Repairs use the same complete history and grounded retrieval path; no early LLM shortcut.
  // 選択への返事のときは教材を引かない。引くと、選んだ言葉が見出し語として拾われ、
  // 会話の続きではなく解説が返る。
  const knowledgeItems: LLMKnowledgeItem[] = pickedChoice
    ? []
    : (await retrieveConversationKnowledge(userMessage, turns)).map(sanitizeKnowledgePayload);
  updateConversationTrace({ outcome:'started', knowledgeItems:knowledgeItems.length });

  const persona: LLMPersona = {
    name: context.persona?.name ?? '',
    personality: context.persona?.personality ?? '',
    specialty: context.persona?.specialty ?? '',
    teachingLanguage: context.persona?.teachingLanguage ?? 'ja',
  };

  const sessionContext: LLMSessionContext = {
    requestedMinutes: prevContext?.requestedMinutes ?? null,
    requestedType: prevContext?.requestedType ?? null,
    requestedStyle: prevContext?.requestedStyle ?? null,
    explanationPreference: context.preferences.explanation,
    cuePreference: context.preferences.cue,
    praisePreference: context.preferences.praise,
    practiceSummary: {
      totalSessions: context.practiceSummary.totalSessions,
      favoriteTypes: context.practiceSummary.favoriteTypes,
      preferredStyle: null,
    },
  };

  const llmPayload: AITeacherLLMRequest = {
    userMessage,
    persona,
    sessionContext,
    knowledge: knowledgeItems,
    turns,
    memory: context.memorySummary ? {
      favoritePractices: context.memorySummary.favoritePractices,
      dislikedPractices: context.memorySummary.dislikedPractices,
      preferredDuration: context.memorySummary.preferredDuration,
      preferredExplanation: context.memorySummary.preferredExplanation,
      preferredTone: context.memorySummary.preferredTone,
    } : undefined,
  };

  const llmResult = await fetchLLMExplanation(llmPayload, context.userId ?? null);

  if (llmResult.text && !llmResult.fallback) {
    updateConversationTrace({ outcome: 'llm', httpStatus: llmResult.httpStatus });
    // Keep existing explicit practice actions without using their template text.
    const metadata = knowledgeItems.length > 0 && (intent === 'practice_request' || intent === 'knowledge_question') ? getPracticeMetadata(userMessage, context, prevContext) : undefined;
    // Footer is added by the app, not the LLM: cite the Knowledge passed in, or
    // say plainly that a knowledge answer is general (no textbook item matched).
    const footer = knowledgeItems.length > 0
      ? buildSourceLabel(knowledgeItems.map((k) => k.title))
      : intent === 'knowledge_question' ? GENERAL_EXPLANATION_LABEL : '';
    // 返事が「電車yoga」を案内しているときは、組み立て画面を開くボタンを付ける（ほかの実践ボタンがあるときはそちらを優先）。
    const trainAction = !metadata?.action && /電車yoga/i.test(llmResult.text) ? { ...TRAIN_YOGA_ACTION } : undefined;
    // 2026-12-17: 実践の名前が文中に無いと metadata が空になり、「瞑想だけ5分」で
    // 返事はできても行き先が無く、会話がそこで終わっていた。未ログインのときと
    // 同じ判定で、言われた長さと種類から実践を一つ決める。
    const requested = !metadata?.action && !trainAction && !pickedChoice && intent === 'practice_request'
      ? pickDirectPracticeFromMessage(userMessage, prevContext)
      : null;
    // 2026-12-19: 先生自身が「完全呼吸をしましょう」と言っているのに、ボタンが
    // 付かず、その場のテキストで即席の練習をさせていた。録音ガイドも記録も使われない。
    // 利用者の言葉だけでなく、先生の返事に出た実践も見る。
    // ただし、誘っているとき（〜ましょう／やってみますか／おすすめ）だけ。
    const invites = /ましょう|みますか|みませんか|おすすめ|始めましょう/.test(llmResult.text);
    // 2026-12-19: 公開後に試したら、先生は実践の名前を言わずに「簡単な呼吸から
    // 始めましょう」と誘っていた。名前が無くても既定の実践を出す。呼吸と瞑想の
    // 両方に触れていたら両方並べて、利用者に選んでもらう。
    const fromReply = !metadata?.action && !trainAction && !requested && !pickedChoice && invites
      ? pickPracticesFromTeacherReply(llmResult.text)
      : [];
    // 実践を選んでくれたのに行き先が無いと、会話がそこで終わる。
    const choiceAction = !metadata?.action && !trainAction && pickedChoice
      && CHOICE_PRACTICE_WORDS.some((w: string) => pickedChoice.includes(w))
      ? { type: 'open_today_plan' as const, label: '今日のヨガを作る' }
      : undefined;
    return {
      action: metadata?.action ?? trainAction ?? requested?.action ?? fromReply[0] ?? choiceAction,
      // 録音ガイドに入らず会話のまま進めたい人のために、実践のボタンの隣に
      // 「このまま会話で進める」を置く。実践のボタンが出るときだけ。
      actions: fromReply.length > 0
        ? [...fromReply, { type: 'continue_in_chat' as const, label: 'このまま会話で進める' }]
        : undefined,
      knowledgeUsed: knowledgeItems.length > 0,
      knowledgeSource: knowledgeItems.length > 0 ? 'yoga_knowledge' : undefined,
      text: footer ? `${llmResult.text}\n\n${footer}` : llmResult.text,
      responseSource: 'llm',
      updatedContext: {
        ...prevContext,
        ...metadata?.updatedContext,
        requestedMinutes: requested?.minutes ?? metadata?.updatedContext?.requestedMinutes ?? prevContext?.requestedMinutes,
        requestedType: requested?.type ?? metadata?.updatedContext?.requestedType ?? prevContext?.requestedType,
        lastUserMessage: userMessage,
        lastTeacherText: llmResult.text,
        lastAssistantMode: 'general_explanation',
      },
    };
  }

  updateConversationTrace({ outcome: 'unavailable', reason: llmResult.reason, httpStatus: llmResult.httpStatus });
  return {
    text: llmResult.reason === 'rate_limited'
      ? '少し時間をおいてから、続けてお話しください。'
      : '今、先生との通信がうまくいきませんでした。少し時間をおいて、もう一度お試しください。',
    responseSource: 'error',
    updatedContext: prevContext,
  };
}

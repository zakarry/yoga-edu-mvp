import type { AITeacherLLMRequest } from '../types/aiTeacherLLM';
import { supabase } from '../lib/supabase';
import { getMembershipTier, isPaidMember } from './membershipService';

const LLM_ENABLED = import.meta.env.VITE_AI_TEACHER_LLM_ENABLED === 'true';
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_CALLS = 5;

/** 画面の文を変える必要がある理由だけ、そのまま渡す。 */
const PASSED_REASONS = new Set(['rate_limited', 'daily_limit', 'budget_stopped']);

let callTimestamps: number[] = [];

function checkRateLimit(): boolean {
  const now = Date.now();
  callTimestamps = callTimestamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (callTimestamps.length >= RATE_LIMIT_MAX_CALLS) return false;
  callTimestamps.push(now);
  return true;
}

export interface LLMExplanationResult {
  text: string | null;
  fallback: boolean;
  model?: string;
  membershipRequired?: boolean;
  reason?: string;
  httpStatus?: number;
}

async function canUseLLM(userId: string | null): Promise<boolean> {
  if (!LLM_ENABLED || !userId || !supabase) return false;
  // Phase 1: free and paid members can use LLM conversation.
  // Guest (no userId) falls back to old template path.
  const tier = await getMembershipTier(userId);
  return tier === 'free' || isPaidMember(tier);
}

export async function fetchLLMExplanation(
  payload: AITeacherLLMRequest,
  userId: string | null,
): Promise<LLMExplanationResult> {
  const allowed = await canUseLLM(userId);
  if (!allowed) {
    return { text: null, fallback: true, reason: LLM_ENABLED ? 'authentication_required' : 'disabled' };
  }

  if (!checkRateLimit()) {
    return { text: null, fallback: true, reason: 'rate_limited' };
  }

  try {
    const { data: session } = await supabase!.auth.getSession();
    const accessToken = session?.session?.access_token;
    if (!accessToken) {
      return { text: null, fallback: true, reason: 'authentication_required' };
    }

    const functionName = import.meta.env.DEV && import.meta.env.VITE_AI_TEACHER_TEST_FUNCTION === 'ai-teacher-explanation-preview'
      ? 'ai-teacher-explanation-preview' : 'ai-teacher-explanation';
    const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${functionName}`;
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ ...payload, requestId: crypto.randomUUID() }),
    });

    if (!res.ok) {
      return { text: null, fallback: true, reason: 'edge_error', httpStatus: res.status };
    }

    const data = await res.json();
    if (!data || typeof data !== 'object') {
      return { text: null, fallback: true, reason: 'invalid_response', httpStatus: res.status };
    }

    if (data.fallback || typeof data.text !== 'string' || !data.text.trim()) {
      return { text: null, fallback: true, model: data.model, reason: PASSED_REASONS.has(data.reason) ? data.reason : 'llm_unavailable', httpStatus: res.status };
    }

    return {
      text: data.text as string,
      fallback: false,
      model: data.model as string,
      httpStatus: res.status,
    };
  } catch {
    return { text: null, fallback: true, reason: 'network_error' };
  }
}

export function isLLMExplanationEnabled(): boolean {
  return LLM_ENABLED;
}

/** 答えられなかったときの文。上限のときも、ほかの機能と安全の案内は残す。 */
export function unavailableMessage(reason: string | undefined): string {
  const others = '今日の実践、図鑑、カルテは、このまま使えます。痛みや息苦しさなど体の異変があるときは、実践を中止し、すぐに医療機関へ相談してください。';
  if (reason === 'daily_limit') return `今日のAI先生への相談は、ここまでです。日付が変わると、また相談できます。${others}`;
  if (reason === 'budget_stopped') return `AI先生は、今日はお休みしています。日付が変わると、また相談できます。${others}`;
  if (reason === 'rate_limited') return '少し時間をおいてから、続けてお話しください。';
  return '今、先生との通信がうまくいきませんでした。少し時間をおいて、もう一度お試しください。';
}

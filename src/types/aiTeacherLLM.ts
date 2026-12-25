export interface LLMKnowledgeItem {
  title: string;
  category: string;
  content: string;
}

export interface LLMSessionContext {
  requestedMinutes: number | null;
  requestedType: string | null;
  requestedStyle: string | null;
  explanationPreference: string;
  cuePreference: string;
  praisePreference: string;
  practiceSummary: {
    totalSessions: number;
    favoriteTypes: string[];
    preferredStyle: string | null;
  };
}

export interface LLMPersona {
  name: string;
  personality: string;
  specialty: string;
  teachingLanguage: string;
}

export interface ConversationTurn {
  role: 'user' | 'teacher';
  text: string;
}

export interface AITeacherLLMRequest {
  /** 同じ依頼が2回届いたときに、2回送らないための番号。内容は含まない。 */
  requestId?: string;
  userMessage: string;
  persona: LLMPersona;
  sessionContext: LLMSessionContext;
  knowledge: LLMKnowledgeItem[];
  turns?: ConversationTurn[];
  memory?: { favoritePractices: string[]; dislikedPractices?: string[]; preferredDuration: number | null; preferredExplanation: string | null; preferredTone: string | null };
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { BankQuestion } from '../../supabase/functions/_shared/certificationSql';
import { QuestionReview, type ReviewItem } from './QuestionReview';
import { Approver, ReviewKeep } from './ReviewKeep';
import { StaffDesk } from './StaffDesk';
import { DEMO_STAFF, type World } from './demoWorld';

/** サーバーの記録を、承認の画面の形に直す。 */
export function toReviewItem(q: BankQuestion): ReviewItem {
  const d = q.details as Partial<ReviewItem>;
  return {
    id: q.id, version: q.version, field: q.field, level: d.level ?? '', text: q.text, choices: q.choices, answer: q.answer, reasons: d.reasons ?? [],
    safety: q.field === '安全', critical: q.critical, group: q.group, refs: d.refs ?? [], figures: d.figures ?? [], sources: d.sources ?? [],
    lane: d.lane ?? 'decide', tags: d.tags ?? [], mine: d.mine ?? null, kind: d.kind ?? '', note: d.note ?? '', before: d.before ?? null, history: q.reviews, hash: q.hash, checked: d.checked ?? null,
  };
}

/* 運営の画面の見本。注文と会員の確認は、本物と同じ部品（StaffDesk）を、見本の記録につないだもの。問題の承認は見本だけ。 */
export function StaffPreview({ world }: { world: World }) {
  const call = useMemo(() => world.call(DEMO_STAFF), [world]);
  return <StaffDesk call={call} extra={[{ id: 'questions', label: '問題の承認', body: <Questions call={call} /> }]} />;
}

function Questions({ call }: { call: ReturnType<World['call']> }) {
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [approver, setApprover] = useState('');
  const ask = useCallback(async <T,>(action: string, body?: Record<string, unknown>) => {
    const r = await call(action, body);
    if (r.status !== 200) throw new Error((r.body as { error: string }).error);
    return r.body as T;
  }, [call]);
  const load = useCallback(async () => { setItems((await ask<{ questions: BankQuestion[] }>('staff.questions', { track: 'kentei' })).questions.map(toReviewItem)); }, [ask]);
  useEffect(() => { void load(); }, [load]);
  return (
    <>
      <p>見本の足し算の問題です。本物の問題は、ここには入れていません。</p>
      <Approver value={approver} onChange={setApprover} />
      <QuestionReview items={items} onDecide={async (q, decision, comment) => { if (!approver.trim()) throw new Error('先に、承認する人の名前を入れてください。'); await ask('staff.review', { question: q.id, version: q.version, hash: q.hash, decision, comment, approver }); await load(); }} />
      <ReviewKeep items={items} onRestore={async (records) => { for (const r of records) await ask('staff.review', { question: r.id, version: r.version, hash: r.hash, decision: r.decision, comment: r.comment, approver: r.by, decidedAt: r.at, source: 'file' }); await load(); }} />
    </>
  );
}

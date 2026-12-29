import { useState } from 'react';
import { makeFile, readFile, sortRecords, type ReviewRecord } from '../../supabase/functions/_shared/certificationReviews';
import type { ReviewItem } from './QuestionReview';

/** 承認する人の名前。だれの判断かを残すため、入れるまで判断できない。 */
export function Approver({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <label className="ct-improve">承認する人の名前<input value={value} maxLength={40} autoComplete="name" onChange={(e) => onChange(e.target.value)} placeholder="判断した記録に残ります" /></label>;
}

export const recordsOf = (items: readonly ReviewItem[]): ReviewRecord[] => items.flatMap((q) => q.history.map((h) => ({ id: q.id, ...h })));

/** 判断の記録を、ファイルに書き出す・ファイルから戻す。問題の文と正答は入らない。 */
export function ReviewKeep({ items, onRestore, onSaved, fileName = '呼吸検定_問題の承認記録' }: { items: readonly ReviewItem[]; onRestore: (r: ReviewRecord[]) => void | Promise<void>; onSaved?: (at: number) => void; fileName?: string }) {
  const [say, setSay] = useState('');
  const records = recordsOf(items);
  const save = async () => {
    const now = Date.now();
    const d = new Date(now); const two = (n: number) => String(n).padStart(2, '0');
    const url = URL.createObjectURL(new Blob([JSON.stringify(await makeFile(records, now))], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = `${fileName}_${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}_${two(d.getHours())}${two(d.getMinutes())}.json`; a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    onSaved?.(now); setSay(`${records.length}件の判断を書き出しました。ファイルがダウンロードされたか、確かめてください。`);
  };
  const load = async (file: File | undefined) => {
    if (!file) return;
    try {
      const r = sortRecords(await readFile(await file.text()), items, records);
      if (r.use.length) await onRestore(r.use);
      setSay([`${r.use.length}件を戻しました。`, r.same && `${r.same}件は、すでに入っていました。`, r.old && `${r.old}件は前の版への判断なので、引き継いでいません。`, r.changed && `${r.changed}件は問題の中身が変わったので、引き継いでいません。`, r.unknown && `${r.unknown}件は、この画面に無い問題です。`].filter(Boolean).join(' '));
    } catch (e) { setSay(e instanceof Error ? e.message : '読み込めませんでした。'); }
  };
  return (
    <section className="ct-card">
      <h2>判断の記録を残す</h2>
      <p>問題の番号、版、判断、名前、日時、中身の印だけを書き出します。問題の文と正答は入りません。</p>
      <div className="ct-row">
        <button type="button" className="ct-main" disabled={!records.length} onClick={() => void save()}>判断を書き出す（{records.length}件）</button>
        <label className="rv-file">書き出した記録を戻す<input type="file" accept=".json,application/json" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ''; }} /></label>
      </div>
      {say && <p className="ct-ok" role="status">{say}</p>}
    </section>
  );
}

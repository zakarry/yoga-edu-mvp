/*
  2026-12-27: 問題の承認の記録。画面（手元のファイル）と、サーバーの両方で使う。
  - 承認は「この版の、この中身」に対するもの。中身から計算した印（hash）を一緒に残し、1文字でも違えば引き継がない。
  - 書き出したファイルは、問題の文と正答を含まない。
*/
export type Decision = 'approve' | 'revise' | 'hold' | 'reject';
export interface Content { field: string; text: string; choices: string[]; answer: number; critical: string | null; group: string | null; reasons: string[]; evidence: string[] }
export interface ReviewRecord { id: string; version: number; hash: string; decision: Decision; comment: string; by: string; at: number }
export interface ReviewFile { v: 2; kind: 'kentei-review'; madeAt: number; records: ReviewRecord[]; seal: string }

const sha = async (text: string): Promise<string> => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((x) => x.toString(16).padStart(2, '0')).join('');
/** 承認の対象になる中身。並びを決めておき、どこで計算しても同じ印になるようにする。 */
export const contentOf = (q: Content): Content => ({ field: q.field, text: q.text, choices: [...q.choices], answer: q.answer, critical: q.critical ?? null, group: q.group ?? null, reasons: [...q.reasons], evidence: [...q.evidence] });
export const contentHash = (q: Content): Promise<string> => sha(JSON.stringify(contentOf(q)));

const clean = (r: ReviewRecord): ReviewRecord => ({ id: r.id, version: r.version, hash: r.hash, decision: r.decision, comment: r.comment, by: r.by, at: r.at });
/** 書き出すファイル。seal は、途中で壊れたり、書き換わったりしていないかを確かめるための印。 */
export async function makeFile(records: ReviewRecord[], now: number): Promise<ReviewFile> {
  const list = records.map(clean).sort((a, b) => a.at - b.at);
  return { v: 2, kind: 'kentei-review', madeAt: now, records: list, seal: await sha(JSON.stringify([now, list])) };
}
const ok = (r: unknown): r is ReviewRecord => {
  const x = r as Record<string, unknown> | null;
  return !!x && typeof x.id === 'string' && Number.isInteger(x.version) && typeof x.hash === 'string' && /^[0-9a-f]{64}$/.test(x.hash) && ['approve', 'revise', 'hold', 'reject'].includes(x.decision as string)
    && typeof x.comment === 'string' && typeof x.by === 'string' && x.by.trim() !== '' && typeof x.at === 'number' && Number.isFinite(x.at);
};
/** 読み込む。壊れていれば、1件も使わない。 */
export async function readFile(text: string): Promise<ReviewRecord[]> {
  let f: ReviewFile;
  try { f = JSON.parse(text) as ReviewFile; } catch { throw new Error('このファイルは読み込めません。'); }
  if (f?.v !== 2 || f.kind !== 'kentei-review' || !Array.isArray(f.records) || !f.records.every(ok)) throw new Error('このファイルは、問題の判断の記録ではありません。');
  if (f.seal !== await sha(JSON.stringify([f.madeAt, f.records.map(clean)]))) throw new Error('ファイルの中身が変わっているため、使えません。書き出したままのファイルを選んでください。');
  return f.records;
}

export interface Now { id: string; version: number; hash: string }
/**
 * 記録を、今の問題に当てはめる。版と中身の両方が同じものだけを引き継ぐ。
 * 前の版の判断（old）、版は同じでも中身が違うもの（changed）、知らない問題（unknown）は、引き継がずに数だけ知らせる。
 */
export function sortRecords(records: ReviewRecord[], items: readonly Now[], have: readonly ReviewRecord[] = []): { use: ReviewRecord[]; same: number; old: number; changed: number; unknown: number } {
  const key = (r: ReviewRecord) => `${r.id}@${r.version}/${r.decision}/${r.at}`;
  const known = new Set(have.map(key));
  const out = { use: [] as ReviewRecord[], same: 0, old: 0, changed: 0, unknown: 0 };
  for (const r of [...records].sort((a, b) => a.at - b.at)) {
    const q = items.find((x) => x.id === r.id);
    if (!q) out.unknown += 1;
    else if (q.version !== r.version) out.old += 1;
    else if (q.hash !== r.hash) out.changed += 1;
    else if (known.has(key(r))) out.same += 1;
    else { known.add(key(r)); out.use.push(r); }
  }
  return out;
}

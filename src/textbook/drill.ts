import type { QuizQuestion } from '../drillEngine';
import { PAGES, say, type Lang } from './textbook';

/*
  教科書の確認問題を、いまのドリルと同じ形（QuizQuestion）で渡す。
  問題を二重に持たない。教科書を直せば、ドリルも同時に変わる。

  渡すのは承認した問題（"17-3/check" の形）だけ。何も承認していなければ空。
  正式試験の問題はここを通らない。
*/

export interface TextbookQuestion extends QuizQuestion {
  /** 間違えたときに読み返すページ。 */
  pageId: string;
  /** 選択肢ごとの理由。choices と同じ順。 */
  reasons: string[];
}

export const CHECK_REFS: ReadonlySet<string> = new Set(
  PAGES.flatMap((p) => p.blocks.filter((b) => b.type === 'check').map((b) => `${p.id}/${b.id}`)),
);

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function textbookDrill(approved: ReadonlySet<string>, lang: Lang = 'ja', random: () => number = Math.random): TextbookQuestion[] {
  const out: TextbookQuestion[] = [];
  for (const page of PAGES) for (const b of page.blocks) {
    const ref = `${page.id}/${b.id}`;
    if (b.type !== 'check' || !approved.has(ref)) continue;
    const options = shuffled(b.options, random);
    out.push({
      entryId: ref,
      chapter: Number(page.id.split('-')[0]),
      questionText: say(b.question, lang),
      choices: options.map((o) => say(o.text, lang)),
      correctIndex: options.findIndex((o) => o.correct),
      reasons: options.map((o) => say(o.why, lang)),
      sourceType: 'check',
      pageId: page.id,
    });
  }
  return shuffled(out, random);
}

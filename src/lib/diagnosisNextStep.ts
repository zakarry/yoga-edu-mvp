/**
 * 診断結果の一番上に出す「次に何をするか」。
 *
 * 2026-12-19: これまで結果の一番上はタイプ名と点数で、実践は下にあり、
 * ボタンもAI先生のトップへ戻していた。最初に見えるのは「次の一歩」にする。
 *
 * ここでは理由の一文だけを組み立てる。本人が答えた内容だけを使い、
 * 答えていないことは書かない。おすすめ自体の決め方（診断ロジック）は変えない。
 */
import type { StudentDiagnosisInput } from '../data';

/** 理由に並べる数の上限。多いと一文が読めなくなる。 */
const MAX_ITEMS = 2;

function quote(items: string[]): string {
  return `「${items.slice(0, MAX_ITEMS).join('・')}」`;
}

/**
 * 「なぜこれをすすめるのか」を一文で返す。
 * 答えが何も無ければ null（そのときは理由を出さない）。
 */
export function buildNextStepReason(input: Pick<StudentDiagnosisInput, 'goals' | 'preferredStyles' | 'yogaExperience' | 'exerciseHabit'>): string | null {
  const goals = (input.goals ?? []).filter(Boolean);
  const styles = (input.preferredStyles ?? []).filter(Boolean);
  // 並べるときは連用形（選び／答え）、最後だけ過去形（選んだ／答えた）。
  const parts: Array<{ joined: string; last: string }> = [];

  if (goals.length > 0) parts.push({ joined: `${quote(goals)}を選び`, last: `${quote(goals)}を選んだ` });
  if (styles.length > 0) parts.push({ joined: `${quote(styles)}と答え`, last: `${quote(styles)}と答えた` });

  if (parts.length === 0) {
    // 目的もスタイルも選んでいない人には、答えのある項目だけを使う。
    const experience = input.yogaExperience?.trim();
    const habit = input.exerciseHabit?.trim();
    if (experience) parts.push({ joined: `ヨガ経験を「${experience}」と答え`, last: `ヨガ経験を「${experience}」と答えた` });
    else if (habit) parts.push({ joined: `運動習慣を「${habit}」と答え`, last: `運動習慣を「${habit}」と答えた` });
  }

  if (parts.length === 0) return null;
  const head = parts.slice(0, -1).map((p) => p.joined);
  const tail = parts[parts.length - 1].last;
  return `${[...head, tail].join('、')}からです。`;
}

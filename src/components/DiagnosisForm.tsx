import { FormEvent, useState } from 'react';
import { LANGUAGES, StudentDiagnosisInput } from '../data';
import { PREFECTURE_GROUPS, EXTRA_AREAS, migrateArea } from '../data/prefectures';
import { PageHeader } from './PageHeader';

interface DiagnosisFormProps {
  initialValue: StudentDiagnosisInput;
  onSubmit: (value: StudentDiagnosisInput) => void;
  onBackHome: () => void;
  onOpenTeacherDiagnosis?: () => void;
}

// ① あなたのいま — everyone answers these; the scores come from here.
const goalOptions = ['リラックス', '運動不足解消', 'ダイエット', '姿勢改善', '肩こり改善', '腰痛改善', '睡眠改善', 'ストレス軽減', '柔軟性向上', '瞑想・呼吸法'];
const bodyOptions = ['肩こり', '首こり', '腰痛', '膝の不安', '股関節の硬さ', '冷え', 'むくみ', '疲れやすい', '睡眠の悩み', '自律神経の乱れ', '産後ケア', 'シニア向け配慮', '医師から運動制限あり'];
const styleOptions = ['ゆったり', 'バランス型', 'しっかり動く', '瞑想重視', '呼吸法重視'];

// ② このあと、したいこと — each choice opens its own questions.
const lessonStyleOptions = ['少人数', '個別指導', '仲間と続けたい'];
const participationOptions = ['先生に習いたい', 'スクールに通いたい', 'イベントで試したい', 'ヨガクラブに入りたい', 'オンラインで受けたい', '自宅動画で始めたい'];
const learningGoalOptions = ['本格的に学びたい', '資格取得に興味がある'];

export const INTENT_OPTIONS: Array<{ value: string; label: string; sub: string }> = [
  { value: 'self', label: '自分で続けたい', sub: '今日の練習から始める' },
  { value: 'teacher', label: '先生・教室を探したい', sub: 'エリアや受け方を聞きます' },
  { value: 'learn', label: 'ヨガを学びたい', sub: '知識・検定・資格' },
  { value: 'teach', label: '人に教えている・教えたい', sub: '講師向けの診断へ' },
];

const TEACHER_FIELDS = ['residentArea', 'preferredArea', 'onlineAvailable', 'participationModes', 'preferredLanguage', 'japaneseAnxiety', 'wantsForeignFriendly'] as const;

function toggleItem(list: string[], value: string) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function areaSelect(value: string, onChange: (v: string) => void) {
  return (
    <select value={migrateArea(value)} onChange={(e) => onChange(e.target.value)}>
      <optgroup label="北海道"><option>北海道</option></optgroup>
      {PREFECTURE_GROUPS.filter((g) => g.label !== '北海道').map((g) => <optgroup key={g.label} label={g.label}>{g.prefectures.map((p) => <option key={p}>{p}</option>)}</optgroup>)}
      <optgroup label="その他">{EXTRA_AREAS.map((a) => <option key={a}>{a}</option>)}</optgroup>
    </select>
  );
}

export function DiagnosisForm({ initialValue, onSubmit, onBackHome, onOpenTeacherDiagnosis }: DiagnosisFormProps) {
  const [form, setForm] = useState<StudentDiagnosisInput>(initialValue);
  const [intents, setIntents] = useState<string[]>(initialValue.intents ?? []);

  const toggleIntent = (value: string) => {
    const turningOff = intents.includes(value);
    setIntents(toggleItem(intents, value));
    if (!turningOff) return;
    // Unchecking a choice puts its answers back, so hidden questions never change the result.
    if (value === 'teacher') {
      setForm((prev) => {
        const next = { ...prev };
        for (const key of TEACHER_FIELDS) (next as Record<string, unknown>)[key] = initialValue[key];
        next.preferredStyles = [...prev.preferredStyles.filter((s) => !lessonStyleOptions.includes(s)), ...initialValue.preferredStyles.filter((s) => lessonStyleOptions.includes(s))];
        return next;
      });
    }
    if (value === 'learn') {
      setForm((prev) => ({ ...prev, goals: [...prev.goals.filter((g) => !learningGoalOptions.includes(g)), ...initialValue.goals.filter((g) => learningGoalOptions.includes(g))] }));
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    // 「どこで習いたいか」 is only asked of people looking for a teacher. Someone who chose ② but not
    // 先生・教室を探したい never saw it, so its default (スクールに通いたい) must not count as their answer.
    const notLookingForTeacher = intents.length > 0 && !intents.includes('teacher');
    onSubmit({ ...form, intents, ...(notLookingForTeacher ? { participationModes: [] } : {}) });
  };

  return (
    <form className="page-shell" onSubmit={handleSubmit}>
      <PageHeader eyebrow="AI診断" title="無料診断を始める" subtitle="①「あなたのいま」に答えると、身体・心・呼吸の傾向と今日の練習が分かります。②「このあと、したいこと」にチェックを入れると、その先の質問が出ます。" onBackHome={onBackHome} />

      <div className="status-card soft-amber diagnosis-safety-notice">
        <strong>健康・安全に関するご案内</strong>
        <p>Yoga AIは医療診断を行うサービスではありません。痛みや体調に不安がある場合、医師から運動制限を受けている場合、妊娠中・産後など特別な配慮が必要な場合は、無理をせず必要に応じて医師等の専門家へご相談ください。</p>
      </div>

      <h2 className="diagnosis-part-title" data-testid="diagnosis-part-1">① あなたのいま</h2>
      <section className="panel form-panel">
        <h3>基本情報</h3>
        <div className="field-grid two-column">
          {/* 2026-12-19: 「30代」「女性」が初期値だと、答えていない人の答えとして残る。未選択から始める。 */}
          <label className="field"><span>年代</span><select value={form.ageRange} onChange={(e) => setForm({ ...form, ageRange: e.target.value })}><option value="">未選択</option><option>10代</option><option>20代</option><option>30代</option><option>40代</option><option>50代</option><option>60代</option><option>70代以上</option><option>回答しない</option></select></label>
          <label className="field"><span>性別</span><select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}><option value="">未選択</option><option>女性</option><option>男性</option><option>ノンバイナリー</option><option>回答しない</option></select></label>
          <label className="field"><span>ヨガ経験</span><select value={form.yogaExperience} onChange={(e) => setForm({ ...form, yogaExperience: e.target.value })}><option>未経験</option><option>少しある</option><option>継続中</option><option>深く学んでいる</option></select></label>
          <label className="field"><span>運動習慣</span><select value={form.exerciseHabit} onChange={(e) => setForm({ ...form, exerciseHabit: e.target.value })}><option>ほとんどない</option><option>週1回程度</option><option>週2-3回</option><option>日常的にある</option></select></label>
        </div>
      </section>
      <div className="form-grid">
        <MultiSection title="目的" description="複数選択可" options={goalOptions} values={form.goals} onToggle={(value) => setForm({ ...form, goals: toggleItem(form.goals, value) })} />
        <MultiSection title="身体状態" description="複数選択可" options={bodyOptions} values={form.bodyConditions} onToggle={(value) => setForm({ ...form, bodyConditions: toggleItem(form.bodyConditions, value) })} />
        <MultiSection title="好きなスタイル" description="複数選択可" options={styleOptions} values={form.preferredStyles} onToggle={(value) => setForm({ ...form, preferredStyles: toggleItem(form.preferredStyles, value) })} />
      </div>

      <h2 className="diagnosis-part-title" data-testid="diagnosis-part-2">② このあと、したいこと</h2>
      <section className="panel form-panel">
        <h3>当てはまるものにチェック</h3>
        <p className="diagnosis-part-note">複数選べます。チェックすると、その先の質問が出ます。</p>
        <div className="chip-grid">
          {INTENT_OPTIONS.map((o) => (
            <button type="button" key={o.value} data-intent={o.value} aria-pressed={intents.includes(o.value)} className={intents.includes(o.value) ? 'select-chip active' : 'select-chip'} onClick={() => toggleIntent(o.value)}>
              {intents.includes(o.value) ? '✓ ' : ''}{o.label}<small style={{ display: 'block', opacity: 0.75 }}>{o.sub}</small>
            </button>
          ))}
        </div>
      </section>

      {intents.includes('teacher') && (
        <div data-testid="intent-teacher-questions">
          <section className="panel form-panel">
            <h3>先生・教室を探す</h3>
            <div className="field-grid two-column">
              <label className="field"><span>住んでいるエリア</span>{areaSelect(form.residentArea, (v) => setForm({ ...form, residentArea: v }))}</label>
              <label className="field"><span>通いたいエリア</span>{areaSelect(form.preferredArea, (v) => setForm({ ...form, preferredArea: v }))}</label>
              <label className="field"><span>オンラインで受けられるか</span><select value={form.onlineAvailable} onChange={(e) => setForm({ ...form, onlineAvailable: e.target.value })}><option>可能</option><option>対面希望</option><option>どちらでもよい</option></select></label>
            </div>
          </section>
          <div className="form-grid">
            <MultiSection title="どこで習いたいか" description="複数選択可" options={participationOptions} values={form.participationModes} onToggle={(value) => setForm({ ...form, participationModes: toggleItem(form.participationModes, value) })} />
            <MultiSection title="レッスンの形" description="複数選択可" options={lessonStyleOptions} values={form.preferredStyles} onToggle={(value) => setForm({ ...form, preferredStyles: toggleItem(form.preferredStyles, value) })} />
          </div>
          <section className="panel form-panel">
            <h3>ことば</h3>
            <div className="field-grid">
              <label className="field"><span>希望言語</span><select value={form.preferredLanguage} onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value })}>{LANGUAGES.map((lang) => <option key={lang}>{lang}</option>)}</select></label>
              <label className="field"><span>日本語での受講不安</span><select value={form.japaneseAnxiety} onChange={(e) => setForm({ ...form, japaneseAnxiety: e.target.value })}><option>ない</option><option>少しある</option><option>かなりある</option></select></label>
              <label className="field"><span>外国人対応可能な先生・スクール希望</span><select value={form.wantsForeignFriendly} onChange={(e) => setForm({ ...form, wantsForeignFriendly: e.target.value })}><option>希望する</option><option>どちらでもよい</option></select></label>
            </div>
          </section>
        </div>
      )}

      {intents.includes('learn') && (
        <div data-testid="intent-learn-questions" className="form-grid">
          <MultiSection title="ヨガを学ぶ" description="複数選択可" options={learningGoalOptions} values={form.goals} onToggle={(value) => setForm({ ...form, goals: toggleItem(form.goals, value) })} />
          <p className="diagnosis-part-note">結果のページから、学び・検定・プロヨガ資格へ進めます。</p>
        </div>
      )}

      {intents.includes('teach') && (
        <section data-testid="intent-teach-note" className="panel form-panel">
          <h3>教える人のために</h3>
          <p>指導の強みや、これから伸ばすところを見る「講師診断」があります。この診断のあとでも受けられます。</p>
          {onOpenTeacherDiagnosis && <button type="button" className="secondary-button" onClick={onOpenTeacherDiagnosis}>講師診断を見る</button>}
        </section>
      )}

      <div className="cta-bar">
        <button type="submit" className="primary-button">診断結果を見る</button>
      </div>
    </form>
  );
}

function MultiSection({
  title,
  description,
  options,
  values,
  onToggle,
}: {
  title: string;
  description: string;
  options: string[];
  values: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <section className="panel form-panel">
      <div className="section-inline-header">
        <h3>{title}</h3>
        <span>{description}</span>
      </div>
      <div className="chip-grid">
        {options.map((option) => {
          const active = values.includes(option);
          return (
            <button
              type="button"
              key={option}
              aria-pressed={active}
              className={active ? 'select-chip active' : 'select-chip'}
              onClick={() => onToggle(option)}
            >
              {option}
            </button>
          );
        })}
      </div>
    </section>
  );
}

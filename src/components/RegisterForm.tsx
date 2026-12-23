import { FormEvent, useMemo, useState } from 'react';
import { publicFormValues, str } from '../lib/listingPrivacy';

type ListingType = 'teacher' | 'school' | 'event' | 'club';

/** 公開される「連絡の入口」。1つも無いと、見た人は次に何をすればよいか分からない。 */
const CONTACT_KEYS = ['websiteUrl', 'snsUrl', 'bookingUrl', 'website', 'sns', 'applyUrl'] as const;

export type FieldType = 'text' | 'textarea' | 'select' | 'multiselect' | 'number' | 'url' | 'file' | 'date' | 'time';

export interface FieldConfig {
  name: string;
  label: string;
  type: FieldType;
  options?: string[];
  placeholder?: string;
  /** 2026-12-20: 空のままでは送れない欄。選択式で既定値を置かなくなったため。 */
  required?: boolean;
}

export interface FormSectionConfig {
  title: string;
  fields: FieldConfig[];
  /** 見出しの下に出す一文。 */
  note?: string;
  /**
   * 2026-12-23: 'private' は「サイトに出ない項目」。
   * ラベルに（運営のみ）と書くだけでは、入力中に見分けられなかった。
   */
  visibility?: 'public' | 'private';
}

interface RegisterFormProps {
  title: string;
  subtitle: string;
  sections: FormSectionConfig[];
  onSubmit: (values: Record<string, string | string[]>) => void;
  /** 2026-12-20: 登録済みの掲載を直すとき、保存されている値を入れて開く。 */
  initialValues?: Record<string, string | string[]>;
  /** 送信ボタンの文言。編集では「保存する」にする。 */
  submitLabel?: string;
  /** 2026-12-20: 保存できなかった理由。送信ボタンのそばに出す。 */
  errorMessage?: string | null;
  /**
   * 2026-12-23: 公開してよい値かどうかは種別で変わる（先生は活動名を書くと氏名が非公開）。
   * 判断は listingPrivacy に1か所だけ置いてあるので、確認画面もそれを使う。
   */
  listingType?: ListingType;
}

// 2026-12-20: 選択式の欄が、先頭の選択肢をそのまま初期値にしていた。活動地域が「北海道」、
// オンライン対応が「可能」、個人活動の有無が「あり」で入り、答えていないことが答えとして
// 保存されていた。診断フォームで直したのと同じ問題。空で始める。
function getDefaultValue(field: FieldConfig) {
  if (field.type === 'multiselect') return [] as string[];
  return '';
}

export function RegisterForm({ title, subtitle, sections, onSubmit, initialValues, submitLabel, errorMessage, listingType }: RegisterFormProps) {
  const initialState = useMemo(() => {
    return sections.reduce<Record<string, string | string[]>>((acc, section) => {
      section.fields.forEach((field) => {
        const saved = initialValues?.[field.name];
        // 保存されている値だけを入れる。無い欄は空のまま（初期選択は作らない）。
        acc[field.name] = saved === undefined ? getDefaultValue(field) : saved;
      });
      return acc;
    }, {});
  }, [sections, initialValues]);

  const [values, setValues] = useState<Record<string, string | string[]>>(initialState);

  // 2026-12-23: 公開する前に、何が出て何が出ないかを見せる。
  const [checking, setChecking] = useState(false);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!listingType) { onSubmit(values); return; }
    setChecking(true);
  };

  const updateValue = (name: string, value: string | string[]) => setValues((prev) => ({ ...prev, [name]: value }));

  const review = useMemo(() => {
    if (!listingType) return null;
    const open = publicFormValues(listingType, values);
    const filled = (v: string | string[] | undefined) => (Array.isArray(v) ? v.length > 0 : str(v).length > 0);
    const show = (v: string | string[] | undefined) => (Array.isArray(v) ? v.join(' / ') : str(v));
    const openRows: { label: string; value: string }[] = [];
    const privateRows: { label: string; value: string }[] = [];
    for (const section of sections) {
      for (const field of section.fields) {
        const value = values[field.name];
        if (!filled(value)) continue;
        // 公開してよい値かどうかは open の中にあるかで決まる（種別ごとの判断は1か所だけ）。
        const isOpen = section.visibility !== 'private' && open[field.name] !== undefined;
        (isOpen ? openRows : privateRows).push({ label: field.label, value: show(value) });
      }
    }
    const publicName = str(open.activityName) || str(open.name) || str(values.name);
    const hasContact = CONTACT_KEYS.some((key) => filled(open[key]));
    return { openRows, privateRows, publicName, hasContact };
  }, [listingType, sections, values]);

  if (checking && review) {
    return (
      <div className="page-shell">
        <section className="hero-panel compact-hero">
          <div>
            <span className="eyebrow">Check</span>
            <h1>公開される内容の確認</h1>
            <p>この内容でよければ、下の「この内容で公開する」を押してください。</p>
          </div>
        </section>

        <section className="panel form-panel" data-testid="listing-preview-public">
          <h3>サイトに出る内容</h3>
          <p className="form-panel-note">
            サイトに出る名前：<strong>{review.publicName || '（未入力）'}</strong>
          </p>
          {review.openRows.length === 0 ? (
            <p className="form-panel-note">公開される項目がまだありません。</p>
          ) : (
            <dl className="listing-preview-list">
              {review.openRows.map((row) => (
                <div key={row.label}>
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {!review.hasContact && (
            <p className="form-contact-warning" data-testid="listing-preview-no-contact">
              連絡の入口（Webサイト・SNS・予約／申込ページ）がまだ1つもありません。
              このままでも公開できますが、見た人が次に何をすればよいか分かりません。
            </p>
          )}
        </section>

        <section className="panel form-panel form-panel-private" data-testid="listing-preview-private">
          <h3><span className="form-private-mark" aria-hidden="true">🔒</span>サイトに出ない内容</h3>
          <p className="form-panel-note">連盟からの連絡にだけ使います。掲載には出ません。</p>
          {review.privateRows.length === 0 ? (
            <p className="form-panel-note">ありません。</p>
          ) : (
            <dl className="listing-preview-list">
              {review.privateRows.map((row) => (
                <div key={row.label}>
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        <div className="cta-bar listing-preview-actions">
          {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
          <button type="button" className="secondary-button" onClick={() => setChecking(false)}>戻って直す</button>
          <button type="button" className="primary-button" onClick={() => onSubmit(values)}>
            {submitLabel ?? 'この内容で公開する'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form className="page-shell" onSubmit={handleSubmit}>
      <section className="hero-panel compact-hero">
        <div>
          <span className="eyebrow">Registration Form</span>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        {/*
          2026-12-20: ここに「内容を送りました」を出していたが、保存できたかどうかに
          関わらず出ていた。メール欄が空で保存が止まったときも「送りました」と出て、
          登録した人は保存されたと思ってしまう（実際にDBには1件も入っていなかった）。
          結果は呼び出し側が出す。
        */}
      </section>

      {sections.map((section) => (
        <section
          className={section.visibility === 'private' ? 'panel form-panel form-panel-private' : 'panel form-panel'}
          key={section.title}
        >
          <h3>
            {section.visibility === 'private' && <span className="form-private-mark" aria-hidden="true">🔒</span>}
            {section.title}
          </h3>
          {section.note && <p className="form-panel-note">{section.note}</p>}
          <div className="field-grid two-column">
            {section.fields.map((field) => (
              <FieldRenderer key={field.name} field={field} value={values[field.name]} onChange={(value) => updateValue(field.name, value)} />
            ))}
          </div>
        </section>
      ))}

      <div className="cta-bar">
        {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
        <button type="submit" className="primary-button">
          {listingType ? '確認する' : (submitLabel ?? 'この内容で公開する')}
        </button>
      </div>
    </form>
  );
}

function FieldRenderer({
  field,
  value,
  onChange,
}: {
  field: FieldConfig;
  value: string | string[];
  onChange: (value: string | string[]) => void;
}) {
  if (field.type === 'textarea') {
    return (
      <label className="field full-width">
        <span>{field.label}</span>
        <textarea rows={4} value={String(value)} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} />
      </label>
    );
  }

  if (field.type === 'select') {
    return (
      <label className="field">
        <span>{field.label}</span>
        <select value={String(value)} required={field.required} onChange={(e) => onChange(e.target.value)}>
          <option value="">選んでください</option>
          {field.options?.map((option) => <option key={option}>{option}</option>)}
        </select>
      </label>
    );
  }

  if (field.type === 'multiselect') {
    const selected = Array.isArray(value) ? value : [];
    return (
      <div className="field full-width">
        <span>{field.label}</span>
        <div className="chip-grid compact">
          {field.options?.map((option) => {
            const active = selected.includes(option);
            return (
              <button
                type="button"
                key={option}
                className={active ? 'select-chip active' : 'select-chip'}
                onClick={() => onChange(active ? selected.filter((item) => item !== option) : [...selected, option])}
              >
                {option}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (field.type === 'file') {
    return (
      <label className="field">
        <span>{field.label}</span>
        <input type="file" onChange={(e) => onChange(e.target.files?.[0]?.name || '')} />
      </label>
    );
  }

  return (
    <label className="field">
      <span>{field.label}</span>
      <input
        type={field.type === 'number' ? 'number' : field.type === 'url' ? 'url' : field.type === 'date' ? 'date' : field.type === 'time' ? 'time' : 'text'}
        required={field.required}
        value={String(value)}
        placeholder={field.placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

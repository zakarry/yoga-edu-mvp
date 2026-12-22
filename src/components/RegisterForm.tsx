import { FormEvent, useMemo, useState } from 'react';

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
}

// 2026-12-20: 選択式の欄が、先頭の選択肢をそのまま初期値にしていた。活動地域が「北海道」、
// オンライン対応が「可能」、個人活動の有無が「あり」で入り、答えていないことが答えとして
// 保存されていた。診断フォームで直したのと同じ問題。空で始める。
function getDefaultValue(field: FieldConfig) {
  if (field.type === 'multiselect') return [] as string[];
  return '';
}

export function RegisterForm({ title, subtitle, sections, onSubmit, initialValues, submitLabel, errorMessage }: RegisterFormProps) {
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

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(values);
  };

  const updateValue = (name: string, value: string | string[]) => setValues((prev) => ({ ...prev, [name]: value }));

  return (
    <form className="page-shell" onSubmit={handleSubmit}>
      <section className="hero-panel compact-hero">
        <div>
          <span className="eyebrow">Registration Form</span>
          <h2>{title}</h2>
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
        <section className="panel form-panel" key={section.title}>
          <h3>{section.title}</h3>
          <div className="field-grid two-column">
            {section.fields.map((field) => (
              <FieldRenderer key={field.name} field={field} value={values[field.name]} onChange={(value) => updateValue(field.name, value)} />
            ))}
          </div>
        </section>
      ))}

      <div className="cta-bar">
        {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
        <button type="submit" className="primary-button">{submitLabel ?? 'この内容で公開する'}</button>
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

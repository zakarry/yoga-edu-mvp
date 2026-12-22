import { useCallback, useEffect, useState } from 'react';
import { RegisterForm, type FormSectionConfig } from './RegisterForm';
import { fetchListingFormValues, updateListing } from '../services/directoryService';
import type { SearchItem } from '../data';

type ListingType = SearchItem['type'];

interface Props {
  type: ListingType;
  id: string;
  sections: FormSectionConfig[];
  /** 画面の値から掲載を組み立てる。登録のときと同じものを渡す。 */
  build: (values: Record<string, string | string[]>) => SearchItem;
  onDone: () => void;
  onBack: () => void;
}

const TYPE_LABEL: Record<ListingType, string> = {
  teacher: '先生',
  school: 'スクール',
  event: 'イベント',
  club: 'クラブ',
};

/**
 * 2026-12-20: 登録した掲載を直す画面。登録のときに保存した回答をそのまま開く。
 * 公開状態はここでは変えない（DBの番人が管理者以外の変更を戻す）。
 */
export function ListingEditPage({ type, id, sections, build, onDone, onBack }: Props) {
  const [values, setValues] = useState<Record<string, string | string[]> | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'no-values' | 'error' | 'saving' | 'done'>('loading');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState('loading');
    const result = await fetchListingFormValues(type, id);
    if (result.error) { setError(result.error); setState('error'); return; }
    setName(result.name);
    if (!result.values) { setState('no-values'); return; }
    setValues(result.values);
    setState('ready');
  }, [type, id]);

  useEffect(() => { void load(); }, [load]);

  const save = async (next: Record<string, string | string[]>) => {
    setState('saving');
    setError(null);
    const result = await updateListing(type, id, build(next), next);
    if (result.error) { setError(result.error); setState('ready'); return; }
    setState('done');
  };

  if (state === 'loading') return <div className="page-shell"><p>読み込んでいます…</p></div>;

  if (state === 'error') {
    return (
      <div className="page-shell">
        <h2>掲載を直す</h2>
        <p className="form-error" role="alert">開けませんでした：{error}</p>
        <button type="button" className="text-link-button" onClick={onBack}>戻る</button>
      </div>
    );
  }

  if (state === 'no-values') {
    return (
      <div className="page-shell">
        <h2>掲載を直す</h2>
        <p>
          この掲載（{name ?? TYPE_LABEL[type]}）は、入力した内容が残っていないため、この画面では直せません。
          2026年12月20日より前に登録したものと、見本として入れてあるものが当てはまります。
        </p>
        <p>お手数ですが、登録し直してください。運営にご連絡いただければこちらで消します。</p>
        <button type="button" className="text-link-button" onClick={onBack}>戻る</button>
      </div>
    );
  }

  if (state === 'done') {
    return (
      <div className="page-shell">
        <h2>保存しました</h2>
        <p>{name ?? TYPE_LABEL[type]}の内容を更新しました。公開中の掲載なら、そのまま新しい内容が出ます。</p>
        <div className="hero-actions wrap">
          <button type="button" className="primary-button" onClick={onDone}>一覧に戻る</button>
        </div>
      </div>
    );
  }

  return (
    <div className="page-shell" data-testid="listing-edit">
      {error && <p className="form-error" role="alert">保存できませんでした：{error}</p>}
      <RegisterForm
        title={`${TYPE_LABEL[type]}の掲載を直す`}
        subtitle="登録したときの内容が入っています。直したいところだけ書き換えて保存してください。公開するかどうかは、ここでは変わりません。"
        sections={sections}
        listingType={type}
        initialValues={values ?? undefined}
        submitLabel={state === 'saving' ? '保存しています…' : '保存する'}
        onSubmit={(next) => { void save(next); }}
      />
      <button type="button" className="text-link-button" onClick={onBack}>やめて戻る</button>
    </div>
  );
}

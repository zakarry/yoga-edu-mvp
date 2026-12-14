import { useCallback, useEffect, useState } from 'react';
import { fetchPendingListings, publishListing, type PendingListing } from '../services/directoryService';

const TYPE_LABEL: Record<PendingListing['type'], string> = {
  teacher: '先生',
  school: 'スクール',
  event: 'イベント',
  club: 'クラブ',
};

interface Props {
  onBackHome: () => void;
}

export function ListingModerationPage({ onBackHome }: Props) {
  const [items, setItems] = useState<PendingListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    const result = await fetchPendingListings();
    setItems(result.items);
    setError(result.error);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const publish = async (item: PendingListing) => {
    setWorking(item.id);
    const result = await publishListing(item.type, item.id);
    setWorking(null);
    if (result.error) {
      setError(result.error);
      return;
    }
    setDone((prev) => [...prev, item.id]);
    setItems((prev) => prev.filter((entry) => entry.id !== item.id));
  };

  return (
    <div className="page-shell" data-testid="listing-moderation">
      <h2>掲載の申請</h2>
      <p className="mudra-about">
        登録された先生・スクール・イベント・クラブのうち、まだ公開していないものです。内容を確かめてから公開してください。
        公開するまで、一覧・地図・おすすめには出ません。
      </p>

      {loading && <p>読み込んでいます…</p>}
      {error && <p className="form-error" role="alert">読み込みか公開でエラーが出ました：{error}</p>}

      {!loading && items.length === 0 && (
        <p data-testid="listing-moderation-empty">公開を待っている申請はありません。</p>
      )}

      <ul className="mudra-sources" data-testid="listing-moderation-list">
        {items.map((item) => (
          <li key={item.id}>
            <strong>{TYPE_LABEL[item.type]}　{item.name}</strong>
            <br />
            {item.area}　{new Date(item.createdAt).toLocaleDateString('ja-JP')}
            <br />
            {item.description}
            <br />
            <button
              type="button"
              className="secondary-button"
              disabled={working === item.id}
              onClick={() => { void publish(item); }}
            >
              {working === item.id ? '公開しています…' : '公開する'}
            </button>
          </li>
        ))}
      </ul>

      {done.length > 0 && <p>{done.length}件を公開しました。</p>}

      <div className="hero-actions wrap">
        <button type="button" className="secondary-button" onClick={() => { void load(); }}>読み込み直す</button>
        <button type="button" className="text-link-button" onClick={onBackHome}>ホームに戻る</button>
      </div>
    </div>
  );
}

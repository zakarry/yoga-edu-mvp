import { useCallback, useEffect, useState } from 'react';
import { fetchMyListings, type MyListing } from '../services/directoryService';

const TYPE_LABEL: Record<MyListing['type'], string> = {
  teacher: '先生',
  school: 'スクール',
  event: 'イベント',
  club: 'クラブ',
};

interface Props {
  profileId: string | null;
  onEdit: (type: MyListing['type'], id: string) => void;
  onRegister: () => void;
}

/**
 * 2026-12-20: 自分が登録した掲載。「登録したあとどこで直すのか分からない」という
 * 声があり、カルテから入れるようにした。
 */
export function MyListingsSection({ profileId, onEdit, onRegister }: Props) {
  const [items, setItems] = useState<MyListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!profileId) { setItems([]); setLoading(false); return; }
    setLoading(true);
    const result = await fetchMyListings(profileId);
    setItems(result.items);
    setError(result.error);
    setLoading(false);
  }, [profileId]);

  useEffect(() => { void load(); }, [load]);

  if (!profileId) return null;
  if (loading) return <section className="karte-card"><h3>あなたの掲載</h3><p>読み込んでいます…</p></section>;

  return (
    <section className="karte-card" data-testid="my-listings">
      <h3>あなたの掲載</h3>
      {error && <p className="form-error" role="alert">読み込めませんでした：{error}</p>}
      {items.length === 0 ? (
        <>
          <p>まだ登録はありません。先生・スクール・イベント・クラブとして掲載できます。</p>
          <button type="button" className="secondary-button" onClick={onRegister}>掲載を登録する</button>
        </>
      ) : (
        <ul className="mudra-sources" data-testid="my-listings-list">
          {items.map((item) => (
            <li key={item.id}>
              <strong>{TYPE_LABEL[item.type]}　{item.name}</strong>
              <br />
              <span className="my-listing-state">{item.isPublished ? '公開中' : '確認待ち（まだ一覧には出ていません）'}</span>
              <br />
              <button type="button" className="secondary-button" onClick={() => onEdit(item.type, item.id)}>内容を直す</button>
            </li>
          ))}
        </ul>
      )}
      {/* 2026-12-20: 登録が0件のときしか出していなかったので、2件目を載せられなかった。 */}
      {items.length > 0 && (
        <button type="button" className="text-link-button" onClick={onRegister}>別の掲載を登録する</button>
      )}
      <p className="today-practice-note">
        公開するかどうかは運営が決めます。内容を直しても、公開中の掲載が下がることはありません。
      </p>
    </section>
  );
}

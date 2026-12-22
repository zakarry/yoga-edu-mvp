import { useCallback, useEffect, useState } from 'react';
import {
  fetchPendingListings,
  fetchPublishedListings,
  publishListing,
  unpublishListing,
  deleteListing,
  setListingVerified,
  fetchOwnerEmails,
  type PendingListing,
} from '../services/directoryService';

const TYPE_LABEL: Record<PendingListing['type'], string> = {
  teacher: '先生',
  school: 'スクール',
  event: 'イベント',
  club: 'クラブ',
};

interface Props {
  onBackHome: () => void;
  /** 2026-12-20: 内容を直す画面を開く。 */
  onEdit?: (type: PendingListing['type'], id: string) => void;
}

export function ListingModerationPage({ onBackHome, onEdit }: Props) {
  const [pending, setPending] = useState<PendingListing[]>([]);
  const [published, setPublished] = useState<PendingListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // 2026-12-20: 削除は戻せないので、一度確認を挟む。
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [waiting, live] = await Promise.all([fetchPendingListings(), fetchPublishedListings()]);
    /*
      2026-12-21: 連盟の名簿（STORES・メルマガ応援団）はメールで引く。掲載フォームの
      連絡先メールとログイン用メールは別のことがあるので、両方見られるようにする。
    */
    const owner = await fetchOwnerEmails([...waiting.items, ...live.items]
      .map((item) => item.profileId)
      .filter((id): id is string => id !== null));
    /*
      取得できなかったときは ownerEmail を undefined のままにする。null は
      「メールが無い（LINE登録）」の意味なので、取り違えると画面が嘘をつく。
    */
    const withEmail = (items: PendingListing[]) => items.map((item) => ({
      ...item,
      ownerEmail: owner.error || !item.profileId ? undefined : owner.emails.get(item.profileId) ?? null,
    }));
    setPending(withEmail(waiting.items));
    setPublished(withEmail(live.items));
    setError(waiting.error ?? live.error);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const run = async (item: PendingListing, job: () => Promise<{ error: string | null }>, done: string) => {
    setWorking(item.id);
    setNotice(null);
    const result = await job();
    setWorking(null);
    if (result.error) { setError(result.error); return; }
    setError(null);
    setNotice(`${item.name}：${done}`);
    setConfirmDelete(null);
    await load();
  };

  /*
    ログイン用メール。LINE で入った会員には本物のメールが無いので、その旨を出す。
    無記名の種データには持ち主がいない。
  */
  const renderOwnerEmail = (item: PendingListing) => {
    if (!item.profileId) return <>ログイン用メール：（持ち主なし）</>;
    if (item.ownerEmail === undefined) return <>ログイン用メール：取得できませんでした</>;
    if (item.ownerEmail) return <>ログイン用メール：<a href={`mailto:${item.ownerEmail}`}>{item.ownerEmail}</a></>;
    return <>ログイン用メール：LINE登録のため無し</>;
  };

  const renderItem = (item: PendingListing, live: boolean) => (
    <li key={item.id} className="listing-moderation-item">
      <strong>{TYPE_LABEL[item.type]}　{item.name}</strong>
      <br />
      {item.area}　{new Date(item.createdAt).toLocaleDateString('ja-JP')}
      　{item.verified ? '連盟会員の印あり' : '印なし'}
      <br />
      {item.description}

      {/* 2026-12-20: 運営だけが見る連絡先。掲載には出ない。 */}
      {item.contact ? (
        <div className="listing-moderation-contact">
          <span className="listing-moderation-contact-label">連絡先（運営のみ・掲載には出ません）</span>
          <br />
          掲載フォームのメール：<a href={`mailto:${item.contact.email}`}>{item.contact.email}</a>
          {item.contact.phone && <><br />電話：{item.contact.phone}</>}
          {item.contact.representativeName && <><br />代表者：{item.contact.representativeName}</>}
          <br />{renderOwnerEmail(item)}
        </div>
      ) : (
        <div className="listing-moderation-contact">
          <span className="listing-moderation-contact-label">連絡先は登録されていません</span>
          <br />{renderOwnerEmail(item)}
        </div>
      )}

      <div className="hero-actions wrap">
        {live ? (
          <button
            type="button"
            className="secondary-button"
            disabled={working === item.id}
            onClick={() => { void run(item, () => unpublishListing(item.type, item.id), '公開を下げました'); }}
          >
            {working === item.id ? '処理しています…' : '公開を下げる'}
          </button>
        ) : (
          <button
            type="button"
            className="secondary-button"
            disabled={working === item.id}
            onClick={() => { void run(item, () => publishListing(item.type, item.id), '公開しました'); }}
          >
            {working === item.id ? '公開しています…' : '公開する'}
          </button>
        )}

        {/*
          2026-12-21: 掲載は登録と同時に公開されるので、ここは「公開してよいか」の
          判断ではなく「連盟が確かめたか」の印を付ける場所。印は検索結果に出る。
        */}
        <button
          type="button"
          className="secondary-button"
          disabled={working === item.id}
          onClick={() => {
            void run(
              item,
              () => setListingVerified(item.type, item.id, !item.verified),
              item.verified ? '印を外しました' : '連盟会員の印を付けました',
            );
          }}
        >
          {item.verified ? '連盟会員の印を外す' : '連盟会員の印を付ける'}
        </button>

        {onEdit && (
          <button type="button" className="secondary-button" onClick={() => onEdit(item.type, item.id)}>内容を直す</button>
        )}

        {confirmDelete === item.id ? (
          <>
            <button
              type="button"
              className="secondary-button danger"
              disabled={working === item.id}
              onClick={() => { void run(item, () => deleteListing(item.type, item.id), '削除しました'); }}
            >
              本当に削除する（戻せません）
            </button>
            <button type="button" className="text-link-button" onClick={() => setConfirmDelete(null)}>やめる</button>
          </>
        ) : (
          <button type="button" className="text-link-button" onClick={() => { setConfirmDelete(item.id); setNotice(null); }}>
            削除する
          </button>
        )}
      </div>

      {confirmDelete === item.id && (
        <p className="listing-moderation-warning" role="alert">
          掲載と、登録された連絡先（メール・電話・氏名）を消します。元に戻せません。
          公開をやめたいだけなら「公開を下げる」を使ってください。
        </p>
      )}
    </li>
  );

  return (
    <div className="page-shell" data-testid="listing-moderation">
      <h2>登録された掲載</h2>
      <p className="mudra-about">
        先生・スクール・イベント・クラブは、登録と同時に公開されます。ここでは内容を確かめ、連盟会員の印を付けたり、公開を止めたりできます。
        連絡先は運営だけが見られるもので、掲載には出ません。
      </p>

      {loading && <p>読み込んでいます…</p>}
      {error && <p className="form-error" role="alert">読み込みか処理でエラーが出ました：{error}</p>}
      {notice && <p className="status-card soft-green" role="status">{notice}</p>}

      <h3>公開されていない掲載（{pending.length}件）</h3>
      {!loading && pending.length === 0 && (
        <p data-testid="listing-moderation-empty">公開を止めている掲載はありません。</p>
      )}
      <ul className="mudra-sources" data-testid="listing-moderation-list">
        {pending.map((item) => renderItem(item, false))}
      </ul>

      <h3>公開中（{published.length}件）</h3>
      {!loading && published.length === 0 && (
        <p data-testid="listing-moderation-live-empty">公開中の掲載はありません。</p>
      )}
      <ul className="mudra-sources" data-testid="listing-moderation-live-list">
        {published.map((item) => renderItem(item, true))}
      </ul>

      <div className="hero-actions wrap">
        <button type="button" className="secondary-button" onClick={() => { void load(); }}>読み込み直す</button>
        <button type="button" className="text-link-button" onClick={onBackHome}>ホームに戻る</button>
      </div>
    </div>
  );
}

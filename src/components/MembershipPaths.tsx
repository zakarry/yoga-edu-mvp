import { useEffect, useRef, useState } from 'react';
import {
  FEDERATION_CONTACT_FORM_URL, FEDERATION_MEMBER_LOGIN_URL, MEMBERSHIP_OFFERS, MONTHLY_FEE,
  feeStartDate, firstYearTotal, isPreviewHost, offerDisplay, yen, type MembershipOffer, type OfferId,
} from '../lib/membershipOffers';
import { reportFunnel, type FunnelEvent } from '../lib/membershipFunnel';

const KEY = 'yogaai.membershipPaths.already';
// この端末のこのタブだけの表示の設定。どこへも送らず、会員かどうかの判定にも使わない。
const readAlready = () => { try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; } };
const writeAlready = (v: boolean) => { try { if (v) sessionStorage.setItem(KEY, '1'); else sessionStorage.removeItem(KEY); } catch { /* 保存できなくても使える */ } };

interface Props {
  /** 太陽礼拝のあとなど、特定の案内へ直接来たとき。 */
  focusOffer?: OfferId | null;
  entry?: FunnelEvent['entry'];
}

export function MembershipPaths({ focusOffer = null, entry = 'learn' }: Props) {
  const [already, setAlready] = useState(readAlready);
  const [now, setNow] = useState(() => new Date());
  const cardRefs = useRef<Partial<Record<OfferId, HTMLElement | null>>>({});
  const preview = isPreviewHost(window.location.hostname);

  // 月や期限の変わり目に開いたままでも、古い日付や金額を残さない。
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = window.setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, []);

  useEffect(() => {
    if (!focusOffer) return;
    const el = cardRefs.current[focusOffer];
    // ページ移動の「先頭へ戻る」のあとに動かす。
    const id = window.setTimeout(() => { el?.scrollIntoView({ block: 'start' }); el?.focus({ preventScroll: true }); }, 450);
    return () => window.clearTimeout(id);
  }, [focusOffer]);

  // カードが実際に見えたときに1回だけ。もう会員の方の画面では数えない。
  useEffect(() => {
    if (already || typeof IntersectionObserver === 'undefined') return;
    const seen = new Set<string>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const id = (e.target as HTMLElement).dataset.offer as OfferId;
        if (e.isIntersecting && !seen.has(id)) { seen.add(id); reportFunnel({ step: 'offer_view', offer: id, entry }); }
      }
    }, { threshold: 0.5 });
    Object.values(cardRefs.current).forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [already, entry]);

  const choose = (v: boolean) => { setAlready(v); writeAlready(v); };

  const card = (offer: MembershipOffer) => {
    const state = offerDisplay(offer, now);
    const start = feeStartDate(offer, now);
    const showAmount = state === 'open' || (preview && state === 'unconfirmed');
    return (
      <article
        key={offer.id}
        id={`offer-${offer.id}`}
        className="offer-card"
        data-offer={offer.id}
        data-state={state}
        tabIndex={-1}
        ref={(el) => { cardRefs.current[offer.id] = el; }}
        aria-labelledby={`offer-${offer.id}-name`}
      >
        <p className="offer-goal">{offer.goal}</p>
        <h5 id={`offer-${offer.id}-name`}>{offer.name}</h5>
        <p>{offer.summary}</p>
        {showAmount ? (
          <dl className="offer-cost">
            <div><dt>申込のときに払う額</dt><dd><strong>{yen(offer.payNow)}</strong>（税込）</dd></div>
            <div><dt>会費が始まる日</dt><dd>今日申し込むと {start.year}年{start.month}月1日</dd></div>
            <div><dt>会費</dt><dd>毎月{yen(MONTHLY_FEE)}（税込）。退会するまで自動で引き落とし</dd></div>
          </dl>
        ) : (
          <p className="offer-hidden-price" role="note">いまの料金は、公式のページでご確認ください。</p>
        )}
        {preview && showAmount && (
          <p className="offer-preview">
            【運営の確認用・本番では出ません】申込月を含む12か月の合計 {yen(firstYearTotal(offer))}（途中で退会しない場合）
            {state === 'unconfirmed' && '。この金額は申込画面での確認がまだのため、本番では隠します'}
          </p>
        )}
        <ul className="offer-conditions">
          {offer.conditions.map((c) => <li key={c}>{c}</li>)}
        </ul>
        <div className="offer-actions">
          <a
            className="offer-official"
            href={offer.officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => reportFunnel({ step: 'offer_conditions', offer: offer.id, entry })}
          >
            {offer.applyUrl ? '公式の条件を確認する' : offer.applyLabel}<span className="offer-newtab">（別のタブ）</span>
          </a>
          {offer.applyUrl && state === 'open' && (
            <a
              className="primary-button offer-apply"
              href={offer.applyUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => reportFunnel({ step: 'offer_outbound', offer: offer.id, entry })}
            >
              {offer.applyLabel}<span className="offer-newtab">（別のタブ）</span>
            </a>
          )}
        </div>
        {showAmount && <p className="offer-checked">{offer.checkedOn.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, '$1年$2月$3日')}に確認</p>}
      </article>
    );
  };

  return (
    <div className="membership-paths" id="learn-start" tabIndex={-1}>
      <h4>何から始めますか？</h4>
      <p className="membership-lead">Yoga AIの無料登録と、全日本ヨガ連盟の正会員登録は、別の手続きです。</p>

      <div className="membership-already" data-on={already}>
        <label>
          <input type="checkbox" checked={already} onChange={(e) => choose(e.target.checked)} />
          <span>すでに正会員の方・加入しているか分からない方</span>
        </label>
        <p>連盟のネットショップなど、別の窓口で会費をお支払い中の方も、こちらを選んでください。</p>
      </div>

      <div aria-live="polite">
        {already ? (
          <div className="membership-member-guide" role="region" aria-label="正会員の方への案内">
            <p><strong>新しく申し込む前に、いまの登録をお確かめください。</strong>検定や講座の申込は、新しく正会員になる方向けです。重ねて申し込むと、会費が二重にかかることがあります。</p>
            <ul>
              <li><a href={FEDERATION_MEMBER_LOGIN_URL} target="_blank" rel="noopener noreferrer">連盟の会員サイトにログインして確かめる<span className="offer-newtab">（別のタブ）</span></a></li>
              <li><a href={FEDERATION_CONTACT_FORM_URL} target="_blank" rel="noopener noreferrer">分からないときは、連盟に問い合わせる<span className="offer-newtab">（別のタブ）</span></a></li>
            </ul>
            <p>正会員の方が3級や講座を受けるときの申込方法と料金も、連盟にお問い合わせください。</p>
          </div>
        ) : (
          <>
            <div className="offer-grid">{MEMBERSHIP_OFFERS.map(card)}</div>
            <details className="membership-cancel">
              <summary>退会の方法と、会費の返還</summary>
              <p>連盟の会員サイトにログインし、「ライセンス一覧」から進みます。先にPayPalの毎月の支払いを止め、そのあと会員サイトの退会をします。退会すると、合格証や認定証は維持できません。一度納めた会費は、退会しても返還されません（連盟の会員規約）。</p>
            </details>
          </>
        )}
      </div>
    </div>
  );
}

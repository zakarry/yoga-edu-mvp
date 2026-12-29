import { useState } from 'react';
import { CertificateSheet, type Certificate } from './CertificateSheet';
import type { Call } from './ExamJourney';

const STATUS: Record<string, string> = { valid: '有効です', expired: '期限が切れています', revoked: '取り消されています', held: 'いま、連盟が記録を確認しています', not_found: 'この番号は見つかりません' };
type Found = { status: string; number?: string; name?: string; certifier?: string; issuedOn?: string; expiresOn?: string | null };

/** だれでも使える、合格番号の確認。氏名・メール・生年月日・点数は出ない。 */
export function NumberCheck({ call }: { call: Call }) {
  const [number, setNumber] = useState('');
  const [code, setCode] = useState('');
  const [found, setFound] = useState<Found | null>(null);
  const [sheet, setSheet] = useState<Certificate | null>(null);
  const [error, setError] = useState('');
  const recover = async (extra: object = {}) => {
    const r = await call('recover', { number, code, ...extra });
    if (r.status === 200) { setSheet(r.body as Certificate); setError(''); } else setError((r.body as { error: string }).error);
  };
  if (sheet) return <CertificateSheet certificate={sheet} onClose={() => setSheet(null)} onHide={(on) => void recover({ hide: on })} onForget={() => void recover({ forgetName: true })} />;
  return (
    <>
      <section className="ct-card">
        <h1>合格番号を確かめる</h1>
        <p>合格証の番号が本物かどうかを、だれでも確かめられます。氏名や点数は出ません。番号が有効でも、見せた人が本人だという証明にはなりません。</p>
        <form className="ct-verify" onSubmit={(e) => { e.preventDefault(); void call('verify', { number }).then((r) => setFound(r.status === 200 ? r.body as Found : { status: 'not_found' })); }}>
          <label>合格番号<input value={number} maxLength={40} onChange={(e) => setNumber(e.target.value)} placeholder="BK-XXXXX-XXXXX" autoComplete="off" /></label>
          <button type="submit" className="ct-main">確かめる</button>
        </form>
        <div role="status">{found && (
          <div className="ct-found" data-status={found.status}>
            <b>{STATUS[found.status]}</b>
            {found.status !== 'not_found' && <><span>資格：{found.name}</span><span>合格番号：{found.number}</span><span>発行日：{found.issuedOn}</span><span>有効期間：{found.expiresOn ? `${found.expiresOn}まで` : '期限なし'}</span><span>認定：{found.certifier}</span></>}
          </div>
        )}</div>
      </section>
      <section className="ct-card">
        <h2>合格証をなくした方</h2>
        <p>YOGA AIにログインできる方は、受験の画面から、いつでも出し直せます。登録を消した方は、合格番号と再発行コードを入れてください。両方とも分からない方は、連盟が本人確認をして対応します。</p>
        <form className="ct-verify" onSubmit={(e) => { e.preventDefault(); void recover(); }}>
          <label>合格番号<input value={number} maxLength={40} onChange={(e) => setNumber(e.target.value)} autoComplete="off" /></label>
          <label>再発行コード<input value={code} maxLength={40} onChange={(e) => setCode(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX" autoComplete="off" /></label>
          <button type="submit">合格証を出し直す</button>
        </form>
        {error && <p className="ct-error" role="alert">{error}</p>}
      </section>
    </>
  );
}

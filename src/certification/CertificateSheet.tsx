/*
  合格証。印刷と「PDFに保存」は、端末の印刷の画面を使う（A4の横向き1枚）。
  氏名は本人の画面にだけ出す。番号の照会には出さない。
*/
export interface Certificate { number: string; qualification: string; certifier: string; holder: string | null; issuedAt: number; hidden: boolean; /** はじめて作ったときだけ届く、再発行コード。 */ code?: string }

const date = (t: number) => new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', year: 'numeric', month: 'long', day: 'numeric' }).format(t);

export function CertificateSheet({ certificate: c, busy, onHide, onForget, onClose }: { certificate: Certificate; busy?: boolean; onHide?: (on: boolean) => void; onForget?: () => void; onClose: () => void }) {
  return (
    <section className="ct-card ct-sheet-card">
      <div className="ct-sheet">
        <p className="ct-sheet-kind">合格証</p>
        <p className="ct-sheet-name">{c.holder ? <>{c.holder}<span> 様</span></> : '氏名の表示なし'}</p>
        <p>「{c.qualification}」の試験に合格したことを証します。</p>
        <dl>
          <div><dt>合格番号</dt><dd>{c.number}</dd></div>
          <div><dt>発行日</dt><dd>{date(c.issuedAt)}</dd></div>
          <div><dt>認定</dt><dd>{c.certifier}</dd></div>
        </dl>
        <small>民間の検定です。医療の資格や国家資格ではありません。</small>
      </div>
      {c.code && (
        <div className="ct-code ct-noprint">
          <b>再発行コード</b><strong>{c.code}</strong>
          <p>今だけ表示します。書き写して、合格番号と一緒に保管してください。YOGA AIの登録を消したあとでも、この2つで合格証を出し直せます。人には見せないでください。</p>
        </div>
      )}
      <div className="ct-row ct-noprint">
        <button type="button" className="ct-main" onClick={() => window.print()}>印刷する・PDFに保存する</button>
        <button type="button" onClick={onClose}>最初の画面へ</button>
      </div>
      {onHide && onForget && (
        <details className="ct-more ct-noprint">
          <summary>番号の照会と、氏名の扱い</summary>
          <p>番号の照会では、資格の名前・合格番号・発行日・有効か・認定した団体だけが出ます。氏名、メール、生年月日、点数は出ません。</p>
          <div className="ct-row">
            <button type="button" disabled={busy} onClick={() => onHide(!c.hidden)}>{c.hidden ? '番号の照会を再開する' : '番号の照会を止める'}</button>
            {c.holder && <button type="button" disabled={busy} onClick={onForget}>記録から氏名を消す</button>}
          </div>
          {c.hidden && <p>照会を止めています。だれが調べても「見つかりません」と出ます。</p>}
        </details>
      )}
    </section>
  );
}

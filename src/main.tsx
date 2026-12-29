import './directory-demo.css';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/global.css';
import { showCertificationPreview, showKentei, showKenteiDesk } from './certification/preview';
import { showTextbook, showTextbookPreview } from './textbook/preview';
import { SALE, applySaleMeta, entrySearch } from './lib/saleEntry';

/* 資格のしくみの試作。確認用の画面で ?entry=certification を開いたときだけ読み込む。本番では出ない。 */
const CertificationPreview = React.lazy(() => import('./certification/CertificationPreview').then((m) => ({ default: m.CertificationPreview })));
const KenteiDesk = React.lazy(() => import('./certification/KenteiDesk').then((m) => ({ default: m.KenteiDesk })));
const Kentei = React.lazy(() => import('./certification/Kentei').then((m) => ({ default: m.Kentei })));
const KenteiDemo = React.lazy(() => import('./certification/KenteiDemo').then((m) => ({ default: m.KenteiDemo })));

/* 教科書。?entry=textbook を開いたときだけ読み込む。VITE_TEXTBOOK=on なら受験者が読む画面、無ければ確認用の画面（本番では出ない）。 */
const TextbookReader = React.lazy(() => import('./textbook/TextbookReader').then((m) => ({ default: m.TextbookReader })));
const TextbookPreview = React.lazy(() => import('./textbook/TextbookPreview').then((m) => ({ default: m.TextbookPreview })));

/*
  2026-12-22: 公開するたびに古いJSファイルはサーバーから消える。サイトを開いた
  ままの人のタブは古いページを掴んでいるので、画面を移ろうとして消えたファイルを
  取りに行き、404で失敗する。受け止める仕組みが無かったため真っ白になっていた。
  公開のたびに、開いたままの会員全員がこれに当たる。

  Vite は読み込みに失敗すると vite:preloadError を出すので、それを受けて読み直す。

  読み直した時刻を覚えておき、直前に読み直していたら何もしない。印を「読み直した
  かどうか」だけで持つと、新しい版でも失敗が続く場合（配信そのものが壊れている等）に
  読み直しを繰り返してしまう。時刻で間隔をあける。
*/
const RELOAD_AT_KEY = 'yogai-stale-chunk-reload-at';
const RELOAD_COOLDOWN_MS = 30_000;

window.addEventListener('vite:preloadError', (event) => {
  const now = Date.now();
  let lastReloadAt = 0;
  try {
    lastReloadAt = Number(sessionStorage.getItem(RELOAD_AT_KEY)) || 0;
  } catch {
    // 保存が使えないブラウザ。間隔を見られないので、読み直さずに進む。
    // 真っ白にはなるが、繰り返し読み直すよりはよい。
    return;
  }
  if (now - lastReloadAt < RELOAD_COOLDOWN_MS) return;
  try { sessionStorage.setItem(RELOAD_AT_KEY, String(now)); } catch { return; }
  event.preventDefault();
  window.location.reload();
});

/*
  2026-12-29: 検定と教科書は、サイト本体（App）とは別の画面。/kentei と /textbook、前からの ?entry= のどちらでも開く。
  設定（VITE_TEXTBOOK、VITE_KENTEI）が無い本番では、どれにも当たらず、今までどおり App が開く。
*/
function screen() {
  const { hostname, pathname } = window.location;
  const search = entrySearch(pathname, window.location.search);
  const show = (x: React.ReactElement) => <React.Suspense fallback={null}>{x}</React.Suspense>;
  if (showCertificationPreview(hostname, search)) return show(<CertificationPreview />);
  if (showTextbook(SALE.textbook ? 'on' : undefined, hostname, search)) return show(<TextbookReader kentei={SALE.kentei} />);
  if (showTextbookPreview(hostname, search)) return show(<TextbookPreview />);
  if (showKentei(SALE.kentei ? 'on' : undefined, search)) return show(SALE.demo ? <KenteiDemo /> : <Kentei />);
  if (showKenteiDesk(import.meta.env.VITE_KENTEI, search)) return show(<KenteiDesk />);
  return <App />;
}
applySaleMeta(window.location);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {screen()}
  </React.StrictMode>,
);

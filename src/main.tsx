import './directory-demo.css';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/global.css';
import { showCertificationPreview, showKentei, showKenteiDesk } from './certification/preview';

/* 資格のしくみの試作。確認用の画面で ?entry=certification を開いたときだけ読み込む。本番では出ない。 */
const CertificationPreview = React.lazy(() => import('./certification/CertificationPreview').then((m) => ({ default: m.CertificationPreview })));
const KenteiDesk = React.lazy(() => import('./certification/KenteiDesk').then((m) => ({ default: m.KenteiDesk })));
const Kentei = React.lazy(() => import('./certification/Kentei').then((m) => ({ default: m.Kentei })));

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

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {showCertificationPreview(window.location.hostname, window.location.search)
      ? <React.Suspense fallback={null}><CertificationPreview /></React.Suspense>
      : showKentei(import.meta.env.VITE_KENTEI, window.location.search)
        ? <React.Suspense fallback={null}><Kentei /></React.Suspense>
        : showKenteiDesk(import.meta.env.VITE_KENTEI, window.location.search)
          ? <React.Suspense fallback={null}><KenteiDesk /></React.Suspense>
          : <App />}
  </React.StrictMode>,
);

import { useEffect, useState } from 'react';
import { chooseAnalytics, isAnalyticsConfigured, onAnalyticsChoice } from '../lib/analytics';
import { readAnalyticsChoice } from '../lib/analyticsConsent';

/**
 * 実践や入力の途中に出すと手が止まるので、この画面では出さない。
 * AI診断には出す。広告の着地先なので、出さないと診断を始めた人を数えられない。
 */
const QUIET_PAGES: ReadonlySet<string> = new Set([
  'today-practice', 'single-asana', 'box-breathing', 'breathing-meditation', 'breathwork-practice',
  'meditation', 'surya-namaskar', 'toe-yoga', 'ai-teacher', 'diagnosis-v2',
  'teacher-diagnosis', 'pro-drill', 'teacher-register', 'school-register', 'event-register',
  'club-register', 'listing-edit', 'withdraw', 'admin', 'bm5-admin', 'listing-moderation',
]);

/**
 * アクセス解析への協力をたずねる小さな案内。
 *
 * ・測定IDが入っていて、まだ選んでいない人にだけ出す
 * ・「協力する」と「許可しない」は同じ大きさ・同じ見た目にする
 * ・画面をふさがない。選ばなくてもサイトは使え、選ぶまで何も送らない
 */
export function AnalyticsConsentBar({ page, onDetail }: { page: string; onDetail: () => void }) {
  const [unset, setUnset] = useState(() => readAnalyticsChoice() === 'unset');
  useEffect(() => onAnalyticsChoice(() => setUnset(false)), []);

  if (!isAnalyticsConfigured || !unset || QUIET_PAGES.has(page)) return null;

  return (
    <section className="analytics-consent-bar" aria-label="アクセス解析への協力のお願い" data-testid="analytics-consent-bar">
      <p>
        <strong>Yoga AIをより良くするために</strong>
        利用状況の分析（Google Analytics）にご協力いただけますか？診断の回答やAI先生との会話は送信しません。
      </p>
      <div className="analytics-consent-actions">
        <button type="button" onClick={() => chooseAnalytics('on')}>協力する</button>
        <button type="button" onClick={() => chooseAnalytics('off')}>許可しない</button>
        <button type="button" className="analytics-consent-detail" onClick={onDetail}>詳しく見る</button>
      </div>
    </section>
  );
}

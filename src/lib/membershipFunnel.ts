/**
 * 検定・入会の案内がどこまで見られたかの差し込み口。
 *
 * ここからは何も送らない。受け手（PR #212 のアクセス解析）がつながり、
 * 本人が解析に協力すると選んだときだけ、受け手の側が送る。
 * 渡してよいのは下の決まった語だけ。会員かどうか、回答、URL、個人を表すものは渡さない。
 * 外部へ移ったことは「購入」ではない。
 */
import type { OfferId } from './membershipOffers';

export const FUNNEL_STEPS = ['offer_view', 'offer_conditions', 'offer_outbound'] as const;
export const FUNNEL_ENTRIES = ['learn', 'surya'] as const;
export const FUNNEL_OFFERS: readonly OfferId[] = ['membership', 'exam3', 'manager'];

export interface FunnelEvent {
  step: (typeof FUNNEL_STEPS)[number];
  offer: OfferId;
  entry: (typeof FUNNEL_ENTRIES)[number];
}

let listener: ((e: FunnelEvent) => void) | null = null;

export function setFunnelListener(next: ((e: FunnelEvent) => void) | null): void {
  listener = next;
}

export function reportFunnel(e: FunnelEvent): void {
  if (!listener) return;
  if (!FUNNEL_STEPS.includes(e.step) || !FUNNEL_OFFERS.includes(e.offer) || !FUNNEL_ENTRIES.includes(e.entry)) return;
  // 余分な項目が混ざっていても、決めた3つだけを新しく作って渡す。
  try { listener({ step: e.step, offer: e.offer, entry: e.entry }); } catch { /* 計測の失敗で画面を止めない */ }
}

import type { PageMeta } from './pageMeta';

/*
  呼吸検定と教科書の、題名・説明文・共有の画像。設定が無い本番のビルドでは、HTMLもサイトマップも画像も書き出さない。
  未決定の料金、販売者の名前、医学的な効果、政府公認は書かない。
*/
export type SaleEntry = 'kentei' | 'textbook';
export const SALE_META: Record<SaleEntry, PageMeta & { image: string; imageAlt: string }> = {
  kentei: {
    entry: 'kentei',
    title: '呼吸検定｜全日本ヨガ連盟認定｜YOGA AI',
    description: 'あなたは、自分の呼吸についてどれくらい知っていますか？ 呼吸と体、心、睡眠、運動との関わりを楽しく学べるオンライン検定。公式教科書は無料公開。まずは無料のお試し10問から。',
    indexable: true,
    image: 'share-kentei.jpg',
    imageAlt: '呼吸検定。あなたは、自分の呼吸についてどれくらい知っていますか？',
  },
  textbook: {
    entry: 'textbook',
    title: '呼吸の科学｜無料で読める呼吸の教科書｜YOGA AI',
    description: '朝ごはんと、いま吸った空気には、どんな関係があるのでしょう？ 呼吸と体の不思議を、イラストと25の教材で楽しく学びます。全日本ヨガ連盟の呼吸検定公式教科書。登録不要・無料公開。',
    indexable: true,
    image: 'share-textbook.jpg',
    imageAlt: '呼吸の科学。全日本ヨガ連盟 呼吸検定 公式教科書',
  },
};
/** このビルドで出す画面。検定は、教科書と一緒のときだけ。 */
export const saleMetas = (env: { VITE_TEXTBOOK?: string; VITE_KENTEI?: string }) =>
  env.VITE_TEXTBOOK === 'on' ? [SALE_META.textbook, ...(env.VITE_KENTEI === 'on' ? [SALE_META.kentei] : [])] : [];

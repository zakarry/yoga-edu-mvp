/**
 * 所有者が承認した、アーサナ画像の圧縮し直し（2026-12-15）。
 *
 * なぜ必要か：
 *   アーサナ画像が1枚500KB〜1.1MBあり、スマホで実践画面を開くたびに
 *   毎回その重さを読み込んでいた。16枚で10.4MB。
 *
 * 何をしたか：
 *   寸法は1ピクセルも変えずに、WebP quality 85 で保存し直しただけ。
 *   縮小していないので、縦横比は完全に同じ（全件、変更前後で一致を確認済み）。
 *   16枚で 10,401KB → 411KB（97%減）。
 *   最も圧縮率の高い pose-tadasana-v3 で PSNR 44.7dB
 *   （40dBを超えると並べても差が分からない水準）。
 *   PCでも高さ340pxの制限で最大幅およそ623px、元画像は1408pxなので、
 *   等倍で表示される場面がない。
 *
 * 絵の中身は変えていない。描かれている姿勢・段階・左右はすべて同じ。
 *
 * 211ファイルのバイト固定は「実践の中身が勝手に変わらないようにする」ための
 * 保護なので、元の記録（practice-core-before-05666f4.json）は書き換えず、
 * 承認した差分だけをここに持つ。
 */

/** 圧縮し直した画像の新しいハッシュ。 */
export const APPROVED_IMAGE_HASHES: Record<string, string> = {
  '/pose-balasana.webp': 'a6e2f83b9575bf88358acd55f83fd2039abdcf73f1560737667671afefb9ecda',
  '/pose-bhujangasana.webp': '0b9619291ac4103f4226fc12813fb12d8110cacc569ced731bd6fba9a9148453',
  '/pose-cat.webp': '353191205ca84e45c6e1aff58192b923eb6e1d1000f4cb549559252989262a76',
  '/pose-cow.webp': 'd161e96af200be0261c06ef0370602bdd875b797b1bd052815bc781173dca80c',
  '/pose-paschimottanasana.webp': 'bb49a099df3ff990fb1f072ffd4fb97b0c6ab1d05c952f399b7ef4dbf1fee442',
  '/pose-setu-bandhasana.webp': 'e9d604d1ae017be896e66e4f0689bd76656746f70bbbcab81cd285a4c5d6334c',
  '/pose-tadasana-v4.webp': '77a092a1c522a365ac927f2332af8a4c7cae9b7fe1c89f899ba963d158e0d00a',
  '/pose-uttanasana-stage1.webp': '393d4e9a353b44d75b2999d1bc371d764c407dfe9ee9ef34d1873c52887ac482',
  '/pose-uttanasana-stage2.webp': '4580783cab23da01104261fe7786b264dfc0e97e373f11c8eadcbb20c1bbc3cd',
};

/** PNGからWebPに変えたため、元の記録から外す画像。 */
export const APPROVED_REMOVED_ASSETS: string[] = [
  '/pose-uttanasana-gentle-v2.png',
];

/** 上の置き換え先として、新たに固定する画像。 */
export const APPROVED_ADDED_ASSETS: Record<string, string> = {
  '/pose-uttanasana-gentle-v2.webp': '57c8a7bc1cb3814554fe2a38fe7adfc127d13a306e4af742170e73b6ec14ed52',
};

/**
 * poseCatalog.ts の新しいハッシュ。
 * 変更は、uttanasana段階3の画像の拡張子を .png から .webp に直した3箇所だけ。
 * 練習の定義・手順・注意書きには触れていない。
 *
 * 確認方法：いまの内容の '.webp' を '.png' に戻してハッシュを取ると、
 * 元の記録（practice-core-before-05666f4.json の protectedSourceHashes）の
 * 2b37c6d202ad1d31... と完全に一致する。
 */
export const APPROVED_POSE_CATALOG_HASH =
  '85e0f96ae0c163e7aacd0b84be9954dd0d35180a56c2c876c98aecde09701a3a';

/**
 * uttanasana の出力ハッシュ。
 *
 * 画像の拡張子が .png から .webp に変わったことだけが原因。
 * 確認方法：いまの出力の '.webp' を '.png' に戻すと、
 * 変更前の承認済みハッシュ（approvedPracticeAdditions.ts の
 * APPROVED_OUTPUT_HASHES.uttanasana）と完全に一致する。
 * つまり手順・注意書き・段階は一切変わっていない。
 */
export const APPROVED_OUTPUT_HASHES_IMAGE: Readonly<Record<string, string>> = {
  uttanasana: '5899ae69d599ca4e7ab88506fa3606c4d3b99f49e627ba4fa68b5a014f617747',
};

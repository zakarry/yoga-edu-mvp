/**
 * 日本3件の写真・著作者名・ライセンス・出典リンク。
 * 一覧カードと詳細記事で同じものを使う（詳細に再掲するときもクレジットを落とさない）。
 * キーは原稿（sacred/sacred_places_ja.json）の id。
 */
export interface SacredImage {
  src: string;
  alt: string;
  credit: string;
  creditUrl: string;
}

export const SACRED_IMAGES: Record<string, SacredImage> = {
  nishinoomote: {
    src: 'https://commons.wikimedia.org/wiki/Special:FilePath/%E6%B5%A6%E7%94%B0%E6%B5%B7%E6%B0%B4%E6%B5%B4%E5%A0%B4_(9739915363).jpg?width=960',
    alt: '鹿児島県西之表市の浦田海水浴場の風景',
    credit: '浦田海水浴場 / over hilowsee / CC BY-SA 2.0',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:%E6%B5%A6%E7%94%B0%E6%B5%B7%E6%B0%B4%E6%B5%B4%E5%A0%B4_(9739915363).jpg',
  },
  'tokyo-skytree': {
    src: 'https://images.pexels.com/photos/20378132/pexels-photo-20378132.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    alt: '青空を背景にそびえ立つ東京スカイツリーの空撮',
    credit: 'Photo: Rin Gakusho / Pexels',
    creditUrl: 'https://www.pexels.com/photo/20378132/',
  },
  'kudaka-island': {
    src: 'https://commons.wikimedia.org/wiki/Special:FilePath/Kudakajimacoast-dec2012.jpg?width=960',
    alt: '沖縄県久高島の海岸線の風景',
    credit: 'Kudakajimacoast-dec2012 / Nesnad / CC BY-SA 3.0',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Kudakajimacoast-dec2012.jpg',
  },
};

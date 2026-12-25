// AI先生への案内の決まりが、サイトの内容・公開される関数と食い違わないことを確かめる。
import { SITE_GUIDE } from '../supabase/functions/_shared/siteGuide.ts';
const read = (p: string) => Deno.readTextFile(p);
const must = (ok: boolean, msg: string) => { if (!ok) throw new Error(msg); };

for (const fn of ['ai-teacher-explanation', 'line-message-webhook']) {
  Deno.test(`${fn}: 案内の決まりは _shared と同じで、指示文に入っている`, async () => {
    const src = await read(`supabase/functions/${fn}/index.ts`);
    const m = src.match(/\/\/ BEGIN inlined from \.\.\/_shared\/siteGuide\.ts\n\/\/[^\n]*\n([\s\S]*?)\n\/\/ END inlined from \.\.\/_shared\/siteGuide\.ts/);
    must(!!m && m[1] === (await read('supabase/functions/_shared/siteGuide.ts')).trimEnd(), 'differs from _shared');
    must(src.includes('${SITE_GUIDE}'), 'not used in the prompt');
  });
}

Deno.test('ムドラの形は、サイトのムドラのページと同じ', async () => {
  const src = await read('src/data/mudras.ts');
  const practice = (name: string) => src.slice(src.indexOf(`"nameJa": "${name}"`)).match(/"practice": "([^"]*)"/)![1];
  must(practice('ジュニャーナ・ムドラ').includes('掌を上に向け') && SITE_GUIDE.includes('ジュニャーナは手のひらを上'), 'jnana');
  must(practice('チン・ムドラ').includes('掌を下に向け') && SITE_GUIDE.includes('チンは手のひらを下'), 'chin');
  must(src.includes('左手の上に右手を重ね') && SITE_GUIDE.includes('左手の上に右手を重ね'), 'dhyana');
  must(!src.includes('バイラヴァ・ムドラ"'), 'bhairava is now on the site: update the guide');
});

Deno.test('案内するページは、サイトに同じ名前である', async () => {
  const all = await read('src/App.tsx') + await read('src/components/SiteMapPage.tsx') + await read('src/components/LearnHubPage.tsx');
  for (const label of ['ヨガを探す', '学び・検定', 'ムドラ（手の形）22種', 'ヨガの聖地と文化', 'ヨガ検定3級 申込']) must(all.includes(label), label);
  const meta = await read('src/lib/pageMeta.ts');
  for (const p of ['西之表市', '東京スカイツリー', '久高島']) must(meta.includes(p) && SITE_GUIDE.includes(p), p);
});

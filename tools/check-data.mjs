// フレーズデータの簡易チェック:  node tools/check-data.mjs
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ['js/data.js', 'js/data-ins.js', 'js/reading.js']) {
  vm.runInContext(await readFile(new URL('../' + f, import.meta.url), 'utf8'), ctx);
}
const { cats, items } = ctx.window.CL_DATA;
const R = ctx.window.CL_READING;
const catIds = new Set(cats.map((c) => c.id));
const ids = new Set();
const errors = [];

for (const it of items) {
  if (ids.has(it.id)) errors.push(`重複ID: ${it.id}`);
  ids.add(it.id);
  if (!catIds.has(it.cat)) errors.push(`${it.id}: 不明なカテゴリ "${it.cat}"`);
  for (const k of ['en', 'ja', 'jaRead', 'ko', 'koKana']) if (!it[k]) errors.push(`${it.id}: ${k} が空です`);
  if (/[一-鿿]/.test(it.jaRead)) errors.push(`${it.id}: jaRead に漢字が残っています (${it.jaRead})`);
  if (it.note && !(it.note.ja && it.note.ko && it.note.en)) errors.push(`${it.id}: note は [ja, ko, en] の3つが必要です`);
  const hangul = R.kanaToHangul(it.jaPron || it.jaRead);
  if (/[぀-ヿ]/.test(hangul)) errors.push(`${it.id}: ハングル変換できないかなが含まれています (${hangul})`);
}

const perCat = cats.map((c) => `${c.icon} ${c.ja}: ${items.filter((it) => it.cat === c.id).length}`);
console.log(perCat.join('\n'));
console.log(`合計 ${items.length} 項目`);
if (errors.length) { console.error('\n' + errors.join('\n')); process.exit(1); }
console.log('✔ データに問題はありません');

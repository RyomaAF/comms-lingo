// index.html と CSS/JS/アイコンを1つの HTML にまとめる:  node tools/build-single.mjs [出力先]
// Artifact など、1ファイルで配布したいとき用（Service Worker / マニフェストは含めない）
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (p) => readFile(new URL(p, root), 'utf8');
const out = process.argv[2] || 'dist/clutch-lingo.html';

let html = await read('index.html');
const svg = await read('icons/icon.svg');
const iconUri = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');

html = html
  .replace(/<!doctype html>\s*<html[^>]*>\s*<head>/i, '')
  .replace(/<\/head>\s*<body>/i, '')
  .replace(/<\/body>\s*<\/html>\s*$/i, '')
  .replace(/<meta charset[^>]*>\s*/i, '')
  .replace(/<meta name="viewport"[^>]*>\s*/i, '')
  .replace(/<link rel="manifest"[^>]*>\s*/i, '')
  .replace(/<link rel="apple-touch-icon"[^>]*>\s*/i, '')
  .replace(/<meta name="apple-[^>]*>\s*/gi, '')
  .replace(/<link rel="icon"[^>]*>\s*/i, '')
  .replace(/src="icons\/icon\.svg"/g, `src="${iconUri}"`)
  .replace('<link rel="stylesheet" href="css/style.css">', `<style>\n${await read('css/style.css')}</style>`);

for (const f of ['js/data.js', 'js/reading.js', 'js/i18n.js', 'js/app.js']) {
  html = html.replace(`<script src="${f}"></script>`, `<script>\n${(await read(f)).replace(/<\/script/gi, '<\/script')}</script>`);
}
html = html.trim() + '\n';
if (/src="(css|js|icons)\//.test(html)) throw new Error('未埋め込みのファイル参照が残っています');
await writeFile(out, html);
console.log(`${out} (${(html.length / 1024).toFixed(0)} KB)`);

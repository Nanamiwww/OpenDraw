// node tools/build-manual.mjs OpenDraw-Manual.html
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const base = new URL('../frontend/dist/guide/', import.meta.url);
const read = async file => (await readFile(new URL(file,base),'utf8')).replace(/\r\n?/g,'\n');
const [source, js, css] = await Promise.all(['manual.md','reader.js','reader.css'].map(read));
const images = {};
for (const [,file] of source.matchAll(/!\[[^\]]+\]\((figs\/[a-zA-Z0-9-]+\.png)\)/g)) {
  images[file] = 'data:image/png;base64,' + await readFile(new URL(file,base),'base64');
}
const script = js.replace('export function mountManual','function mountManual') +
  '\nconst images = ' + JSON.stringify(images) + ';\n' +
  'mountManual(document.querySelector(".od-guide"),' +
  JSON.stringify(source).replaceAll('<','\\u003c') + ', file => images[file]);';
const digest = createHash('sha256').update(script).digest('base64');
const html = `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${digest}'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>OpenDraw 使用手册</title>
<style>${css}</style></head>
<body class="od-portable"><main class="od-guide"></main>
<script>${script}</script></body></html>
`;
await writeFile(process.argv[2] || 'OpenDraw-Manual.html', html);

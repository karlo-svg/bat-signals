// Builds the relay version into one file: node tools/live.mjs  ->  ../../relay/Page_juice.html
// Apps Script reads the file as a template, so the script inside must not contain its tags, a closing script tag,
// or "//" in an address (its template reader can take that for a comment).
import { build } from 'esbuild';
import fs from 'node:fs';
const r = await build({ entryPoints: ['src/live.jsx'], bundle: true, minify: true, jsx: 'automatic', target: 'es2020', outdir: 'live', write: false, legalComments: 'none', lineLimit: 400, define: { 'process.env.NODE_ENV': '"production"' } });
const out = (x) => r.outputFiles.find((f) => f.path.endsWith(x)).text;
const js = out('.js').replace(/<\/script/gi, '<\\/script').replace(/<(script|!--)/gi, '\\x3c$1').replace(/:\/\//g, ':/\\/'), css = out('.css');
for (const [what, re] of [['template tag', /<\?|\?>/], ['script tag', /<\/?script/i]]) if (re.test(js) || re.test(css)) { console.error('live build: found a', what, (js + css).match(re)[0]); process.exit(1); }
const fonts = fs.readFileSync('index.html', 'utf8').match(/https:\/\/fonts\.googleapis\.com\/css2[^"]*/)[0];
fs.writeFileSync('../../relay/Page_juice.html', `<!DOCTYPE html>
<html lang="en">
<head>
<base target="_top">
<meta charset="utf-8">
<title>JuiceTracker</title>
<link href="${fonts}" rel="stylesheet">
<style>
${css}</style>
</head>
<body>
<div id="root"></div>
<script>window.BAT_TOKEN = <?= token ?>; window.BAT_BOOT = <?!= boot ?>;</script>
<script>
${js}</script>
</body>
</html>
`);
console.log('../../relay/Page_juice.html', Math.round(fs.statSync('../../relay/Page_juice.html').size / 1024), 'KB, "//" left:', (js.match(/\/\//g) || []).length);
for (const m of js.matchAll(/.{30}\/\/.{30}/g)) console.log('  ', m[0]);

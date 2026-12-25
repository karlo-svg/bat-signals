// Builds the real gift's page as ONE html file for the Apps Script relay: ../../relay/Page_puzzle.html
//   node tools/build-relay.mjs
// The relay fills in the two <? ?> tags when it serves the page. No tester panel, no names, no links to people.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const r = await build({
  entryPoints: [path.join(root, 'src/relay-main.jsx')], bundle: true, format: 'iife', minify: true, write: false, outdir: 'out',
  jsx: 'automatic', target: 'es2019', legalComments: 'none',
  define: { __RELAY__: 'true', 'process.env.NODE_ENV': '"production"' },
});
let js = r.outputFiles.find((f) => f.path.endsWith('.js')).text;
const css = r.outputFiles.find((f) => f.path.endsWith('.css')).text;
// Apps Script reads "<?" as the start of its own tag, and "</script" would end the script early.
for (const [name, text] of [['js', js], ['css', css]]) if (text.includes('<?') || text.includes('?>')) throw new Error(`${name} contains a template tag: the relay would misread it`);
js = js.replace(/<\/script/gi, '<\\/script');
if (/tester/i.test(js)) throw new Error('the tester panel leaked into the real build');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<base target="_top">
<meta charset="utf-8">
<script>window.BAT_TOKEN = <?= token ?>; window.BAT_BOOT = <?!= boot ?>;</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Bowlby+One&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&display=swap" rel="stylesheet">
<style>${css}</style>
</head>
<body>
<div id="root"></div>
<script>${js}</script>
</body>
</html>
`;
fs.writeFileSync(path.join(root, '../../relay/Page_puzzle.html'), html);
console.log('../../relay/Page_puzzle.html', html.length, 'bytes');

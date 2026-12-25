import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const demoStore = { name: 'store-demo', setup: (b) => b.onResolve({ filter: /^\.\/store\.js$/ }, () => ({ path: fileURLToPath(new URL('src/store-demo.js', import.meta.url)) })) };
await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', target: 'es2020', plugins: [demoStore], outfile: 'dist/apercu.js' });
await build({ entryPoints: ['style.css'], bundle: true, loader: { '.woff2': 'dataurl' }, outfile: 'dist/apercu.css' });
const read = (f) => readFileSync(f, 'utf8');
const search = "Aperçu interactif d'une appli de suivi du cycle menstruel, avec des données d'exemple. On y note règles, douleur, symptômes et humeur, et on consulte un cercle du cycle, un calendrier avec prévisions et un bilan. bleu clair, rouge, jaune orangé et bleu marine.";
writeFileSync('dist/apercu.html', read('index.html')
  .replace(/<link rel="(manifest|icon|apple-touch-icon)".*\n/g, '')
  .replace('</title>', () => '</title>\n<meta name="claude:search" content="' + search + '">')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>\n' + read('dist/apercu.css') + '</style>')
  .replace('<script type="module" src="app.js"></script>', () => '<script>\n' + read('dist/apercu.js').replaceAll('</script', '<\\/script') + '</script>'));

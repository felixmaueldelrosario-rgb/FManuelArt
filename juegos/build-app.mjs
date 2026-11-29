// Copia los juegos a la app instalable Mundo Taíno (public/juegos/mundo-taino/).
// Uso: node juegos/build-app.mjs   (antes: npm run build en juegos/mundo-taino-rts)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const out = join(root, 'public/juegos/mundo-taino');
const HEAD = [
  '<link rel="manifest" href="manifest.webmanifest">',
  '<meta name="theme-color" content="#182b29">',
  '<link rel="icon" href="icon-192.png">',
  '<link rel="apple-touch-icon" href="apple-touch-icon.png">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
  '<meta name="apple-mobile-web-app-title" content="Mundo Taíno">',
].join('\n');

function inject(html, name) {
  const i = html.indexOf('</title>');
  if (i < 0) throw new Error(name + ': no se encontró </title>');
  return html.slice(0, i + 8) + '\n' + HEAD + html.slice(i + 8);
}
function replaceOnce(html, from, to, name) {
  const n = html.split(from).length - 1;
  if (n !== 1) throw new Error(`${name}: se esperaba 1 coincidencia y hay ${n}`);
  return html.replace(from, to);
}

// Estrategia: el archivo único que genera Vite.
const rts = readFileSync(join(root, 'juegos/mundo-taino-rts/dist/index.html'), 'utf8');
writeFileSync(join(out, 'higuey.html'), inject(rts, 'higuey'));

// Yucayeque: en Ajustes, dentro de la app, un botón vuelve al menú de juegos.
let yuc = readFileSync(join(root, 'juegos/yucayeque/index.html'), 'utf8');
yuc = replaceOnce(yuc,
  '+`<button class="btn ${armed?\'\':\'d\'}" data-opt="reset">',
  '+(new URLSearchParams(location.search).has(\'app\')?\'<a class="btn d" href="./index.html" style="text-decoration:none;justify-content:center">Volver al menú de Mundo Taíno</a>\':\'\')+`<button class="btn ${armed?\'\':\'d\'}" data-opt="reset">',
  'yucayeque');
writeFileSync(join(out, 'yucayeque.html'), inject(yuc, 'yucayeque'));
console.log('App actualizada en public/juegos/mundo-taino/');

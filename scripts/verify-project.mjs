import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url).pathname;
const read = path => fs.readFileSync(new URL(path, `file://${root}`), 'utf8');
const catalogSource = read('overlays/catalog.js');
const catalogContext = { window: {} };
vm.createContext(catalogContext);
vm.runInContext(catalogSource, catalogContext, { filename: 'overlays/catalog.js' });
const C = catalogContext.window.CAIPORAH;
assert.ok(C, 'catálogo consolidado não foi carregado');
assert.equal(C.overlays.length, 45, 'quantidade de overlays únicos');
assert.equal(C.overlays.filter(x => x.pack2).length, 0, 'o catálogo não deve conter modelos do pacote 2');
assert.equal(C.overlays.filter(x => x.pack4).length, 11, 'quantidade de modelos do pacote 4');
assert.equal(new Set(C.overlays.map(x => x.id)).size, 45, 'IDs duplicados no catálogo');
assert.equal(C.styles.length, 12, 'quantidade de estilos');
assert.equal(Object.keys(C.palettes).length, 12, 'quantidade de paletas');

const overlay = read('overlays/overlay.html');
const renderStart = overlay.indexOf('const R={');
const renderEnd = overlay.indexOf('\n};', renderStart);
assert.ok(renderStart >= 0 && renderEnd > renderStart, 'objeto de renderização ausente');
const renderBlock = overlay.slice(renderStart, renderEnd);
const renderers = new Set([...renderBlock.matchAll(/^\s*'?([a-z][a-z0-9-]*)'?:/gm)].map(m => m[1]));
for (const item of C.overlays) {
  assert.ok(item.pack2 || item.pack4 || item.pack6 || item.live || renderers.has(item.id), `renderer ausente: ${item.id}`);
  assert.ok(item.layouts.length > 0, `overlay sem layout: ${item.id}`);
}
for (const [legacyId, target] of Object.entries(C.aliases)) {
  assert.ok(C.overlays.some(item => item.id === target[0]), `alias ${legacyId} aponta para ${target[0]} inexistente`);
}
assert.equal(C.aliases.goal[0], 'lpgoal', 'link antigo goal deve continuar no widget oficial');
assert.equal(C.overlays.find(x => x.id === 'goalbar')?.name, 'Barra de meta');
assert.equal(C.aliases.followergoal[0], 'goalbar');
assert.equal(C.aliases.subgoal[0], 'goalbar');
assert.equal(C.aliases.donationgoal[0], 'goalbar');

const matrixMatch = overlay.match(/const M='([01|]+)'\.split\('\|'\)/);
assert.ok(matrixMatch, 'matriz QR não encontrada');
const matrix = matrixMatch[1].split('|');
assert.equal(matrix.length, 41, 'QR versão 6 com quiet zone deve ter 41 linhas');
assert.ok(matrix.every(row => row.length === 41), 'matriz QR não é quadrada');
assert.ok(matrix.slice(0, 4).every(row => /^0{41}$/.test(row)), 'quiet zone superior do QR ausente');
assert.ok(matrix.slice(-4).every(row => /^0{41}$/.test(row)), 'quiet zone inferior do QR ausente');
assert.ok(matrix.every(row => row.slice(0, 4) === '0000' && row.slice(-4) === '0000'), 'quiet zone lateral do QR ausente');
assert.match(overlay, /viewBox="0 0 \$\{N\} \$\{N\}"/);
assert.match(overlay, /\.qr\{background:#fff;padding:0;/, 'espaço CSS externo ao QR deve ser zero');
assert.equal(C.overlays.find(x => x.id === 'qr')?.layouts.length, 17, '17 layouts do QR');
assert.equal(C.overlays.find(x => x.id === 'lpalert')?.layouts.length, 7, '7 layouts de alerta LivePix');

const combinations = C.overlays.reduce((sum, item) =>
  sum + item.layouts.length * (item.presets?.length || 1) * (item.noStyle ? 1 : C.styles.length), 0);
assert.equal(combinations, 2321, 'combinações layout × preset × estilo');

const worker = read('livepix-worker/index.js');
const wrangler = read('livepix-worker/wrangler.toml');
assert.match(worker, /export class LivePixEventStore/);
assert.match(worker, /messages:read payments:read/);
assert.match(worker, /\/api\/stats/);
assert.match(wrangler, /name = \"EVENT_STORE\"/);
assert.match(wrangler, /new_sqlite_classes = \"?\[\"LivePixEventStore\"\]\"?/);

// Compile every inline JavaScript block without needing an external browser or network.
for (const file of ['index.html', 'overlays/index.html', 'overlays/overlay.html', 'overlays/pack4.html']) {
  const html = read(file);
  const blocks = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
  for (let i = 0; i < blocks.length; i++) {
    const source = blocks[i][1].trim();
    if (source) new vm.Script(source, { filename: `${file}#script-${i + 1}` });
  }
}

console.log(`OK: ${C.overlays.length} overlays; ${C.styles.length} estilos; ${Object.keys(C.palettes).length} paletas; ${combinations} combinações; QR com quiet zone; aliases e scripts válidos.`);

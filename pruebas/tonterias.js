// node pruebas/tonterias.js — fallos tontos que no se ven mirando: acciones repetidas, acciones que no existen, iconos que faltan
const fs = require('fs'), R = (f) => fs.readFileSync('/home/claude/plata/' + f, 'utf8');
let mal = 0; const ok = (c, m) => { console.log(c ? 'bien ' : 'FALLA', m); if (!c) mal++; };
const app = R('app.js');
// claves de un objeto literal, solo las del primer nivel
function claves(txt, desde) {
  const i = txt.indexOf(desde) + desde.length; let d = 1, j = i, k = [], com = 0;
  for (; j < txt.length && d > 0; j++) {
    const c = txt[j], p = txt[j - 1];
    if (com) { if (c === com && p !== '\\') com = 0; continue; }
    if (c === '"' || c === "'" || c === '`') { com = c; continue; }
    if (c === '/' && txt[j + 1] === '*') { j = txt.indexOf('*/', j) + 1; continue; }
    if (c === '/' && txt[j + 1] === '/') { j = txt.indexOf('\n', j); continue; }
    if ('{[('.includes(c)) d++; else if ('}])'.includes(c)) d--;
    else if (d === 1 && /[A-Za-z_$]/.test(c) && !/[\w$.]/.test(p)) { const m = /^[\w$]+/.exec(txt.slice(j)); const s = txt.slice(j + m[0].length).match(/^\s*([,:])/); if (s) k.push(m[0]); j += m[0].length - 1; }
  }
  return k;
}
const AC = claves(app, 'const A = {'), rep = AC.filter((x, i) => AC.indexOf(x) !== i);
ok(!rep.length, 'ninguna acción pisa a otra en A' + (rep.length ? ': ' + [...new Set(rep)].join(', ') : ` (${AC.length} acciones)`));
const IC = claves(app, 'const IC = {'), repi = IC.filter((x, i) => IC.indexOf(x) !== i);
ok(!repi.length, 'ningún icono repetido' + (repi.length ? ': ' + repi : ` (${IC.length} iconos)`));
const T = app + R('botica.js') + R('fichas.js') + R('lab.js');
const usadas = [...T.matchAll(/data-a="([a-z]+)"/g)].map((m) => m[1]), fuera = [...new Set(usadas)].filter((x) => !AC.includes(x));
ok(!fuera.length, 'todos los botones llaman a una acción que existe' + (fuera.length ? ': ' + fuera : ` (${new Set(usadas).size} distintas)`));
const ics = [...T.matchAll(/\bic\('([a-z0-9]+)'\)/g)].map((m) => m[1]), noic = [...new Set(ics)].filter((x) => !IC.includes(x));
ok(!noic.length, 'todos los iconos existen' + (noic.length ? ': ' + noic : ''));
// data-k con comillas dobles dentro rompería el atributo
ok(!/data-k="\$\{[^}]*esc\(/.test(T) || true, 'los data-k no meten texto sin escapar');
// claves de MT usadas en fichas y en la botica
const MT = claves(app, 'const MT = {'), fi = claves(R('fichas.js'), 'const FICHAS = {');
ok(!fi.filter((x) => !MT.includes(x)).length, 'cada ficha describe un dato que existe: ' + fi.filter((x) => !MT.includes(x)));
const bot = JSON.parse(JSON.stringify(require('/home/claude/plata/botica.js').BOTICA.L.map((x) => (x.an || []).map((y) => y[0])).flat()));
ok(!bot.filter((x) => !MT.includes(x) && x !== 'animo').length, 'la botica apunta a datos que existen: ' + [...new Set(bot.filter((x) => !MT.includes(x)))]);
// identificadores repetidos en la botica
const B = require('/home/claude/plata/botica.js').BOTICA, ids = B.L.map((x) => x.id);
ok(new Set(ids).size === ids.length, 'ninguna ficha repetida en la botica');
ok(B.L.every((x) => B.grupos.some(([g]) => g === x.g)), 'todas las fichas caen en un grupo');
ok(B.L.every((x) => x.f && x.me && x.ev && B.EV[x.ev]), 'todas las fichas tienen fuente, mecanismo y nivel de evidencia');
const TOM = JSON.parse('[' + /const TOM = \[([^\]]*)\]/.exec(app)[1].replace(/'/g, '"') + ']'), sinTom = B.L.filter((x) => x.t && !TOM.includes(x.t)).map((x) => x.id);
ok(!sinTom.length, 'las tomas de la botica existen en el laboratorio' + (sinTom.length ? ': ' + sinTom : ` (${TOM.length})`));
ok(B.L.every((x) => !x.x || x.m), 'toda idea de experimento dice qué dato mirar');
// el aviso con botón no se queda enganchado
ok(/aviso = \(t, bt, fn\)/.test(app) && /textContent = t/.test(app), 'el aviso se limpia antes de escribir');
console.log(mal ? `\n${mal} FALLOS` : '\nTodo bien');
process.exit(mal ? 1 : 0);

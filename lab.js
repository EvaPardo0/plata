// Laboratorio: experimentos de una sola persona. Días «con» y días «sin» repartidos por sorteo, y una cuenta honesta al final. Sin internet.
const Lab = (() => {
  const media = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0), mediana = (a) => { const o = [...a].sort((x, y) => x - y); return o.length ? (o[(o.length - 1) >> 1] + o[o.length >> 1]) / 2 : 0; };
  const dado = (s) => () => { s |= 0; s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // Sorteo por parejas de días: en cada pareja, uno con y otro sin. Así la semana no hace trampas
  function plan(dias, semilla) { const r = dado(semilla), p = []; while (p.length < dias) p.push(...(r() < .5 ? [1, 0] : [0, 1])); return p.slice(0, dias); }
  // Prueba de permutaciones, respetando las parejas si las hay: ¿saldría esta diferencia barajando los días?
  function compara(con, sin, suelo = 0, n = 4000) { // con y sin: valores; suelo: a partir de cuánto se nota
    if (con.length < 3 || sin.length < 3) return { listo: false, a: con.length, b: sin.length }; const d = media(con) - media(sin), T = [...con, ...sin], r = dado(T.length * 7919 + Math.round(media(T) * 100)); let k = 0;
    for (let i = 0; i < n; i++) { const o = [...T]; for (let j = o.length - 1; j > 0; j--) { const z = Math.floor(r() * (j + 1)); [o[j], o[z]] = [o[z], o[j]]; } if (Math.abs(media(o.slice(0, con.length)) - media(o.slice(con.length))) >= Math.abs(d) - 1e-9) k++; }
    const B = []; for (let i = 0; i < 1500; i++) { const m = (a) => media(a.map(() => a[Math.floor(r() * a.length)])); B.push(m(con) - m(sin)); } B.sort((x, y) => x - y); const p = (k + 1) / (n + 1);
    return { listo: true, d, p, lo: B[37], hi: B[1462], con: media(con), sin: media(sin), a: con.length, b: sin.length, v: p < .05 && Math.abs(d) >= suelo ? 'si' : p < .05 ? 'poco' : p < .2 && Math.abs(d) >= suelo ? 'quiza' : 'no' };
  }
  // Efecto de una toma en las horas siguientes: cada toma se compara con su hora anterior, y luego se hace la media
  function curva(tomas, antes = 60, despues = 240, paso = 15) { // tomas: [{ t, s: [[minuto, valor]] }] con los minutos seguidos aunque cambie el día
    const L = []; for (const { t, s } of tomas) { const b = s.filter(([m]) => m >= t - antes && m < t).map((x) => x[1]); if (b.length < 3) continue; const c = mediana(b), r = []; for (let m = -antes; m < despues; m += paso) { const v = s.filter(([x]) => x >= t + m && x < t + m + paso).map((x) => x[1]); r.push(v.length ? mediana(v) - c : null); } if (r.filter((x) => x !== null).length > r.length * .5) L.push(r); }
    if (!L.length) return null; const P = L[0].map((_, i) => { const v = L.map((r) => r[i]).filter((x) => x !== null); return [-antes + i * paso + paso / 2, v.length ? media(v) : null]; }), post = P.filter(([m, v]) => m > 0 && v !== null); if (post.length < 4) return null;
    const pico = post.reduce((a, q) => (Math.abs(q[1]) > Math.abs(a[1]) ? q : a)), i0 = antes / paso, suave = (R) => { let m = 0; for (let i = i0; i < R[0].length; i++) { const v = []; R.forEach((r) => { for (let k = i - 1; k <= i + 1; k++) if (k >= i0 && r[k] != null) v.push(r[k]); }); if (v.length) m = Math.max(m, Math.abs(media(v))); } return m; };
    // ¿Saldría un pico así por azar? Se cambia el signo de cada toma en todas las combinaciones y se mira cuántas llegan tan alto
    const real = suave(L), n = Math.min(L.length, 10), R = L.slice(-n), rr = n === L.length ? real : suave(R); let k = 0; const tot = 2 ** n; for (let c = 0; c < tot; c++) if (suave(R.map((r, i) => (c >> i & 1 ? r.map((x) => (x === null ? null : -x)) : r))) >= rr - 1e-9) k++;
    return { n: L.length, P, pico: { m: pico[0], v: pico[1] }, p: k / tot, claro: L.length > 5 && k / tot < .05 && Math.abs(pico[1]) >= 2 };
  }
  function relacion(pares) { // Spearman: si uno sube, ¿sube el otro?
    const n = pares.length; if (n < 10) return null; const rg = (i) => { const o = pares.map((p, k) => [p[i], k]).sort((a, b) => a[0] - b[0]), r = Array(n); for (let k = 0; k < n;) { let j = k; while (j < n && o[j][0] === o[k][0]) j++; for (let q = k; q < j; q++) r[o[q][1]] = (k + j - 1) / 2; k = j; } return r; };
    const x = rg(0), y = rg(1), mx = media(x), my = media(y), sx = Math.sqrt(media(x.map((v) => (v - mx) ** 2))), sy = Math.sqrt(media(y.map((v) => (v - my) ** 2))); if (!sx || !sy) return null; const r = media(x.map((v, i) => (v - mx) * (y[i] - my))) / sx / sy; return { r, n, z: Math.abs(Math.atanh(Math.max(-.999, Math.min(.999, r))) * Math.sqrt(n - 3)) };
  }
  // Nombres que suenan a medicina: ahí no se sortea nada, solo se apunta
  const MED = /medic|pastilla|p[ií]ldora|receta|f[aá]rmaco|antibi|ibuprofen|paracetamol|aspirin|anticoncept|ansiol|antidepre|sertral|fluoxet|escitalo|diazep|lorazep|alprazol|trankimaz|orfidal|lexatin|metilfen|concerta|elvanse|rubifen|corticoi|predniso|omepraz|insulin|metform|levotiro|eutirox|propranolol|atenolol|enalapril|tramadol|code[ií]na|antihist|cetiriz|loratad|ebastin|triptan|melaton|hierro|suplement|vitamina|magnesio|creatina|ashwag|valerian|hip[eé]rico|efedr|cafe[ií]na en/i;
  return { plan, compara, curva, relacion, media, mediana, esMedicina: (t) => MED.test(t || '') };
})();
globalThis.Lab = Lab;
if (typeof module !== 'undefined') module.exports = Lab;

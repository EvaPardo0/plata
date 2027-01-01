// Guarda lo que manda el anillo en el propio móvil y lo convierte en noches, pulso y pasos.
const lee = (k, d) => { try { return JSON.parse(localStorage.getItem('plata-' + k)) ?? d; } catch { return d; } }, pon = (k, v) => { try { localStorage.setItem('plata-' + k, JSON.stringify(v)); return true; } catch { return false; } };
const Datos = (() => {
  const media = (a, k) => a.length ? a.reduce((s, x) => s + (typeof k === 'function' ? k(x) : x[k]), 0) / a.length : 0;
  const clave = Anillo.clave, hoy = new Date(), dia = (n) => new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - n), deClave = (k) => { const [a, m, d] = k.split('-').map(Number); return new Date(a, m - 1, d); };
  const min = () => { const h = new Date(); return h.getHours() * 60 + h.getMinutes(); };
  function haz(k, seg, pulso, ayer) { // una noche con todo calculado
    const cama = seg[0][1], u = seg.at(-1), sube = u[1] + u[2], tot = [0, 0, 0, 0]; seg.forEach(([f, , x]) => tot[f] += x); const dur = tot[1] + tot[2] + tot[3], desp = seg.filter((s) => !s[0]).length;
    const piedras = Array.from({ length: 24 }, (_, i) => { const t = cama + (i + .5) / 24 * (sube - cama), s = seg.find((q) => t >= q[1] && t < q[1] + q[2]) || seg[0]; return [0, .38, .7, 1][s[0]]; });
    const p = [...(ayer || []).map(([t, v]) => [t - 1440, v]), ...(pulso || [])].filter(([t]) => t >= cama && t <= sube), b = p.reduce((a, x) => (!a || x[1] < a[1] ? x : a), null);
    const seed = 3 + ([...k].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 9973, 7) / 9973) * 40;
    return { id: k, d: deClave(k), cama, sube, seg, tot, dur, desp, bajo: b ? b[1] : 0, hbajo: b ? b[0] : 0, e: { id: k, piedras, seed, prof: Math.min(1, tot[3] / dur * 3.2), rem: Math.min(1, tot[2] / dur * 3), desp: Math.min(1, desp / 4) } };
  }
  function ejemplo() { // 30 noches inventadas, para la demostración
    const rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647, D = { noches: {}, pasos: {}, pulso: {}, mov: {}, estres: {}, oxi: {}, vari: {}, temp: {}, resp: {}, corte: {}, ses: [], nota: {}, des: {}, animo: {}, ten: [], manos: [], prue: [], lab: [], tomas: [], bat: 82, ult: Date.now() - 6e5, ejemplo: 1 };
    for (let n = 0; n < 30; n++) {
      const r = rnd(9001 + n * 773 + 17), d = dia(n), k = clave(d), fin = [0, 6].includes(d.getDay()), cama = Math.round(-25 + r() * 70 + (fin ? 45 : 0)), seg = []; let m = cama; const meta = n ? cama + Math.round(385 + r() * 110 + (fin ? 40 : 0)) : cama + 463;
      for (let c = 0; m < meta; c++) for (const [f, du] of [[1, 18 + r() * 22], [3, Math.max(6, 46 - c * 11 + r() * 12)], [1, 16 + r() * 16], [2, 10 + c * 7 + r() * 10], ...(r() < .42 ? [[0, 3 + r() * 9]] : [])]) { const x = Math.round(Math.min(du, meta - m)); if (x > 0) { seg.push([f, m, x]); m += x; } }
      if (!seg.at(-1)[0]) seg.pop(); D.noches[k] = seg;
      const tope = n ? 1440 : Math.max(540, min()), P = []; for (let t = 0; t <= tope && t < 1440; t += 10) P.push([t, Math.round(t < m || t > 1425 ? 53 + 5 * Math.sin(t / 60 + n) + r() * 4 : 68 + 9 * Math.sin(t / 95 + n) + (t > 1140 && t < 1230 ? 32 * Math.sin((t - 1140) / 90 * Math.PI) : 0) + r() * 9)]); D.pulso[k] = P;
      D.pasos[k] = Array.from({ length: 24 }, (_, h) => (h * 60 > tope || h < 7 || h > 22 ? 0 : Math.round(([8, 9, 14, 18].includes(h) ? 1050 : 210) * (.45 + r() * 1.05))));
      D.mov[k] = D.pasos[k].flatMap((v, h) => { if (!v) return []; const f = v > 600 ? [.08, .5, .36, .06] : [.3, .2, .25, .25]; let q = v; return f.map((x, i) => { const s = i === 3 ? q : Math.round(v * x); q -= s; return [h * 4 + i, s, Math.round(s * .7), Math.round(s * 42)]; }); }).filter((x) => x[1]);
      const duro = fin ? .55 : .8 + r() * .45; D.estres[k] = Array.from({ length: 48 }, (_, i) => { const t = i * 30, g = (c, w) => Math.exp(-(((t - c) / w) ** 2)); return [t, Math.round(Math.max(6, Math.min(96, t < m ? 12 + r() * 9 : 22 + duro * (34 * g(690, 80) + 52 * g(1035, 70)) + r() * 9 - (t > 1290 ? 6 : 0))))]; }).filter(([t]) => t <= tope);
      const luteal = (19 - n + 28 * 5) % 28 >= 14; D.vari[k] = Array.from({ length: 48 }, (_, i) => [i * 30, Math.round((i * 30 < m ? 58 : 41) + r() * 9 - (i * 30 < m ? duro * 5 : duro * 9))]).filter(([t]) => t <= tope);
      const suelo = 36.15 + (luteal ? .33 : 0) + (r() - .5) * .16; D.temp[k] = Array.from({ length: 48 }, (_, i) => { const t = i * 30; return [t, +(suelo - (t < m ? 0 : .45) + (r() - .5) * .14).toFixed(2)]; }).filter(([t]) => t <= tope);
      if (n && n % 7 === 2) { for (let t = 1110; t < 1160; t += 10) { const p = D.pulso[k].find((q) => q[0] === t); if (p) p[1] = 128 + Math.round(r() * 14); } }
      D.resp[k] = Array.from({ length: 96 }, (_, i) => [i * 15, +(14.6 + (n % 9 === 3 ? 1.1 : 0) + (r() - .5) * .9).toFixed(1)]).filter(([t]) => t < m); D.animo[k] = [[1260, Math.max(1, Math.min(5, Math.round(3.6 + (m - cama - 440) / 70 + (r() - .5) * 1.4))), []]];
      if (n && n < 10) { D.tomas.push({ q: 'Café', d: k, t: 600 }); D.pulso[k] = D.pulso[k].map(([t, v]) => [t, t >= 605 && t < 840 ? Math.round(v + 11 * Math.sin(Math.min(1, (t - 600) / 90) * Math.PI / 2) * Math.max(0, 1 - Math.max(0, t - 690) / 170)) : v]); }
      D.nota[k] = [...(n % 7 === 2 ? ['deporte'] : []), ...(n % 9 === 4 ? ['alcohol'] : []), ...([3, 8, 12, 17, 21, 26].includes(n) ? ['cafe'] : [])];
      if (n) D.des[k] = Math.max(1, Math.min(4, Math.round((m - cama - 330) / 60 + 1.4 + r() * 1.2)));
      D.oxi[k] = Array.from({ length: 24 }, (_, h) => (h * 60 <= tope ? 95 + Math.round(r() * 3) : 0));
    }
    for (const n of [2, 7, 16, 20, 23]) D.nota[clave(dia(n))].push('cabeza');
    for (const k in D.nota) { const s = clave(new Date(deClave(k).getTime() + 1296e5)); if (!D.noches[s]) continue; if (D.nota[k].includes('alcohol')) { D.pulso[s] = D.pulso[s].map(([t, v]) => [t, t < 480 ? v + 7 : v]); D.vari[s] = D.vari[s].map(([t, v]) => [t, t < 480 ? v - 11 : v]); } if (D.nota[k].includes('cafe')) D.noches[s] = D.noches[s].slice(0, -2); }
    { const c = {}, a = {}, ks = (n) => clave(dia(n)); for (let n = 28; n > 8; n--) c[ks(n)] = +D.nota[ks(n)].includes('cafe'); for (let n = 5; n > 0; n--) a[ks(n)] = n % 2; D.lab = [{ id: 1, q: 'Café después de las 16', m: 'dur', cree: 'bajaría', dias: 20, ini: ks(28), modo: 'apunto', plan: [], h: c }, { id: 2, q: 'Andar 20 minutos', m: 'vari', cree: 'subiría', dias: 14, ini: ks(5), modo: 'sorteo', plan: [1, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 0], h: a }]; }
    return D;
  }
  const vacio = () => ({ noches: {}, pasos: {}, pulso: {}, mov: {}, estres: {}, oxi: {}, vari: {}, temp: {}, resp: {}, corte: {}, ses: [], nota: {}, des: {}, animo: {}, ten: [], manos: [], prue: [], lab: [], tomas: [], bat: null, pila: {}, ult: 0 });
  return {
    media, clave, dia, deClave, min, ejemplo, vacio, hoy,
    junta(D, r) { // suma lo nuevo sin perder lo viejo
      r.noches.forEach((n) => { D.noches[n.dia] = n.seg; }); for (const k in r.pasos) { const v = D.pasos[k], s = (a) => a.reduce((x, y) => x + y, 0); if (!v || s(r.pasos[k]) >= s(v)) D.pasos[k] = r.pasos[k]; }
      for (const c of ['mov', 'estres', 'oxi', 'vari', 'temp', 'resp']) { D[c] ||= {}; for (const k in r[c] || {}) if (!D[c][k] || r[c][k].filter(Boolean).length >= D[c][k].filter(Boolean).length) D[c][k] = r[c][k]; }
      for (const k in r.pulso) { const v = new Set(r.pulso[k].map((x) => x[0])); D.pulso[k] = [...(D.pulso[k] || []).filter((x) => !v.has(x[0])), ...r.pulso[k]].sort((x, y) => x[0] - y[0]); } // lo medido a mano se queda
      const viejo = clave(dia(60)); for (const k in D.pulso) if (k < viejo && D.pulso[k].length > 60) { const p = D.pulso[k]; D.pulso[k] = p.filter((_, i) => i % 6 === 0); } // aligera lo antiguo
      for (const n of r.noches) { D.corte ||= {}; if (r.corte?.[n.dia]) D.corte[n.dia] = r.corte[n.dia]; else delete D.corte[n.dia]; }
      if (r.bat !== null) D.bat = r.bat; D.carga = r.carga; D.ult = Date.now(); return D;
    },
    noches: (D) => Object.keys(D.noches).sort().reverse().map((k) => { const n = haz(k, D.noches[k], D.pulso[k], D.pulso[clave(new Date(deClave(k).getTime() - 432e5))]), o = (D.oxi?.[k] || []).filter((v, h) => v && h * 60 >= n.cama - 60 && h * 60 < n.sube); n.oxi = o.length > 1 ? Math.round(media(o, (v) => v)) : 0;
      const ay = clave(new Date(deClave(k).getTime() - 432e5)), de = (c) => [...(D[c]?.[ay] || []).map(([t, v]) => [t - 1440, v]), ...(D[c]?.[k] || [])].filter(([t]) => t >= n.cama + 30 && t <= n.sube).map((x) => x[1]).sort((a, b) => a - b), med = (a) => (a.length ? (a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2 : 0);
      const p = de('pulso'), v = de('vari'), g = de('temp'), z = de('resp'); n.resp = z.length > 3 ? +med(z).toFixed(1) : 0; n.repo = p.length > 5 ? Math.round(media(p.slice(0, Math.max(3, Math.round(p.length * .15))), (x) => x)) : n.bajo; n.vari = v.length > 2 ? Math.round(med(v)) : 0; n.temp = g.length > 3 ? +med(g).toFixed(2) : 0; const la = (a, b) => (D.pulso[k] || []).filter(([t]) => t >= n.sube + a && t <= n.sube + b).map((x) => x[1]), s0 = la(-20, 0), s1 = la(2, 17); n.salto = s0.length && s1.length ? Math.round(media(s1, (x) => x) - media(s0, (x) => x)) : null; /* cuánto corre el corazón al ponerse en pie */ n.efi = Math.round(n.dur / (n.sube - n.cama) * 100); return n; }),
  };
})();

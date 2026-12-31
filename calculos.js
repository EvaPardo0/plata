// Sueño y estrés, calculados aquí con lo que mide el RingConn (él no los da hechos). Son estimaciones: comparan a cada una consigo misma.
// Cada tramo dura 2,5 min: { t (s, centro), hr, hrv, fia (0-10), resp, met, mov: [5 magnitudes de 30 s] }; 0 es «sin dato».
const Calculos = (() => {
  const TR = 150, mediana = (a) => { const o = [...a].sort((x, y) => x - y); return o.length ? (o[(o.length - 1) >> 1] + o[o.length >> 1]) / 2 : 0; }, media = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0), pct = (a, p) => { const o = [...a].sort((x, y) => x - y); return o.length ? o[Math.min(o.length - 1, Math.floor(o.length * p))] : 0; }, desv = (a) => { const m = media(a); return Math.sqrt(media(a.map((x) => (x - m) ** 2))); };
  // Cuánto se mueve la mano: en sueño, casi todas las medias mitades de minuto están a cero; despierta y quieta, casi ninguna
  const inquieta = (e) => e.mov.filter((x) => x > 20).length + Math.min(3, e.mov.reduce((a, x) => a + x, 0) / 1500) + (e.met >= 1.4 ? 3 : 0);
  const ventana = (a, i, n, f) => { const r = []; for (let k = Math.max(0, i - n); k <= Math.min(a.length - 1, i + n); k++) if (Math.abs(a[k].t - a[i].t) <= (n + .5) * TR) { const v = f(a[k]); if (v) r.push(v); } return r; };

  function sueno(E) { // -> [{ ini, fin, seg: [[fase, de, a]], dormida (s), corte }]
    const P = E.filter((e) => e.hr); if (P.length < 24) return [];
    const q = P.map(inquieta), PESO = [1, 2, 3, 4, 6, 4, 3, 2, 1], suave = P.map((e, i) => { let s = 0, w = 0; for (let k = -4; k <= 4; k++) { const j = i + k; if (P[j] && Math.abs(P[j].t - e.t) <= 4.5 * TR) { s += q[j] * PESO[k + 4]; w += PESO[k + 4]; } } return s / w; });
    // Pulso de estar despierta alrededor de esa hora, para no confundir el sofá con la cama
    const base = {}; const baseDe = (t) => { const h = Math.floor(t / 3600); if (base[h] === undefined) { const d = P.filter((e, i) => suave[i] > 2 && Math.abs(e.t - t) < 43200); base[h] = d.length > 40 ? mediana(d.map((e) => e.hr)) : 0; } return base[h]; };
    const duerme = P.map((e, i) => { const b = baseDe(e.t), h = mediana(ventana(P, i, 3, (x) => x.hr)); return suave[i] < 1.7 && (!b || h <= b - 3 || suave[i] < .7 && h <= b); });
    // Ratos seguidos; se unen si entre medias hay menos de 45 min. Un hueco sin datos de más de 30 min corta.
    const R = []; let a = -1; for (let i = 0; i <= P.length; i++) { const hueco = i && i < P.length && P[i].t - P[i - 1].t > 1800; if (a >= 0 && (i === P.length || !duerme[i] || hueco)) { R.push({ a, b: i - 1, hueco: hueco || i === P.length }); a = -1; } if (i < P.length && a < 0 && duerme[i]) a = i; }
    const largos = R.filter((r) => P[r.b].t - P[r.a].t >= 600), G = []; for (const r of largos) { const u = G.at(-1); if (u && !u.hueco && P[r.a].t - P[u.b].t < 2700) { u.b = r.b; u.hueco = r.hueco; } else G.push({ ...r }); }
    return G.map((r) => {
      const n = P.slice(r.a, r.b + 1), ini = n[0].t - TR / 2, fin = n.at(-1).t + TR / 2, h = new Date(ini * 1000).getHours(), F = fases(n, q.slice(r.a, r.b + 1), suave.slice(r.a, r.b + 1)), seg = []; n.forEach((e, i) => { const u = seg.at(-1), de = i ? (e.t + n[i - 1].t) / 2 : ini, x = i < n.length - 1 ? (e.t + n[i + 1].t) / 2 : fin; if (u && u[0] === F[i]) u[2] = x; else seg.push([F[i], de, x]); });
      while (seg.length && !seg[0][0]) seg.shift(); while (seg.length && !seg.at(-1)[0]) seg.pop(); if (!seg.length) return null; const dormida = seg.reduce((s, x) => s + (x[0] ? x[2] - x[1] : 0), 0);
      // ¿Se acabó la noche, o el anillo dejó de grabar? Si no hay ni un tramo después, y aún era de noche, es lo segundo
      const sig = E.find((e) => e.t > seg.at(-1)[2] + TR), hf = new Date(seg.at(-1)[2] * 1000).getHours(), corte = !!r.hueco && !!sig && sig.t - seg.at(-1)[2] > 2700 && hf < 8;
      return { ini: seg[0][1], fin: seg.at(-1)[2], seg, dormida, corte, vale: dormida >= 10800 || (dormida >= 3600 && (h >= 20 || h < 6)) };
    }).filter((x) => x?.vale);
  }
  function fases(n, q, suave) { // 0 despierta, 1 ligero, 2 REM, 3 profundo
    const L = n.length, hr = n.map((_, i) => media(ventana(n, i, 2, (x) => x.hr))), mh = mediana(hr), sh = Math.max(1.5, desv(hr)), tr = n.map((_, i) => media(ventana(n, i, 18, (x) => x.hr)));
    const vh = n.map((_, i) => desv(ventana(n, i, 3, (x) => x.hr))), vr = n.map((_, i) => { const v = ventana(n, i, 3, (x) => x.resp); return v.length > 2 ? desv(v) : 0; }), z = (a) => { const m = mediana(a), s = Math.max(.15, 1.4826 * mediana(a.map((x) => Math.abs(x - m)))); return a.map((x) => Math.max(-2.5, Math.min(2.5, (x - m) / s))); }, zv = z(vh), zr = z(vr), t0 = n[0].t, T = n.at(-1).t - t0 || 1;
    const des = suave.map((s, i) => s >= 2.4 || q[i] >= 5.5), pro = n.map((e, i) => { const p = (e.t - t0) / T; return -.7 * zv[i] - .45 * (hr[i] - mh) / sh - .35 * zr[i] - .5 * Math.min(3, q[i]) + (.9 - 1.7 * p); }), rem = n.map((e, i) => { const m = (e.t - t0) / 60, p = (e.t - t0) / T; return .7 * zv[i] + .6 * (hr[i] - tr[i]) / sh + .35 * zr[i] - .45 * Math.min(3, q[i]) + (m < 60 ? -3 : -.4 + 1.3 * p); });
    // Umbrales propios de la noche, con los márgenes de lo que duerme una persona adulta
    const li = (a, abs, min, max) => { const o = a.filter((_, i) => !des[i]).sort((x, y) => y - x); return Math.min(o[Math.floor(o.length * min)] ?? 9, Math.max(abs, o[Math.floor(o.length * max)] ?? 9)); }, up = li(pro, .9, .08, .24), ur = li(rem, .85, .1, .27);
    let F = n.map((_, i) => (des[i] ? 0 : pro[i] > up && pro[i] - up >= rem[i] - ur ? 3 : rem[i] > ur ? 2 : 1));
    F = F.map((f, i) => { if (!f) return 0; const c = [0, 0, 0, 0]; for (let k = -2; k <= 2; k++) if (F[i + k]) c[F[i + k]] += k ? 1 : 1.5; return c[3] >= c[2] && c[3] >= c[1] ? 3 : c[2] >= c[1] ? 2 : 1; }); // nada de fases de un solo tramo
    for (let i = 0; i < L;) { let j = i; while (j < L && F[j] === F[i]) j++; if (j - i < 2 && i && j < L) for (let k = i; k < j; k++) F[k] = F[i - 1]; i = j; } return F;
  }

  // ---- Estrés, de 1 a 100. Pulso más alto y variabilidad más baja que lo suyo estando despierta y quieta ----
  const calma = (e) => e.hr && e.fia > 3 && e.met < 1.5;
  function propio(E, ns) { const d = E.filter((e) => calma(e) && !ns.some((n) => e.t >= n.ini && e.t <= n.fin)), h = d.map((e) => e.hr), v = d.filter((e) => e.hrv && e.fia > 5).map((e) => Math.log(e.hrv)), s = (a, def, min, max) => { if (a.length < 60) return def; const m = mediana(a); return Math.max(min, Math.min(max, 1.4826 * mediana(a.map((x) => Math.abs(x - m))))); }; return h.length < 12 ? null : { h: mediana(h), sh: s(h, 8, 5, 14), v: v.length > 8 ? mediana(v) : 0, sv: s(v, .35, .22, .55) }; }
  const nota = (b, hr, lv) => { const zh = (hr - b.h) / b.sh, x = lv && b.v ? .65 * zh + .65 * (b.v - lv) / b.sv : 1.1 * zh; return Math.max(1, Math.min(100, Math.round(100 / (1 + Math.exp(.7 - .95 * x))))); };
  function estres(E, ns = []) { // -> [[segundo de inicio, valor]] cada media hora. El ejercicio no cuenta como estrés
    const b = propio(E, ns), r = []; if (!b) return r; const M = new Map(); for (const e of E) { const k = Math.floor(e.t / 1800); (M.get(k) || M.set(k, []).get(k)).push(e); }
    for (const [k, v] of [...M].sort((x, y) => x[0] - y[0])) { const c = v.filter(calma); if (c.length < 3 || c.length < v.length * .4) continue; const l = c.filter((e) => e.hrv && e.fia > 5).map((e) => Math.log(e.hrv)); r.push([k * 1800, nota(b, mediana(c.map((e) => e.hr)), l.length > 1 ? mediana(l) : 0)]); } return r;
  }
  function ahora(E, hr, t) { const b = propio(E, sueno(E)); if (!b) return 0; const l = E.filter((e) => e.t > t - 2700 && e.t <= t && calma(e) && e.hrv && e.fia > 5).map((e) => Math.log(e.hrv)); return nota(b, hr, l.length > 1 ? mediana(l) : 0); }
  return { mediana, sueno, estres, ahora, inquieta };
})();
globalThis.Calculos = Calculos;
if (typeof module !== 'undefined') module.exports = Calculos;

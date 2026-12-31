// Lectura directa del RingConn (Gen 2 y Gen 2 Air), sin su app ni su nube.
// Hechos del protocolo documentados por la comunidad: saassteve/openring-gen2, Arkabas/RingConn-Gen-2-Android y zazaulola/ringlink (MIT, ver LICENCIAS.txt).
const RingConn = (() => {
  const S = '8327ad99-2d87-4a22-a8ce-6dd7971c0437', W = '8327ad98-2d87-4a22-a8ce-6dd7971c0437', N = '8327ad97-2d87-4a22-a8ce-6dd7971c0437', DIS = '0000180a-0000-1000-8000-00805f9b34fb', SYS = '00002a23-0000-1000-8000-00805f9b34fb', FW = '00002a26-0000-1000-8000-00805f9b34fb';
  // El reloj del anillo cuenta segundos desde aquí, y se pone en hora con cada «02 00». Hay dos orígenes en circulación, a 4 h justas:
  // cada app escribe el suyo y el anillo lo adopta. Se usa el de la app oficial para que, si algún día se abre, la línea del tiempo no salte.
  const ORIGEN = 1577808000;
  const espera = (ms) => new Promise((r) => setTimeout(r, ms)), u16 = (p, i) => (p[i] << 8) | p[i + 1], u32 = (p, i) => ((p[i] << 24) | (p[i + 1] << 16) | (p[i + 2] << 8) | p[i + 3]) >>> 0, s16 = (p, i) => (u16(p, i) << 16) >> 16, ahora = () => Math.floor(Date.now() / 1000);
  const es = (n) => /^ringconn/i.test(n || '');

  // ---- Saludo: SM3 (GB/T 32905) ----
  function sm3(m) {
    const rl = (x, n) => ((x << (n & 31)) | (x >>> (32 - (n & 31)))) >>> 0, P0 = (x) => x ^ rl(x, 9) ^ rl(x, 17), P1 = (x) => x ^ rl(x, 15) ^ rl(x, 23), L = Math.ceil((m.length + 9) / 64) * 64, b = new Uint8Array(L), dv = new DataView(b.buffer);
    b.set(m); b[m.length] = 0x80; dv.setUint32(L - 4, m.length * 8); const V = [0x7380166f, 0x4914b2b9, 0x172442d7, 0xda8a0600, 0xa96f30bc, 0x163138aa, 0xe38dee4d, 0xb0fb0e4e];
    for (let o = 0; o < L; o += 64) {
      const w = []; for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4); for (let i = 16; i < 68; i++) w[i] = (P1(w[i - 16] ^ w[i - 9] ^ rl(w[i - 3], 15)) ^ rl(w[i - 13], 7) ^ w[i - 6]) >>> 0;
      let [A, B, C, D, E, F, G, H] = V;
      for (let j = 0; j < 64; j++) {
        const s1 = rl((rl(A, 12) + E + rl(j < 16 ? 0x79cc4519 : 0x7a879d8a, j)) >>> 0, 7), s2 = s1 ^ rl(A, 12), t1 = ((j < 16 ? A ^ B ^ C : (A & B) | (A & C) | (B & C)) + D + s2 + (w[j] ^ w[j + 4])) >>> 0, t2 = ((j < 16 ? E ^ F ^ G : (E & F) | (~E & G)) + H + s1 + w[j]) >>> 0;
        D = C; C = rl(B, 9); B = A; A = t1; H = G; G = rl(F, 19); F = E; E = P0(t2) >>> 0;
      }
      [A, B, C, D, E, F, G, H].forEach((x, i) => { V[i] = (V[i] ^ x) >>> 0; });
    }
    const r = new Uint8Array(32), q = new DataView(r.buffer); V.forEach((x, i) => q.setUint32(i * 4, x)); return r;
  }
  const responde = (reto, mac) => Uint8Array.from([1, 1, ...sm3(Uint8Array.of(mac[3] ^ mac[4] ^ mac[5], reto)).slice(29), 0]);
  const macDe = (t) => { const p = String(t || '').split(':'); return p.length === 6 && p.every((x) => /^[0-9a-f]{2}$/i.test(x)) ? p.map((x) => parseInt(x, 16)) : null; };
  function macSys(b) { // el dato «System ID» trae la dirección tal cual, o con FF FE en medio, del derecho o del revés
    if (!b) return null; const a = [...b], f = (x) => (x.length === 8 && x[3] === 0xff && x[4] === 0xfe ? [...x.slice(0, 3), ...x.slice(5)] : null); return f(a) || f([...a].reverse()) || (a.length === 6 ? a : null);
  }
  function macs(id, sys, nombre) { // primero la que acaba como el nombre: «RingConn Gen2 Air-03AD»
    const s = (/-([0-9a-f]{4})$/i.exec(nombre || '') || [])[1]?.toUpperCase(), fin = (m) => m.slice(4).map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase(), v = [macDe(id), macSys(sys)].filter(Boolean);
    return v.sort((a, b) => (fin(b) === s) - (fin(a) === s)).filter((m, i) => v.findIndex((x) => x.join() === m.join()) === i);
  }

  // ---- Tramas. El anillo a veces junta varias en un mismo aviso ----
  const FIJA = { 0x82: 4, 0x86: 3, 0x87: 20, 0x10: 20, 0x11: 5, 0xa2: 3, 0xa3: 3, 0xa4: 3, 0xa9: 10, 0x12: 135, 0x13: 160 }, REG = { 0x4c: 23, 0x47: 47, 0x4d: 11 };
  const xorOk = (b, i, n) => { let x = 0; for (let k = i; k < i + n - 1; k++) x ^= b[k]; return x === b[i + n - 1]; };
  function largo(b, i) { // cuánto mide la trama que empieza en i; 0 si aún falta un trozo, -1 si no se entiende
    const q = b.length - i, o = b[i]; if (o === 0x50) return q < 4 ? 0 : q < 4 + b[i + 3] ? 0 : 4 + b[i + 3]; // la única sin comprobación al final
    if (REG[o]) { for (let n = Math.floor((q - 4) / REG[o]); n > 0; n--) { const l = 4 + n * REG[o]; if (xorOk(b, i, l) && (l === q || largo(b, i + l) >= 0)) return l; } return q < 243 ? 0 : -1; }
    const l = o === 0x81 ? (q < 2 ? 0 : b[i + 1] ? 38 : 4) : o === 0x15 ? (q < 2 ? 0 : b[i + 1] ? q : 6) : o === 0x85 ? (q > 2 && xorOk(b, i, 3) ? 3 : 4) : FIJA[o];
    if (!l) return q > 2 && xorOk(b, i, q) ? q : -1; if (q < l) return 0; return xorOk(b, i, l) ? l : -1;
  }
  function trocea(b) { const t = []; let i = 0; while (i < b.length) { const l = largo(b, i); if (l < 0) return { t, mal: b.slice(i), resto: null }; if (!l) return { t, resto: b.slice(i) }; t.push(b.slice(i, i + l)); i += l; } return { t, resto: null }; }

  // ---- Registros ----
  // 0x4c: un tramo de dos minutos y medio, fechado al final
  function epoca(r) {
    const mg = [r[15] << 4 | r[16] >> 4, (r[16] & 15) << 8 | r[17], r[18] << 4 | r[19] >> 4, (r[19] & 15) << 8 | r[20], r[21] << 4 | r[22] >> 4], act = r[8] >= 0x11 && r[8] <= 0x13;
    return { c: u32(r, 0), hr: r[4] >= 30 && r[4] <= 220 && r[6] ? r[4] : 0, hrv: r[5] >= 5 && r[5] <= 250 ? r[5] : 0, fia: r[6], resp: r[7] >= 48 && r[7] <= 240 ? r[7] / 8 : 0, oxi: !act && r[8] >= 70 && r[8] <= 100 ? r[8] : 0, met: r[9] / 10, mov: mg, info: r[22] & 15 };
  }
  // 0x47: un cuarto de hora, fechado al final. Pasos y quince parejas de temperatura (fuera, dentro) a 0,05 grados
  function cuarto(r) {
    const bits = []; for (let i = 9; i < 47; i++) for (let k = 7; k >= 0; k--) bits.push(r[i] >> k & 1); const n = (i) => bits.slice(i, i + 10).reduce((a, x) => a * 2 + x, 0) / 20, d = Array.from({ length: 15 }, (_, i) => n(4 + i * 20 + 10)).filter((v) => v >= 20 && v <= 43).sort((a, b) => a - b), p = u16(r, 6);
    return { c: u32(r, 0), pasos: r[4] === 2 && p < 4000 ? p : null, temp: d.length > 7 ? +d[d.length >> 1].toFixed(2) : 0 };
  }
  const registros = (p) => { const n = REG[p[0]], r = []; for (let i = 3; i + n < p.length; i += n) r.push(p.slice(i, i + n)); return r; };
  const estado = (p) => ({ bat: Math.min(100, p[1]), modo: p[2], carga: p[2] === 4 || p[17] !== 0xff, pasos: u16(p, 4), temp: Math.max(s16(p, 6), s16(p, 8)) / 10, mv: u16(p, 14) });

  // ---- Archivo en el móvil: lo que manda el anillo, tal cual, un cajón por día. Se guarda ANTES de confirmar, porque al confirmar el anillo lo olvida ----
  const clave = (s) => { const d = new Date(s * 1000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, CAJ = 'plata-rc-', DIAS = 14;
  const a64 = (b) => { let s = ''; for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096)); return btoa(s); }, de64 = (t) => { try { return Uint8Array.from(atob(t || ''), (c) => c.charCodeAt(0)); } catch { return new Uint8Array(0); } };
  const cajones = () => Object.keys(localStorage).filter((k) => /^plata-rc-\d{4}-\d\d-\d\d$/.test(k)).sort();
  function abreCajon(k) { let x = {}; try { x = JSON.parse(localStorage[CAJ + k] || '{}') || {}; } catch { /* dañado: se empieza otro */ } const m = (t, n) => { const b = de64(t), r = new Map(); for (let i = 0; i + n <= b.length; i += n) r.set(u32(b, i), b.slice(i, i + n)); return r; }; return { e: m(x.e, 23), q: m(x.q, 47), v: x.v || {} }; }
  function cierraCajon(k, x) { const j = (m, n) => { const b = new Uint8Array(m.size * n); [...m.keys()].sort((a, c) => a - c).forEach((c, i) => b.set(m.get(c), i * n)); return a64(b); }; localStorage[CAJ + k] = JSON.stringify({ e: j(x.e, 23), q: j(x.q, 47), v: x.v }); } // si no cabe, lanza
  function guarda(tipo, rs) { // devuelve cuántos eran nuevos
    const por = {}; let n = 0; for (const r of rs) (por[clave(u32(r, 0) + ORIGEN)] ||= []).push(r);
    for (const k in por) { const x = abreCajon(k), m = tipo === 0x4c ? x.e : x.q; por[k].forEach((r) => { const c = u32(r, 0); if (!m.has(c)) n++; m.set(c, r); }); cierraCajon(k, x); }
    return n;
  }
  function limpia(hoy = clave(ahora())) { const tope = clave(new Date(hoy + 'T12:00').getTime() / 1000 - DIAS * 86400); cajones().forEach((k) => { const d = k.slice(CAJ.length); if (d < tope) localStorage.removeItem(k); }); }
  // La primera vez, el reloj del anillo puede venir de otra app con el otro origen: sus datos saldrían del futuro. Se corrigen por horas enteras.
  function enHora(cs, t = ahora()) {
    const max = Math.max(0, ...cs) + ORIGEN, h = Math.round((max - t) / 3600); if (!cs.length || max < t + 600 || h < 1) return 0; const s = new Set(cs), sobra = [[], []];
    for (const c of cajones()) { const k = c.slice(CAJ.length), x = abreCajon(k); let toca = 0; [x.e, x.q].forEach((m, i) => { for (const [q, r] of [...m]) if (s.has(q)) { m.delete(q); toca = 1; const z = r.slice(); new DataView(z.buffer).setUint32(0, q - h * 3600); sobra[i].push(z); } }); if (toca) cierraCajon(k, x); }
    guarda(0x4c, sobra[0]); guarda(0x47, sobra[1]); return h;
  }

  // ---- Pasos al momento: el anillo cuenta desde el último cuarto de hora y vuelve a cero. Tarda hasta dos minutos en darse cuenta ----
  let ulp = null;
  function anotaPasos(n, t = ahora()) {
    let q = Math.floor(t / 900); const s = t % 900; if (n > 4000) return false; if (s < 125 && n && ((ulp?.q === q - 1 && n >= ulp.n && ulp.n) || n > s * 2.6 + 12)) q--; // aún es la cuenta del cuarto anterior
    const sube = !ulp || ulp.q !== q || ulp.n !== n; ulp = { q, n }; if (!sube || !n) return false;
    const k = clave(q * 900), i = tramo(q * 900), x = abreCajon(k); if ((x.v[i] || 0) >= n) return false; x.v[i] = n; try { cierraCajon(k, x); } catch { /* sin sitio */ } return true;
  }
  const tramo = (s) => { const d = new Date(s * 1000); return d.getHours() * 4 + Math.floor(d.getMinutes() / 15); }, minuto = (s) => { const d = new Date(s * 1000); return d.getHours() * 60 + d.getMinutes(); };

  // ---- De lo guardado, a los datos de Plata ----
  function deriva(dias, desde = '', solo = false) { // solo: nada más que los pasos de hoy
    const r = { noches: [], pasos: {}, pulso: {}, mov: {}, estres: {}, oxi: {}, vari: {}, temp: {}, resp: {}, corte: {}, bat: null, fallos: [] }, t = ahora(), hoy = clave(t), ks = cajones().map((k) => k.slice(CAJ.length)).filter((k) => k >= desde && k <= hoy), ini = clave(new Date(hoy + 'T12:00').getTime() / 1000 - (dias - 1) * 86400), E = [], Q = [], V = {};
    for (const k of solo ? ks.filter((q) => q === hoy) : ks) { const x = abreCajon(k); if (!solo) for (const b of x.e.values()) { const e = epoca(b); e.t = e.c + ORIGEN - 75; if (e.t <= t) E.push(e); } for (const b of x.q.values()) { const q = cuarto(b); q.t = q.c + ORIGEN - 450; if (q.t <= t) Q.push(q); } V[k] = x.v; }
    const P = {}; Q.forEach((q) => { const k = clave(q.t), i = tramo(q.t); if (q.pasos) (P[k] ||= {})[i] = Math.max(P[k][i] || 0, q.pasos); }); for (const k in V) for (const i in V[k]) (P[k] ||= {})[i] = Math.max(P[k][i] || 0, V[k][i]);
    for (const k in P) if (k >= ini) { const h = Array(24).fill(0); r.mov[k] = Object.keys(P[k]).map(Number).sort((a, b) => a - b).map((i) => { h[i >> 2] += P[k][i]; return [i, P[k][i], 0, 0]; }); r.pasos[k] = h; }
    if (solo) return r; E.sort((a, b) => a.t - b.t); const ox = {}, va = {}, re = {}, mete = (o, k, t, v) => ((o[k] ||= new Map()).get(t) || o[k].set(t, []).get(t)).push(v), med = Calculos.mediana;
    for (const e of E) { const k = clave(e.t), m = minuto(e.t); if (k < ini) continue; if (e.hr && e.fia > 1) (r.pulso[k] ||= []).push([m, e.hr]); if (e.oxi) mete(ox, k, m / 60 | 0, e.oxi); if (e.hrv && e.fia > 5 && e.met < 1.4) mete(va, k, Math.floor(m / 10) * 10, e.hrv); if (e.resp && e.fia > 5 && e.met < 1.4) mete(re, k, Math.floor(m / 15) * 15, e.resp); }
    for (const k in ox) r.oxi[k] = Array.from({ length: 24 }, (_, h) => (ox[k].has(h) ? Math.round(ox[k].get(h).reduce((a, x) => a + x, 0) / ox[k].get(h).length) : 0));
    const lista = (o, d, s) => { for (const k in o) d[k] = [...o[k]].sort((a, b) => a[0] - b[0]).map(([t, v]) => [t, +med(v).toFixed(s)]); }; lista(va, r.vari, 0); lista(re, r.resp, 1);
    Q.forEach((q) => { const k = clave(q.t); if (k >= ini && q.temp >= 28) (r.temp[k] ||= []).push([minuto(q.t), q.temp]); }); for (const k in r.temp) r.temp[k].sort((a, b) => a[0] - b[0]);
    const ns = Calculos.sueno(E); for (const n of ns) { const k = clave(n.fin); if (k <= desde || k < ini) continue; const cero = new Date(k + 'T00:00').getTime() / 1000, x = { dia: k, seg: n.seg.map(([f, a, b]) => { const i = Math.round((a - cero) / 60); return [f, i, Math.round((b - cero) / 60) - i]; }).filter((s) => s[2] > 0), dur: Math.round(n.dormida / 60) }, y = r.noches.find((q) => q.dia === k); if (!y || y.dur < x.dur) { if (y) r.noches.splice(r.noches.indexOf(y), 1); r.noches.push(x); if (n.corte) r.corte[k] = Math.round((n.fin - cero) / 60); else delete r.corte[k]; } }
    for (const [s, v] of Calculos.estres(E, ns)) { const k = clave(s); if (k >= ini) (r.estres[k] ||= []).push([minuto(s), v]); }
    return r;
  }

  // ---- Conversación con el anillo ya conectado ----
  function crea({ g, disp, manda, apunta, hex, tope, conectado, cambio }) {
    let w = null, listo = false, cola = Promise.resolve(), resto = null, tResto = 0, est = null, ultVacia = 0, vivo = null, lat = 0, sueltoYa = false, ultPulso = null, muerto = false, encendido = false, ackLog = 0, MS = [], mi = 0; const oye = new Set();
    const di = (...b) => manda(w, Uint8Array.from(b)), aCola = (f) => (cola = cola.catch(() => {}).then(f));
    const aguarda = (vale, ms) => new Promise((ok) => { const fin = (x) => { clearTimeout(t); oye.delete(h); ok(x); }, h = (p) => { if (!p) fin(null); else if (vale(p)) fin(p); }, t = setTimeout(() => fin(null), ms); oye.add(h); });
    function llega(b) {
      let x = null; if (resto && Date.now() - tResto < 1500) { const j = new Uint8Array(resto.length + b.length); j.set(resto); j.set(b, resto.length); x = trocea(j); if (x.mal && !x.t.length) x = null; } x ||= trocea(b); resto = x.resto; tResto = Date.now(); if (x.mal) apunta('? ' + hex(x.mal.slice(0, 24)));
      x.t.forEach(trama);
    }
    function trama(p) {
      if (muerto) return; const o = p[0];
      if (o === 0x81 && !p[1]) { if (MS.length) manda(w, responde(p[2], MS[mi % MS.length])).catch(() => {}); } else if (o === 0x11) di(0x91, 0, 0).catch(() => {});
      else if (o === 0x10 || o === 0x87) { est = estado(p); const n = anotaPasos(est.pasos); cambio()?.({ bat: est.bat, carga: est.carga, ...(n ? { hoy: deriva(1, '', true) } : {}) }); } else if (o === 0x50 && Date.now() - ackLog > 4000) { ackLog = Date.now(); di(0xd0, 0, 0).catch(() => {}); }
      [...oye].forEach((h) => h(p));
    }
    async function abre() {
      const s = await g.getPrimaryService(S), cw = await s.getCharacteristic(W), cn = await s.getCharacteristic(N); w = { writeValue: (p) => (cw.writeValueWithResponse || cw.writeValue).call(cw, p) };
      if (disp.vincula) { try { await tope(disp.vincula(), 70000, 'No me has dado permiso para vincularme'); } catch (e) { apunta('! vincular: ' + (e?.message || e)); throw new Error('El móvil no se ha vinculado con el anillo. Cuando te lo pregunte, acepta'); } }
      let sys = null, fw = ''; try { const d = await g.getPrimaryService(DIS), lee = async (u) => { const v = await tope((await d.getCharacteristic(u)).readValue(), 4000, 'sin respuesta'); return new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)); }; try { sys = await lee(SYS); } catch { /* no lo enseña */ } try { fw = String.fromCharCode(...await lee(FW)).replace(/[^\w.]/g, ''); } catch { /* nada */ } } catch { /* sin ficha */ }
      MS = macs(disp.id, sys, disp.name); apunta('ficha ' + (fw || '?') + ', direcciones ' + MS.length); if (!MS.length) throw new Error('No consigo ver la dirección del anillo');
      cn.addEventListener('characteristicvaluechanged', (e) => { const v = e.target.value, b = new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)); apunta('< ' + b.length + ' ' + hex(b.slice(0, 30))); llega(b); }); await cn.startNotifications();
      for (let i = 0; i < 4 && !listo; i++) { mi = i; const ok = aguarda((p) => p[0] === 0x81 && p[1] === 1 && !p[2], 4000); await di(1, 0, 0); if (await ok) listo = true; if (!conectado()) throw new Error('Se ha cortado la conexión'); }
      if (!listo) throw new Error('El anillo no me contesta. En los ajustes de Bluetooth del móvil, olvida el RingConn y vuelve a conectarlo desde aquí');
      await di(6, 0, 0); await espera(150); // si una medida se quedó encendida, el anillo no graba nada: se apaga siempre al llegar
    }
    async function pideEstado() { const q = aguarda((p) => p[0] === 0x87 || p[0] === 0x10, 3000); await di(7, 0, 0); await q; return est; }
    // Vacía lo que tenga pendiente. Cada página: guardar, y solo entonces confirmar.
    async function vacia(avisa = () => {}) {
      let total = 0, nuevos = 0; const cs = [], primera = !localStorage['plata-rc-hora'];
      for (const canal of [0, 3]) {
        const cur = () => { const c = ahora() - ORIGEN; return [2, 0, c >>> 24 & 255, c >>> 16 & 255, c >>> 8 & 255, c & 255, canal, 1, 0]; }, faltan = {}; let paginas = 0, fin = false, fallo = null, ult = Date.now(), toques = 0, trabajo = Promise.resolve();
        const h = (p) => {
          if (!p) { fin = true; return; } if (p[0] === 0x50 && paginas) { fin = true; return; } if (!REG[p[0]] || fallo) return; ult = Date.now();
          const rs = registros(p), sano = rs.filter((r) => { const t = u32(r, 0) + ORIGEN; return t > 1735689600 && t < ahora() + 86400; });
          try { if (p[0] !== 0x4d) nuevos += guarda(p[0], sano); } catch { fallo = new Error('No queda sitio en el móvil para guardar tu historial'); return; }
          sano.forEach((r) => cs.push(u32(r, 0))); total += rs.length; paginas++; faltan[p[0]] = u16(p, 1); avisa('leo', total); trabajo = trabajo.then(() => di(p[0] | 0x80, 0, 0)).then(() => { ult = Date.now(); }).catch(() => {});
        };
        oye.add(h);
        try {
          const ack = aguarda((p) => p[0] === 0x82, 4000); await di(...cur()); const a = await ack; if (a && a[1] === 0xff) continue; ult = Date.now();
          while (!fin && !fallo) {
            await espera(120); if (!conectado()) throw new Error('Se ha cortado la conexión'); const q = Date.now() - ult, vacio = paginas && Object.values(faltan).every((x) => !x);
            if (vacio ? q > 1500 : q > (paginas ? 4000 : 1200)) { if (vacio || toques >= (paginas ? 3 : 2)) break; toques++; ult = Date.now(); if (paginas || toques > 1) await di(...cur()); else await di(7, 0, 0); }
          }
          await trabajo; if (fallo) throw fallo;
        } finally { oye.delete(h); }
      }
      if (primera && cs.length) { const x = enHora(cs); if (x) apunta('reloj del anillo adelantado ' + x + ' h: corregido'); } localStorage['plata-rc-hora'] = '1';
      ultVacia = Date.now(); limpia(); const x = abreCajon(clave(ahora())), cmp = [...x.q.values()].map(cuarto).map((q) => [tramo(q.c + ORIGEN - 450), q.pasos]).filter(([i, n]) => n || x.v[i]).slice(-6).map(([i, n]) => `${i}:${n ?? '?'}/${x.v[i] || 0}`).join(' '); if (cmp) apunta('pasos por cuarto, historial/directo: ' + cmp); apunta(`historial: ${total} registros, ${nuevos} nuevos`); return nuevos;
    }
    async function sincroniza(avisa = () => {}, dias = 7, desde = '') {
      await para(); return aCola(async () => {
        const f = [], prueba = async (n, q) => { try { await q(); } catch (e) { if (!conectado() || /sitio/.test(e.message)) throw e; apunta(`! ${n}: ` + e.message); f.push(n); } };
        await prueba('batería', async () => { await pideEstado(); if (!est) throw new Error('sin respuesta'); avisa('bat', est.bat, est.carga); }); await prueba('historial', () => vacia(avisa)); const r = deriva(dias, desde), n = (o) => Object.keys(o).length;
        if (r.noches.length) avisa('noches', r.noches.length); const p = Object.values(r.pulso).reduce((s, x) => s + x.length, 0); if (p) avisa('pulso', p); for (const k of ['pasos', 'estres', 'vari', 'oxi', 'temp', 'resp']) if (n(r[k])) avisa(k, n(r[k]));
        r.bat = est ? est.bat : null; r.carga = !!est?.carga; r.fallos = f; return r;
      });
    }
    async function repasa(desde = '') { // cada poco, con la app abierta. El historial, solo cuando ya puede haber un tramo nuevo
      return aCola(async () => { await pideEstado(); let n = 0; if (Date.now() - ultVacia > 150000 && !vivo) n = await vacia(); const r = deriva(n ? 2 : 1, desde, !n); r.bat = est ? est.bat : null; r.carga = !!est?.carga; return r; });
    }
    // Medir ahora. Mientras dura, el anillo no graba historial: por eso siempre se apaga al acabar.
    async function enciende(tipo) { await di(0xd0, 0, 0); await espera(200); encendido = true; await di(6, tipo, 0); await espera(200); await di(7, 0, 0); clearInterval(lat); lat = setInterval(() => { if (conectado()) di(0x95, 0, 0).catch(() => {}); }, 2000); }
    async function apaga() { clearInterval(lat); if (!encendido) return; encendido = false; for (let i = 0; i < 3 && conectado(); i++) { const q = aguarda((p) => p[0] === 0x86, 1500); try { await di(6, 0, 0); } catch { /* otra vez */ } if (await q) return; } }
    const lee1 = { 1: (p) => (p[0] === 0x15 && !p[1] && p[2] >= 30 && p[2] <= 220 ? p[2] : 0), 2: (p) => (p[0] === 0x15 && p[1] === 1 && p.length > 14 && p[14] >= 70 && p[14] <= 100 ? p[14] : 0) };
    async function mide(tipo, max = 45000, avisa = () => {}) { // 1 pulso, 3 oxígeno, 8 estrés: los mismos números que el otro anillo
      await para();
      if (tipo === 8) { if (!ultPulso || Date.now() - ultPulso.t > 180000) await mide(1, max); if (!ultPulso || Date.now() - ultPulso.t > 180000) return 0; const v = await aCola(async () => { if (Date.now() - ultVacia > 150000) await vacia(); return Calculos.ahora(todas(), ultPulso.v, ahora()); }); if (v) avisa(v); return v; }
      return aCola(() => new Promise((ok, mal) => {
        const L = [], t = setTimeout(() => fin(), tipo === 3 ? Math.max(max, 60000) : max), m = tipo === 3 ? 2 : 1; let ya = false; sueltoYa = false;
        const fin = async (e) => { if (ya) return; ya = true; clearTimeout(t); oye.delete(h); corta = null; await apaga(); if (e && !L.length) return mal(e); const u = L.slice(-6).sort((a, b) => a - b), v = u.length ? u[u.length >> 1] : 0; if (v && m === 1) ultPulso = { v, t: Date.now() }; sueltoYa = !v && !!est && (est.temp < 28 || est.carga); ok(v); };
        const h = (p) => { if (!p) return fin(new Error('Se ha cortado la conexión')); const v = lee1[m](p); if (!v) return; L.push(v); avisa(v); if (L.length >= (m === 1 ? 6 : 4)) fin(); }; corta = () => fin(); oye.add(h); enciende(m).catch(fin);
      }));
    }
    let corta = null; const todas = () => { const E = []; for (const k of cajones()) for (const b of abreCajon(k.slice(CAJ.length)).e.values()) { const e = epoca(b); e.t = e.c + ORIGEN - 75; E.push(e); } return E.sort((a, b) => a.t - b.t); };
    async function enVivo(f) { await para(); return aCola(async () => { const h = (p) => { if (!p) return; const v = lee1[1](p); if (v) { ultPulso = { v, t: Date.now() }; f(v); } }; vivo = { f, h }; oye.add(h); try { await enciende(1); } catch (e) { oye.delete(h); vivo = null; throw e; } }); }
    async function para() { corta?.(); if (vivo) { oye.delete(vivo.h); vivo = null; } await apaga(); }
    function cae() { muerto = true; listo = false; clearInterval(lat); encendido = false; const v = vivo; vivo = null; [...oye].forEach((h) => h(null)); oye.clear(); v?.f(0); }
    return { abre, sincroniza, repasa, mide, enVivo, para, cae, parpadea: async () => { await di(0x24, 1, 0); setTimeout(() => { if (conectado()) di(0x24, 0, 0).catch(() => {}); }, 6000); }, ocupado: () => !!(vivo || corta), sinDedo: () => sueltoYa, listo: () => listo && !muerto, estado: () => est };
  }
  return { S, DIS, ORIGEN, es, crea, _: { sm3, responde, macs, macSys, macDe, trocea, epoca, cuarto, registros, estado, guarda, deriva, anotaPasos, enHora, abreCajon, cajones, limpia, clave, reinicia: () => { ulp = null; } } };
})();
globalThis.RingConn = RingConn;
if (typeof module !== 'undefined') module.exports = RingConn;

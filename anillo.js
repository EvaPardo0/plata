// Lectura del anillo por Bluetooth. Aquí van la conexión y la familia QRing (KSIX Saturn, Colmi R02/R03/R06/R10...); el RingConn habla otro idioma y está en ringconn.js.
// Protocolo documentado por la comunidad: tahnok/colmi_r02_client, wrcrooks/Colmi-Smart-Ring-Tools y smart-ring-dashboard (licencias MIT, ver LICENCIAS.txt).
const Anillo = (() => {
  const S1 = '6e40fff0-b5a3-f393-e0a9-e50e24dcca9e', W1 = '6e400002-b5a3-f393-e0a9-e50e24dcca9e', N1 = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';
  const S2 = 'de5bf728-d711-4e47-af26-65e3012a5dc7', W2 = 'de5bf72a-d711-4e47-af26-65e3012a5dc7', N2 = 'de5bf729-d711-4e47-af26-65e3012a5dc7';
  const NOMBRES = ['RingConn', 'KSIX', 'Saturn', 'SATURN', 'COLMI', 'Colmi', 'R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', 'R08', 'R09', 'R10', 'R11', 'R12', 'RING1', 'BANLVS', 'Yawell', 'YAWELL', 'RING 2', 'Ring 2', 'Hello Ring', 'TR-R02'];
  const RC = globalThis.RingConn; let rc = null; // rc: conversación abierta con un RingConn
  const SERV = [S1, S2, ...(RC ? [RC.S, RC.DIS] : [])];
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const u16 = (p, i) => p[i] | (p[i + 1] << 8), bcd = (n) => ((Math.floor(n / 10) & 15) << 4) | n % 10, dec = (b) => (b >> 4) * 10 + (b & 15);
  const medianoche = (d, menos = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - menos);
  const clave = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  // ---- Paquetes ----
  function paquete(orden, datos = []) { const p = new Uint8Array(16); p[0] = orden; p.set(datos, 1); let s = 0; for (let i = 0; i < 15; i++) s += p[i]; p[15] = s & 255; return p; }
  function crc(d) { let c = 0xffff; for (const b of d) { c ^= b; for (let i = 0; i < 8; i++) c = c & 1 ? (c >>> 1) ^ 0xa001 : c >>> 1; } return c; }
  function grande(tipo, d) { const c = crc(d); return Uint8Array.from([0xbc, tipo, d.length & 255, d.length >> 8, c & 255, c >> 8, ...d]); }

  // ---- Traducción de respuestas (sin Bluetooth, para poder probarlas) ----
  // Pasos: tramos de 15 min -> { 'aaaa-mm-dd': [24 horas] }
  function leePasos(ps) {
    const r = {}; for (const p of ps) { if (p[1] === 0xf0 || p[1] === 0xff) continue; const k = `${2000 + dec(p[1])}-${String(dec(p[2])).padStart(2, '0')}-${String(dec(p[3])).padStart(2, '0')}`; if (p[4] > 95) continue; (r[k] ||= Array(24).fill(0))[p[4] >> 2] += u16(p, 9); }
    return r;
  }
  // Movimiento por tramos de 15 min -> { dia: [[tramo, pasos, metros], ...] }
  function leeMov(ps) {
    const x10 = ps.some((p) => p[1] === 0xf0 && p[3] === 1) ? 10 : 1, r = {}; for (const p of ps) { if (p[1] === 0xf0 || p[1] === 0xff || p[0] & 128 || p[4] > 95) continue; const k = `${2000 + dec(p[1])}-${String(dec(p[2])).padStart(2, '0')}-${String(dec(p[3])).padStart(2, '0')}`, n = u16(p, 9); if (n) (r[k] ||= []).push([p[4], n, u16(p, 11), u16(p, 7) * x10]); }
    return r;
  }
  // Estrés de un día, de 1 a 100 -> [[minuto, valor], ...]. El primer dato del paquete 1 repite el día pedido: no es una medida.
  function leeEstres(ps, tope = 1440) {
    let paso = 30; const m = []; for (const p of ps) { if (p[1] === 0xff || p[0] & 128) return []; if (p[1] === 0) paso = p[3] || 30; else if (p[1] === 1) for (let i = 3; i < 15; i++) m[i - 3] = p[i]; else for (let i = 2; i < 15; i++) m[12 + (p[1] - 2) * 13 + i - 2] = p[i]; }
    const r = []; m.forEach((v, i) => { const t = i * paso; if (v > 0 && v <= 100 && t < tope && t < 1440) r.push([t, v]); }); return r;
  }
  // Oxígeno -> { dia: [24 medias por hora] }. Vienen 48 datos por día, dos por hora.
  function leeOxi(b, ahora = new Date()) {
    const r = {}, fin = Math.min(b.length, 6 + u16(b, 2)); for (let j = 6; j + 49 <= fin; j += 49) { const h = Array.from({ length: 24 }, (_, i) => { const v = [b[j + 1 + i * 2], b[j + 2 + i * 2]].filter((x) => x >= 70 && x <= 100); return v.length ? Math.round(v.reduce((x, y) => x + y, 0) / v.length) : 0; }); if (b[j] < 32 && h.some(Boolean)) r[clave(medianoche(ahora, b[j]))] = h; }
    return r;
  }
  // Variabilidad del pulso (ms) -> [[minuto, ms], ...]. Según el modelo viene en uno o dos bytes por medida: se sabe por el tamaño.
  function leeVar(ps, tope = 1440) {
    if (!ps.length || ps.some((p) => p[1] === 0xff || p[0] & 128) || ps[0][1] !== 0) return []; const paso = ps[0][3] || 30, b = []; ps.slice(1).sort((x, y) => x[1] - y[1]).forEach((p) => b.push(...p.slice(2, 15))); b.shift();
    const n = Math.floor(1440 / paso), dos = b.length >= n * 2, r = []; for (let i = 0; i < n; i++) { const v = dos ? b[i * 2] | (b[i * 2 + 1] << 8) : b[i]; if (v >= 5 && v <= 250 && i * paso < tope) r.push([i * paso, v]); } return r;
  }
  // Temperatura -> { dia: [[minuto, grados], ...] }. Cada mensaje trae uno o varios días de 48 datos.
  function leeTemp(ms, ahora = new Date()) {
    const r = {}; for (const b of ms) { const fin = Math.min(b.length, 6 + u16(b, 2)); for (let j = 6; j + 50 <= fin; j += 50) { const paso = b[j + 1] || 30, v = []; for (let i = 0; i < 48; i++) { const g = b[j + 2 + i] / 10 + 20; if (b[j + 2 + i] && g >= 28 && g <= 42 && i * paso < 1440) v.push([i * paso, +g.toFixed(1)]); } if (b[j] < 32 && v.length) r[clave(medianoche(ahora, b[j]))] = v; } }
    return r;
  }
  // Pulso de un día -> [[minuto, pulsaciones], ...]
  function leePulso(ps, tope = 1440) {
    let paso = 5, m = []; for (const p of ps) { if (p[1] === 0xff) return []; if (p[1] === 0) paso = p[3] || 5; else if (p[1] === 1) for (let i = 6; i < 15; i++) m[i - 6] = p[i]; else for (let i = 2; i < 15; i++) m[9 + (p[1] - 2) * 13 + i - 2] = p[i]; }
    const r = []; m.forEach((v, i) => { const t = i * paso; if (v >= 30 && v <= 220 && t < tope && t < 1440) r.push([t, v]); }); return r;
  }
  // Sueño -> [{ dia, seg: [[fase, minuto, duración], ...] }]; fase 0 despierta, 1 ligero, 2 REM, 3 profundo
  function leeSueno(b, ahora = new Date()) {
    const F = { 2: 1, 3: 3, 4: 2, 5: 0 }, r = {}; if (b.length < 8) return [];
    let i = 7; for (let n = 0; n < b[6] && i + 6 <= b.length; n++) {
      const hace = b[i], bytes = b[i + 1], ini = u16(b, i + 2), fin = u16(b, i + 4); let j = i + 6, m = ini > fin ? ini - 1440 : ini; const seg = [];
      for (; j < i + 2 + bytes && j + 1 < b.length; j += 2) { const f = F[b[j]], d = b[j + 1]; if (f !== undefined && d) { const u = seg.at(-1); if (u && u[0] === f) u[2] += d; else seg.push([f, m, d]); } m += d; }
      i += 2 + bytes; while (seg.length && !seg[0][0]) seg.shift(); while (seg.length && !seg.at(-1)[0]) seg.pop();
      const dur = seg.reduce((s, x) => s + (x[0] ? x[2] : 0), 0), dia = clave(medianoche(ahora, hace)); if (dur >= 60 && (!r[dia] || r[dia].dur < dur)) r[dia] = { dia, seg, dur };
    }
    return Object.values(r);
  }

  // ---- Conexión ----
  let disp = null, w1 = null, w2 = null, cola = Promise.resolve(), vivo = null; const oye = new Set(), oye2 = new Set();
  // Diario técnico: qué se dijeron el móvil y el anillo. Vive en este móvil y solo sale si ella lo copia.
  let DI = []; try { DI = JSON.parse(localStorage['plata-diario'] || '[]').slice(-200); } catch { /* sin memoria */ } let gd = 0; const guardaDI = () => { clearTimeout(gd); gd = setTimeout(() => { try { localStorage['plata-diario'] = JSON.stringify(DI.slice(-320)); } catch { /* lleno */ } }, 800); }; DI.push('--- abierta ' + new Date().toLocaleString('es-ES')); let t00 = Date.now(); const apunta = (x) => { DI.push(((Date.now() - t00) / 1000).toFixed(1) + ' ' + x); if (DI.length > 420) DI.splice(0, 60); guardaDI(); }, hex = (p) => [...p].map((b) => b.toString(16).padStart(2, '0')).join('').replace(/(00)+$/, '..'), dice = (e) => `${e?.name || ''} ${e?.message || e}`.trim();
  // Un solo envío a la vez: Android rechaza el segundo si el primero no ha acabado
  let turno = Promise.resolve();
  const manda = (c, p) => (turno = turno.catch(() => {}).then(async () => { for (let i = 0; ; i++) { if (!c || !enlace()) throw new Error('Se ha cortado la conexión'); try { apunta('> ' + hex(p)); return await (c.writeValueWithoutResponse ? c.writeValueWithoutResponse(p) : c.writeValue(p)); } catch (e) { apunta('! enviar: ' + dice(e)); if (i > 2 || !/progress|busy|unknown/i.test(e.message)) throw e; await espera(150 * (i + 1)); } } }));
  const bytes = (e) => { const v = e.target.value; return new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)); };
  // Pide y junta la respuesta. Acaba cuando fin() lo dice o cuando el anillo se calla.
  const pide = (orden, datos, fin, max = 9000, calla = 2200) => (cola = cola.catch(() => {}).then(() => new Promise((ok, mal) => {
    const ps = []; let t2; const cierra = (f, x) => { clearTimeout(t1); clearTimeout(t2); oye.delete(h); f(x); };
    const t1 = setTimeout(() => cierra(ps.length ? ok : mal, ps.length ? ps : new Error('El anillo no contesta')), max);
    const h = (p) => { if ((p[0] & 127) !== orden) return; ps.push(p); clearTimeout(t2); if (p[0] & 128 || !fin || fin(p, ps)) cierra(ok, ps); else t2 = setTimeout(() => cierra(ok, ps), calla); };
    oye.add(h); manda(w1, paquete(orden, datos)).catch((e) => cierra(mal, e));
  })));
  // Mensajes largos. Con «varios», espera a que el anillo se calle: algunos mandan un mensaje por día.
  const pideGrande = (tipo, max = 15000, varios = false) => (cola = cola.catch(() => {}).then(() => new Promise((ok, mal) => {
    let b = new Uint8Array(0), t2; const ms = [], cierra = (f, x) => { clearTimeout(t); clearTimeout(t2); oye2.delete(h); f(x); }, t = setTimeout(() => (ms.length ? cierra(ok, ms) : cierra(mal, new Error('El anillo no ha mandado esos datos'))), max);
    const h = (p) => { const n = new Uint8Array(b.length + p.length); n.set(b); n.set(p, b.length); b = n; for (;;) { if (b.length && b[0] !== 0xbc) { b = new Uint8Array(0); return; } if (b.length < 6 || b.length < u16(b, 2) + 6) return; const m = b.slice(0, u16(b, 2) + 6); b = b.slice(m.length); if (m[1] !== tipo) continue; if (!varios) return cierra(ok, m); ms.push(m); clearTimeout(t2); t2 = setTimeout(() => cierra(ok, ms), 1500); } };
    oye2.add(h); manda(w2, grande(tipo, Uint8Array.of(0xff))).catch((e) => cierra(mal, e));
  })));
  const enlace = () => !!disp?.gatt?.connected && !!w1, conectado = () => enlace() && (!rc || rc.listo());
  // Anillo ya conocido: si el navegador lo recuerda, nos ahorramos la lista. No todos lo hacen.
  const tope = (p, ms, m) => new Promise((ok, mal) => { const t = setTimeout(() => mal(new Error(m)), ms); p.then((x) => { clearTimeout(t); ok(x); }, (e) => { clearTimeout(t); mal(e); }); });
  let fiado = false;
  async function recuerda(nombre) {
    if (disp || !nombre || !navigator.bluetooth?.getDevices) return !!disp;
    try { const l = await tope(navigator.bluetooth.getDevices(), 3000, 'sin respuesta'), d = l.find((x) => x.name === nombre); if (d && !disp) { disp = d; fiado = !globalThis.NATIVO; apunta('recordado ' + nombre); } } catch { /* este navegador no recuerda */ }
    return !!disp;
  }
  const asoma = (d) => (d.watchAdvertisements ? new Promise((ok) => { const c = new AbortController(), fin = () => { clearTimeout(t); c.abort(); ok(); }, t = setTimeout(fin, 6000); d.addEventListener('advertisementreceived', fin, { once: true }); d.watchAdvertisements({ signal: c.signal }).catch(fin); }) : Promise.resolve());
  // Un solo intento de conexión a la vez: dos a la par se tiran abajo el uno al otro
  let yendo = null, insiste = () => {}; const conecta = (todos) => (yendo ||= conecta0(todos).finally(() => { yendo = null; }));
  async function conecta0(todos) {
    if (conectado()) return disp.name;
    if (!navigator.bluetooth) throw Object.assign(new Error('Este navegador no puede hablar con el anillo'), { sin: 1 });
    if (!disp || todos) disp = await navigator.bluetooth.requestDevice(todos ? { acceptAllDevices: true, optionalServices: SERV } : { filters: [{ services: [S1] }, ...NOMBRES.map((namePrefix) => ({ namePrefix }))], optionalServices: SERV });
    if (todos) fiado = false;
    apunta('conectar ' + (disp.name || '?') + (fiado ? ' (recordado)' : ''));
    disp.ongattserverdisconnected = () => { apunta('! desconectado'); w1 = w2 = null; const q = rc; rc = null; q?.cae(); corta?.(); sen?.fin(); sen = null; const f = vivo; vivo = null; f?.(0); };
    let g; if (fiado) { try { await asoma(disp); g = await tope(disp.gatt.connect(), 9000, 'lejos'); fiado = false; } catch { try { disp.gatt.disconnect(); } catch { /* ya estaba */ } disp = null; fiado = false; throw new Error('No veo tu anillo cerca'); } }
    else for (const t0 = Date.now(), d = disp; ; ) { // el anillo solo se deja ver unos segundos: se insiste medio minuto y basta con que despierte una vez
      try { g = await tope(d.gatt.connect(), globalThis.NATIVO ? 15000 : 10000, 'El anillo está dormido'); break; } catch (e) { apunta('! conectar: ' + dice(e)); try { d.gatt.disconnect(); } catch { /* ya estaba */ } if (disp !== d || Date.now() - t0 > (globalThis.NATIVO ? 60000 : 32000)) throw e; insiste(); await espera(900); }
    }
    if (RC && (RC.es(disp.name) || await g.getPrimaryService(RC.S).then(() => true, () => false))) { // RingConn
      w1 = 1; const d = disp, x = rc = RC.crea({ g, disp: d, manda, apunta, hex, tope, conectado: enlace, cambio: () => cambio }); try { await x.abre(); } catch (e) { apunta('! saludo: ' + dice(e)); try { d.gatt.disconnect(); } catch { /* ya estaba */ } w1 = null; if (rc === x) rc = null; throw e; } apunta('listo, RingConn'); return d.name || 'RingConn';
    }
    let s; try { s = await g.getPrimaryService(S1); } catch { const n = disp.name || 'ese aparato'; disp.gatt.disconnect(); disp = null; throw new Error(`He encontrado ${n}, pero no habla mi idioma`); }
    w1 = await s.getCharacteristic(W1); const n1 = await s.getCharacteristic(N1); await n1.startNotifications();
    n1.addEventListener('characteristicvaluechanged', (e) => { const p = bytes(e); apunta('< ' + hex(p)); if ((p[0] & 127) === 0x1e) { const q = [0x69, 1, 0, p[1]]; if (medio) medio(q); else if (vivo && p[1] >= 30 && p[1] <= 220) vivo(p[1]); return; }
      if (p[0] === 0x73) { if (p[1] === 0x12) cambio?.({ pasos: (p[2] << 16) | (p[3] << 8) | p[4], metros: (p[8] << 16) | (p[9] << 8) | p[10] }); else if (p[1] === 0x0c && p[2] <= 100) cambio?.({ bat: p[2], carga: !!p[3] }); else cambio?.({ nuevo: p[1] }); return; }
      if (p[0] === 0x69 && medio) { medio(p); return; } if (p[0] === 0x69 && vivo) { if (p[1] === 1 && !p[2] && p[3]) vivo(p[3]); return; } [...oye].forEach((h) => h(p)); });
    try { const z = await g.getPrimaryService(S2); const c = await z.getCharacteristic(W2), n2 = await z.getCharacteristic(N2); await n2.startNotifications(); n2.addEventListener('characteristicvaluechanged', (e) => { const p = bytes(e); apunta('<< ' + p.length + ' ' + hex(p.slice(0, 14))); [...oye2].forEach((h) => h(p)); }); w2 = c; } catch { w2 = null; }
    apunta('listo' + (w2 ? '' : ', sin canal largo')); return disp.name || 'Anillo';
  }
  // Lee todo. avisa(paso, dato) va contando lo que hace; si una parte falla, sigue con las demás.
  async function sincroniza(avisa = () => {}, dias = 7, desde = '') { // «desde»: primer día de su dueña; lo anterior es de quien lo probó y no se lee
    const a = new Date(); if (desde) for (let d = 0; d < dias; d++) if (clave(medianoche(a, d)) <= desde) dias = d + 1;
    const r = { noches: [], pasos: {}, pulso: {}, mov: {}, estres: {}, oxi: {}, vari: {}, temp: {}, bat: null, fallos: [] }, prueba = async (n, f) => { try { await f(); } catch (e) { if (!conectado()) throw new Error('Se ha cortado la conexión'); apunta(`! ${n}: ` + dice(e)); r.fallos.push(n); } };
    await prueba('hora', () => pide(1, [bcd(a.getFullYear() % 100), bcd(a.getMonth() + 1), bcd(a.getDate()), bcd(a.getHours()), bcd(a.getMinutes()), bcd(a.getSeconds()), 1], () => 1, 3000));
    await prueba('batería', async () => { const [p] = await pide(3, [], () => 1, 4000); r.bat = Math.min(100, p[1]); r.carga = !!p[2]; avisa('bat', r.bat, r.carga); });
    await prueba('ajuste de pulso', async () => { const [p] = await pide(0x16, [1], () => 1, 4000); if (p[2] !== 1 || p[3] !== 5) await pide(0x16, [2, 1, 5], () => 1, 4000); });
    await prueba('sueño', async () => { if (!w2) throw 0; r.noches = leeSueno(await pideGrande(0x27), a).filter((n) => n.dia > desde); avisa('noches', r.noches.length); });
    let n = 0; for (let d = 0; d < dias; d++) await prueba('pulso', async () => {
      const f = medianoche(a, d), t = Date.UTC(f.getFullYear(), f.getMonth(), f.getDate()) / 1000, ps = await pide(0x15, [t & 255, (t >>> 8) & 255, (t >>> 16) & 255, (t >>> 24) & 255], (p, q) => p[1] === 0xff || (p[1] > 0 && p[1] === q[0][2] - 1) || (!d && p[1] === 23));
      const x = leePulso(ps, d ? 1440 : a.getHours() * 60 + a.getMinutes()); if (x.length) { r.pulso[clave(f)] = x; n += x.length; avisa('pulso', n); }
    });
    for (let d = 0; d < dias; d++) await prueba('pasos', async () => { const q = await pide(0x43, [d, 0x0f, 0, 0x5f, 1], (p) => p[1] === 0xff || (p[1] !== 0xf0 && p[5] === p[6] - 1)), x = leePasos(q); Object.assign(r.pasos, x); Object.assign(r.mov, leeMov(q)); avisa('pasos', Object.keys(r.pasos).length); });
    await prueba('estrés', async () => { // si el anillo no lo mide, falla a la primera y no insiste
      const [z] = await pide(0x36, [1], () => 1, 3000); if (!(z[0] & 128) && z[2] !== 1) await pide(0x36, [2, 1], () => 1, 3000);
      let c = 0; for (let d = 0; d < dias; d++) { const x = leeEstres(await pide(0x37, [d], (p, q) => p[1] === 0xff || (p[1] > 0 && p[1] === q[0][2] - 1), 6000), d ? 1440 : a.getHours() * 60 + a.getMinutes()); if (x.length) { r.estres[clave(medianoche(a, d))] = x; avisa('estres', ++c); } }
    });
    if (w2) await prueba('oxígeno', async () => { const [z] = await pide(0x2c, [1], () => 1, 3000); if (!(z[0] & 128) && z[2] !== 1) await pide(0x2c, [2, 1], () => 1, 3000); const x = leeOxi(await pideGrande(0x2a, 8000), a); for (const k in x) if (k > desde) r.oxi[k] = x[k]; });
    await prueba('variabilidad', async () => {
      const [z] = await pide(0x38, [1], () => 1, 3000); if (!(z[0] & 128) && z[2] !== 1) await pide(0x38, [2, 1], () => 1, 3000);
      let c = 0; for (let d = 0; d < dias; d++) { const x = leeVar(await pide(0x39, [d], (p, q) => p[1] === 0xff || (p[1] > 0 && p[1] === q[0][2] - 1), 6000), d ? 1440 : a.getHours() * 60 + a.getMinutes()); if (x.length) { r.vari[clave(medianoche(a, d))] = x; avisa('vari', ++c); } }
    });
    if (w2) await prueba('temperatura', async () => { const x = leeTemp(await pideGrande(0x25, 6000, true), a); let c = 0; for (const k in x) if (k > desde) { r.temp[k] = x[k]; avisa('temp', ++c); } });
    r.fallos = [...new Set(r.fallos)]; return r;
  }
  // Hay dos dialectos para medir: unos anillos arrancan con 1 y siguen con 0x69; otros arrancan con 0 y contestan a 0x1e.
  // Se habla en los dos y, si en ocho segundos no dice nada, se cambia el arranque. Cada 33 s se renueva, porque mide a ráfagas.
  function sensor(tipo) {
    let i = 0, oido = false, modo = 1, parado = false; const go = () => manda(w1, paquete(0x69, [tipo, modo])).catch(() => {});
    const t = setInterval(() => { i++; if (parado || !conectado()) return; if (!oido && i % 8 === 0) { modo ^= 1; go(); return; } if (i % 33 === 0) { manda(w1, paquete(0x6a, [tipo, 0, 0])).catch(() => {}); setTimeout(() => !parado && go(), 250); return; } if (tipo === 1 && i % 2) manda(w1, paquete(0x1e, [3])).catch(() => {}); else if (i % 4 === 0) manda(w1, paquete(0x69, [tipo, 3])).catch(() => {}); }, 1000);
    return { go: () => manda(w1, paquete(0x69, [tipo, modo])), oido: () => { oido = true; }, fin: () => { parado = true; clearInterval(t); } };
  }
  let sen = null, cambio = null;
  async function enVivo(f) { await para(); await cola.catch(() => {}); const s = sen = sensor(1); vivo = (v) => { s.oido(); f(v); }; await s.go(); }
  let medio = null, corta = null, suelto = false;
  const olvida = () => { const q = rc; if (q?.ocupado()) q.para().catch(() => {}); /* que no se quede midiendo */ try { disp?.gatt?.disconnect(); } catch { /* ya estaba */ } disp = null; w1 = w2 = null; rc = null; fiado = false; };
  // Una medida suelta: espera a que el valor se asiente y devuelve la mediana de las últimas lecturas (0 si el anillo no lo hace)
  async function mide(tipo, max = 45000, avisa = () => {}) {
    await para(); await cola.catch(() => {}); suelto = false; let roto = false; const L = [], ok = { 1: [30, 220], 3: [70, 100], 8: [1, 100] }[tipo]; let fin; const espera2 = new Promise((q) => { fin = q; }), t = setTimeout(() => fin(), max); corta = () => { roto = true; fin(); };
    const s = sensor(tipo); medio = (p) => { if (p[1] !== tipo) return; s.oido(); if (p[2] && !L.length) { if (!suelto) setTimeout(() => { if (suelto && !L.length) fin(); }, 15000); suelto = true; return; } if (p[3]) suelto = false; if (p[3] >= ok[0] && p[3] <= ok[1]) { L.push(p[3]); avisa(p[3]); if (L.length >= (tipo === 1 ? 6 : 4)) fin(); } };
    try { await s.go(); } catch (e) { s.fin(); clearTimeout(t); medio = corta = null; throw e; }
    await espera2; clearTimeout(t); s.fin(); medio = corta = null; if (roto && !L.length) throw new Error('Se ha cortado la conexión'); if (L.length) suelto = false; await manda(w1, paquete(0x6a, [tipo, 0, 0])).catch(() => {}); const u = L.slice(-8).sort((x, y) => x - y); return u.length ? u[u.length >> 1] : 0;
  }
  async function para() { sen?.fin(); sen = null; if (vivo) { vivo = null; if (w1) await manda(w1, paquete(0x6a, [1, 0, 0])).catch(() => {}); } }
  const parpadea = () => manda(w1, paquete(0x10));
  const suelta = async () => { corta?.(); await para(); };
  const ocupado = () => !!(medio || vivo);
  async function repasa() {
    const a = new Date(), k = clave(a), r = { noches: [], pasos: {}, pulso: {}, mov: {}, bat: null, fallos: [] }, q = await pide(0x43, [0, 0x0f, 0, 0x5f, 1], (p) => p[1] === 0xff || (p[1] !== 0xf0 && p[5] === p[6] - 1), 5000); Object.assign(r.pasos, leePasos(q)); Object.assign(r.mov, leeMov(q)); if (ocupado()) return r;
    const f = medianoche(a), t = Date.UTC(f.getFullYear(), f.getMonth(), f.getDate()) / 1000, x = leePulso(await pide(0x15, [t & 255, (t >>> 8) & 255, (t >>> 16) & 255, (t >>> 24) & 255], (p, q) => p[1] === 0xff || (p[1] > 0 && p[1] === q[0][2] - 1) || p[1] === 23, 6000), a.getHours() * 60 + a.getMinutes() + 1); if (x.length) r.pulso[k] = x; if (ocupado()) return r;
    const [p] = await pide(3, [], () => 1, 3000); r.bat = Math.min(100, p[1]); r.carga = !!p[2]; return r;
  }
  const informe = () => DI.slice(-300).join('\n');
  // Cada anillo con su idioma; hacia fuera, las mismas órdenes
  const con = (k, f) => (...a) => (rc ? rc[k](...a) : f(...a));
  return { alInsistir: (f) => { insiste = f; }, suelta: con('para', suelta), repasa: con('repasa', repasa), ocupado: con('ocupado', ocupado), alCambiar: (f) => { cambio = f; }, conocido: () => !!disp, olvida, informe, apunta, sinDedo: con('sinDedo', () => suelto), conecta, recuerda, conectado, sincroniza: con('sincroniza', sincroniza), mide: con('mide', mide), enVivo: con('enVivo', enVivo), para: con('para', para), parpadea: con('parpadea', parpadea), clave, graba: () => !!rc, _: { paquete, grande, crc, leePasos, leePulso, leeSueno, leeMov, leeEstres, leeOxi, leeVar, leeTemp } };
})();
if (typeof addEventListener === 'function') addEventListener('pagehide', (e) => { if (!e.persisted) Anillo.olvida(); }); // al cerrar, lo suelta
if (typeof module !== 'undefined') module.exports = Anillo;

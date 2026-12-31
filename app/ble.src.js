// Dentro de la app (Android/iPhone), el Bluetooth va por el sistema y no por el navegador.
// Se presenta con la misma forma que Web Bluetooth, así el resto de Plata no cambia.
import { BleClient } from '@capacitor-community/bluetooth-le';
const listo = BleClient.initialize({ androidNeverForLocation: true }), GUARDA = 'plata-aparato', vivos = new Map();
const espera = (ms) => new Promise((r) => setTimeout(r, ms)), dv = (p) => new DataView(p.buffer, p.byteOffset, p.byteLength);
function aparato(id, name) {
  if (vivos.has(id)) return vivos.get(id);
  const d = { id, name, ongattserverdisconnected: null, addEventListener() {},
    async vincula() { if (!(await BleClient.isBonded(id))) await BleClient.createBond(id, { timeout: 60000 }); } }; // lo pide el RingConn; el móvil pregunta una sola vez
  const caido = () => { if (!d.gatt.connected) return; d.gatt.connected = false; d.ongattserverdisconnected?.(); };
  d.gatt = {
    connected: false,
    async connect() { await listo; await BleClient.connect(id, caido, { timeout: 14000 }); d.gatt.connected = true; try { localStorage[GUARDA] = JSON.stringify({ id, name }); } catch { /* sin sitio */ } return d.gatt; },
    disconnect() { caido(); BleClient.disconnect(id).catch(() => {}); },
    async getPrimaryService(s) { const l = await BleClient.getServices(id); if (!l.some((x) => x.uuid.toLowerCase() === s)) throw new Error('Sin ese servicio'); return { getCharacteristic: async (c) => { const hs = []; return { async startNotifications() { await BleClient.startNotifications(id, s, c, (value) => hs.forEach((h) => h({ target: { value } }))); }, addEventListener: (_, h) => hs.push(h), writeValueWithoutResponse: (p) => BleClient.writeWithoutResponse(id, s, c, dv(p)), writeValueWithResponse: (p) => BleClient.write(id, s, c, dv(p)), readValue: () => BleClient.read(id, s, c) }; } }; },
  };
  vivos.set(id, d); return d;
}
async function busca(o) { // sin lista: coge el anillo que esté más cerca
  await listo; if (!(await BleClient.isEnabled())) { try { await BleClient.requestEnable(); } catch { throw new Error('Enciende el Bluetooth del móvil'); } }
  if (o.acceptAllDevices) { const x = await BleClient.requestDevice({}); return aparato(x.deviceId, x.name || 'Anillo'); }
  const pre = o.filters.filter((f) => f.namePrefix).map((f) => f.namePrefix.toLowerCase()), ser = o.filters.flatMap((f) => f.services || []), v = new Map(); let t1 = 0;
  await BleClient.requestLEScan({ allowDuplicates: true, scanMode: 2 }, (r) => { const n = r.localName || r.device.name || ''; if (!pre.some((p) => n.toLowerCase().startsWith(p)) && !(r.uuids || []).some((u) => ser.includes(u.toLowerCase()))) return; v.set(r.device.deviceId, { n: n || 'Anillo', f: Math.max(r.rssi ?? -100, v.get(r.device.deviceId)?.f ?? -200) }); t1 ||= Date.now(); });
  try { for (let i = 0; i < 180; i++) { await espera(250); if (t1 && Date.now() - t1 > 1500) break; if (i === 20) document.dispatchEvent(new Event('anillo-dormido')); } } finally { await BleClient.stopLEScan().catch(() => {}); }
  const m = [...v].sort((x, y) => y[1].f - x[1].f)[0]; if (!m) throw new Error('El anillo está dormido'); return aparato(m[0], m[1].n);
}
Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: { requestDevice: busca, async getDevices() { await listo; let g = null; try { g = JSON.parse(localStorage[GUARDA] || 'null'); } catch { /* nada */ } if (!g) return []; await BleClient.getDevices([g.id]); return [aparato(g.id, g.name)]; } } });
window.NATIVO = true;

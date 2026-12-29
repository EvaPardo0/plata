// Cierra y abre las cartas con una palabra secreta (AES-GCM, clave PBKDF2). La web es pública; las cartas, no.
const Cofre = (() => {
  const b64 = (b) => btoa(Array.from(new Uint8Array(b), (x) => String.fromCharCode(x)).join('')), de = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const norma = (p) => p.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
  const llave = async (p, sal) => crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: 400000 }, await crypto.subtle.importKey('raw', new TextEncoder().encode(norma(p)), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return {
    async cierra(obj, p) { const s = crypto.getRandomValues(new Uint8Array(16)), i = crypto.getRandomValues(new Uint8Array(12)); return { s: b64(s), i: b64(i), d: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: i }, await llave(p, s), new TextEncoder().encode(JSON.stringify(obj)))) }; },
    async abre(c, p) { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: de(c.i) }, await llave(p, de(c.s)), de(c.d)))); },
  };
})();

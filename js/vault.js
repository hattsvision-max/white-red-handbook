// Opens the encrypted book with the access code. Without the code the files on the server are unreadable.
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), enc = new TextEncoder();
export const norm = c => (c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export class Vault {
  async unlock(code) {
    this.k ||= await (await fetch('d/k.json', { cache: 'no-cache' })).json(); const k = this.k, salt = b64(k.s);
    const base = await crypto.subtle.importKey('raw', enc.encode(norm(code)), 'PBKDF2', false, ['deriveKey']);
    const kek = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: k.i }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    for (const [iv, ct, who] of k.k) { try { const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(iv), additionalData: enc.encode('key') }, kek, b64(ct)); this.key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']); this.name = ''; if (who) { const w = b64(who); this.name = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: w.subarray(0, 12), additionalData: enc.encode('name') }, kek, w.subarray(12))).trim(); } return true; } catch { } }
    return false;
  }
  async get(name, tries = 3) {
    for (let i = 0; ; i++) {
      try { const r = await fetch(`d/${this.k.v}/${name}.bin`); if (!r.ok) throw new Error(r.status); const b = new Uint8Array(await r.arrayBuffer()); return await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: enc.encode(name) }, this.key, b.subarray(12)); }
      catch (e) { if (i >= tries - 1) throw e; await new Promise(f => setTimeout(f, 500 * (i + 1))); }
    }
  }
  async img(name) { return createImageBitmap(new Blob([await this.get(name)], { type: 'image/webp' })); }
}
export class Shelf {           // small memory of decoded pictures
  constructor(load, max) { this.load = load; this.max = max; this.m = new Map(); }
  get(k) { let p = this.m.get(k); if (p) { this.m.delete(k); this.m.set(k, p); return p; } p = this.load(k); this.m.set(k, p); p.catch(() => this.m.delete(k)); while (this.m.size > this.max) { const o = this.m.keys().next().value, q = this.m.get(o); this.m.delete(o); if (this.drop) q.then(i => setTimeout(() => this.drop(i), 4000), () => { }); } return p; }
}

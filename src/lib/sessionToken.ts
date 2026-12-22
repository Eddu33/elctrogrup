export const SESSION_COOKIE_NAME = 'eg_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface SessionPayload {
  userId: string;
  role: 'SUPERADMIN' | 'EMPLEADO';
  exp: number;
}

function getSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.DATABASE_URL ||
    'electrogroup-local-session-secret-2026'
  );
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const binary = atob(b64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey() {
  const enc = new TextEncoder();
  return globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(getSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function signSessionToken(payload: Omit<SessionPayload, 'exp'>): Promise<string> {
  const fullPayload: SessionPayload = {
    userId: payload.userId,
    role: payload.role,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const enc = new TextEncoder();
  const body = bytesToBase64Url(enc.encode(JSON.stringify(fullPayload)));
  const key = await importHmacKey();
  const sigBuf = await globalThis.crypto.subtle.sign('HMAC', key, enc.encode(body));
  const sig = bytesToBase64Url(new Uint8Array(sigBuf));
  return `${body}.${sig}`;
}

export async function verifySessionToken(token?: string | null): Promise<SessionPayload | null> {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;

  try {
    const enc = new TextEncoder();
    const key = await importHmacKey();
    const sigBytes = base64UrlToBytes(sig);
    const sigBuffer = sigBytes.buffer.slice(
      sigBytes.byteOffset,
      sigBytes.byteOffset + sigBytes.byteLength
    ) as ArrayBuffer;
    const ok = await globalThis.crypto.subtle.verify(
      'HMAC',
      key,
      sigBuffer,
      enc.encode(body)
    );
    if (!ok) return null;

    const jsonStr = new TextDecoder().decode(base64UrlToBytes(body));
    const parsed = JSON.parse(jsonStr) as SessionPayload;
    if (!parsed.userId || !parsed.role || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

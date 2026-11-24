// Vote tickets.
// When the server shows a pair, it hands out a "ticket": the two site ids,
// the player's session id, an expiry time and a random nonce, signed with a
// secret key (HMAC). A vote is only accepted with a valid, unused ticket for
// that exact pair. This stops people from scripting fake votes for a chosen
// site without ever seeing the pair, and each ticket counts once.

export interface Ticket {
  a: number;
  b: number;
  session: string;
  exp: number; // unix ms
  nonce: string;
}

const TTL_MS = 30 * 60 * 1000;
const enc = new TextEncoder();

function b64url(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (const b of arr) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string): Uint8Array {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function key(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

export async function signTicket(secret: string, a: number, b: number, session: string): Promise<string> {
  const t: Ticket = { a, b, session, exp: Date.now() + TTL_MS, nonce: crypto.randomUUID() };
  const body = b64url(enc.encode(JSON.stringify(t)));
  const sig = await crypto.subtle.sign("HMAC", await key(secret), enc.encode(body));
  return `${body}.${b64url(sig)}`;
}

/** Returns the ticket if the signature is valid and it has not expired, else null. */
export async function verifyTicket(secret: string, token: string): Promise<Ticket | null> {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await key(secret), fromB64url(sig), enc.encode(body));
    if (!ok) return null;
    const t = JSON.parse(new TextDecoder().decode(fromB64url(body))) as Ticket;
    return t.exp > Date.now() ? t : null;
  } catch {
    return null;
  }
}

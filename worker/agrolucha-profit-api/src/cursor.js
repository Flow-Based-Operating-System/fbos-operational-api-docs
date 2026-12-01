const encoder = new TextEncoder();
const decoder = new TextDecoder();

export async function encodeCursor(payload, secret) {
  if (!secret) throw new Error("CURSOR_SIGNING_KEY is required");
  const data = base64url(encoder.encode(JSON.stringify(payload)));
  const signature = await sign(data, secret);
  return `${data}.${signature}`;
}

export async function decodeCursor(cursor, secret) {
  if (!secret) throw new Error("CURSOR_SIGNING_KEY is required");
  const [data, signature, extra] = String(cursor || "").split(".");
  if (!data || !signature || extra) throw new CursorError("invalid_cursor");
  const expected = await sign(data, secret);
  if (!constantTimeEqual(signature, expected)) throw new CursorError("invalid_cursor_signature");
  try {
    return JSON.parse(decoder.decode(fromBase64url(data)));
  } catch {
    throw new CursorError("invalid_cursor_payload");
  }
}

export class CursorError extends Error {
  constructor(code) {
    super(code);
    this.name = "CursorError";
    this.code = code;
  }
}

async function sign(value, secret) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return base64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value))));
}

function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

function fromBase64url(value) {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let index = 0; index < a.length; index += 1) result |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return result === 0;
}

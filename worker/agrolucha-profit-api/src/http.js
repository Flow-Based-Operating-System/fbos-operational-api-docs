export function json(value, status = 200, headers = {}) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers }
  });
}

export function problem(status, code, detail, request, requestId, extra = {}) {
  const url = new URL(request.url);
  return json({
    type: `https://api.fbos.org/problems/${code}`,
    title: title(status),
    status,
    code,
    detail,
    instance: url.pathname,
    request_id: requestId,
    ...extra
  }, status, { "Content-Type": "application/problem+json; charset=utf-8", "X-Request-Id": requestId });
}

function title(status) {
  return new Map([
    [400, "Bad Request"], [401, "Unauthorized"], [403, "Forbidden"], [404, "Not Found"],
    [409, "Conflict"], [412, "Precondition Failed"], [422, "Unprocessable Entity"],
    [429, "Too Many Requests"], [500, "Internal Server Error"], [503, "Service Unavailable"]
  ]).get(status) || "Request Failed";
}

export async function safeJson(request) {
  try { return await request.json(); } catch { return null; }
}

export async function sha256(value) {
  const bytes = new TextEncoder().encode(typeof value === "string" ? value : JSON.stringify(value));
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...hash].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

import { scopeHeaders, validBinding } from "../access/environment-headers";
import { personal, sameSite } from "../access/session";

const headers = {
  "Cache-Control": "private, no-store",
  Pragma: "no-cache",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};
const fail = (code: string, status = 403) =>
  Response.json({ code }, { headers, status });

// Keep credentials off URLs, Next action payloads, server-rendered props and the React Query mutation cache.
export async function proxy(request: Request, live: boolean) {
  const token = await personal();
  if (!token) return fail("unauthorized", 401);
  const intent = request.headers.get("x-payrako-intent");
  const services: Record<string, string> = {
    "live-operations": "operations",
    "live-overview": "overview",
    "live-billing": "billing",
    "live-subscriptions": "subscriptions",
    "live-disputes": "disputes",
    "live-refunds": "refunds",
    "live-checkout": "checkout",
    "live-keys": "keys",
    "live-notifications": "settlements/notifications",
    "live-cases": "settlements/cases",
    "live-sources": "settlements/sources",
    "live-settlements": "settlements",
    "live-monitor": "monitor",
    "live-routing": "routing",
    "live-jeko": "jeko",
    "live-adyen": "adyen",
    "live-stripe": "stripe",
  };
  const provider =
    intent && Object.hasOwn(services, intent) ? services[intent] : null;
  if (
    !(await sameSite()) ||
    (live ? !provider : intent !== "integration") ||
    request.headers.get("content-type") !== "application/json"
  )
    return fail("forbidden");
  const limit =
    provider === "disputes"
      ? 4300 * 1024
      : provider === "settlements"
        ? 600 * 1024
        : provider === "checkout"
          ? 65536
          : 16384;
  if (Number(request.headers.get("content-length")) > limit)
    return fail("invalid_request", 400);
  const data = await boundedBody(request, limit).catch(() => null);
  const id = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
  if (
    !data ||
    typeof data.person !== "string" ||
    typeof data.merchant !== "string" ||
    !id.test(data.person) ||
    !id.test(data.merchant)
  )
    return fail("invalid_request", 400);
  if (
    !validBinding(data.binding) ||
    data.binding.environment !== (live ? "production" : "sandbox")
  )
    return fail("environment_changed", 409);
  if (live && process.env.PAYRAKO_LIVE !== "1") return fail("live_off", 503);
  const target = live
    ? "http://live:4603/v1/live/" + provider
    : process.env.API_ORIGIN + "/v1/credentials";
  try {
    const response = await fetch(target, {
      method: data.command ? "POST" : "GET",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(
        provider === "disputes"
          ? 35000
          : provider === "routing"
            ? 30000
            : live
              ? 20000
              : 12000,
      ),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
        ...scopeHeaders(data.binding),
        "Payrako-Merchant": data.merchant,
        "Payrako-Person": data.person,
      },
      body: data.command ? JSON.stringify(data.command) : undefined,
    });
    const result = await response.json();
    if (!response.ok)
      return fail(
        /^[a-z_]+$/.test(result.code) ? result.code : "unavailable",
        response.status,
      );
    if (live || !data.command) return Response.json(result, { headers });
    if (data.command.action === "issue" || data.command.action === "rotate") {
      if (
        typeof result.secret !== "string" ||
        !result.secret.startsWith("prk_test_")
      )
        return fail("unavailable", 502);
      return Response.json(
        { secret: result.secret, id: result.id },
        { headers },
      );
    }
    return Response.json({ ok: true }, { headers });
  } catch {
    return fail("unavailable", 503);
  }
}

async function boundedBody(request: Request, limit: number) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  let size = 0;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let body = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return JSON.parse(body + decoder.decode());
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    body += decoder.decode(value, { stream: true });
  }
}

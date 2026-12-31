import { cookies } from "next/headers";
import { createHmac } from "node:crypto";
import { authenticated } from "../../actions";
import { matches } from "../../../matches";
const reply = (data: unknown, status: number) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store, private" },
  });
const fail = (error: string, status = 403) => reply({ error }, status);
const protectedActions = ["save", "confirm", "remove"];

export async function POST(request: Request) {
  const token = process.env.MERCHANT_TRIAL_TOKEN;
  const host = request.headers.get("host");
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return fail("unavailable", 404);
  if (
    !host ||
    !/^(127\.0\.0\.1|localhost):[0-9]{1,5}$/.test(host) ||
    request.headers.get("origin") !== "http://" + host ||
    request.headers.get("content-type") !== "application/json" ||
    request.headers.get("x-payrako-intent") !== "merchant-trial" ||
    !(await authenticated())
  )
    return fail("unauthorized");
  const length = Number(request.headers.get("content-length"));
  if (!Number.isSafeInteger(length) || length < 2 || length > 8192)
    return fail("invalid", 400);
  const body = await request.json().catch(() => null);
  if (!body || typeof body.action !== "string") return fail("invalid", 400);
  const { password, ...command } = body;
  if (protectedActions.includes(command.action)) {
    const expected = process.env.DASHBOARD_PASSWORD;
    if (
      !expected ||
      expected.length < 32 ||
      typeof password !== "string" ||
      !matches(password, expected)
    )
      return fail("password");
  }
  const cookie = (await cookies()).get("console")!.value;
  const session = createHmac("sha256", token).update(cookie).digest("hex");
  try {
    const response = await fetch("http://merchant-trial:8080/v1/trial", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
        "X-Dashboard-Session": session,
      },
      body: JSON.stringify(command),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(16000),
    });
    return reply(await response.json(), response.status);
  } catch {
    return fail("unavailable", 503);
  }
}

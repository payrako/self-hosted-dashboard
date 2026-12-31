"use server";
import { cookies } from "next/headers";
import { createHmac, randomBytes } from "node:crypto";
import { matches } from "../matches";
import { endSession, personal, sameSite } from "./access/session";
import { scopeHeaders } from "./access/environment-headers";
import type { Binding, Scope } from "./access/model";
const names = [
  "operations",
  "rules",
  "metrics",
  "activity",
  "accounts",
  "capabilities",
  "simulate",
] as const;
function sign(value: string) {
  const secret = process.env.DASHBOARD_PASSWORD;
  if (!secret || secret.length < 32)
    throw Error("Dashboard credentials missing");
  return createHmac("sha256", secret)
    .update("console:" + value)
    .digest("hex");
}
export async function authenticated() {
  if (
    process.env.PAYRAKO_PUBLIC === "1" ||
    !process.env.DASHBOARD_PASSWORD ||
    (await personal())
  )
    return false;
  const session = (await cookies()).get("console")?.value ?? "";
  const [time, nonce] = session.split("."),
    payload = time + "." + nonce;
  return (
    Number(time) > Date.now() && matches(session, payload + "." + sign(payload))
  );
}
export async function login(password: string) {
  if (
    process.env.PAYRAKO_PUBLIC === "1" ||
    typeof password !== "string" ||
    !(await sameSite()) ||
    !process.env.DASHBOARD_PASSWORD ||
    !matches(password, process.env.DASHBOARD_PASSWORD)
  )
    return false;
  await endSession();
  const token = Date.now() + 3600000 + "." + randomBytes(20).toString("hex");
  (await cookies()).set("console", token + "." + sign(token), {
    sameSite: "strict",
    httpOnly: true,
    secure: process.env.SECURE_COOKIE === "true",
    maxAge: 3600,
    path: "/",
  });
  return true;
}
export async function logout() {
  if (await sameSite()) await endSession();
}
export async function call(
  path: string,
  body?: unknown,
  key?: string,
  scope?: Scope & { binding?: Binding },
) {
  const token = await personal();
  if (!(await sameSite())) return { error: "forbidden" };
  if (
    token
      ? !scope?.merchant || !scope.person
      : scope || !(await authenticated())
  )
    return { error: "unauthorized" };
  if (token && (!scope?.binding || scope.binding.environment !== "sandbox"))
    return { error: "environment_changed" };
  if (
    !names.some((n) => n === path) &&
    !/^activity\?status=(queued|dead|delivered)$/.test(path) &&
    !/^events\/[0-9a-f-]{36}\/replay$/.test(path) &&
    !/^operations\/[0-9a-f-]{36}(?:\/approve)?$/.test(path) &&
    !/^(operations|analytics)\?[a-zA-Z0-9_=&-]{1,200}$/.test(path)
  )
    return { error: "invalid_path" };
  try {
    const res = await fetch(process.env.API_ORIGIN + "/v1/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + (token ?? process.env.API_KEY),
        ...(token && scope
          ? {
              ...scopeHeaders(scope.binding!),
              "Payrako-Merchant": scope.merchant,
              "Payrako-Person": scope.person,
            }
          : {}),
        "Content-Type": "application/json",
        "Idempotency-Key": key || "",
      },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(6000),
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    if (!res.ok) return { error: String(data.code ?? "api_error") };
    return { data };
  } catch {
    return { error: "unavailable" };
  }
}

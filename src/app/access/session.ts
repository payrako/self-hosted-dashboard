import "server-only";
import { cookies, headers } from "next/headers";
import type { Snapshot } from "./model";

export const personal = async () => {
  const value = (await cookies()).get("personal")?.value;
  return value && /^usr_[\w-]{43}$/.test(value) ? value : undefined;
};
export async function sameSite() {
  const h = await headers();
  const origin = h.get("origin");
  const scheme = process.env.SECURE_COOKIE === "true" ? "https" : "http";
  return origin === scheme + "://" + h.get("host");
}
export async function fetchAccess(
  path: string,
  token?: string,
  body?: unknown,
  person?: string,
) {
  const response = await fetch(process.env.API_ORIGIN + "/v1/" + path, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
    headers: {
      ...(person ? { "Payrako-Person": person } : {}),
      ...(token ? { Authorization: "Bearer " + token } : {}),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw Error(String(data.code ?? "unavailable"));
  return data;
}
export async function snapshot(): Promise<Snapshot | null> {
  const token = await personal();
  if (!token) return null;
  try {
    return await fetchAccess("workspace", token);
  } catch (error) {
    if (error instanceof Error && error.message === "unauthorized") return null;
    throw Error("workspace_unavailable");
  }
}
export async function endSession() {
  const token = await personal();
  if (token)
    await fetchAccess("security", token, { action: "logout" }).catch(
      (err: Error) => {
        if (err.message !== "unauthorized") throw Error("logout_failed");
      },
    );
  const jar = await cookies();
  jar.delete("personal");
  jar.delete("console");
}

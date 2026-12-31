"use server";
import { cookies } from "next/headers";
import { personal, fetchAccess, sameSite } from "./session";

export type Reply = {
  error?: string;
  merchant?: string;
  organization?: string;
  recovery?: string[];
  secret?: string;
  uri?: string;
  local?: boolean;
};
export async function command(
  area: "auth" | "security" | "organizations",
  body: Record<string, unknown>,
  person?: string,
): Promise<Reply> {
  if (
    !["auth", "security", "organizations"].includes(area) ||
    typeof area !== "string" ||
    !(await sameSite())
  )
    return { error: "forbidden" };
  try {
    const token = await personal();
    if (area !== "auth") {
      if (!token || !person) return { error: "unauthorized" };
    }
    const data = await fetchAccess(
      area,
      area === "auth" ? undefined : token,
      body,
      person,
    );
    if (data.token) {
      const jar = await cookies();
      jar.delete("console");
      jar.set("personal", data.token, {
        httpOnly: true,
        sameSite: "strict",
        secure: process.env.SECURE_COOKIE === "true",
        path: "/",
        maxAge: 43200,
      });
    }
    // Never return the bearer token or caller-supplied fields to a client component.
    return {
      merchant: data.merchant,
      organization: data.organization,
      secret: data.secret,
      uri: data.uri,
      recovery: data.recovery,
      local: process.env.ACCESS_MAIL_MODE !== "smtp",
    };
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    return { error: /^[a-z_]+$/.test(code) ? code : "unavailable" };
  }
}

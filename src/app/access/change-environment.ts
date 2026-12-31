"use server";
import { personal, sameSite, fetchAccess } from "./session";
import type { paths } from "../../access-api";

type Input =
  paths["/v1/environment"]["post"]["requestBody"]["content"]["application/json"];
export async function changeEnvironment(person: string, request: Input) {
  const token = await personal();
  if (!token || !person || !(await sameSite())) return "unauthorized";
  if (request.environment === "production" && process.env.PAYRAKO_LIVE !== "1")
    return "disabled";
  try {
    const result = await fetchAccess("environment", token, request, person);
    return result.environment === request.environment
      ? "ok"
      : "environment_changed";
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    return [
      "forbidden",
      "environment_changed",
      "unauthorized",
      "rate_limit",
    ].includes(code)
      ? code
      : "unavailable";
  }
}

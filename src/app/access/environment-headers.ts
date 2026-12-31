import "server-only";
import type { Binding } from "./model";

export function validBinding(input: unknown): input is Binding {
  if (!input || typeof input !== "object") return false;
  const { session, revision, environment } = input as Partial<Binding>;
  return (
    typeof session === "string" &&
    /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(session) &&
    typeof revision === "number" &&
    Number.isSafeInteger(revision) &&
    revision >= 0 &&
    (environment === "production" || environment === "sandbox")
  );
}

export function scopeHeaders(binding: Binding) {
  if (!validBinding(binding)) throw Error("environment_changed");
  return {
    "Payrako-Session": binding.session,
    "Payrako-Revision": String(binding.revision),
    "Payrako-Environment": binding.environment,
  };
}

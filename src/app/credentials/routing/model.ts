import type { paths } from "../../../live-api";
import type { Scope } from "../../access/model";
import type { T } from "../../lib";
import { integrationRequest } from "../model";
import { liveMessage } from "../live/model";

type Endpoint = paths["/v1/live/routing"];
export type View =
  Endpoint["get"]["responses"][200]["content"]["application/json"];
type Command = Endpoint["post"]["requestBody"]["content"]["application/json"];
type Reply = Endpoint["post"]["responses"][200]["content"]["application/json"];
export type Review = Extract<Reply, { ticket: string }>;
export type Policy = View["policy"];
export type Run = View["runs"][number];
export type Decision = Run["decision"];
export type Order = Run["order"];
export const load = (scope: Scope): Promise<View> =>
  integrationRequest(scope, undefined, "routing");
export const execute = (scope: Scope, command: Command): Promise<Reply> =>
  integrationRequest(scope, command, "routing");
export const strategies = (t: T) => ({
  priority: t("Priorité fixe", "Fixed priority"),
  adaptive: t("Adaptatif", "Adaptive"),
  weighted: t("Répartition", "Weighted split"),
});
export const reasons = (t: T) => ({
  ...strategies(t),
  calibration: t("Équilibrage initial", "Initial balancing"),
  currency_override: t("Priorité par devise", "Currency priority"),
  no_eligible_provider: t("Aucun compte disponible", "No available account"),
  cooldown: t("En pause temporaire", "Cooling down"),
  unsupported: t(
    "Montant ou devise incompatible",
    "Unsupported amount or currency",
  ),
  disconnected: t("À connecter", "Not connected"),
  disabled: t("Hors de la règle", "Outside the policy"),
});
export const stamp = (at: string, t: T) =>
  new Intl.DateTimeFormat(t("fr-FR", "en-US"), {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(at));
export function errorText(error: unknown, t: T) {
  const code = error instanceof Error ? error.message : "unavailable";
  const labels: Record<string, string> = {
    invalid_request: t(
      "Vérifiez le montant, la référence et la règle.",
      "Check the amount, reference and policy.",
    ),
    invalid_weights: t(
      "Les parts doivent totaliser 100 %.",
      "Shares must add up to 100%.",
    ),
    stale_version: t(
      "La règle ou un compte a changé. Actualisez la page et vérifiez le parcours proposé.",
      "The rule or an account has changed. Refresh the page and review the proposed route.",
    ),
    no_eligible_provider: t(
      "Aucun PSP disponible. Vérifiez les comptes, la devise et les limites.",
      "No provider available. Check accounts, currency and limits.",
    ),
    routing_disabled: t(
      "Le routage réel est désactivé pour ce marchand.",
      "Live routing is disabled for this merchant.",
    ),
    stale_operation: t(
      "La vérification a expiré. Consultez le journal avant de continuer.",
      "The check expired. Review the log before continuing.",
    ),
  };
  return labels[code] ?? liveMessage(code, t, "stripe");
}

export function split(order: string[]) {
  const share = Math.floor(100 / order.length);
  return Object.fromEntries(
    order.map((id, index) => [id, share + Number(index < 100 % order.length)]),
  );
}
export function valid(policy: Policy) {
  if (!policy.order.length) return false;
  if (policy.strategy !== "weighted") return true;
  const values = policy.order.map((id) => policy.weights?.[id] ?? 0);
  return (
    values.every((n) => Number.isInteger(n) && n > 0) &&
    values.reduce((a, b) => a + b, 0) === 100
  );
}

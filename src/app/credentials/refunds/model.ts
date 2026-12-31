import { formatAmount } from "@payrako/ui";
import type { paths } from "../../../live-api";
import type { Scope } from "../../access/model";
import type { T } from "../../lib";
import { integrationRequest, explain } from "../model";
type Endpoint = paths["/v1/live/refunds"];
export type Panel =
  Endpoint["get"]["responses"][200]["content"]["application/json"];
export type Payment = Panel["payments"][number];
export type Refund = Panel["history"]["data"][number];
export type Command =
  Endpoint["post"]["requestBody"]["content"]["application/json"];
export type Sensitive = Extract<Command, { action: "settings" | "submit" }>;
export function read(scope: Scope, query = "", after?: string): Promise<Panel> {
  const command: Command | undefined =
    query || after ? { action: "search", query, after } : undefined;
  return integrationRequest(scope, command, "refunds");
}
export function history(
  scope: Scope,
  paymentId?: string,
  after?: string,
): Promise<Panel["history"]> {
  return integrationRequest(
    scope,
    { action: "history", paymentId, after } satisfies Command,
    "refunds",
  );
}
export const money = (n: number, currency: string, t: T) =>
  formatAmount(n, currency, t("fr-FR", "en-GB"));
export const labels = (t: T) => ({
  pending: t("En attente", "Pending"),
  unknown: t("À vérifier", "Unknown"),
  succeeded: t("Remboursé", "Refunded"),
  failed: t("Échec", "Failed"),
  reversed: t("Fonds retournés", "Reversed"),
  accepted: t("Accepté par Adyen", "Accepted by Adyen"),
});
export const blocks = (t: T) => ({
  unsupported: t(
    "Le remboursement par ce prestataire est indisponible pour ce parcours de paiement.",
    "This provider doesn’t offer refunds for this payment flow.",
  ),
  unconfirmed: t(
    "Le paiement doit être confirmé.",
    "The payment must be confirmed.",
  ),
  disabled: t("Les remboursements sont désactivés.", "Refunds are disabled."),
  disconnected: t(
    "Reconnectez le compte PSP utilisé pour ce paiement.",
    "Reconnect the original processor account.",
  ),
  capture_required: t(
    "Une preuve de capture et un webhook Adyen signé sont nécessaires.",
    "Capture evidence and a signed Adyen webhook are required.",
  ),
  review: t(
    "Vérifiez les débits et les contestations auprès du prestataire.",
    "Review debits and disputes with the processor.",
  ),
  complete: t(
    "La totalité du montant a été remboursée ou acceptée par le prestataire.",
    "The processor has accepted or completed refunds for the entire payment.",
  ),
  pending: t(
    "Remboursement en cours de vérification. Attendez le résultat avant de réessayer.",
    "This refund is being checked. Wait for the outcome before trying again.",
  ),
});
export function reason(e: unknown, t: T) {
  const code = e instanceof Error ? e.message : "unavailable";
  const reasons: Record<string, string> = {
    refund_amount: t(
      "Le montant dépasse le solde disponible.",
      "Amount exceeds the available balance.",
    ),
    idempotency_conflict: t(
      "Cette référence est déjà utilisée. Consultez la demande existante dans le journal.",
      "This reference is already in use. Check the existing request in the log.",
    ),
    refund_unverified: t(
      "Impossible de vérifier le débit initial et le solde auprès du PSP. Aucune demande de remboursement n’a été envoyée.",
      "The original charge and balance couldn’t be verified with the provider. No refund request was sent.",
    ),
    stale_version: t(
      "Le solde ou les réglages ont changé. Actualisez puis vérifiez la demande.",
      "Balance or settings changed. Refresh and review the request.",
    ),
    quota_exhausted: t(
      "Le plafond quotidien de remboursements est atteint.",
      "Daily refund limit reached.",
    ),
    ...Object.fromEntries(
      Object.entries(blocks(t)).map(([k, v]) => ["refund_" + k, v]),
    ),
  };
  return reasons[code] ?? explain(code, t);
}

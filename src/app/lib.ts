import { formatAmount, formatInstant } from "@payrako/ui";
import { scope } from "./access/context";
import { call } from "./actions";
import type { paths } from "../api";
export type Result<K extends keyof paths> = paths[K] extends {
  get: { responses: { 200: { content: { "application/json": infer T } } } };
}
  ? T
  : never;
export type Series = Result<"/v1/analytics">;
export type Detail = Result<"/v1/operations/{id}"> & {
  nextAction?:
    | { type: "redirect"; url: string; paymentMethod: string }
    | { type: "ussd"; paymentMethod: string };
};
export type List = Result<"/v1/operations">;
export type T = (fr: string, en: string) => string;
export const currencies = ["EUR", "USD", "JPY", "KWD", "GBP", "CAD", "XOF"];
const labels: Record<string, [string, string]> = {
  succeeded: ["Réussie", "Succeeded"],
  failed: ["Échec", "Failed"],
  approval: ["À approuver", "Approval required"],
  requires_action: ["À confirmer", "Action required"],
  processing: ["En cours", "Processing"],
  queued: ["En attente", "Queued"],
  unknown: ["À vérifier", "Needs review"],
  authorized: ["Autorisée", "Authorized"],
  expired: ["Expirée", "Expired"],
  captured: ["Capturée", "Captured"],
  returned: ["Retournée", "Returned"],
  canceled: ["Annulée", "Canceled"],
  payment: ["Paiement", "Payment"],
  refund: ["Remboursement", "Refund"],
  split: ["Répartition", "Split"],
  payout: ["Décaissement", "Payout"],
  transfer: ["Transfert", "Transfer"],
  recurring: ["Récurrence", "Recurring payment"],
  capture: ["Capture", "Capture"],
  cancel: ["Annulation", "Cancellation"],
  simulated: ["Simulé", "Simulated"],
  sandbox: ["Adaptateur de test", "Test connector"],
  unsupported: [
    "Opération ou devise indisponible",
    "Operation or currency unavailable",
  ],
  unavailable: ["Indisponible", "Unavailable"],
  unverified_adapter: ["Non vérifié", "Unverified"],
  confirmed: ["Confirmé", "Confirmed"],
  delivered: ["Livré", "Delivered"],
  dead: ["Échec définitif", "Delivery failed"],
  missing: ["Confirmation manquante", "Missing confirmation"],
  missing_effect: ["Effet manquant", "Expected transaction missing"],
  mismatch: ["Données incohérentes", "Details don’t match"],
  unexpected_effect: ["Effet inattendu", "Unexpected transaction"],
  contradictory_event: ["Événement contradictoire", "Conflicting event"],
  pending: ["En attente", "Pending"],
  accepted: ["Accepté", "Accepted"],
  rejected: ["Rejeté", "Rejected"],
  reversed: ["Extourné", "Reversed"],
  direct: ["Direct", "Direct"],
  hosted: ["Page hébergée", "Hosted checkout"],
  declined: ["Refusé", "Declined"],
  sent: ["Envoyé", "Sent"],
  currency_override: ["Priorité par devise", "Currency priority"],
  no_eligible_provider: ["Aucun PSP éligible", "No eligible provider"],
  sample: ["Exemple", "Sample"],
  not_sent: ["Non envoyé", "Not sent"],
  priority: ["Priorité", "Priority"],
  original_provider: ["PSP d’origine", "Original provider"],
  latency: ["Latence", "Response time"],
  weighted: ["Pondération", "Weighted"],
  success: ["Succès", "Success"],
  cost: ["Coût", "Cost"],
};
export function localized(value: string, t: T) {
  return Object.hasOwn(labels, value)
    ? t(...labels[value])
    : value.replaceAll("_", " ");
}
export const localeFor = (en: boolean) => (en ? "en-GB" : "fr-FR");
export function money(
  value: bigint | number | string,
  currency: string,
  en: boolean,
) {
  return formatAmount(value, currency, localeFor(en));
}
export function date(iso: string, en: boolean, seconds = false) {
  return formatInstant(iso, localeFor(en), seconds);
}
export async function request<Data>(
  path: string,
  body?: unknown,
  key?: string,
): Promise<Data> {
  // Reject offline writes immediately so reconnecting cannot submit a stale intent.
  if (body && !navigator.onLine) throw Error("offline");
  const result = await call(path, body, key, scope());
  if (result.error) {
    if (result.error === "environment_changed")
      window.dispatchEvent(new Event("payrako:stale"));
    if (result.error === "forbidden")
      window.dispatchEvent(new Event("payrako:forbidden"));
    if (result.error === "unauthorized")
      window.dispatchEvent(new Event("payrako:expired"));
    throw Error(result.error);
  }
  return result.data as Data;
}
export function exportCsv(name: string, rows: (string | number)[][]) {
  const csv = rows
    .map((row) =>
      row
        .map((cell) => '"' + String(cell).replaceAll('"', '""') + '"')
        .join(";"),
    )
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

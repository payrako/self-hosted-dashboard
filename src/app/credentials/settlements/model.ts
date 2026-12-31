import type { paths } from "../../../live-api";
import type { T } from "../../lib";
import type { Scope } from "../../access/model";
import { integrationRequest } from "../model";
import { liveMessage } from "../live/model";

type Endpoint = paths["/v1/live/settlements"]["post"];
export type Command = Endpoint["requestBody"]["content"]["application/json"];
type Reply = Endpoint["responses"][200]["content"]["application/json"];
export type View = Extract<Reply, { kind: "snapshot" }>;
export type Detail = Extract<Reply, { kind: "detail" }>;
export type Preview = Extract<Reply, { kind: "preview" }>;
export type Filter = Extract<Command, { action: "history" }>;
export type Statement = Extract<Command, { action: "preview" }>["file"];
export type Currency = Filter["currency"];
export type Task =
  | { action: "import" }
  | { action: "rate"; account?: View["accounts"][number] }
  | { action: "link"; id: string; credit: string | null; label: string }
  | { action: "retire"; kind: "rate" | "import"; id: string; label: string };
export type Controls = { t: T; edit: (task: Task) => void; disabled: boolean };
export const run = (scope: Scope, command: Command): Promise<Reply> =>
  integrationRequest(scope, command, "settlements");
export async function history(scope: Scope, filter: Filter) {
  const reply = await run(scope, filter);
  if (reply.kind !== "snapshot") throw Error("unavailable");
  return reply;
}
export async function detail(scope: Scope, id: string, entry?: string) {
  const reply = await run(scope, { action: "detail", id, entry });
  if (reply.kind !== "detail") throw Error("unavailable");
  return reply;
}
export const units = ["XOF", "EUR", "USD"] as const;
export const bankActions = (t: T): Record<string, string> => ({
  source_create: t("Source connectée", "Source connected"),
  source_pause: t("Source mise en pause", "Source paused"),
  source_resume: t("Source réactivée", "Source resumed"),
  source_schedule: t("Fréquence modifiée", "Schedule changed"),
  source_run: t("Synchronisation demandée", "Sync requested"),
  source_rotate: t("Clé de lecture remplacée", "Read credential replaced"),
  source_disconnect: t("Source déconnectée", "Source disconnected"),
  synchronized: t("Relevé synchronisé", "Statement synchronized"),
  import: t("Relevé importé", "Statement imported"),
  rate: t("Tarif ajouté", "Rate added"),
  link: t("Crédit associé", "Credit linked"),
  unlink: t("Crédit dissocié", "Credit unlinked"),
  retire_rate: t("Tarif retiré", "Rate withdrawn"),
  retire_import: t("Relevé retiré", "Statement withdrawn"),
});
export const sources = (t: T) => ({
  bank: t("Relevé bancaire", "Bank statement"),
  standard: t(
    "Versements PSP · format Payrako",
    "PSP payouts · Payrako format",
  ),
  stripe: "Stripe · Payout reconciliation",
  adyen: "Adyen · Settlement details",
});
export const issueNames = (t: T): Record<Detail["issues"][number], string> => ({
  refund_unknown: t("Remboursement non identifié", "Unidentified refund"),
  refund_duplicate: t(
    "Plusieurs débits pour la même référence",
    "Multiple debits with the same refund reference",
  ),
  refund_payment: t(
    "Paiement d’origine différent",
    "Different original payment",
  ),
  refund_amount: t(
    "Montant ou devise du remboursement différent",
    "Refund amount or currency mismatch",
  ),
  refund_state: t(
    "Débit sans confirmation valide du PSP",
    "Debit without valid PSP confirmation",
  ),
  refund_credit: t("Avoir incompatible avec le débit", "Credit note mismatch"),
  unknown_payment: t("Paiement introuvable", "Unknown payment"),
  not_confirmed: t("Paiement non confirmé", "Unconfirmed payment"),
  currency: t("Devise du paiement différente", "Payment currency mismatch"),
  amount: t("Montant du paiement incohérent", "Payment amount mismatch"),
  fee: t("Commission différente du contrat", "Fee differs from contract"),
  math: t("Net de ligne incorrect", "Line net mismatch"),
  missing_rate: t("Tarif manquant", "Missing rate"),
  payout_total: t("Total net incohérent", "Payout total mismatch"),
  bank_amount: t("Montant bancaire différent", "Credit amount mismatch"),
  bank_currency: t("Devise bancaire différente", "Bank currency mismatch"),
  bank_date: t("Crédit hors délai habituel", "Credit outside expected window"),
  ambiguous: t("Référence ambiguë", "Ambiguous reference"),
  source_changed: t("Donnée modifiée à la source", "Source data changed"),
  unpriced_fee: t(
    "Frais hors grille de paiement",
    "Fee outside payment schedule",
  ),
  missing_credit: t("Crédit manquant", "Missing credit"),
  adjustment: t("Ajustement à vérifier", "Review adjustment"),
});
export function describe(error: unknown, t: T) {
  const code = error instanceof Error ? error.message : "unavailable";
  const labels: Record<string, string> = {
    invalid_request: t(
      "Vérifiez les champs et la taille du fichier.",
      "Check the fields and file size.",
    ),
    settlement_account: t(
      "Vérifiez le compte PSP et le relevé sélectionné.",
      "Check the selected PSP account and statement.",
    ),
    settlement_amount: t(
      "Montant incorrect. Vérifiez le signe et les décimales de chaque montant.",
      "Invalid amount. Check the sign and decimal places for each amount.",
    ),
    settlement_currency: t(
      "Devises acceptées · XOF, EUR, USD.",
      "Supported currencies · XOF, EUR, USD.",
    ),
    settlement_duplicate: t(
      "Un identifiant ou un tarif existe déjà. Vérifiez les relevés actifs.",
      "Duplicate identifier or rate. Check active statements.",
    ),
    settlement_format: t(
      "CSV invalide. Vérifiez les en-têtes, les références, les dates et les limites.",
      "Invalid CSV. Check headers, references, dates and limits.",
    ),
    settlement_linked: t(
      "Dissociez les crédits associés manuellement avant de continuer.",
      "Unlink manually matched credits before continuing.",
    ),
    settlement_pair: t(
      "Ce crédit est indisponible ou le montant et la devise diffèrent.",
      "Credit unavailable or amount and currency differ.",
    ),
    settlement_unsupported: t(
      "Type de ligne ou conversion non pris en charge. Utilisez le format Payrako.",
      "Unsupported row or conversion. Use Payrako format.",
    ),
    stale_version: t(
      "Les données ont changé. Actualisez et vérifiez à nouveau.",
      "Data has changed. Refresh and review again.",
    ),
    not_found: t(
      "Versement introuvable. Vérifiez les relevés actifs et la référence du versement.",
      "Payout not found. Check the active statements and payout reference.",
    ),
  };
  return labels[code] ?? liveMessage(code, t, "stripe");
}
export function money(value: number | null, currency: string, t: T) {
  if (value === null) return "—";
  const digits = currency === "XOF" ? 0 : 2;
  return (
    new Intl.NumberFormat(t("fr-FR", "en-US"), {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value / (digits ? 100 : 1)) +
    " " +
    currency
  );
}
export const day = (date: string, t: T) =>
  new Intl.DateTimeFormat(t("fr-FR", "en-US"), {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(date));
export function tariff(rate: View["rates"][number], t: T) {
  const percent = (rate.bps / 100).toLocaleString(t("fr-FR", "en-US"));
  return percent + " % + " + money(rate.fixed, rate.currency, t);
}
export function amount(raw: string, whole: boolean, max: number) {
  const m = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(raw.trim());
  if (!m || (whole && m[2])) throw Error("settlement_amount");
  const value = whole
    ? Number(m[1])
    : Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  if (value > max) throw Error("settlement_amount");
  return value;
}

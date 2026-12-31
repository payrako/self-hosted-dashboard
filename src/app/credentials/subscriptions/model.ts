import type { paths } from "../../../live-api";
import { formatAmount, formatInstant } from "@payrako/ui";
import type { Scope } from "../../access/model";
import type { T } from "../../lib";
import { explain, integrationRequest } from "../model";

type Endpoint = paths["/v1/live/subscriptions"];
export type Panel =
  Endpoint["get"]["responses"][200]["content"]["application/json"];
export type Row = Panel["data"][number];
export type Command =
  Endpoint["post"]["requestBody"]["content"]["application/json"];
type Reply = Endpoint["post"]["responses"][200]["content"]["application/json"];
export type Detail = Extract<Reply, { history: unknown }>;
export type Terms = Extract<Command, { action: "create" }>["input"];
export type Filter = Pick<
  Extract<Command, { action: "search" }>,
  "reference" | "status"
>;
export type Task =
  | { kind: "create" | "settings"; panel: Panel }
  | { kind: "pause" | "resume" | "cancel" | "link"; row: Row };
export function send(scope: Scope, c: Command): Promise<Reply> {
  return integrationRequest(scope, c, "subscriptions");
}
export function list(
  scope: Scope,
  filter: Filter,
  after?: string,
): Promise<Panel> {
  const c: Command = { action: "search", ...filter, after };
  return integrationRequest(
    scope,
    filter.reference || filter.status || after ? c : undefined,
    "subscriptions",
  );
}
export function detail(scope: Scope, id: string): Promise<Detail> {
  return integrationRequest(
    scope,
    { action: "detail", id } satisfies Command,
    "subscriptions",
  );
}
export const money = (r: Pick<Row, "amount" | "currency">, t: T) =>
  formatAmount(r.amount, r.currency, t("fr-FR", "en-GB"));
export const instant = (v: string, t: T) =>
  formatInstant(v, t("fr-FR", "en-GB")) + " UTC";
export const labels = (t: T) => ({
  pending: t("À autoriser", "Awaiting consent"),
  active: t("Actif", "Active"),
  due: t("À régler", "Due"),
  processing: t("En cours", "Processing"),
  paused: t("En pause", "Paused"),
  past_due: t("Impayé", "Past due"),
  review: t("À vérifier", "In review"),
  cancelled: t("Résilié", "Cancelled"),
  completed: t("Terminé", "Completed"),
  expired: t("Expiré", "Expired"),
});
export const periods = (t: T) => ({
  week: t("Semaine", "Week"),
  month: t("Mois", "Month"),
  year: t("Année", "Year"),
});
export const ended = (s: Row) =>
  ["cancelled", "completed", "expired"].includes(s.status);
export function reason(code: string, t: T) {
  const messages: Record<string, string> = {
    stale_version: t(
      "L’abonnement a changé. Fermez et actualisez avant de confirmer.",
      "This subscription changed. Close and refresh before confirming.",
    ),
    invalid_amount: t(
      "Vérifiez le montant et le plafond du marchand.",
      "Check the amount and the merchant limit.",
    ),
    subscription_disabled: t(
      "L’encaissement récurrent est désactivé.",
      "Subscription payments are disabled.",
    ),
    subscription_unavailable: t(
      "Vérifiez le compte PSP d’origine et son webhook.",
      "Check the original PSP account and webhook.",
    ),
    invalid_subscription_state: t(
      "Cette action n’est plus disponible. Actualisez le dossier.",
      "This action is unavailable. Refresh the subscription.",
    ),
    idempotency_conflict: t(
      "Cette référence ou demande existe déjà. Vérifiez les abonnements.",
      "Reference or request already used. Check existing subscriptions.",
    ),
    payment_failed: t(
      "Le payeur doit autoriser un nouveau paiement depuis son lien privé.",
      "The payer must authorize a new payment from the private link.",
    ),
    mandate_unverified: t(
      "Paiement confirmé. Vérifiez séparément l’autorisation de renouvellement.",
      "Payment confirmed. Check the renewal authorization separately.",
    ),
    payment_unverified: t(
      "En attente de confirmation du PSP. Aucune nouvelle demande ne sera envoyée automatiquement.",
      "Awaiting provider confirmation. No further request will be sent automatically.",
    ),
    collection_paused: t(
      "Vérifiez le compte d’origine et les autorisations avant la reprise.",
      "Check the original account and permissions before resuming.",
    ),
    quota_exhausted: t(
      "Plafond journalier atteint. Vérifiez les limites avant la reprise.",
      "Daily limit reached. Check limits before resuming.",
    ),
    link_unavailable: t(
      "Le lien n’est plus disponible.",
      "The link is no longer available.",
    ),
  };
  return messages[code] ?? explain(code, t);
}

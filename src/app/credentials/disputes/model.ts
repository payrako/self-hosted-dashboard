import type { paths } from "../../../live-api";
import { formatAmount, formatInstant } from "@payrako/ui";
import type { Scope } from "../../access/model";
import type { T } from "../../lib";
import { explain, integrationRequest } from "../model";

type Endpoint = paths["/v1/live/disputes"];
export type Panel =
  Endpoint["get"]["responses"][200]["content"]["application/json"];
export type Row = Panel["data"][number];
export type Command =
  Endpoint["post"]["requestBody"]["content"]["application/json"];
type Reply = Endpoint["post"]["responses"][200]["content"]["application/json"];
export type Detail = Extract<Reply, { history: unknown }>;
export type Options = Extract<Reply, { strategies: unknown }>;
export type ResponseInput = Extract<Command, { action: "respond" }>["input"];
export type Filter = Omit<
  Extract<Command, { action: "search" }>,
  "action" | "after"
>;
export type Task =
  { kind: "settings"; view: Panel } | { kind: "respond"; row: Detail };

export function search(
  scope: Scope,
  filters: Filter,
  after?: string,
): Promise<Panel> {
  const command: Command = { action: "search", ...filters, after };
  return integrationRequest(
    scope,
    filters.provider || filters.query || filters.status || after
      ? command
      : undefined,
    "disputes",
  );
}
export function detail(scope: Scope, id: string): Promise<Detail> {
  return integrationRequest(
    scope,
    { action: "detail", id } satisfies Command,
    "disputes",
  );
}
export async function requirements(scope: Scope, row: Row): Promise<Options> {
  const result: Options = await integrationRequest(
    scope,
    { action: "requirements", id: row.id } satisfies Command,
    "disputes",
  );
  if (result.revision !== row.revision) throw Error("stale_version");
  return result;
}
export const money = (r: Row, t: T) =>
  formatAmount(r.amount, r.currency, t("fr-FR", "en-GB"));
export const instant = (v: string, t: T) =>
  formatInstant(v, t("fr-FR", "en-GB")) + " UTC";
export const labels = (t: T) => ({
  inquiry: t("Demande d’information", "Inquiry"),
  needs_response: t("À traiter", "Needs response"),
  under_review: t("En examen", "Under review"),
  reversed: t("Restitution provisoire", "Provisional reversal"),
  accepted: t("Accepté", "Accepted"),
  won: t("Gagné", "Won"),
  lost: t("Perdu", "Lost"),
  closed: t("Clôturé", "Closed"),
  review: t("À vérifier", "Check required"),
});
export const outcomes = (t: T) => ({
  sent: t("Transmise", "Sent"),
  failed: t("Refusée", "Rejected"),
  unknown: t("Envoi à vérifier", "Submission unconfirmed"),
  none: t("Aucune réponse", "No response"),
});
export const funds = (t: T) => ({
  withdrawn: t("Débit signalé", "Debit reported"),
  reinstated: t("Restitution signalée", "Reinstatement reported"),
  unreported: t("Aucun mouvement signalé", "No movement reported"),
});
export const sources = (t: T) => ({
  lookup: t("Vérification PSP", "Processor check"),
  webhook: t("Notification PSP", "Processor notification"),
  accept: t("Acceptation demandée", "Acceptance requested"),
  defend: t("Défense préparée", "Defense prepared"),
  sent: t("Réponse transmise", "Response sent"),
  failed: t("Réponse refusée", "Response rejected"),
});
export const actionNeeded = (r: Row) =>
  ["inquiry", "needs_response"].includes(r.status) &&
  ["none", "failed"].includes(r.response);
export function reason(e: unknown, t: T) {
  const code = e instanceof Error ? e.message : "unavailable";
  const messages: Record<string, string> = {
    dispute_disabled: t(
      "Les réponses sont désactivées pour ce marchand.",
      "Responses are disabled for this merchant.",
    ),
    invalid_dispute_action: t(
      "Le prestataire ne propose plus cette option. Actualisez le dossier.",
      "The provider no longer offers this option. Refresh the case.",
    ),
    invalid_dispute_state: t(
      "Ce dossier n’accepte plus de réponse. Actualisez son historique.",
      "This case no longer accepts responses. Refresh its history.",
    ),
    dispute_expired: t(
      "Le délai de réponse est dépassé.",
      "The response deadline has passed.",
    ),
    dispute_unverified: t(
      "Le dossier n’a pas pu être vérifié. Consultez le prestataire avant de répondre.",
      "We could not verify this case. Check with the processor before responding.",
    ),
    dispute_disconnected: t(
      "Reconnectez le compte PSP d’origine.",
      "Reconnect the original processor account.",
    ),
    invalid_evidence: t(
      "Vérifiez le texte, le format et la taille des pièces.",
      "Check the text, file format and size.",
    ),
    evidence_required: t(
      "Ajoutez les pièces demandées par le prestataire.",
      "Attach the documents required by the processor.",
    ),
    stale_version: t(
      "Le dossier ou ses paramètres ont changé. Fermez-le et ouvrez-le à nouveau.",
      "The case or its settings have changed. Close and reopen the case.",
    ),
    idempotency_conflict: t(
      "Cette demande a déjà été utilisée. Vérifiez le dossier.",
      "This request was already used. Check the case.",
    ),
  };
  return messages[code] ?? explain(code, t);
}

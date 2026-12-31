import type { paths } from "../../../live-api";
import type { Scope } from "../../access/model";
import type { T } from "../../lib";
import { integrationRequest } from "../model";
import { liveMessage } from "../live/model";
type Endpoint = paths["/v1/live/monitor"];
export type View =
  Endpoint["get"]["responses"][200]["content"]["application/json"];
type Command = Endpoint["post"]["requestBody"]["content"]["application/json"];
type Reply = Endpoint["post"]["responses"][200]["content"]["application/json"];
export type Filter = Extract<Command, { action: "history" }>;
export type Section = Filter["section"];
export type Task = { version: number; host: string | null } & (
  | { action: "destination" | "disconnect" }
  | { action: "replay"; id: string; event: string; orderId: string | null }
);
export const initial: Filter = {
  action: "history",
  section: "payments",
  open: false,
  page: 0,
};
export const load = (scope: Scope, filter: Filter): Promise<View> =>
  integrationRequest(scope, filter, "monitor");
export const change = (
  scope: Scope,
  command: Exclude<Command, Filter>,
): Promise<Reply> => integrationRequest(scope, command, "monitor");
export function describe(error: unknown, t: T) {
  const code = error instanceof Error ? error.message : "unavailable";
  const messages: Record<string, string> = {
    webhook_test_failed: t(
      "Échec du test. Vérifiez la signature sur votre serveur, puis répondez avec un statut 2xx et l’identifiant dans l’en-tête Payrako-Ack.",
      "Test failed. Verify the signature on your server, then return a 2xx status with the ID in the Payrako-Ack header.",
    ),
    invalid_request: t(
      "Utilisez une URL HTTPS publique sans identifiants, paramètres ni fragment.",
      "Use a public HTTPS URL without credentials, query parameters or fragment.",
    ),
    stale_version: t(
      "Les données ont changé. Actualisez avant de continuer.",
      "Data changed. Refresh before continuing.",
    ),
    not_replayable: t(
      "Cet envoi ne peut plus être rejoué.",
      "This delivery can no longer be replayed.",
    ),
  };
  return messages[code] ?? liveMessage(code, t, "stripe");
}
export function labels(t: T): Record<string, string> {
  return {
    pending: t("En attente", "Pending"),
    confirmed: t("Confirmé", "Confirmed"),
    declined: t("Refusé ou expiré", "Declined or expired"),
    rejected: t("Rejeté", "Rejected"),
    unknown: t("À vérifier", "Uncertain"),
    checking: t("Contrôle en cours", "Checking"),
    expired: t("Délai dépassé", "Timed out"),
    superseded: t("Remplacé", "Superseded"),
    confirmedAdyen: t("Autorisé", "Authorised"),
    conflict: t("Données incohérentes", "Conflicting data"),
    unmatched: t("Paiement introuvable", "Unmatched payment"),
    unchanged: t("Sans changement", "Unchanged"),
    missing: t("Référence manquante", "Missing reference"),
    scheduled: t("Contrôle planifié", "Check scheduled"),
    manual: t("Manuel", "Manual"),
    webhook: t("Suite au webhook", "Webhook"),
    poll: t("Automatique", "Automatic"),
    queued: t("En file", "Queued"),
    dead: t("Échec", "Failed"),
    delivered: t("Livré", "Delivered"),
    sending: t("Envoi en cours", "Sending"),
    cancelled: t("Annulé", "Cancelled"),
    ack: t("Accusé manquant", "Missing acknowledgement"),
    blocked: t("Destination bloquée", "Blocked destination"),
    unavailable: t("Clé indisponible", "Key unavailable"),
    network: t("Connexion impossible", "Connection failed"),
    http: t("Réponse en erreur", "HTTP error"),
    provider: t("PSP indisponible", "PSP unavailable"),
    unverified: t("Résultat non vérifié", "Unverified result"),
    credentials: t("Accès refusé", "Access denied"),
    throttled: t("Limite atteinte", "Rate limited"),
    dispatch: t("Envoi au PSP", "Submitting to provider"),
    invalid: t("Requête refusée", "Invalid request"),
  };
}

export function receiptReasons(t: T): Record<string, string> {
  return {
    amount: t("Montant différent", "Amount mismatch"),
    currency: t("Devise différente", "Currency mismatch"),
    store: t("Compte PSP différent", "Different provider account"),
    reference: t("Référence différente", "Reference mismatch"),
    attempt: t("Tentative différente", "Attempt mismatch"),
    method: t("Moyen de paiement différent", "Payment method mismatch"),
    terminal: t("Paiement déjà clôturé", "Payment already closed"),
    event: t(
      "Contenu modifié pour le même événement",
      "Event ID reused with changed data",
    ),
  };
}

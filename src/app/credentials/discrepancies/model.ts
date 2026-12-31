import type { paths } from "../../../live-api";
import type { T } from "../../lib";
import type { Scope } from "../../access/model";
import type { Go } from "../../navigation";
import { integrationRequest } from "../model";
import { issueNames } from "../settlements/model";
import { liveMessage } from "../live/model";

type Api = paths["/v1/live/settlements/cases"]["post"];
export type Command = Api["requestBody"]["content"]["application/json"];
type Reply = Api["responses"][200]["content"]["application/json"];
export type View = Extract<Reply, { kind: "snapshot" }>;
export type Detail = Extract<Reply, { kind: "detail" }>;
export type Ticket = View["cases"][number];
export type Filter = Extract<Command, { action: "history" }>;
export type Decision = Extract<Command, { note: string }>["action"];
export type Task =
  | { action: "configure"; view: View }
  | { action: "retry"; event: Detail["events"][number] }
  | { action: Decision; item: Ticket };
export const requestCase = (scope: Scope, command: Command): Promise<Reply> =>
  integrationRequest(scope, command, "cases");
export async function snapshot(scope: Scope, filter: Filter) {
  const reply = await requestCase(scope, filter);
  if (reply.kind !== "snapshot") throw Error("unavailable");
  return reply;
}
export async function getCase(scope: Scope, id: string, page: number) {
  const reply = await requestCase(scope, { action: "detail", id, page });
  if (reply.kind !== "detail") throw Error("unavailable");
  return reply;
}
export async function summary(scope: Scope) {
  const reply = await requestCase(scope, { action: "summary" });
  if (reply.kind !== "summary") throw Error("unavailable");
  return reply;
}
export const filters = (t: T) => ({
  active: t("À traiter", "Open"),
  critical: t("Critiques", "Critical"),
  mine: t("Mes dossiers", "Assigned to me"),
  unread: t("Non lus", "Unread"),
  deferred: t("Reportés", "Deferred"),
  accepted: t("Acceptés", "Accepted"),
  resolved: t("Résolus", "Resolved"),
  failed: t("Alertes en échec", "Failed alerts"),
  all: t("Tous les dossiers", "All cases"),
});
export const kinds = (t: T) => ({
  payout: t("Versement PSP", "PSP payout"),
  credit: t("Crédit bancaire", "Bank credit"),
  refund: t("Remboursement", "Refund"),
  payment: t("Paiement", "Payment"),
  receipt: t("Notification PSP", "PSP receipt"),
  source: t("Source de relevés", "Statement source"),
  delivery: t("Envoi webhook", "Webhook delivery"),
});
export const names = (t: T) => ({
  ...issueNames(t),
  refund_missing: t(
    "Débit absent du relevé PSP",
    "Refund missing from PSP statement",
  ),
  refund_unresolved: t(
    "Confirmation du PSP attendue",
    "Awaiting provider confirmation",
  ),
  refund_unsettled: t(
    "Avoir sans remboursement abouti",
    "Credit note without a successful refund",
  ),
  orphan_credit: t("Crédit sans versement associé", "Unlinked bank credit"),
  unallocated: t(
    "Paiement confirmé sans versement",
    "Confirmed payment without payout",
  ),
  overdue: t("Confirmation en retard", "Confirmation overdue"),
  receipt_conflict: t("Notification incohérente", "Conflicting receipt"),
  unmatched_receipt: t("Notification sans correspondance", "Unmatched receipt"),
  source_failure: t("Synchronisation interrompue", "Statement sync stopped"),
  delivery_failed: t("Notification non livrée", "Delivery failed"),
});
export const states = (t: T) => ({
  open: t("À traiter", "Open"),
  accepted: t("Accepté", "Accepted"),
  deferred: t("Reporté", "Deferred"),
  resolved: t("Résolu", "Resolved"),
});
export const actions = (t: T) => ({
  claim: t("Prendre en charge", "Assign to me"),
  release: t("Libérer le dossier", "Unassign"),
  defer: t("Reporter", "Defer"),
  reopen: t("Rouvrir", "Reopen"),
  accept: t("Accepter l’écart", "Accept discrepancy"),
  note: t("Ajouter une note", "Add note"),
  retry: t("Renvoyer l’alerte", "Retry alert"),
  configure: t("Règles et alertes", "Rules and alerts"),
});
export const events = (t: T) => ({
  opened: t("Écart détecté", "Discrepancy detected"),
  changed: t("Pièces modifiées", "Evidence changed"),
  resolved: t("Résolution automatique", "Automatically resolved"),
  reopened: t("Nouvel écart détecté", "New discrepancy detected"),
  reminder: t("Fin du report", "Deferral ended"),
  escalated: t(
    "Délai dépassé · priorité critique",
    "Deadline passed · critical priority",
  ),
  claim: t("Dossier pris en charge", "Case claimed"),
  release: t("Dossier libéré", "Case released"),
  defer: t("Traitement reporté", "Review deferred"),
  accept: t("Écart accepté", "Discrepancy accepted"),
  reopen: t("Dossier rouvert", "Case reopened"),
  note: t("Note ajoutée", "Note added"),
  retry: t("Renvoi d’alerte demandé", "Alert replay requested"),
  configure: t("Règles des écarts modifiées", "Case rules changed"),
});
export function explain(error: unknown, t: T) {
  const code = error instanceof Error ? error.message : "unavailable";
  const messages: Record<string, string> = {
    case_destination: t(
      "Vérifiez la destination dans Rapprochement réel avant d’activer les alertes.",
      "Verify the destination in Live reconciliation before enabling alerts.",
    ),
    case_assigned: t(
      "Ce dossier est déjà attribué. Retirez son responsable avant de le réattribuer.",
      "This case is already assigned. Unassign it before choosing a new owner.",
    ),
    stale_version: t(
      "Le dossier ou les justificatifs ont changé. Relancez le contrôle avant de continuer.",
      "The case or its evidence has changed. Run the check again before continuing.",
    ),
    invalid_request: t(
      "Vérifiez les champs et les limites indiquées.",
      "Check the fields and limits.",
    ),
    not_found: t(
      "Dossier indisponible pour ce marchand.",
      "Case unavailable for this merchant.",
    ),
  };
  return messages[code] ?? liveMessage(code, t, "stripe");
}
export function evidenceLink(item: Ticket, go: Go) {
  const { kind, subject, evidence: e } = item;
  if (kind === "refund")
    return go("reviews", {
      status: "bank",
      section: "refunds",
      search: subject,
      currency: e.currency ?? undefined,
      days: e.date.slice(0, 7),
    });
  if (kind === "source") return go("reviews", { status: "sources" });
  if (
    kind === "credit" ||
    kind === "payout" ||
    e.issues.includes("unallocated")
  )
    return go("reviews", {
      status: "bank",
      section: kind === "payment" ? "payments" : kind,
      days: e.date.slice(0, 7),
      currency: e.currency ?? undefined,
      search:
        kind === "payout" && item.state !== "resolved" ? subject : undefined,
    });
  return go("reviews", {
    status: "live",
    section:
      kind === "receipt"
        ? "receipts"
        : kind === "delivery"
          ? "deliveries"
          : "payments",
  });
}

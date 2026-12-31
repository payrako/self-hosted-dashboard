import type { paths } from "../../../live-api";
import type { Scope } from "../../access/model";
import type { T } from "../../lib";
import { integrationRequest } from "../model";
import { reason as refundMessage } from "../refunds/model";
import { periods, reason } from "../subscriptions/model";

type Route = paths["/v1/live/billing"];
export type Panel =
  Route["get"]["responses"][200]["content"]["application/json"];
type Request = Route["post"]["requestBody"]["content"]["application/json"];
type Reply = Route["post"]["responses"][200]["content"]["application/json"];
export type Command = Extract<Request, { action: "write" }>["command"];
export type Input<K extends Command["action"]> = Extract<
  Command,
  { action: K }
>["input"];
export type Profile = NonNullable<Panel["profile"]>;
export type Plan = Panel["plans"][number];
export type Product = Panel["products"][number];
export type Agreement = Panel["agreements"][number];
export type Invoice = Panel["invoices"]["data"][number];
export type Detail = Extract<Reply, { invoice: unknown }>;
export type Rule = Panel["taxRules"][number];
export type Basket = NonNullable<Input<"enroll">["basket"]>;
export type Preview = Extract<Reply, { country: string; lines: unknown }>;
export type Task =
  | { kind: "tax"; rule?: Rule }
  | { kind: "credit"; detail: Detail }
  | {
      kind: "refundCredit";
      detail: Detail;
      note: Detail["creditNotes"][number];
    }
  | { kind: "settings" | "product" }
  | { kind: "plan"; product: Product }
  | { kind: "enroll"; plan: Plan }
  | { kind: "archive"; item: Plan | Product }
  | { kind: "quote"; row: Agreement; plan: Plan };
export const call = (scope: Scope, command: Request): Promise<Reply> =>
  integrationRequest(scope, command, "billing");
export const load = (scope: Scope): Promise<Panel> =>
  integrationRequest(scope, undefined, "billing");
export const catalog = (
  scope: Scope,
  reference?: string,
  after?: string,
): Promise<Pick<Panel, "agreements" | "nextCursor">> =>
  integrationRequest(
    scope,
    { action: "catalog", reference, after } satisfies Request,
    "billing",
  );
export const page = (
  scope: Scope,
  reference?: string,
  status?: Invoice["status"],
  after?: string,
): Promise<Panel["invoices"]> =>
  integrationRequest(
    scope,
    { action: "search", reference, status, after } satisfies Request,
    "billing",
  );
export const detail = (scope: Scope, id: string): Promise<Detail> =>
  integrationRequest(
    scope,
    { action: "detail", id } satisfies Request,
    "billing",
  );
export async function download(scope: Scope, id: string, noteId?: string) {
  const r = await call(
    scope,
    noteId ? { action: "creditPdf", id, noteId } : { action: "pdf", id },
  );
  if (
    !("base64" in r) ||
    r.contentType !== "application/pdf" ||
    !r.base64.startsWith("JVBER") ||
    !(
      noteId ? /^CN-[0-9]{4}-[0-9]{6,}\.pdf$/ : /^INV-[0-9]{4}-[0-9]{6,}\.pdf$/
    ).test(r.filename)
  )
    throw Error("unavailable");
  const bytes = Uint8Array.from(atob(r.base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: r.contentType })),
    a = document.createElement("a");
  a.href = url;
  a.download = r.filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export const cadence = (t: T) => ({
  ...periods(t),
  once: t("Paiement unique", "One time"),
});
export const states = (t: T) => ({
  open: t("À régler", "Open"),
  paid: t("Payée", "Paid"),
  authorized: t("Autorisé", "Authorized"),
  overdue: t("En retard", "Overdue"),
  review: t("À vérifier", "In review"),
  processing: t("En cours", "Processing"),
  void: t("Annulée", "Void"),
});
export function message(code: string, t: T) {
  if (code.startsWith("refund_") || code === "quota_exhausted")
    return refundMessage(new Error(code), t);
  const labels: Record<string, string> = {
    credit_not_paid: t(
      "Pour rembourser un avoir, la facture doit avoir été payée avant l’émission de l’avoir.",
      "You can refund a credit note only if the invoice was paid before the credit note was issued.",
    ),
    credit_refund_conflict: t(
      "Le statut du remboursement a changé. Actualisez la facture et consultez le journal des remboursements.",
      "The refund status has changed. Refresh the invoice and check the refund log.",
    ),
    amount_exceeded: t(
      "Le total dépasse le plafond du marchand. Réduisez les quantités ou vérifiez les limites dans API réelle.",
      "The total exceeds the merchant’s collection limit. Reduce quantities or check the limits under Live API.",
    ),
    invalid_tax: t(
      "Vérifiez le taux, la mention et l’identifiant fiscal du client en cas d’autoliquidation.",
      "Check the rate and tax statement. Reverse charges require a customer tax ID.",
    ),
    tax_rule_unavailable: t(
      "La règle a changé. Actualisez les taxes et vérifiez le total.",
      "Tax rule changed. Refresh and review the total.",
    ),
    incompatible_lines: t(
      "Vérifiez la devise, la fréquence et la durée de l’essai des tarifs.",
      "Check currency, cadence and trial length.",
    ),
    credit_limit: t(
      "Vérifiez les montants par ligne. Le solde doit être nul ou atteindre le minimum du prestataire.",
      "Check each amount. The balance must be zero or meet the processor minimum.",
    ),
    credit_conflict: t(
      "La facture a changé ou ne permet plus d’avoir. Actualisez ses détails.",
      "The invoice has changed or is no longer eligible for credit. Refresh the invoice details.",
    ),
    close_required: t(
      "Confirmez la clôture du contrat pour solder cette facture.",
      "Confirm agreement closure to clear this balance.",
    ),
    billing_disabled: t(
      "La facturation est désactivée pour ce marchand.",
      "Billing is disabled for this merchant.",
    ),
    invalid_amount: t(
      "Vérifiez le montant et la devise.",
      "Check amount and currency.",
    ),
    invalid_trial: t(
      "La période d’essai exige un tarif récurrent.",
      "Trials require recurring pricing.",
    ),
    invalid_reminders: t(
      "Vérifiez le canal et les délais de relance. Indiquez les jours par ordre croissant, sans doublon.",
      "Check the reminder channel and schedule. Enter the days in ascending order without duplicates.",
    ),
    billing_conflict: t(
      "Vérifiez le code unique, les paiements et les changements en cours.",
      "Check unique codes, payments and pending price changes.",
    ),
    plan_archived: t(
      "Tarif archivé. Actualisez la liste.",
      "Archived price. Refresh the list.",
    ),
    proration_limit: t(
      "Le prorata dépasse les limites de paiement. Choisissez la prochaine période.",
      "Adjustment outside payment limits. Choose next period.",
    ),
    invalid_request: t(
      "Vérifiez les champs et utilisez des caractères latins.",
      "Check the fields and use Latin characters.",
    ),
  };
  return labels[code] ?? reason(code, t);
}
export function alternatives(plan: Plan, all: Plan[]) {
  return all.filter(
    (p) =>
      p.id !== plan.id &&
      !p.archived &&
      p.currency === plan.currency &&
      p.productId === plan.productId &&
      p.cadence === plan.cadence &&
      p.taxBps === plan.taxBps,
  );
}

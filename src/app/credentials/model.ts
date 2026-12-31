import { binding } from "../access/context";
import type { paths } from "../../credentials-api";
import type { Scope } from "../access/model";
import type { T } from "../lib";
import { message } from "../access/model";

type Routes = paths["/v1/credentials"];
export type Inventory =
  Routes["get"]["responses"][200]["content"]["application/json"];
type SandboxCommand =
  Routes["post"]["requestBody"]["content"]["application/json"];
type Reply = Routes["post"]["responses"][200]["content"]["application/json"];
export type Permission =
  | Inventory["keys"][number]["scopes"][number]
  | "billing"
  | "fiscal"
  | "reconciliation";
type WithPermissions<X> = X extends { scopes: unknown }
  ? Omit<X, "scopes"> & { scopes: Permission[] }
  : X;
export type Key = WithPermissions<Inventory["keys"][number]>;
export type Command = WithPermissions<SandboxCommand>;
export type Profile = Inventory["profiles"][number];
export type RecordInfo = Inventory["credentials"][number];
export type Task =
  | { action: "issue" }
  | { action: "rotate" | "edit" | "revoke"; item: Key }
  | {
      action: "store" | "check" | "forget";
      profile: Profile;
      entry?: RecordInfo;
    };
export const permissionNames = (t: T): Record<Permission, string> => ({
  read: t("Lecture", "Read"),
  payments: t("Encaissements", "Payments"),
  refunds: t("Remboursements", "Refunds"),
  transfers: t("Transferts et répartitions", "Transfers and splits"),
  billing: t("Facturation", "Billing"),
  reconciliation: t(
    "Consulter le rapprochement des remboursements",
    "View refund reconciliation",
  ),
  fiscal: t("Taxes et avoirs", "Tax and credit notes"),
  subscriptions: t("Abonnements", "Subscriptions"),
  disputes: t("Litiges", "Disputes"),
  webhooks: t("Renvoi de webhooks", "Webhook replay"),
  routing: t("Publication du routage", "Publish routing"),
});
export const actionNames = (
  t: T,
): Record<Command["action"] | "rewrap", string> => ({
  issue: t("Clé API créée", "API key created"),
  edit: t("Clé API modifiée", "API key updated"),
  rotate: t("Clé API renouvelée", "API key rotated"),
  revoke: t("Clé API révoquée", "API key revoked"),
  store: t("Identifiants enregistrés", "Credentials stored"),
  check: t("Contrôle local réussi", "Local check passed"),
  forget: t("Identifiants supprimés", "Credentials removed"),
  rewrap: t("Clé du coffre renouvelée", "Vault key rotated"),
});
export function explain(code: string, t: T) {
  const labels: Record<string, string> = {
    checkout_disabled: t(
      "La page de paiement est désactivée pour ce marchand.",
      "Checkout is disabled for this merchant.",
    ),
    checkout_submitted: t(
      "Le paiement a déjà commencé. Actualisez la liste.",
      "Payment has started. Refresh sessions.",
    ),
    invalid_limit: t(
      "Ces limites dépassent le plafond autorisé.",
      "These limits exceed the authorized ceiling.",
    ),
    merchant_api_disabled: t(
      "Ce marchand n’est pas autorisé à utiliser l’API réelle.",
      "The live API has not been enabled for this merchant.",
    ),
    mfa_setup_required: t(
      "Activez la double authentification pour gérer les clés réelles.",
      "Enable two-factor authentication to manage live keys.",
    ),
    live_off: t(
      "Le service de paiements réels est désactivé.",
      "The live service is disabled.",
    ),
    invalid_credentials_format: t(
      "Vérifiez les identifiants de test et leur format.",
      "Check the test credentials and their format.",
    ),
    vault_unavailable: t(
      "Le coffre ne peut pas ouvrir cette version. Vérifiez sa configuration.",
      "Vault unavailable for this version. Check the keyring.",
    ),
    inactive_key: t(
      "Cette clé n’est plus active. Actualisez la liste des clés.",
      "This key is no longer active. Refresh the key list.",
    ),
    key_limit: t(
      "Limite de 20 clés actives atteinte. Révoquez une clé inutilisée.",
      "20 active keys reached. Revoke an unused key.",
    ),
    tenant_suspended: t(
      "Ce marchand est suspendu.",
      "This merchant is suspended.",
    ),
    offline: t(
      "Hors connexion. Reconnectez-vous.",
      "Offline. Reconnect first.",
    ),
    unavailable: t(
      "Résultat non confirmé. Actualisez la liste avant de réessayer.",
      "Outcome unconfirmed. Refresh the list before trying again.",
    ),
  };
  return labels[code] ?? message(code, t);
}
export async function credentials(scope: Scope): Promise<Inventory>;
export async function credentials(
  scope: Scope,
  command: Command,
): Promise<Reply>;
export async function credentials(scope: Scope, command?: Command) {
  if (
    command &&
    "scopes" in command &&
    (command.scopes.includes("reconciliation") ||
      command.scopes.includes("billing") ||
      command.scopes.includes("fiscal"))
  )
    throw Error("invalid_scope");
  return integrationRequest(scope, command, false);
}
export async function integrationRequest(
  scope: Scope,
  command: unknown,
  live:
    | false
    | "operations"
    | "overview"
    | "billing"
    | "subscriptions"
    | "disputes"
    | "refunds"
    | "checkout"
    | "keys"
    | "jeko"
    | "stripe"
    | "adyen"
    | "routing"
    | "monitor"
    | "settlements"
    | "sources"
    | "cases"
    | "notifications",
) {
  if (!navigator.onLine) throw Error("offline");
  const context = binding();
  if (!context || context.environment !== (live ? "production" : "sandbox"))
    throw Error("environment_changed");
  const res = await fetch(live ? "/credentials/live" : "/credentials/access", {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      "X-Payrako-Intent": live ? "live-" + live : "integration",
    },
    body: JSON.stringify({ ...scope, binding: context, command }),
  });
  const value = await res.json();
  if (!res.ok) {
    if (value.code === "environment_changed")
      window.dispatchEvent(new Event("payrako:stale"));
    if (value.code === "unauthorized")
      window.dispatchEvent(new Event("payrako:expired"));
    throw Error(value.code || "unavailable");
  }
  return value;
}

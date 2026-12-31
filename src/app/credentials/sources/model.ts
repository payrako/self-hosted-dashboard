import type { paths } from "../../../live-api";
import type { T } from "../../lib";
import type { Scope } from "../../access/model";
import { integrationRequest } from "../model";
import { describe } from "../settlements/model";

type Api = paths["/v1/live/settlements/sources"]["post"];
type Command = Api["requestBody"]["content"]["application/json"];
type Reply = Api["responses"][200]["content"]["application/json"];
export type View = Extract<Reply, { kind: "snapshot" }>;
export type Source = View["sources"][number];
export type Setup = Extract<Command, { action: "create" }>["setup"];
export type Driver = Setup["driver"];
export type Action = Exclude<Command["action"], "history" | "create">;
export type Task = { driver: Driver } | { source: Source; action: Action };
export const send = (scope: Scope, cmd: Command): Promise<Reply> =>
  integrationRequest(scope, cmd, "sources");
export async function history(scope: Scope, page: number) {
  const r = await send(scope, { action: "history", page });
  if (r.kind !== "snapshot") throw Error("unavailable");
  return r;
}
export const drivers = (t: T) => ({
  qonto: "Qonto",
  bank_feed: t("Passerelle bancaire", "Bank gateway"),
  stripe: "Stripe",
  adyen: "Adyen",
  payout_feed: t(
    "Passerelle PSP · Jèko et autres",
    "PSP gateway · Jèko and others",
  ),
});
export const labels = (t: T) => ({
  run: t("Synchroniser", "Sync now"),
  pause: t("Suspendre", "Pause"),
  resume: t("Reprendre", "Resume"),
  schedule: t("Modifier la fréquence", "Edit frequency"),
  rotate: t("Remplacer la clé", "Replace credential"),
  disconnect: t("Déconnecter", "Disconnect"),
});
export const outcomes = (t: T) => ({
  running: t("En cours", "In progress"),
  imported: t("Importé", "Imported"),
  unchanged: t("À jour", "Up to date"),
  waiting: t("En attente", "Waiting"),
  retry: t("Nouvel essai prévu", "Retry scheduled"),
  attention: t("À examiner", "Needs review"),
  cancelled: t("Annulé", "Cancelled"),
  expired: t("Interrompu", "Interrupted"),
});
export const delays = [15, 60, 360, 1440] as const;
export const cadence = (minutes: number, t: T) =>
  minutes === 1440
    ? t("Chaque jour", "Daily")
    : minutes === 60
      ? t("Toutes les heures", "Hourly")
      : minutes === 360
        ? t("Toutes les 6 h", "Every 6 hours")
        : t("Toutes les 15 min", "Every 15 min");
export function problem(code: string, t: T) {
  const help: Record<string, string> = {
    sync_account: t(
      "Vérifiez le compte d’origine et sa connexion dans le coffre PSP.",
      "Check the original account and its connection in the PSP vault.",
    ),
    sync_access: t(
      "L’autorisation a changé. Vérifiez vos droits et relancez la lecture.",
      "Authorization changed. Check access and start a new sync.",
    ),
    sync_duplicate: t(
      "Une source existe déjà pour ce compte ou ce flux. Vérifiez les sources connectées.",
      "A source already exists for this account or feed. Check your connected sources.",
    ),
    sync_limit: t(
      "Ce marchand a atteint la limite de 20 sources.",
      "This merchant has reached the 20-source limit.",
    ),
    sync_busy: t(
      "Synchronisation en cours. Actualisez la page dans un instant.",
      "Sync in progress. Refresh the page in a moment.",
    ),
    sync_paused: t(
      "Réactivez la source avant de relancer la synchronisation.",
      "Resume the source before syncing again.",
    ),
    sync_blocked: t(
      "Utilisez une URL HTTPS publique directe, sans paramètres, redirection ni identifiants.",
      "Provide a direct public HTTPS URL without query, redirects or credentials.",
    ),
    report_key: t(
      "Vérifiez la clé de lecture, le compte et les droits sur les relevés.",
      "Check the read credential, account and report permissions.",
    ),
    sync_sequence: t(
      "Vérifiez la date de départ, le numéro de lot ou l’ordre des relevés.",
      "Check the start date, batch or statement sequence.",
    ),
    sync_format: t(
      "Format inattendu. Vérifiez la devise, les colonnes et le type de ligne.",
      "Unexpected format. Check currency, columns and row types.",
    ),
    sync_conflict: t(
      "Une écriture existante a changé. Contrôlez les versements et crédits avant de relancer.",
      "Existing evidence changed. Review payouts and credits before retrying.",
    ),
    sync_network: t(
      "Connexion interrompue ou délai dépassé.",
      "Connection interrupted or timed out.",
    ),
    sync_rate: t(
      "La source limite les requêtes.",
      "Source rate limit reached.",
    ),
    sync_large: t(
      "Volume trop élevé. Réduisez la taille des lots ou utilisez l’import CSV.",
      "Too much data. Reduce batch sizes or use CSV import.",
    ),
    sync_remote: t(
      "Réponse distante incomplète ou indisponible.",
      "The source returned an incomplete response or was unavailable.",
    ),
    sync_internal: t(
      "Traitement interrompu. Relancez la synchronisation.",
      "Processing stopped. Start another sync.",
    ),
  };
  return help[code] ?? describe(Error(code), t);
}
export function instruction(driver: Driver, t: T) {
  return {
    qonto: t(
      "Depuis Qonto, copiez l’identifiant de connexion API, l’UUID du compte bancaire et sa clé. Seuls les crédits comptabilisés et leurs annulations sont lus.",
      "Use your Qonto API login, bank account UUID and key. Only posted credits and reversals are read.",
    ),
    stripe: t(
      "Créez une clé restreinte de production avec accès en lecture au compte, aux versements, au solde et aux paiements. Seuls les versements automatiques sont traités.",
      "Use a restricted live key with read access to account, payouts, balance transactions and charges. Only automatic payouts are processed.",
    ),
    adyen: t(
      "Planifiez les rapports Settlement details en CSV à la clôture des lots. Utilisez la clé d’un utilisateur Report autorisé pour ce marchand.",
      "Schedule Settlement details CSV reports on batch closure. Use a Report user key scoped to the merchant.",
    ),
    bank_feed: t(
      "Votre passerelle doit servir les crédits au format CSV bancaire Payrako dans une réponse JSON numérotée.",
      "Your gateway must serve Payrako bank credits CSV inside a numbered JSON response.",
    ),
    payout_feed: t(
      "Pour Jèko et les autres PSP, la passerelle doit fournir le détail des versements au format Payrako. Chaque lot doit être complet.",
      "For Jèko and other PSPs the gateway must supply Payrako payout details. Every batch must be complete.",
    ),
  }[driver];
}
export function buildSetup(
  form: FormData,
  driver: Driver,
  accounts: View["accounts"],
): Setup {
  const field = (k: string) => String(form.get(k) ?? "").trim();
  const minutes = delays.find((n) => n === Number(field("minutes")));
  if (!minutes) throw Error("invalid_request");
  const base = { label: field("label"), secret: field("secret"), minutes };
  const since = field("since"),
    next = Number(field("next")),
    endpoint = field("endpoint");
  if (driver === "bank_feed") return { ...base, driver, next, endpoint };
  if (driver === "qonto")
    return {
      ...base,
      driver,
      since,
      login: field("login"),
      account: field("account"),
    };
  const account = accounts.find(
    (a) => JSON.stringify([a.provider, a.store]) === field("account"),
  );
  if (!account) throw Error("sync_account");
  if (driver === "stripe")
    return { ...base, driver, since, store: account.store };
  if (driver === "adyen")
    return { ...base, driver, next, store: account.store };
  return { ...base, driver, ...account, next, endpoint };
}

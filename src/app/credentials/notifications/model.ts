import type { paths } from "../../../live-api";
import type { Scope } from "../../access/model";
import type { T } from "../../lib";
import { integrationRequest } from "../model";
import { explain } from "../discrepancies/model";

type Api = paths["/v1/live/settlements/notifications"]["post"];
type Command = Api["requestBody"]["content"]["application/json"];
type Reply = Api["responses"][200]["content"]["application/json"];
export type View = Extract<Reply, { kind: "snapshot" }>;
export type Channel = View["channels"][number];
export type Job = View["jobs"][number];
export type Filter = Extract<Command, { action: "history" }>["filter"];
type Enrollment = Extract<Command, { action: "enroll" }>;
export type Task =
  | { action: "enroll"; medium: Channel["medium"]; channel?: Channel }
  | {
      action:
        | "track"
        | "untrack"
        | "rules"
        | "verify"
        | "resend"
        | "pause"
        | "resume"
        | "test"
        | "remove";
      channel: Channel;
    }
  | { action: "retry" | "dismiss"; job: Job };
export const providers = {
  resend: "Resend",
  brevo: "Brevo",
  twilio: "Twilio",
  djosend: "Djosend",
} satisfies Record<Channel["provider"], string>;
export const choices = {
  email: ["resend", "brevo"],
  sms: ["twilio", "brevo", "djosend"],
} as const satisfies Record<Channel["medium"], readonly Channel["provider"][]>;
export const topics = (t: T) => ({
  activity: t("Ouverture et modification", "Open and changed cases"),
  followup: t("Rappels et escalades", "Reminders and escalations"),
  closure: t("Acceptation et résolution", "Acceptance and resolution"),
});
export const actions = (t: T) => ({
  track: t("Activer le suivi", "Enable tracking"),
  untrack: t("Désactiver le suivi", "Disable tracking"),
  enroll: t("Configurer le canal", "Set up channel"),
  rules: t("Modifier les règles", "Edit rules"),
  verify: t("Activer le canal", "Activate channel"),
  resend: t("Renvoyer le code", "Resend code"),
  test: t("Envoyer un test", "Send test"),
  pause: t("Mettre en pause", "Pause"),
  resume: t("Réactiver", "Resume"),
  remove: t("Supprimer le canal", "Remove channel"),
  retry: t("Réessayer", "Retry"),
  dismiss: t("Marquer comme traité", "Mark as reviewed"),
});
export const auditNames = (t: T) => ({
  track: t("Suivi de livraison configuré", "Delivery tracking configured"),
  untrack: t("Suivi de livraison désactivé", "Delivery tracking disabled"),
  enroll: t("Canal d’alerte configuré", "Alert channel configured"),
  rules: t("Règles du canal modifiées", "Channel rules changed"),
  verify: t("Destinataire vérifié", "Recipient verified"),
  resend: t("Nouveau code d’alerte demandé", "New verification requested"),
  test: t("Test du canal demandé", "Channel test requested"),
  pause: t("Canal en pause", "Channel paused"),
  resume: t("Canal réactivé", "Channel resumed"),
  remove: t("Canal supprimé", "Channel removed"),
  retry: t("Alerte remise en file", "Alert requeued"),
  dismiss: t("Incident d’envoi traité", "Delivery issue reviewed"),
});
export function describe(error: unknown, t: T) {
  const labels: Record<string, string> = {
    notice_origin: t(
      "L’adresse HTTPS de la console doit être configurée.",
      "Configure the public HTTPS console origin.",
    ),
    notice_secret: t(
      "Vérifiez le format du secret du webhook. Il doit être distinct de la clé d’envoi.",
      "Check the webhook secret format. It must differ from the sending key.",
    ),
    notice_code: t(
      "Code incorrect. Après cinq erreurs, demandez un nouveau code.",
      "Incorrect code. After five errors, request a new code.",
    ),
    notice_expired: t(
      "Code expiré ou bloqué. Fermez cette fenêtre et demandez un nouveau code.",
      "This code expired or is locked. Close this window and request a new code.",
    ),
    notice_duplicate: t(
      "Ce destinataire a déjà un canal pour ce marchand.",
      "This recipient already has a channel for this merchant.",
    ),
    notice_rate: t(
      "Attendez une minute entre deux tests ou demandes de code. Chaque marchand peut faire dix demandes en dix minutes.",
      "Wait one minute between tests or code requests. Each merchant can make ten requests in ten minutes.",
    ),
    notice_limit: t(
      "Ce marchand a atteint la limite de 12 canaux. Supprimez un canal inutilisé pour en ajouter un.",
      "This merchant has reached the 12-channel limit. Remove an unused channel to add another.",
    ),
    stale_version: t(
      "Le canal ou l’envoi a changé. Actualisez le journal.",
      "The channel or delivery has changed. Refresh the journal.",
    ),
    notice_topics: t(
      "Choisissez au moins un type d’alerte.",
      "Choose at least one alert type.",
    ),
  };
  return (error instanceof Error && labels[error.message]) || explain(error, t);
}
const request = (scope: Scope, cmd: Command): Promise<Reply> =>
  integrationRequest(scope, cmd, "notifications");
export async function summary(scope: Scope) {
  const r = await request(scope, { action: "summary" });
  if (r.kind !== "summary") throw Error("unavailable");
  return r.issues;
}
export async function history(scope: Scope, filter: Filter, page: number) {
  const r = await request(scope, { action: "history", filter, page });
  if (r.kind !== "snapshot") throw Error("unavailable");
  return r;
}
export async function submit(scope: Scope, task: Task, form: FormData) {
  const value = (k: string) => String(form.get(k) ?? "");
  const proof = {
    password: value("password"),
    factor: value("code") || undefined,
  };
  if ("job" in task)
    return request(scope, {
      ...proof,
      action: task.action,
      id: task.job.id,
      version: task.job.replays,
    });
  const ref = task.channel
    ? { id: task.channel.id, version: task.channel.version }
    : undefined;
  function prefs(): Enrollment["settings"] {
    const selected = form.getAll("topics") as Channel["topics"];
    if (!selected.length) throw Error("notice_topics");
    return {
      topics: selected,
      priority: value("priority") as Channel["priority"],
      locale: value("locale") as Channel["locale"],
      dailyLimit: Number(value("dailyLimit")),
    };
  }
  if (task.action === "enroll") {
    const { medium } = task;
    const provider = value("provider");
    const data = {
      sender: value("sender").trim(),
      recipient: value("recipient").trim(),
      secret: value("secret").trim(),
    };
    let address: Enrollment["address"];
    if (medium === "email" && (provider === "resend" || provider === "brevo"))
      address = { ...data, medium, provider };
    else if (medium === "sms" && provider === "twilio")
      address = {
        ...data,
        medium,
        provider,
        account: value("account").trim(),
        keyId: value("keyId").trim(),
      };
    else if (
      medium === "sms" &&
      (provider === "brevo" || provider === "djosend")
    )
      address = { ...data, medium, provider };
    else throw Error("invalid_request");
    if (!form.has("consent")) throw Error("invalid_request");
    return request(scope, {
      ...proof,
      action: "enroll",
      address,
      settings: prefs(),
      replace: ref,
      consent: true,
    });
  }
  const auth = { ...proof, id: task.channel.id, version: task.channel.version };
  if (task.action === "track")
    return request(scope, {
      ...auth,
      action: task.action,
      trackingVersion: task.channel.trackingVersion,
      hookSecret: value("hookSecret").trim(),
    });
  if (task.action === "untrack")
    return request(scope, {
      ...auth,
      action: task.action,
      trackingVersion: task.channel.trackingVersion,
    });
  if (task.action === "verify")
    return request(scope, {
      ...auth,
      action: "verify",
      code: value("verification"),
    });
  if (task.action === "rules")
    return request(scope, { ...auth, action: "rules", settings: prefs() });
  return request(scope, { ...auth, action: task.action });
}

import type { paths } from "../../access-api";
import type { T } from "../lib";
export type Snapshot =
  paths["/v1/workspace"]["get"]["responses"][200]["content"]["application/json"];
export type Team = Snapshot["organizations"][number];
export type Merchant = Team["merchants"][number];
export type Member = Team["members"][number];
export type Role = Team["role"];
export type Selection = Merchant["selection"];
export type Mode = Selection["environment"];
export type Binding = { session: string; revision: number; environment: Mode };
export type Scope = { person: string; merchant: string };
export type Account = {
  collectionsPending?: boolean;
  publicApiOrigin?: string;
  countryOptions: { code: string; label: string }[];
  data: Snapshot;
  team?: Team;
  merchant?: Merchant;
};
export function select(
  data: Snapshot,
  requested?: string,
  locale = "fr",
): Account {
  // Ship one ordering and spelling to every browser, independent of its ICU data.
  const names = new Intl.DisplayNames([locale], { type: "region" });
  const countryOptions = data.countries
    .map((code) => ({ code, label: names.of(code) ?? code }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
  const teams = data.organizations;
  const team = requested
    ? teams.find((o) => o.merchants.some((m) => m.id === requested))
    : (teams.find((o) => !o.archived) ?? teams[0]);
  const merchant = requested
    ? team?.merchants.find((m) => m.id === requested)
    : team?.merchants[0];
  return { data, team, merchant, countryOptions };
}
export const roleName = (role: Role, t: T) =>
  ({
    owner: t("Propriétaire", "Owner"),
    admin: t("Administrateur", "Administrator"),
    operator: t("Opérateur", "Operator"),
    viewer: t("Lecture seule", "Viewer"),
    approver: t("Approbateur", "Approver"),
  })[role];
export function workspaceLink(merchant?: string, tab?: string) {
  const query = new URLSearchParams();
  if (merchant) query.set("merchant", merchant);
  if (tab) query.set("section", tab);
  return "/" + (query.size ? "?" + query : "") + (tab ? "#settings" : "");
}
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => Array.from(s)[0])
    .join("")
    .toUpperCase();
export function message(code: string, t: T) {
  const messages: Record<string, string> = {
    invalid_credentials: t(
      "Connexion impossible. Vérifiez votre adresse e-mail et votre mot de passe.",
      "Couldn’t sign in. Check your email address and password.",
    ),
    invalid_code: t(
      "Code incorrect ou expiré. Vérifiez le code ou demandez-en un nouveau.",
      "Incorrect or expired code. Check the code or request a new one.",
    ),
    invalid_factor: t(
      "Ce code est incorrect ou a déjà servi. Utilisez le prochain code ou un code de secours.",
      "This code is incorrect or has already been used. Try the next code or a recovery code.",
    ),
    invalid_request: t(
      "Certains champs sont incomplets ou incorrects. Vérifiez vos réponses.",
      "Some details are missing or incorrect. Check your entries.",
    ),
    stale_version: t(
      "L’organisation a été modifiée. Actualisez la page avant de continuer.",
      "This organization has changed. Refresh the page before continuing.",
    ),
    invalid_scope: t(
      "Votre rôle ne donne pas accès à ce marchand. Contactez un administrateur.",
      "Your role doesn’t give you access to this merchant. Contact an administrator.",
    ),
    setup_expired: t(
      "Le délai d’activation a expiré. Recommencez la configuration.",
      "The setup period expired. Start setup again.",
    ),
    invitation_unavailable: t(
      "Cette invitation a expiré ou a été retirée. Demandez une nouvelle invitation.",
      "This invitation expired or was withdrawn. Ask for a new invitation.",
    ),
    already_invited: t(
      "Cette adresse est déjà associée à un membre ou à une invitation en attente. Vérifiez la liste de l’équipe.",
      "This email belongs to a member or a pending invitation. Check your team list.",
    ),
    merchant_name_taken: t(
      "Ce nom est déjà utilisé. Choisissez un autre nom pour le marchand.",
      "This merchant name is taken. Choose another name.",
    ),
    forbidden: t(
      "Votre rôle ne permet pas cette action. Contactez un administrateur.",
      "Your role doesn’t allow this action. Contact an administrator.",
    ),
    rate_limit: t(
      "Trop de tentatives. Réessayez dans 15 minutes.",
      "Too many attempts. Try again in 15 minutes.",
    ),
    unauthorized: t(
      "Votre session a expiré. Reconnectez-vous pour continuer.",
      "Your session expired. Sign in again to continue.",
    ),
  };
  return (
    messages[code] ??
    t(
      "Service momentanément indisponible. Réessayez dans quelques instants.",
      "The service is temporarily unavailable. Try again shortly.",
    )
  );
}

import { auditNames } from "../credentials/notifications/model";
import { events as caseActions } from "../credentials/discrepancies/model";
import { bankActions } from "../credentials/settlements/model";
import { liveEvents } from "../credentials/live/model";
import { useState } from "react";
import { Avatar, Badge, Card, Field, Input, Select } from "@payrako/ui";
import { UserPlus, Users, History } from "lucide-react";
import { useAccount } from "./context";
import { Action, type Translate } from "./forms";
import { initials, roleName, type Member, type Role } from "./model";
import { date } from "../lib";
function Grant({ t, member }: Translate & { member?: Member }) {
  const team = useAccount()!.team!;
  const [role, set] = useState<Role>(member?.role ?? "viewer");
  const options = team.permissions.grants;
  const help = {
    admin: t(
      "Gère les marchands et les opérations, ainsi que les membres qui ne sont ni propriétaires ni administrateurs.",
      "Manages merchants, transactions and team members other than owners and administrators.",
    ),
    operator: t(
      "Peut créer des paiements et les rembourser, sans pouvoir approuver les décaissements.",
      "Creates payments and issues refunds. Cannot approve payouts.",
    ),
    viewer: t(
      "Consulte les rapports et l’historique uniquement.",
      "Can view reports and payment history only.",
    ),
    approver: t(
      "Approuve les décaissements demandés par un autre membre.",
      "Approves payouts requested by another team member.",
    ),
    owner: "",
  }[role];
  return (
    <Action
      t={t}
      title={
        member
          ? t("Modifier les droits", "Edit permissions")
          : t("Inviter un membre", "Invite a member")
      }
      label={
        member
          ? t("Modifier les droits de ", "Edit permissions for ") + member.name
          : undefined
      }
      trigger={
        member ? (
          t("Modifier", "Edit")
        ) : (
          <>
            <UserPlus />
            {t("Inviter un membre", "Invite a member")}
          </>
        )
      }
      primary={!member}
      password
      submit={
        member
          ? t("Enregistrer", "Save")
          : t("Envoyer l’invitation", "Send invitation")
      }
      body={(f) => ({
        ...(member
          ? { action: "role", id: member.id }
          : { action: "invite", email: f.email }),
        grant: { role: f.role, merchant: f.merchant || null },
      })}
    >
      {member ? (
        <p>
          {member.name} · {member.email}
        </p>
      ) : (
        <Field
          label={t("Adresse e-mail", "Email address")}
          hint={t(
            "L’invitation expire dans 7 jours. Le destinataire doit se connecter avec cette adresse vérifiée.",
            "The invitation expires in 7 days. The recipient must sign in with this verified email address.",
          )}
        >
          <Input
            type="email"
            required
            maxLength={254}
            name="email"
            autoComplete="off"
          />
        </Field>
      )}
      <Field label={t("Rôle", "Role")} hint={help}>
        <Select
          name="role"
          value={role}
          onChange={(e) => set(e.target.value as Role)}
        >
          {options.map((r) => (
            <option value={r} key={r}>
              {roleName(r, t)}
            </option>
          ))}
        </Select>
      </Field>
      {role !== "admin" && (
        <Field label={t("Marchands accessibles", "Merchant access")}>
          <Select
            name="merchant"
            defaultValue={
              member ? (member.merchant ?? "") : team.merchants[0]?.id
            }
          >
            {team.merchants.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
            <option value="">
              {t(
                "Tous les marchands actuels et futurs",
                "All current and future merchants",
              )}
            </option>
          </Select>
        </Field>
      )}
    </Action>
  );
}
export function TeamPanel({ t }: Translate) {
  const { data, team } = useAccount()!,
    org = team!;
  const scope = (id: string | null) =>
    org.merchants.find((m) => m.id === id)?.name ??
    t("Tous les marchands", "All merchants");
  const manage = (role: Role) =>
    role !== "owner" && org.permissions.grants.includes(role);
  return (
    <div className="p-stack">
      <Card className="p-stack">
        <div className="title">
          <h2>
            <Users />
            {t("Membres", "Members")} · {org.members.length}
          </h2>
          <Grant t={t} />
        </div>
        {org.members.map((m) => (
          <div className="accessRow" key={m.id}>
            <Avatar initials={initials(m.name)} />
            <div className="accessInfo">
              <b>
                {m.name}
                {m.id === data.me.person ? t(" (vous)", " (you)") : ""}
              </b>
              <small>{m.email}</small>
            </div>
            <div className="accessInfo">
              <b>{roleName(m.role, t)}</b>
              <small>{scope(m.merchant)}</small>
            </div>
            {manage(m.role) && m.id !== data.me.person && (
              <div className="row">
                <Grant t={t} member={m} />
                {m.role === "admin" && (
                  <Action
                    t={t}
                    title={t("Transférer la propriété", "Transfer ownership")}
                    danger
                    password
                    submit={t("Transférer", "Transfer")}
                    body={() => ({ action: "transfer", id: m.id })}
                  >
                    <p>
                      {m.name} ·{" "}
                      {t(
                        "Vous deviendrez administrateur et toutes les invitations en attente seront annulées.",
                        "You’ll become an administrator and all pending invitations will be cancelled.",
                      )}
                    </p>
                  </Action>
                )}
                <Action
                  t={t}
                  title={t("Retirer", "Remove")}
                  label={t("Retirer ", "Remove ") + m.name}
                  danger
                  password
                  submit={t("Retirer ce membre", "Remove member")}
                  body={() => ({ action: "remove", id: m.id })}
                >
                  <p>
                    {m.name} ·{" "}
                    {t(
                      "Ce membre perdra immédiatement l’accès à l’organisation.",
                      "This team member will lose access to the organization immediately.",
                    )}
                  </p>
                </Action>
              </div>
            )}
          </div>
        ))}
      </Card>
      <Card className="p-stack">
        <h2>{t("Invitations en attente", "Pending invitations")}</h2>
        {org.invitations.length === 0 && (
          <p>
            {t(
              "Les invitations envoyées apparaîtront ici jusqu’à leur acceptation ou leur expiration.",
              "Invitations will appear here until they’re accepted or expire.",
            )}
          </p>
        )}
        {org.invitations.map((i) => (
          <div key={i.id} className="accessRow">
            <div className="accessInfo">
              <b>{i.email}</b>
              <small>
                {roleName(i.role, t)} · {scope(i.merchant)} ·{" "}
                {t("Expire le ", "Expires ")}
                {date(i.expires, t("fr", "en") === "en")}
              </small>
            </div>
            {manage(i.role) && (
              <Action
                t={t}
                title={t("Révoquer", "Revoke")}
                body={() => ({ action: "revokeInvite", id: i.id })}
                submit={t("Révoquer l’invitation", "Revoke invitation")}
                danger
              >
                <p>{i.email}</p>
              </Action>
            )}
          </div>
        ))}
      </Card>
    </div>
  );
}
export function HistoryPanel({ t }: Translate) {
  const { team } = useAccount()!;
  const names: Record<string, string> = {
    "environment.production": t(
      "Passage en production",
      "Switched to production",
    ),
    "environment.sandbox": t("Retour en mode test", "Switched to sandbox"),
    ...Object.fromEntries(
      Object.entries(auditNames(t)).map(([key, label]) => [
        "notice." + key,
        label,
      ]),
    ),
    ...Object.fromEntries(
      Object.entries(caseActions(t)).map(([key, label]) => [
        "case." + key,
        label,
      ]),
    ),
    ...Object.fromEntries(
      Object.entries(bankActions(t)).map(([key, label]) => [
        "settlement." + key,
        label,
      ]),
    ),
    ...Object.fromEntries(
      Object.entries(liveEvents(t)).map(([key, label]) => [
        "credential." + key,
        label,
      ]),
    ),
    "credential.issue": t("Clé API créée", "API key created"),
    "credential.revoke": t("Clé API révoquée", "API key revoked"),
    "credential.edit": t(
      "Droits d’une clé modifiés",
      "Key permissions changed",
    ),
    "credential.rotate": t("Clé API renouvelée", "API key rotated"),
    "credential.check": t("Coffre vérifié", "Vault checked"),
    "credential.store": t(
      "Identifiants PSP enregistrés",
      "PSP credentials saved",
    ),
    "credential.forget": t(
      "Identifiants PSP supprimés",
      "PSP credentials removed",
    ),
    create: t("Organisation créée", "Organization created"),
    merchant: t("Profil marchand enregistré", "Merchant saved"),
    rename: t("Organisation renommée", "Organization renamed"),
    role: t("Droits modifiés", "Permissions changed"),
    invite: t("Invitation créée", "Invitation created"),
    revokeInvite: t("Invitation retirée", "Invitation revoked"),
    remove: t("Membre retiré", "Member removed"),
    transfer: t("Propriété transférée", "Ownership transferred"),
    leave: t("Départ de l’équipe", "Member left"),
  };
  return (
    <Card className="p-stack">
      <h2>
        <History />
        {t("Historique des modifications", "Change history")}
      </h2>
      {team!.history.map((h, i) => (
        <div className="accessRow" key={i}>
          <div className="accessInfo">
            <b>
              {names[h.action] ??
                (h.action === "respond"
                  ? h.subject === "accepted"
                    ? t("Invitation acceptée", "Invitation accepted")
                    : t("Invitation refusée", "Invitation declined")
                  : h.action === "archive"
                    ? t(
                        "État de l’organisation modifié",
                        "Organization status changed",
                      )
                    : t("État du marchand modifié", "Merchant status changed"))}
            </b>
            <small>
              {h.actor} {h.subject?.length === 36 ? " · " + h.subject : ""}
            </small>
          </div>
          <small>{date(h.at, t("fr", "en") === "en", true)}</small>
        </div>
      ))}
    </Card>
  );
}

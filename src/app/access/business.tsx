import { useRouter } from "next/navigation";
import { LanguageButton } from "./language";
import { Badge, Button, Card, Field, Input, Avatar, Brand } from "@payrako/ui";
import {
  Building2,
  Store,
  Plus,
  ArrowUpRight,
  LogOut,
  ShieldCheck,
  Mail,
} from "lucide-react";
import { useAccount } from "./context";
import { initials, roleName, workspaceLink, type Merchant } from "./model";
import {
  Action,
  ActionForm,
  ProfileFields,
  readProfile,
  type Translate,
} from "./forms";
import { date } from "../lib";
import { Security } from "./security";
import { logout } from "../actions";
const newTeam = (fields: Record<string, string>) => ({
  action: "create",
  name: fields.organizationName,
  profile: readProfile(fields),
});
function OrganizationFields({ t }: Translate) {
  return (
    <>
      <Field label={t("Nom de l’organisation", "Organization name")}>
        <Input
          autoComplete="organization"
          name="organizationName"
          placeholder={t("Ex. Groupe Horizon", "E.g. Horizon Group")}
          required
          minLength={2}
          maxLength={80}
        />
      </Field>
      <ProfileFields t={t} />
    </>
  );
}
export function AddOrganization({ t }: Translate) {
  const title = t("Nouvelle organisation", "New organization");
  return (
    <Action
      t={t}
      title={title}
      trigger={
        <>
          <Plus />
          {title}
        </>
      }
      body={newTeam}
      submit={t("Créer l’organisation", "Create organization")}
    >
      <OrganizationFields t={t} />
    </Action>
  );
}
export function Invitations({ t }: Translate) {
  const { data } = useAccount()!;
  if (!data.invitations.length) return null;
  return (
    <Card className="p-stack">
      <h2>
        <Mail />
        {t("Invitations reçues", "Received invitations")}
      </h2>
      {data.invitations.map((i) => (
        <div key={i.id} className="accessRow">
          <div className="accessInfo">
            <b>{i.name}</b>
            <small>
              {roleName(i.role, t)} ·{" "}
              {i.merchant ?? t("Tous les marchands", "All merchants")} ·{" "}
              {t("Expire le ", "Expires ")}
              {date(i.expires, t("", "en") === "en")}
            </small>
          </div>
          <div className="row">
            {[true, false].map((accept) => (
              <ActionForm
                key={String(accept)}
                t={t}
                body={() => ({
                  action: "respond",
                  id: i.id,
                  organization: i.organization,
                  accept,
                })}
                submit={
                  accept
                    ? t("Accepter l’invitation", "Accept invitation")
                    : t("Refuser l’invitation", "Decline invitation")
                }
                danger={!accept}
                after={() => location.assign("/")}
              />
            ))}
          </div>
        </div>
      ))}
    </Card>
  );
}
export function Welcome({ t }: Translate) {
  const router = useRouter();
  const { data, team } = useAccount()!;
  const empty = data.organizations.length === 0;
  return (
    <div className="accessLanding">
      <header>
        <Brand />
        <div className="row">
          <Badge tone="success" dot>
            {t("Mode test", "Sandbox")}
          </Badge>
          <LanguageButton t={t} onChange={() => router.refresh()} />
          <Button
            variant="ghost"
            onClick={async () => {
              await logout();
              location.assign("/");
            }}
          >
            <LogOut />
            {t("Déconnexion", "Sign out")}
          </Button>
        </div>
      </header>
      <main className="p-stack">
        <div className="accessIdentity">
          <Avatar initials={initials(data.me.name)} />
          <div className="accessInfo">
            <b>{data.me.name}</b>
            <small>{data.me.email}</small>
          </div>
        </div>
        <h1>
          {empty
            ? t("Créez votre espace de travail", "Create your workspace")
            : t("Choisir un espace", "Choose a workspace")}
        </h1>
        <Invitations t={t} />
        {empty ? (
          <Card className="p-stack">
            <h2>
              <Building2 />
              {t("Créer une organisation", "Create an organization")}
            </h2>
            <p>
              {t(
                "Invitez votre équipe dans une organisation. Chaque marchand y garde ses propres paiements, règles et connexions.",
                "Invite your team to an organization. Each merchant has its own payments, rules and connections.",
              )}
            </p>
            <ActionForm
              t={t}
              body={newTeam}
              submit={t("Créer mon espace", "Create workspace")}
            >
              <OrganizationFields t={t} />
            </ActionForm>
            <small>
              <ShieldCheck />{" "}
              {t(
                "Vous commencerez en mode test. Aucun compte ne sera débité.",
                "You’ll start in test mode. No money will move.",
              )}
            </small>
          </Card>
        ) : (
          <>
            <Card className="p-stack">
              <h2>{t("Organisations", "Organizations")}</h2>
              {data.organizations.map((org) => (
                <div className="accessRow" key={org.id}>
                  <div className="accessInfo">
                    <b>{org.name}</b>
                    <small>
                      {roleName(org.role, t)} ·{" "}
                      {org.archived ? t("Archivée", "Archived") : "Sandbox"}
                    </small>
                  </div>
                  {org.archived ? (
                    org.role === "owner" && team?.id === org.id ? (
                      <Archive t={t} />
                    ) : team?.id !== org.id ? (
                      <Button
                        variant="secondary"
                        onClick={() =>
                          location.assign(workspaceLink(org.merchants[0]?.id))
                        }
                      >
                        {t("Détails", "Details")}
                      </Button>
                    ) : null
                  ) : (
                    <Button
                      variant="secondary"
                      onClick={() =>
                        location.assign(workspaceLink(org.merchants[0]?.id))
                      }
                    >
                      {t("Ouvrir", "Open")}
                      <ArrowUpRight />
                    </Button>
                  )}
                </div>
              ))}
            </Card>
            <AddOrganization t={t} />
          </>
        )}
        <details className="accessPersonal">
          <summary>{t("Profil et sécurité", "Profile and security")}</summary>
          <Security t={t} />
        </details>
      </main>
    </div>
  );
}
function Archive({ t }: Translate) {
  const { team } = useAccount()!;
  const archived = team!.archived;
  const title = archived
    ? t("Restaurer l’organisation", "Restore organization")
    : t("Archiver l’organisation", "Archive organization");
  return (
    <Action
      t={t}
      title={title}
      body={() => ({ action: "archive", archived: !archived })}
      danger={!archived}
      password
      submit={title}
    >
      <p>
        {archived
          ? t(
              "Les marchands suspendus avant l’archivage resteront suspendus.",
              "Merchants suspended before archiving will stay suspended.",
            )
          : t(
              "Les nouvelles opérations seront bloquées et les invitations annulées. Vous garderez accès à l’historique.",
              "New transactions will be blocked and invitations cancelled. Your history will be preserved.",
            )}
      </p>
    </Action>
  );
}
export function Organization({ t }: Translate) {
  const { data, team } = useAccount()!,
    org = team!;
  return (
    <div className="p-stack">
      <Card className="p-stack">
        <div className="title">
          <h2>
            <Building2 />
            {t("Mes organisations", "My organizations")}
          </h2>
          <AddOrganization t={t} />
        </div>
        {data.organizations.map((o) => (
          <div className="accessRow" key={o.id}>
            <Avatar initials={initials(o.name)} />
            <div className="accessInfo">
              <b>{o.name}</b>
              <small>
                {roleName(o.role, t)} · {o.merchants.length}{" "}
                {o.merchants.length === 1
                  ? t("marchand", "merchant")
                  : t("marchands", "merchants")}
              </small>
            </div>
            {org.id === o.id ? (
              <Badge tone="success" dot>
                {t("Actuelle", "Current")}
              </Badge>
            ) : (
              <Button
                variant="secondary"
                onClick={() =>
                  location.assign(workspaceLink(o.merchants[0].id))
                }
              >
                {o.archived ? t("Archivée", "Archived") : t("Ouvrir", "Open")}
                <ArrowUpRight />
              </Button>
            )}
          </div>
        ))}
      </Card>
      <Card className="p-stack">
        <h2>{org.name}</h2>
        <small>{org.id}</small>
        <div className="row">
          {org.permissions.manage && (
            <Action
              t={t}
              title={t("Renommer", "Rename")}
              body={(f) => ({ action: "rename", name: f.name })}
              submit={t("Enregistrer", "Save")}
            >
              <Field label={t("Nom de l’organisation", "Organization name")}>
                <Input
                  required
                  minLength={2}
                  maxLength={80}
                  name="name"
                  defaultValue={org.name}
                />
              </Field>
            </Action>
          )}
          {org.role === "owner" ? (
            <Archive t={t} />
          ) : (
            <Action
              t={t}
              title={t("Quitter l’organisation", "Leave organization")}
              password
              danger
              body={() => ({ action: "leave" })}
              submit={t("Quitter", "Leave")}
              after={() => location.assign("/")}
            >
              <p>
                {t(
                  "Pour rejoindre à nouveau cette organisation, vous devrez recevoir une nouvelle invitation.",
                  "You’ll need a new invitation to rejoin this organization.",
                )}
              </p>
            </Action>
          )}
        </div>
      </Card>
    </div>
  );
}
function EditMerchant({ t, existing }: Translate & { existing?: Merchant }) {
  const title = existing
    ? t("Modifier", "Edit")
    : t("Nouveau marchand", "New merchant");
  return (
    <Action
      t={t}
      title={title}
      primary={!existing}
      trigger={
        existing ? (
          title
        ) : (
          <>
            <Plus />
            {title}
          </>
        )
      }
      label={existing ? title + " · " + existing.name : undefined}
      submit={
        existing
          ? t("Enregistrer", "Save")
          : t("Créer le marchand", "Create merchant")
      }
      body={(fields) => ({
        action: "merchant",
        ...(existing ? { id: existing.id } : {}),
        profile: readProfile(fields),
      })}
    >
      <ProfileFields t={t} existing={existing} />
      <small>
        {t(
          "Cette devise s’affiche par défaut dans les rapports. Les montants d’origine restent inchangés.",
          "Reports use this currency by default. Original amounts stay in their original currencies.",
        )}
      </small>
    </Action>
  );
}
export function Merchants({ t }: Translate) {
  const { team, merchant } = useAccount()!,
    admin = team!.permissions.manage;
  return (
    <Card className="p-stack">
      <div className="title">
        <h2>
          <Store />
          {t("Marchands", "Merchants")}
        </h2>
        {admin && <EditMerchant t={t} />}
      </div>
      {team!.merchants.map((m) => {
        const pause = m.paused
          ? t("Réactiver", "Resume")
          : t("Suspendre", "Pause");
        return (
          <div className="accessRow" key={m.id}>
            <div className="accessSymbol">
              <Store />
            </div>
            <div className="accessInfo">
              <b>{m.name}</b>
              <small>
                {m.country} · {m.currency} · {m.id}
              </small>
            </div>
            <Badge dot tone={m.paused ? "warning" : "success"}>
              {m.paused ? t("Suspendu", "Paused") : t("Actif", "Active")}
            </Badge>
            <div className="row">
              {admin && (
                <>
                  <EditMerchant t={t} existing={m} />
                  <Action
                    t={t}
                    password
                    danger={!m.paused}
                    title={pause}
                    label={pause + " · " + m.name}
                    body={() => ({
                      action: "pause",
                      id: m.id,
                      paused: !m.paused,
                    })}
                    submit={pause}
                  >
                    <p>
                      {m.name} ·{" "}
                      {m.paused
                        ? t(
                            "Ce marchand pourra de nouveau lancer des opérations.",
                            "This merchant will be able to start new transactions again.",
                          )
                        : t(
                            "Les nouvelles opérations seront bloquées. Le suivi des paiements en cours continuera.",
                            "New transactions will be blocked. Tracking will continue for payments already in progress.",
                          )}
                    </p>
                  </Action>
                </>
              )}
              {m.id !== merchant?.id && (
                <Button
                  variant="secondary"
                  onClick={() => location.assign(workspaceLink(m.id))}
                >
                  {t("Ouvrir", "Open")}
                  <ArrowUpRight />
                </Button>
              )}
            </div>
          </div>
        );
      })}
    </Card>
  );
}

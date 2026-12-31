import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Alert, Badge, Button, Card, Dialog, Field, Input } from "@payrako/ui";
import { KeyRound, Monitor, ShieldCheck, UserRound } from "lucide-react";
import { workspaceLink } from "./model";
import { useAccount } from "./context";
import { Action, ActionForm, Code, type Translate } from "./forms";
import { date } from "../lib";

function Factor({ t }: Translate) {
  const {
    data: { me },
    merchant,
  } = useAccount()!;
  function finishEnrollment() {
    // A server action can restore the route from the last document load.
    // Refresh the session on Security, preserving the selected merchant.
    history.replaceState(
      history.state,
      "",
      workspaceLink(merchant?.id, "security"),
    );
    location.reload();
  }
  const [setup, set] = useState<{ uri: string; secret: string }>(),
    [codes, save] = useState<string[]>();
  return (
    <Card className="p-stack">
      <div className="title">
        <h2>
          <ShieldCheck />
          {t("Double authentification", "Two-step verification")}
        </h2>
        <Badge tone={me.mfa ? "success" : "neutral"} dot>
          {me.mfa ? t("Activée", "Enabled") : t("Désactivée", "Off")}
        </Badge>
      </div>
      <p>
        {t(
          "À chaque connexion, saisissez un code généré par votre application d’authentification.",
          "At each sign-in, enter a code from your authenticator app.",
        )}
      </p>
      <div className="row">
        {me.mfa && (
          <Action
            t={t}
            title={t(
              "Renouveler les codes de secours",
              "Replace recovery codes",
            )}
            submit={t("Générer de nouveaux codes", "Generate new codes")}
            password
            area="security"
            body={(f) => ({ action: "renewCodes", factor: f.code })}
            after={(r) => save(r.recovery)}
          >
            <p>
              {t(
                "Vos anciens codes de secours ne fonctionneront plus. Vos autres sessions seront fermées.",
                "Your old recovery codes will stop working. All other sessions will be signed out.",
              )}
            </p>
            <Code t={t} backup />
          </Action>
        )}
        {me.mfa ? (
          <Action
            area="security"
            t={t}
            danger
            password
            title={t("Désactiver", "Disable")}
            submit={t(
              "Désactiver la double authentification",
              "Turn off two-step verification",
            )}
            body={(f) => ({ action: "disable", factor: f.code })}
          >
            <Code t={t} backup />
          </Action>
        ) : (
          <Action
            area="security"
            t={t}
            primary
            title={t(
              "Activer la double authentification",
              "Enable two-step verification",
            )}
            password
            submit={t("Afficher le QR code", "Show QR code")}
            body={() => ({ action: "enroll" })}
            after={(r) => set({ uri: r.uri!, secret: r.secret! })}
          />
        )}
      </div>
      {setup && (
        <Dialog
          title={t("Associer votre application", "Pair authenticator app")}
          close={() => set(undefined)}
          closeLabel={t("Fermer", "Close")}
        >
          <ActionForm
            t={t}
            area="security"
            body={(f) => ({ action: "enable", code: f.code })}
            submit={t("Confirmer l’activation", "Confirm activation")}
            after={(r) => {
              set(undefined);
              save(r.recovery);
            }}
          >
            <p>
              {t(
                "Scannez le QR code ou saisissez la clé dans votre application d’authentification. Confirmez dans les 10 minutes.",
                "Scan the QR code or enter the key in your authenticator app. Confirm within 10 minutes.",
              )}
            </p>
            <QRCodeSVG
              className="accessQr"
              size={180}
              marginSize={4}
              value={setup.uri}
            />
            <code>{setup.secret}</code>
            <Code t={t} />
          </ActionForm>
        </Dialog>
      )}
      {codes && (
        <Dialog
          title={t("Codes de secours", "Recovery codes")}
          close={finishEnrollment}
          closeLabel={t("Fermer", "Close")}
        >
          <div className="p-stack accessForm">
            <Alert tone="warning">
              {t(
                "Enregistrez ces codes en lieu sûr. Vous ne les reverrez pas et chaque code ne fonctionne qu’une fois.",
                "Save these codes somewhere safe. You won’t see them again. Each code works once.",
              )}
            </Alert>
            <div className="accessGrid">
              {codes.map((code) => (
                <code key={code}>{code}</code>
              ))}
            </div>
            <Button onClick={finishEnrollment}>
              {t("J’ai enregistré mes codes", "I saved my codes")}
            </Button>
          </div>
        </Dialog>
      )}
    </Card>
  );
}
export function Security({ t }: Translate) {
  const { me, sessions } = useAccount()!.data;
  return (
    <div className="p-stack">
      <Card className="p-stack">
        <h2>
          <UserRound />
          {t("Profil personnel", "Personal profile")}
        </h2>
        <div className="accessRow">
          <div className="accessInfo">
            <b>{me.name}</b>
            <small>{me.email}</small>
          </div>
          <Badge tone="success">
            {t("Adresse vérifiée", "Email verified")}
          </Badge>
          <Action
            t={t}
            title={t("Modifier le profil", "Edit profile")}
            area="security"
            body={(f) => ({ action: "profile", name: f.name })}
            submit={t("Enregistrer", "Save")}
          >
            <Field label={t("Nom complet", "Full name")}>
              <Input
                name="name"
                required
                minLength={2}
                maxLength={80}
                defaultValue={me.name}
                autoComplete="name"
              />
            </Field>
          </Action>
        </div>
        <div className="accessRow">
          <div className="accessInfo">
            <b>
              <KeyRound /> {t("Mot de passe", "Password")}
            </b>
            <small>
              {t(
                "Après cette modification, vous devrez vous reconnecter sur vos autres appareils.",
                "After this change, you’ll need to sign in again on your other devices.",
              )}
            </small>
          </div>
          <Action
            area="security"
            t={t}
            title={t("Changer le mot de passe", "Change password")}
            submit={t("Enregistrer", "Save")}
            body={(f) => ({
              action: "password",
              password: f.password,
              next: f.next,
              ...(me.mfa ? { factor: f.code } : {}),
            })}
          >
            <Field label={t("Mot de passe actuel", "Current password")}>
              <Input
                required
                name="password"
                type="password"
                autoComplete="current-password"
              />
            </Field>
            <Field
              label={t("Nouveau mot de passe", "New password")}
              hint={t("15 caractères minimum", "At least 15 characters")}
            >
              <Input
                required
                name="next"
                minLength={15}
                maxLength={128}
                type="password"
                autoComplete="new-password"
              />
            </Field>
            {me.mfa && <Code t={t} backup />}
          </Action>
        </div>
      </Card>
      <Factor t={t} />
      <Card className="p-stack">
        <div className="title">
          <h2>
            <Monitor />
            {t("Sessions actives", "Active sessions")}
          </h2>
          {sessions.length > 1 && (
            <Action
              area="security"
              t={t}
              title={t("Fermer les autres sessions", "Sign out other sessions")}
              submit={t("Confirmer", "Confirm")}
              body={() => ({ action: "revokeOthers" })}
            />
          )}
        </div>
        {sessions.map((s) => (
          <div key={s.id} className="accessRow">
            <div className="accessInfo">
              <b>{date(s.created, t("", "en") === "en", true)}</b>
              <small>
                {t("Expire le ", "Expires ")}
                {date(s.expires, t("", "en") === "en", true)}
              </small>
            </div>
            {s.id === me.session ? (
              <Badge tone="success" dot>
                {t("Cette session", "This session")}
              </Badge>
            ) : (
              <Action
                t={t}
                title={t("Déconnecter", "Sign out")}
                area="security"
                body={() => ({ action: "revoke", session: s.id })}
                danger
                submit={t("Déconnecter", "Sign out")}
              />
            )}
          </div>
        ))}
      </Card>
    </div>
  );
}

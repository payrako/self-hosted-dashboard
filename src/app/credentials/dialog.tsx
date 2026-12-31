import { useState, useEffect, type FormEvent } from "react";
import {
  Button,
  Dialog,
  Input,
  Field,
  Select,
  Alert,
  CopyButton,
  Switch,
  IconButton,
} from "@payrako/ui";
import { Eye, EyeOff, KeyRound, ShieldCheck } from "lucide-react";
import { Code, Password } from "../access/forms";
import { useAccount } from "../access/context";
import { update } from "./merchant/api";
import { processorName } from "../processors";
import type { T } from "../lib";
import {
  credentials,
  explain,
  permissionNames,
  type Command,
  type Permission,
  type Task,
  type Key,
} from "./model";

export function Issued({
  title,
  secret,
  close,
  t,
}: {
  title?: string;
  secret: string;
  close: () => void;
  t: T;
}) {
  const [reveal, show] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(close, 120000);
    window.addEventListener("pagehide", close);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pagehide", close);
    };
  }, [close]);
  return (
    <Dialog
      title={title ?? t("Votre clé secrète", "Your secret key")}
      closeLabel={t("Fermer", "Close")}
      close={close}
    >
      <div className="p-stack credentialForm">
        <Alert tone="success">
          {t(
            "Copiez cette clé maintenant. Elle sera masquée à la fermeture de cette fenêtre ou dans deux minutes.",
            "Copy this key now. It will disappear when you close this window or after two minutes.",
          )}
        </Alert>
        <div className="secretDisplay">
          <code>
            {reveal ? secret : secret.slice(0, 17) + "••••••••••••••••••"}
          </code>
          <IconButton
            label={
              reveal
                ? t("Masquer la clé", "Hide key")
                : t("Afficher la clé", "Show key")
            }
            onClick={() => show(!reveal)}
          >
            {reveal ? <EyeOff /> : <Eye />}
          </IconButton>
        </div>
        <CopyButton
          value={secret}
          label={t("Copier la clé", "Copy key")}
          copied={t("Copiée", "Copied")}
          failed={t("Copie impossible", "Could not copy")}
        >
          {t("Copier la clé", "Copy key")}
        </CopyButton>
        <p>
          {t(
            "Conservez cette clé dans le gestionnaire de secrets de votre serveur. Ne l’ajoutez jamais au code du navigateur ni à un dépôt Git.",
            "Store this key in your server’s secret manager. Never put it in client-side code or a Git repository.",
          )}
        </p>
        <Button onClick={close}>
          {t("J’ai sauvegardé ma clé", "I saved my key")}
        </Button>
      </div>
    </Dialog>
  );
}
const validity = (t: T) => (
  <Field label={t("Durée de validité", "Lifetime")}>
    <Select name="days" defaultValue="90">
      {[7, 30, 90, 180, 365].map((n) => (
        <option key={n} value={n}>
          {n} {t("jours", "days")}
        </option>
      ))}
    </Select>
  </Field>
);
function GrantForm({
  item,
  t,
  live,
  billing,
  subscriptions,
  disputes,
  refunds,
}: {
  item?: Key;
  t: T;
  live: boolean;
  billing: boolean;
  subscriptions: boolean;
  disputes: boolean;
  refunds: boolean;
}) {
  const names = permissionNames(t);
  return (
    <>
      <div className={item ? "" : "accessGrid"}>
        <Field label={t("Nom de la clé", "Key name")}>
          <Input
            name="name"
            placeholder={t("Ex. Serveur boutique", "E.g. Store server")}
            required
            autoComplete="off"
            defaultValue={item?.name}
            minLength={2}
            maxLength={56}
          />
        </Field>
        {!item && validity(t)}
      </div>
      <fieldset className="grantList">
        <legend>{t("Permissions", "Permissions")}</legend>
        <small>
          {live
            ? t(
                "Lecture incluse. Pour gérer les taxes et les avoirs, sélectionnez aussi Facturation. Ajoutez Abonnements pour modifier le solde à payer.",
                "Read access included. Select Billing to manage taxes and credit notes. Add Subscriptions to change the balance due.",
              )
            : t(
                "Lecture incluse. Les encaissements incluent capture et annulation. Les transferts incluent les demandes de décaissement.",
                "Read is included. Payments include capture and cancellation. Transfers include payout requests.",
              )}
        </small>
        <div>
          {(Object.keys(names) as Permission[])
            .filter((k) =>
              live
                ? k === "payments" ||
                  k === "reconciliation" ||
                  ((k === "billing" || k === "fiscal") &&
                    (billing || item?.scopes.includes(k))) ||
                  (k === "subscriptions" &&
                    (subscriptions ||
                      item?.scopes.includes("subscriptions"))) ||
                  (k === "disputes" &&
                    (disputes || item?.scopes.includes("disputes"))) ||
                  (k === "refunds" &&
                    (refunds || item?.scopes.includes("refunds")))
                : k !== "read" &&
                  k !== "reconciliation" &&
                  k !== "billing" &&
                  k !== "fiscal",
            )
            .map((k) => (
              <Switch
                key={k}
                name="scopes"
                label={names[k]}
                defaultChecked={item?.scopes.includes(k) ?? false}
                value={k}
              />
            ))}
        </div>
      </fieldset>
    </>
  );
}
const title = (task: Task, t: T) => {
  if ("profile" in task) {
    const name = processorName(task.profile.id);
    if (task.action === "forget")
      return (
        t("Supprimer les identifiants", "Remove credentials") + " · " + name
      );
    if (task.action === "check")
      return t("Vérifier le coffre", "Check vault") + " · " + name;
    return (
      (task.entry && !task.entry.revokedAt
        ? t("Remplacer les identifiants", "Replace credentials")
        : t("Configurer", "Configure")) +
      " · " +
      name
    );
  }
  return {
    issue: t("Créer une clé API", "Create API key"),
    edit: t("Modifier la clé", "Edit key"),
    rotate: t("Renouveler la clé", "Rotate key"),
    revoke: t("Révoquer la clé", "Revoke key"),
  }[task.action];
};
function formCommand(task: Task, form: FormData): Command {
  const field = (key: string) => String(form.get(key) ?? "");
  const proof = {
    password: field("password"),
    factor: field("code").trim().toLowerCase() || undefined,
  };
  const days = Number(field("days"));
  const { action } = task;
  if ("profile" in task) {
    const ref = {
      provider: task.profile.id,
      version: task.entry?.version ?? 0,
      ...proof,
    };
    if (action === "store")
      return {
        ...ref,
        action,
        values: Object.fromEntries(
          task.profile.fields.map((key) => [key, field("psp_" + key).trim()]),
        ),
      };
    if (action === "forget" || action === "check") return { ...ref, action };
  }
  const grant = {
    name: field("name").trim(),
    scopes: ["read", ...form.getAll("scopes")] as Permission[],
  };
  if (action === "issue") return { ...proof, action, days, ...grant };
  if ("item" in task) {
    const ref = { id: task.item.id, version: task.item.version, ...proof };
    if (action === "edit") return { ...ref, action, ...grant };
    if (action === "revoke") return { ...ref, action };
    if (action === "rotate")
      return {
        ...ref,
        action,
        days,
        overlap: Number(field("overlap")) as 0 | 15 | 1440,
      };
  }
  throw Error("invalid_request");
}
export function CredentialDialog({
  task,
  live = false,
  billing = false,
  subscriptions = false,
  disputes = false,
  refunds = false,
  t,
  close,
  done,
}: {
  task: Task;
  live?: boolean;
  billing?: boolean;
  subscriptions?: boolean;
  disputes?: boolean;
  refunds?: boolean;
  t: T;
  close: () => void;
  done: () => void;
}) {
  const account = useAccount()!;
  const [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [secret, save] = useState("");
  const { action } = task;
  const danger = action === "forget" || action === "revoke";
  const buttons = {
    issue: t("Créer la clé", "Create key"),
    edit: t("Enregistrer", "Save"),
    rotate: t("Renouveler", "Rotate"),
    revoke: t("Révoquer la clé", "Revoke key"),
    store: t("Enregistrer dans le coffre", "Save in vault"),
    check: t("Lancer le contrôle local", "Run local check"),
    forget: t("Supprimer du coffre", "Remove from vault"),
  };
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    wait(true);
    fail("");
    try {
      const command = formCommand(task, new FormData(form));
      const scope = {
        merchant: account.merchant!.id,
        person: account.data.me.person,
      };
      const result = live
        ? await update(scope, command, new FormData(form).has("consent"))
        : await credentials(scope, command);
      form.reset();
      if ("secret" in result) save(result.secret);
      else close();
      done();
    } catch (e) {
      fail(e instanceof Error ? e.message : "unavailable");
    } finally {
      wait(false);
    }
  }
  if (secret)
    return (
      <Issued
        {...{ secret, t, close }}
        title={live ? t("Votre clé réelle", "Your live key") : undefined}
      />
    );
  return (
    <Dialog
      title={title(task, t) + (live ? t(" · Production", " · Live") : "")}
      closeLabel={t("Fermer", "Close")}
      close={close}
      busy={busy}
    >
      <form
        autoComplete="off"
        className="p-stack credentialForm"
        onSubmit={submit}
      >
        <div className="credentialTarget">
          <KeyRound size={17} />
          <span>
            {account.merchant!.name}
            {"item" in task
              ? " · " + task.item.name + " · " + task.item.prefix
              : ""}
          </span>
        </div>
        {(task.action === "issue" || task.action === "edit") && (
          <GrantForm
            live={live}
            billing={billing}
            subscriptions={subscriptions}
            disputes={disputes}
            refunds={refunds}
            t={t}
            item={task.action === "edit" ? task.item : undefined}
          />
        )}
        {action === "rotate" && (
          <>
            <p>
              {t(
                "La nouvelle clé conserve les permissions actuelles. L’ancienne cessera de fonctionner au plus tard à sa date d’expiration.",
                "The new key retains the current permissions. The old key stops working by its original expiry date.",
              )}
            </p>
            <div className="accessGrid">
              {validity(t)}
              <Field label={t("Désactiver l’ancienne", "Disable old key")}>
                <Select name="overlap" defaultValue="0">
                  <option value="0">{t("Immédiatement", "Immediately")}</option>
                  <option value="15">
                    {t("Dans 15 minutes", "In 15 minutes")}
                  </option>
                  {!live && (
                    <option value="1440">
                      {t("Dans 24 heures", "In 24 hours")}
                    </option>
                  )}
                </Select>
              </Field>
            </div>
          </>
        )}
        {action === "revoke" && (
          <Alert tone="warning">
            {t(
              "Les applications qui utilisent cette clé perdront immédiatement leur accès. Cette action est définitive.",
              "Applications using this key will lose access immediately. You can’t undo this.",
            )}
          </Alert>
        )}
        {action === "forget" && (
          <Alert tone="warning">
            {t(
              "Vérifiez les paiements en cours. La suppression déconnectera le prestataire et retirera les identifiants du coffre. Révoquez-les aussi chez le PSP.",
              "Check pending payments first. Deleting these credentials disconnects the provider and removes them from the vault. Revoke them with the provider too.",
            )}
          </Alert>
        )}
        {action === "check" && (
          <p>
            {t(
              "Payrako vérifie localement le déchiffrement, le marchand et le format des identifiants. Le prestataire ne sera pas contacté.",
              "Payrako checks decryption, merchant details and credential format locally. The provider won’t be contacted.",
            )}
          </p>
        )}
        {task.action === "store" && (
          <>
            {task.profile.mode === "emulator" ? (
              <p>
                {t(
                  "Payrako génère des identifiants propres à ce marchand pour le simulateur local. Le compte Jèko réel reste séparé.",
                  "Payrako generates credentials for this merchant on the local simulator. The real Jèko account stays separate.",
                )}
              </p>
            ) : (
              <Alert tone="info">
                {t(
                  "Utilisez uniquement des identifiants de test. Vous ne pourrez plus les consulter après l’enregistrement.",
                  "Use test credentials only. You won’t be able to see them again after saving.",
                )}
              </Alert>
            )}
            {task.profile.fields.map((k) => (
              <Field
                key={k}
                label={
                  k === "apiKey"
                    ? t("Clé API de test", "Test API key")
                    : k === "merchantAccount"
                      ? t("Compte marchand Adyen", "Adyen merchant account")
                      : k
                }
              >
                <Input
                  type="password"
                  required
                  name={"psp_" + k}
                  autoComplete="new-password"
                  maxLength={512}
                  placeholder={
                    task.profile.id === "stripe" ? "sk_test_…" : undefined
                  }
                />
              </Field>
            ))}
            {task.entry && !task.entry.revokedAt && (
              <p>
                {t(
                  "Les valeurs précédentes seront remplacées immédiatement.",
                  "The previous credentials will be replaced immediately.",
                )}
              </p>
            )}
          </>
        )}
        {live && !danger && (
          <label className="liveConsent">
            <input name="consent" required type="checkbox" />
            <span>
              {t(
                "J’autorise cet accès en production pour ce marchand, avec les permissions indiquées.",
                "I authorize this production access for the merchant with the stated permissions.",
              )}
            </span>
          </label>
        )}
        <div className="credentialProof">
          <strong>
            <ShieldCheck size={16} />
            {t("Confirmez votre identité", "Confirm your identity")}
          </strong>
          <Password t={t} />
          {account.data.me.mfa && <Code backup t={t} />}
        </div>
        {error && <Alert>{explain(error, t)}</Alert>}
        <Button
          type="submit"
          variant={danger ? "danger" : "primary"}
          loading={busy}
        >
          {buttons[action]}
        </Button>
      </form>
    </Dialog>
  );
}

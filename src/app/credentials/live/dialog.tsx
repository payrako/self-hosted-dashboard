import { OperatorSelect } from "../../operator-select";
import { useState, useEffect, type FormEvent } from "react";
import {
  PaymentLogo,
  Alert,
  Button,
  Dialog,
  Field,
  Input,
  Select,
  Badge,
} from "@payrako/ui";
import { ShieldCheck } from "lucide-react";
import { Password, Code } from "../../access/forms";
import { useAccount } from "../../access/context";
import type { Scope } from "../../access/model";
import {
  DiscoverAccount,
  BindAccount,
  HostedAmount,
  ReplaceWarning,
} from "./hosted";
import { processorName } from "../../processors";
import { methodName, xof } from "../../jeko/types";
import type { T } from "../../lib";
import {
  execute,
  formatHosted,
  cents,
  type Provider,
  liveMessage,
  type Task,
  type Command,
  type View,
} from "./model";

function command(
  task: Task,
  form: FormData,
  view: View,
  provider: Provider,
): Command {
  const { version } = view;
  const take = (name: string) => String(form.get(name) ?? "");
  const proof = {
    password: take("password"),
    factor: take("code") || undefined,
  };
  const { action } = task;
  switch (action) {
    case "discover":
      if (provider === "stripe")
        return { action, version, apiKey: take("apiKey") };
      if (provider === "adyen")
        return {
          action,
          version,
          apiKey: take("apiKey"),
          merchantAccount: take("merchantAccount"),
          livePrefix: take("livePrefix"),
        };
      return {
        action,
        version,
        apiKeyId: take("apiKeyId"),
        apiKey: take("apiKey"),
      };
    case "configure":
      return {
        action,
        ticket: task.ticket,
        storeId: take("storeId"),
        successUrl: take("successUrl"),
        ...(provider !== "adyen" ? { errorUrl: take("errorUrl") } : {}),
        webhookSecret: take("webhookSecret") || undefined,
        ...proof,
      };
    case "verify":
    case "remove":
      return { action, version, ...proof };
    case "prepare":
      if ("currencies" in view) {
        const amount = cents(take("amount"));
        const currency = view.currencies.find((c) => c === take("currency"));
        if (!currency || amount < view.minAmount || amount > view.maxAmount)
          throw Error("invalid_amount");
        return {
          action,
          version,
          method: "hosted",
          amount,
          currency,
          orderId: take("orderId"),
        };
      }
      return {
        action,
        version,
        phone: take("phone").replace(/\s/g, ""),
        method: take("method"),
        amount: Number(take("amount")),
        orderId: take("orderId"),
      };
    case "confirm":
      if (!form.has("consent")) throw Error("invalid_request");
      return { action, ticket: task.ticket, consent: true, ...proof };
    case "check":
      return {
        action,
        id: task.item.id,
        requestId: take("requestId") || undefined,
      };
  }
}
function Setup({
  task,
  t,
  view,
  provider,
}: {
  task: Task;
  t: T;
  view: View;
  provider: Provider;
}) {
  if (provider !== "jeko") {
    if (task.action === "discover")
      return <DiscoverAccount provider={provider} t={t} />;
    if (task.action === "configure")
      return (
        <>
          <BindAccount provider={provider} task={task} t={t} />
          {view.binding && <ReplaceWarning t={t} />}
        </>
      );
    return null;
  }
  if (task.action === "discover")
    return (
      <>
        <p>
          {t(
            "Jèko affichera les magasins accessibles avec vos clés. Aucun paiement ne sera créé.",
            "Jèko will list the stores these keys can access. No payment will be created.",
          )}
        </p>
        <Field label={t("Identifiant de la clé", "Key ID")}>
          <Input
            required
            name="apiKeyId"
            type="password"
            autoComplete="new-password"
            maxLength={512}
          />
        </Field>
        <Field label={t("Clé API Jèko", "Jèko API key")}>
          <Input
            required
            name="apiKey"
            type="password"
            autoComplete="new-password"
            maxLength={512}
          />
        </Field>
        <small>
          {t("Droits nécessaires", "Required scopes")} ·{" "}
          <code>stores:read · payments:read · payments:write</code>
        </small>
      </>
    );
  if (task.action !== "configure") return null;
  return (
    <>
      <Field label={t("Magasin à créditer", "Store to credit")}>
        <Select
          required
          name="storeId"
          defaultValue={task.stores.length === 1 ? task.stores[0].id : ""}
        >
          <option value="" disabled>
            {t("Choisir un magasin", "Choose a store")}
          </option>
          {task.stores.map((store) => (
            <option key={store.id} value={store.id}>
              {store.name} · {store.id.slice(0, 8)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t("Retour après succès", "Success URL")}>
        <Input
          required
          name="successUrl"
          type="url"
          placeholder="https://shop.example/merci"
          maxLength={1024}
        />
      </Field>
      <Field
        label={t("Retour après échec", "Error URL")}
        hint={t(
          "HTTPS, sans paramètres ni fragment.",
          "HTTPS, no query string or fragment.",
        )}
      >
        <Input
          required
          name="errorUrl"
          type="url"
          placeholder="https://shop.example/erreur"
          maxLength={1024}
        />
      </Field>
      <Field
        label={t("Secret du webhook Jèko", "Jèko webhook secret")}
        hint={t(
          "Facultatif, 16 caractères minimum. Sans secret, Payrako interroge Jèko pour les demandes identifiées.",
          "Optional, at least 16 characters. Without a secret, Payrako polls Jèko for known request IDs.",
        )}
      >
        <Input
          name="webhookSecret"
          minLength={16}
          type="password"
          autoComplete="new-password"
          maxLength={512}
        />
      </Field>
      {view.binding && <ReplaceWarning t={t} />}
    </>
  );
}
function Payment({ task, t, view }: { task: Task; t: T; view: View }) {
  if (task.action === "prepare")
    return (
      <>
        <p>
          {"currencies" in view
            ? t(
                "Vous vérifierez la demande avant de créer le lien de paiement réel.",
                "You’ll review the request before creating a live payment link.",
              )
            : t(
                "Vérifiez la demande avant de l’envoyer. Le payeur devra la confirmer sur son téléphone ou auprès de son opérateur.",
                "Review the request before sending it. The payer will confirm it on their phone or with their operator.",
              )}
        </p>
        <Field
          label={t("Référence de commande", "Order reference")}
          hint={t(
            "Unique pour ce marchand. 3 à 64 caractères, sans données personnelles.",
            "Unique for this merchant. Use 3–64 characters and no personal data.",
          )}
        >
          <Input
            required
            name="orderId"
            placeholder="CMD-1042"
            pattern={"[A-Za-z0-9][A-Za-z0-9._\\-]{2,63}"}
            maxLength={64}
          />
        </Field>
        {"currencies" in view ? (
          <HostedAmount t={t} view={view} />
        ) : (
          <>
            <div className="accessGrid">
              <Field
                label={t("Montant en F CFA", "Amount in XOF")}
                hint={t("Plafond", "Maximum") + " · " + xof(view.maxAmount)}
              >
                <Input
                  required
                  name="amount"
                  type="number"
                  min={1}
                  max={view.maxAmount}
                  inputMode="numeric"
                  placeholder="100"
                />
              </Field>
              <Field label={t("Opérateur", "Operator")}>
                <OperatorSelect name="method" t={t} methods={view.methods} />
              </Field>
            </div>
            <Field label={t("Téléphone du payeur", "Payer phone")}>
              <Input
                required
                type="tel"
                name="phone"
                placeholder="+225 07 00 00 00 00"
                autoComplete="off"
                maxLength={24}
              />
            </Field>
          </>
        )}
      </>
    );
  if (task.action !== "confirm") return null;
  return (
    <>
      <div className="liveReview">
        <strong>
          {"currency" in task
            ? formatHosted(task.amount, task.currency, t)
            : xof(task.amount)}
        </strong>
        <span>
          {task.store.name} · {task.orderId}
        </span>
        <span>
          {"phone" in task ? (
            <>
              <PaymentLogo name={task.method} /> {methodName(task.method)} ·{" "}
              {task.phone}
            </>
          ) : (
            task.store.id
          )}
        </span>
      </div>
      <label className="liveConsent">
        <input type="checkbox" name="consent" required />
        <span>
          {"currency" in task
            ? t(
                "Je confirme la création d’un lien de paiement réel pour cette commande.",
                "I confirm the creation of a live payment link for this order.",
              )
            : t(
                "Je confirme l’envoi d’une demande de paiement réelle au payeur, avec son accord.",
                "I confirm sending a real payment request with the payer’s permission.",
              )}
        </span>
      </label>
    </>
  );
}
type Props = {
  scope: Scope;
  provider: Provider;
  view: View;
  initial: Task;
  t: T;
  close: () => void;
  done: (action: Task["action"]) => void;
};
export function LiveDialog({
  scope,
  view,
  initial,
  t,
  close,
  done,
  provider,
}: Props) {
  const name = processorName(provider),
    direct = provider === "jeko";
  const account = useAccount()!;
  const [task, set] = useState(initial),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const { action } = task;
  const title = {
    discover: t("Connecter " + name, "Connect " + name),
    configure: direct
      ? t("Configurer le magasin", "Configure store")
      : t("Configurer " + name, "Configure " + name),
    verify: t("Vérifier la connexion", "Check connection"),
    remove: t("Déconnecter " + name, "Disconnect " + name),
    prepare: t("Nouvel encaissement", "New collection"),
    confirm: t("Vérifier la demande", "Review request"),
    check: t("Retrouver une demande", "Find a request"),
  };
  const buttons = {
    discover: direct
      ? t("Rechercher mes magasins", "Find my stores")
      : t("Vérifier mon compte", "Check my account"),
    configure: t("Enregistrer dans le coffre", "Save to vault"),
    verify: t("Vérifier auprès de " + name, "Check with " + name),
    remove: t("Supprimer du coffre", "Remove from vault"),
    prepare: t("Vérifier la demande", "Review request"),
    confirm: direct
      ? t("Envoyer la demande réelle", "Send live request")
      : t("Créer le lien réel", "Create live link"),
    check: t("Vérifier le statut", "Check status"),
  };
  useEffect(() => {
    const timer = window.setTimeout(close, 300000);
    window.addEventListener("pagehide", close);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pagehide", close);
    };
  }, [action, close]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    wait(true);
    fail("");
    try {
      const result = await execute(
        scope,
        command(task, new FormData(form), view, provider),
        provider,
      );
      form.reset();
      if ("stores" in result) set({ action: "configure", ...result });
      else if ("orderId" in result) set({ action: "confirm", ...result });
      else done(action);
    } catch (err) {
      fail(err instanceof Error ? err.message : "unavailable");
    } finally {
      wait(false);
    }
  }
  return (
    <Dialog
      key={action}
      title={title[action]}
      closeLabel={t("Fermer", "Close")}
      close={close}
      busy={busy}
    >
      <form
        method="post"
        autoComplete="off"
        onSubmit={submit}
        className="p-stack credentialForm"
      >
        <div className="row">
          <Badge tone="warning">{t("Argent réel", "Real money")}</Badge>
          <b>
            {account.merchant?.name} · <PaymentLogo name={provider} /> {name}
          </b>
        </div>
        <Setup {...{ task, t, view, provider }} />
        <Payment {...{ task, t, view }} />
        {action === "verify" && (
          <p>
            {t(
              "Payrako va utiliser les clés du coffre pour vérifier l’accès à",
              "Payrako will use the stored keys to check access to",
            )}{" "}
            <strong>
              {view.binding?.store.name}
              {!direct && " · " + view.binding?.store.id}
            </strong>
            . {t("Aucun paiement ne sera créé.", "No payment will be created.")}
          </p>
        )}
        {action === "remove" && (
          <Alert tone="warning">
            {t(
              "Les clés seront retirées du coffre et le suivi sera suspendu. Les demandes en cours resteront actives chez le prestataire. Pensez à y révoquer aussi les clés.",
              "This removes the keys from the vault and pauses tracking. Pending requests stay active with the provider. Revoke the keys there too.",
            )}
          </Alert>
        )}
        {task.action === "check" && (
          <>
            <p>
              {t(
                "Recherchez la référence de cet encaissement chez le prestataire. Cette vérification ne renvoie aucune demande de paiement.",
                "Look up the payment reference with the provider. This check won’t resend the payment request.",
              )}
            </p>
            <code>{task.item.reference}</code>
            <Field
              label={
                provider === "stripe"
                  ? t("Identifiant de session Stripe", "Stripe session ID")
                  : provider === "adyen"
                    ? t("Identifiant du lien Adyen", "Adyen link ID")
                    : t(
                        "Identifiant de la demande Jèko",
                        "Jèko payment request ID",
                      )
              }
            >
              <Input
                required
                name="requestId"
                placeholder={
                  provider === "stripe"
                    ? "cs_live_…"
                    : provider === "adyen"
                      ? "PL…"
                      : undefined
                }
                maxLength={direct ? 36 : 248}
                minLength={direct ? 36 : 10}
              />
            </Field>
          </>
        )}
        {["confirm", "remove", "configure", "verify"].includes(action) && (
          <div className="credentialProof">
            <strong>
              <ShieldCheck size={16} />
              {t("Confirmez votre identité", "Confirm your identity")}
            </strong>
            <Password t={t} />
            {account.data.me.mfa && <Code backup t={t} />}
          </div>
        )}
        {error && <Alert>{liveMessage(error, t, provider)}</Alert>}
        <Button
          type="submit"
          variant={action === "remove" ? "danger" : "primary"}
          loading={busy}
        >
          {buttons[action]}
        </Button>
      </form>
    </Dialog>
  );
}

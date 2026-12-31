import { PaymentLogo, Alert, Field, Input, Select } from "@payrako/ui";
import type { T } from "../../lib";
import { processorName } from "../../processors";
import { formatHosted, type Task, type Provider, type View } from "./model";

type Hosted = Exclude<Provider, "jeko">;
type Props = { provider: Hosted; t: T };
export function DiscoverAccount({ provider, t }: Props) {
  const stripe = provider === "stripe";
  const name = processorName(provider);
  return (
    <>
      <p>
        {stripe
          ? t(
              "Payrako lit votre compte Stripe et vérifie que les paiements sont activés.",
              "Payrako reads your Stripe account and checks whether charges are enabled.",
            )
          : t(
              "Payrako consulte les moyens de paiement de ce compte sur Adyen.",
              "Payrako checks this account’s payment methods on Adyen.",
            )}{" "}
        {t("Aucun paiement ne sera créé.", "No payment will be created.")}
      </p>
      {!stripe && (
        <>
          <Field
            label={t("Compte marchand Adyen", "Adyen merchant account")}
            hint={t(
              "Saisissez le nom exact du Merchant Account.",
              "Enter the exact Merchant Account name.",
            )}
          >
            <Input
              name="merchantAccount"
              required
              autoComplete="off"
              maxLength={80}
              placeholder="AtelierParis"
            />
          </Field>
          <Field
            label={t("Préfixe de l’URL de production", "Live URL prefix")}
            hint={t(
              "Adyen → Developers → API URLs → Prefix. Collez uniquement le préfixe.",
              "Adyen → Developers → API URLs → Prefix. Paste the prefix only.",
            )}
          >
            <Input
              name="livePrefix"
              required
              autoComplete="off"
              maxLength={48}
              placeholder="0123456789abcdef-Atelier"
            />
          </Field>
        </>
      )}
      <Field
        label={t("Clé API " + name, name + " API key")}
        hint={
          stripe
            ? t(
                "Clé de production rk_live_ ou sk_live_ avec accès au compte, aux sessions Checkout et à la lecture des PaymentIntents.",
                "Use a live rk_live_ or sk_live_ key with account, Checkout session and PaymentIntent read access.",
              )
            : t(
                "Utilisez une clé de production avec accès à Checkout et Pay by Link.",
                "Use a live key with access to Checkout and Pay by Link.",
              )
        }
      >
        <Input
          name="apiKey"
          type="password"
          autoComplete="new-password"
          required
          maxLength={512}
        />
      </Field>
    </>
  );
}
export function BindAccount({
  provider,
  task,
  t,
}: Props & { task: Extract<Task, { action: "configure" }> }) {
  const stripe = provider === "stripe",
    store = task.stores[0];
  return (
    <>
      <div className="liveStore">
        <PaymentLogo name={provider} variant="full" />
        <div className="accessInfo">
          <b>{t("Compte à créditer", "Receiving account")}</b>
          <code>{store.id}</code>
        </div>
      </div>
      <input type="hidden" name="storeId" value={store.id} />
      <Field
        label={
          stripe
            ? t("Retour après succès", "Success URL")
            : t("Retour vers votre site", "Return to your site")
        }
        hint={t(
          "HTTPS, sans paramètres ni fragment.",
          "HTTPS, no query string or fragment.",
        )}
      >
        <Input
          required
          type="url"
          name="successUrl"
          maxLength={1024}
          placeholder="https://shop.example/merci"
        />
      </Field>
      {stripe && (
        <Field label={t("Retour après annulation", "Cancellation URL")}>
          <Input
            required
            type="url"
            name="errorUrl"
            maxLength={1024}
            placeholder="https://shop.example/annulation"
          />
        </Field>
      )}
      <Field
        label={
          stripe
            ? t("Secret de signature Stripe", "Stripe signing secret")
            : t("Clé HMAC Adyen", "Adyen HMAC key")
        }
        hint={
          stripe
            ? t(
                "Facultatif · whsec_ du webhook de ce compte.",
                "Optional · whsec_ from this account’s webhook.",
              )
            : t(
                "Facultatif · 64 caractères hexadécimaux du webhook standard.",
                "Optional · 64 hex characters from the Standard webhook.",
              )
        }
      >
        <Input
          type="password"
          name="webhookSecret"
          autoComplete="new-password"
          maxLength={stripe ? 246 : 64}
        />
      </Field>
    </>
  );
}
export function HostedAmount({
  view,
  t,
}: {
  view: Extract<View, { currencies: unknown }>;
  t: T;
}) {
  return (
    <>
      <div className="accessGrid">
        <Field label={t("Montant", "Amount")}>
          <Input
            name="amount"
            type="text"
            required
            inputMode="decimal"
            autoComplete="off"
            maxLength={9}
            placeholder={t("2,50", "2.50")}
          />
        </Field>
        <Field label={t("Devise", "Currency")}>
          <Select name="currency" required>
            {view.currencies.map((c) => (
              <option value={c} key={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <small>
        {t("Limites par demande", "Limits per request")} ·{" "}
        {view.currencies
          .map(
            (c) =>
              formatHosted(view.minAmount, c, t) +
              " – " +
              formatHosted(view.maxAmount, c, t),
          )
          .join(" / ")}
      </small>
    </>
  );
}
export function ReplaceWarning({ t }: { t: T }) {
  return (
    <Alert tone="warning">
      {t(
        "Ces valeurs remplaceront la configuration actuelle, y compris le secret du webhook.",
        "These values replace the entire configuration, including the webhook secret.",
      )}
    </Alert>
  );
}

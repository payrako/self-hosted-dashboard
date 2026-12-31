import { Button, Field, Input, Select } from "@payrako/ui";
import { ArrowRight, LockKeyhole, Store as Shop } from "lucide-react";
import type { Controls, Discovery } from "./types";
import type { T } from "../lib";

export function Password({ t }: { t: T }) {
  return (
    <Field label={t("Mot de passe Payrako", "Payrako password")}>
      <Input
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
    </Field>
  );
}
export function Setup({
  t,
  busy,
  send,
  discovery,
  cancel,
}: { discovery?: Discovery; cancel?: () => void } & Controls) {
  if (!discovery)
    return (
      <form
        method="post"
        autoComplete="off"
        className="p-stack"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          event.currentTarget.reset();
          send({
            action: "discover",
            apiKey: data.get("apiKey"),
            apiKeyId: data.get("apiKeyId"),
          });
        }}
      >
        <div className="merchantHeading">
          <LockKeyhole />
          <h2>{t("Clés API Jèko", "Jèko API keys")}</h2>
        </div>
        <p>
          {t(
            "Cette vérification consulte uniquement la liste de vos magasins. Elle ne crée aucun paiement.",
            "This check only lists your stores. It won’t create a payment.",
          )}
        </p>
        <Field label={t("Identifiant de la clé", "Key ID")}>
          <Input
            type="password"
            name="apiKeyId"
            placeholder="X-API-KEY-ID"
            autoComplete="off"
            spellCheck={false}
            maxLength={512}
            required
          />
        </Field>
        <Field label={t("Clé API secrète", "Secret API key")}>
          <Input
            type="password"
            autoComplete="off"
            name="apiKey"
            placeholder="X-API-KEY"
            spellCheck={false}
            maxLength={512}
            required
          />
        </Field>
        <Button type="submit" size="lg" loading={busy}>
          {t("Vérifier mes clés", "Verify keys")}
          <ArrowRight />
        </Button>
        {cancel && (
          <Button variant="ghost" disabled={busy} onClick={cancel}>
            {t("Annuler", "Cancel")}
          </Button>
        )}
      </form>
    );
  return (
    <form
      method="post"
      className="p-stack"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const successUrl = String(data.get("successUrl")).trim();
        const field = event.currentTarget.elements.namedItem(
          "password",
        ) as HTMLInputElement;
        field.value = "";
        send({
          action: "save",
          ticket: discovery.ticket,
          storeId: data.get("storeId"),
          successUrl,
          errorUrl: String(data.get("errorUrl")).trim() || successUrl,
          password: data.get("password"),
        });
      }}
    >
      <div className="merchantHeading">
        <Shop />
        <h2>{t("Magasin à créditer", "Receiving store")}</h2>
      </div>
      <Field label={t("Magasin Jèko", "Jèko store")}>
        <Select
          name="storeId"
          required
          defaultValue={
            discovery.stores.length === 1 ? discovery.stores[0].id : ""
          }
        >
          <option value="" disabled>
            {t("Sélectionner un magasin", "Select a store")}
          </option>
          {discovery.stores.map((s) => (
            <option value={s.id} key={s.id}>
              {s.name} · {s.id.slice(-8)}
            </option>
          ))}
        </Select>
      </Field>
      <Field
        label={t("URL de retour après paiement", "Return URL after payment")}
      >
        <Input
          type="url"
          name="successUrl"
          required
          maxLength={1024}
          pattern="https://.+"
          placeholder="https://…"
        />
      </Field>
      <Field
        label={t("URL en cas d’erreur (facultatif)", "Error URL (optional)")}
      >
        <Input
          type="url"
          name="errorUrl"
          maxLength={1024}
          pattern="https://.+"
          placeholder={t("Même page de retour", "Same return page")}
        />
      </Field>
      <p>
        {t(
          "Indiquez une URL HTTPS de votre site sans paramètres. Si vous utilisez la même page de retour, vérifiez le statut du paiement avant de confirmer la commande.",
          "Enter an HTTPS URL on your site without query parameters. If both outcomes use the same page, check the payment status before confirming the order.",
        )}
      </p>
      <Password t={t} />
      <Button size="lg" loading={busy} type="submit">
        {t("Enregistrer le magasin", "Save store")}
      </Button>
      <Button variant="ghost" disabled={busy} onClick={cancel}>
        {t("Annuler", "Cancel")}
      </Button>
    </form>
  );
}

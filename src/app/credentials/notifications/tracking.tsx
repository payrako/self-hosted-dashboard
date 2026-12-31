import { useState } from "react";
import { Alert, Button, CopyButton, Field, Input } from "@payrako/ui";
import { Webhook, Radio, KeyRound } from "lucide-react";
import type { T } from "../../lib";
import { stamp } from "../routing/model";
import { providers, type Channel } from "./model";

type Props = { channel: Channel; t: T };
export const missingOrigin = (c: Channel) =>
  c.provider === "twilio" && !c.callback.startsWith("https://");
export function TrackingLink({
  t,
  channel: c,
  open,
  disabled,
}: Props & { open: () => void; disabled: boolean }) {
  return (
    <div className="title noticeTracking">
      <div className="noticeIdentity">
        <span className="noticeTrackIcon" data-connected={!!c.lastReportAt}>
          {c.lastReportAt ? <Radio size={17} /> : <Webhook size={17} />}
        </span>
        <div className="accessInfo">
          <b>{t("Suivi de livraison", "Delivery tracking")}</b>
          <small>
            {c.lastReportAt
              ? t("Dernier retour · ", "Last report · ") +
                stamp(c.lastReportAt, t)
              : c.tracking
                ? t("En attente du premier retour", "Awaiting first report")
                : t("Désactivé", "Off")}
          </small>
        </div>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={open}
        disabled={disabled}
      >
        {c.tracking
          ? t("Gérer le suivi", "Manage tracking")
          : t("Configurer le suivi", "Set up tracking")}
      </Button>
    </div>
  );
}
function BrevoToken({ t }: { t: T }) {
  const [token, set] = useState("");
  function generate() {
    set(
      Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join(""),
    );
  }
  return (
    <>
      <Field
        label={t("Jeton Bearer du webhook", "Webhook bearer token")}
        hint={t(
          "Collez le même jeton dans Brevo et Payrako, sans le préfixe Bearer.",
          "Paste the same token in Brevo and Payrako, without the Bearer prefix.",
        )}
      >
        <Input
          type="password"
          name="hookSecret"
          minLength={32}
          maxLength={512}
          autoComplete="new-password"
          required
          value={token}
          onChange={(e) => set(e.target.value)}
        />
      </Field>
      <div className="row">
        <Button type="button" size="sm" variant="outline" onClick={generate}>
          <KeyRound size={16} />
          {t("Générer un jeton", "Generate token")}
        </Button>
        {token && (
          <CopyButton
            value={token}
            label={t("Copier le jeton", "Copy token")}
            copied={t("Copié", "Copied")}
            failed={t("Copie impossible", "Copy failed")}
          >
            {t("Copier le jeton", "Copy token")}
          </CopyButton>
        )}
      </div>
    </>
  );
}
export function TrackingFields({ channel: c, t }: Props) {
  const relative = c.callback.startsWith("/");
  const provider = c.provider;
  const instructions = {
    resend: t(
      "Dans Resend, créez un webhook pour les événements d’envoi, de livraison, de retard, de rebond, d’échec, de suppression et de plainte.",
      "In Resend, create a webhook for sent, delivered, delivery delayed, bounced, failed, suppressed and complained events.",
    ),
    brevo:
      c.medium === "sms"
        ? t(
            "Dans Brevo, configurez un webhook SMS transactionnel avec authentification Bearer.",
            "In Brevo, set up a transactional SMS webhook with bearer authentication.",
          )
        : t(
            "Dans Brevo, configurez un webhook e-mail transactionnel avec authentification Bearer.",
            "In Brevo, set up a transactional email webhook with bearer authentication.",
          ),
    djosend: t(
      "Dans le portail marchand Djosend, créez un webhook de type dlr pour les rapports de livraison. Copiez le secret affiché à la création.",
      "In the Djosend merchant portal, create a dlr webhook for delivery reports. Copy the signing secret shown on creation.",
    ),
    twilio: t(
      "Payrako ajoutera cette URL à chaque nouveau SMS via StatusCallback. Utilisez l’Auth Token du compte Twilio pour la signature par défaut.",
      "Payrako adds this URL as StatusCallback on each new SMS. Use the Twilio account Auth Token for default signatures.",
    ),
  };
  if (missingOrigin(c))
    return (
      <Alert tone="warning">
        {t(
          "Twilio exige une URL publique exacte. Configurez PAYRAKO_ALERT_ORIGIN avec le domaine HTTPS de la console dans le service live, puis redémarrez ce service.",
          "Twilio needs an exact public URL. Set PAYRAKO_ALERT_ORIGIN to the HTTPS console origin on the live service and restart it.",
        )}
      </Alert>
    );
  return (
    <>
      <div className="p-stack noticeSetup">
        <b>{t("Réception des événements", "Webhook endpoint")}</b>
        <span>{instructions[provider]}</span>
        <div className="liveReference">
          <code>{c.callback}</code>
          <CopyButton
            value={c.callback}
            label={
              relative
                ? t("Copier le chemin", "Copy path")
                : t("Copier l’URL", "Copy URL")
            }
            copied={t("Copié", "Copied")}
            failed={t("Copie impossible", "Copy failed")}
          />
        </div>
        {relative && (
          <small>
            {t(
              "Ajoutez ce chemin à l’adresse HTTPS publique de la console. Le fournisseur ne peut pas joindre localhost.",
              "Append this path to the public HTTPS address of the console. The provider cannot reach localhost.",
            )}
          </small>
        )}
      </div>
      {c.tracking && (
        <Alert tone="warning">
          {t(
            "Le nouveau secret remplacera le précédent dès confirmation. Vérifiez aussi la configuration chez ",
            "The new secret replaces the old one immediately. Check the configuration at ",
          )}
          {providers[provider]}.
        </Alert>
      )}
      {provider === "brevo" ? (
        <BrevoToken t={t} />
      ) : (
        <Field
          label={
            provider === "twilio"
              ? "Twilio Auth Token"
              : provider === "djosend"
                ? "Djosend signingSecret"
                : t("Secret de signature Resend", "Resend signing secret")
          }
          hint={t(
            "Ce secret de vérification est chiffré dans le coffre du marchand. Gardez une clé distincte pour l’envoi.",
            "This verification secret is encrypted in the merchant vault. Use a separate sending key.",
          )}
        >
          <Input
            type="password"
            name="hookSecret"
            placeholder={provider === "resend" ? "whsec_…" : undefined}
            minLength={provider === "twilio" ? 32 : 16}
            maxLength={provider === "twilio" ? 32 : 512}
            required
            autoComplete="new-password"
            spellCheck={false}
          />
        </Field>
      )}
      <small>
        {t(
          "Après activation, utilisez « Envoyer un test » pour vérifier le premier retour. Enregistrer le suivi n’envoie aucun message.",
          "After enabling, use Send test to check the first report. Saving these settings sends no message.",
        )}
      </small>
    </>
  );
}

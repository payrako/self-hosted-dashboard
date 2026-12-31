import { useState } from "react";
import { Field, Input, Select } from "@payrako/ui";
import type { T } from "../../lib";
import { ProviderName } from "./provider";
import { choices, providers, topics, type Channel } from "./model";
type Props = { medium: Channel["medium"]; channel?: Channel; t: T };
const phone = "[+][1-9][0-9]{7,14}";
export function ProviderFields({ channel, medium, t }: Props) {
  const email = medium === "email";
  const [provider, select] = useState<Channel["provider"]>(
    channel?.provider ?? choices[medium][0],
  );
  return (
    <>
      <fieldset className="noticeTopics noticeChoices">
        <legend>{t("Fournisseur", "Provider")}</legend>
        {choices[medium].map((id) => (
          <label key={id}>
            <input
              type="radio"
              name="provider"
              value={id}
              checked={provider === id}
              onChange={() => select(id)}
              required
            />
            <ProviderName provider={id} />
          </label>
        ))}
      </fieldset>
      <div key={provider} className="p-stack">
        {provider === "djosend" ? (
          <Field
            label={t(
              "Identifiant d’expéditeur (facultatif)",
              "Sender name ID (optional)",
            )}
            hint={t(
              "Utilisez l’UUID de l’expéditeur approuvé dans Djosend ou laissez ce champ vide si votre compte le permet.",
              "Enter the UUID of an approved Djosend sender or leave blank if your account allows it.",
            )}
          >
            <Input
              name="sender"
              placeholder="senderNameId"
              maxLength={36}
              pattern="[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[1-8][a-fA-F0-9]{3}-[89aAbB][a-fA-F0-9]{3}-[a-fA-F0-9]{12}"
              spellCheck={false}
            />
          </Field>
        ) : (
          <Field
            label={
              email
                ? t("Adresse d’envoi vérifiée", "Verified sender address")
                : t("Expéditeur SMS", "SMS sender")
            }
            hint={
              email
                ? t(
                    "Utilisez le domaine vérifié chez votre fournisseur.",
                    "Use the domain verified by your provider.",
                  )
                : provider === "twilio"
                  ? t(
                      "Numéro Twilio au format international, avec +.",
                      "Twilio number in international format with +.",
                    )
                  : t(
                      "Nom déclaré de 1 à 11 lettres ou chiffres, ou numéro de 15 chiffres maximum.",
                      "Registered name up to 11 letters or digits, or up to 15 digits.",
                    )
            }
          >
            <Input
              name="sender"
              type={email ? "email" : "text"}
              placeholder={
                email
                  ? "alertes@exemple.fr"
                  : provider === "twilio"
                    ? "+12025550100"
                    : "Payrako"
              }
              maxLength={email ? 254 : 16}
              pattern={
                email
                  ? undefined
                  : provider === "twilio"
                    ? phone
                    : "([a-zA-Z0-9]{1,11}|[0-9]{12,15})"
              }
              required
            />
          </Field>
        )}
        {provider === "twilio" && (
          <>
            <Field label="Account SID">
              <Input
                name="account"
                placeholder="AC…"
                pattern="AC[a-fA-F0-9]{32}"
                required
              />
            </Field>
            <Field label="API Key SID">
              <Input
                name="keyId"
                placeholder="SK…"
                pattern="SK[a-fA-F0-9]{32}"
                required
              />
            </Field>
          </>
        )}
        <Field
          label={
            provider === "twilio"
              ? "API Key Secret"
              : t("Clé API ", "API key · ") + providers[provider]
          }
          hint={
            provider === "djosend"
              ? t(
                  "Autorisation requise · messages:write. La clé sera chiffrée dans le coffre du marchand.",
                  "Required scope · messages:write. The key will be encrypted in the merchant vault.",
                )
              : t(
                  "La clé sera chiffrée dans le coffre du marchand. Elle ne sera plus visible après l’enregistrement.",
                  "The key will be encrypted in the merchant vault. You won’t see it again after saving.",
                )
          }
        >
          <Input
            name="secret"
            type="password"
            required
            autoComplete="new-password"
            minLength={8}
            maxLength={512}
            spellCheck={false}
          />
        </Field>
      </div>
      <Field
        label={
          email
            ? t("E-mail du destinataire", "Recipient email")
            : t("Téléphone du destinataire", "Recipient phone")
        }
        hint={t(
          "Un code sera envoyé à ce destinataire après confirmation.",
          "A code will be sent to this recipient after confirmation.",
        )}
      >
        <Input
          name="recipient"
          type={email ? "email" : "tel"}
          pattern={email ? undefined : phone}
          maxLength={email ? 254 : 16}
          placeholder={email ? "finance@exemple.fr" : "+2250700000000"}
          required
        />
      </Field>
    </>
  );
}
export function Rules({ medium, t, channel }: Props) {
  const labels = topics(t);
  return (
    <>
      <div className="caseTimes">
        <Field label={t("Priorité", "Priority")}>
          <Select
            name="priority"
            defaultValue={channel?.priority ?? "critical"}
          >
            <option value="critical">
              {t("Critiques uniquement", "Critical only")}
            </option>
            <option value="all">
              {t("Tous les niveaux", "All priorities")}
            </option>
          </Select>
        </Field>
        <Field label={t("Langue", "Language")}>
          <Select name="locale" defaultValue={channel?.locale ?? t("fr", "en")}>
            <option value="fr">Français</option>
            <option value="en">English</option>
          </Select>
        </Field>
      </div>
      <fieldset className="noticeTopics">
        <legend>{t("Événements", "Events")}</legend>
        {(["activity", "followup", "closure"] as const).map((k) => (
          <label className="liveConsent" key={k}>
            <input
              type="checkbox"
              name="topics"
              value={k}
              defaultChecked={channel ? channel.topics.includes(k) : true}
            />
            {labels[k]}
          </label>
        ))}
      </fieldset>
      <Field
        label={t("Plafond d’alertes sur 24 h", "Alert limit per 24 hours")}
        hint={t(
          "1 à 1 000 alertes automatiques. Les tests et codes ont leur propre limite.",
          "1 to 1,000 automated alerts. Tests and codes have their own limit.",
        )}
      >
        <Input
          name="dailyLimit"
          type="number"
          min={1}
          max={1000}
          defaultValue={channel?.dailyLimit ?? (medium === "sms" ? 20 : 100)}
          required
        />
      </Field>
    </>
  );
}

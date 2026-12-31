import { useState, type FormEvent } from "react";
import { Alert, Button, Dialog } from "@payrako/ui";
import { ShieldCheck } from "lucide-react";
import type { T } from "../../lib";
import type { Scope } from "../../access/model";
import { Code, Password } from "../../access/forms";
import { explain, integrationRequest } from "../model";
import type { Command, Action } from "./model";
type Props = {
  scope: Scope;
  t: T;
  name: string;
  action: Action;
  close: () => void;
  done: () => void;
};
export function ConfirmCheckout({
  scope,
  t,
  name,
  action,
  close,
  done,
}: Props) {
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  const cancel = action.action === "cancel";
  const label = cancel
    ? t("Annuler le lien", "Cancel link")
    : action.profile.enabled
      ? t("Publier le checkout", "Publish checkout")
      : t("Enregistrer le thème", "Save theme");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(e.currentTarget);
    if (!data.has("consent")) return;
    const command: Command = {
      ...action,
      password: String(data.get("password")),
      factor: String(data.get("code")).trim().toLowerCase(),
      consent: true,
    };
    wait(true);
    fail("");
    try {
      await integrationRequest(scope, command, "checkout");
      done();
    } catch (e) {
      fail(explain(e instanceof Error ? e.message : "unavailable", t));
    } finally {
      wait(false);
    }
  }
  return (
    <Dialog
      title={label}
      closeLabel={t("Fermer", "Close")}
      close={close}
      busy={busy}
    >
      <form
        className="p-stack credentialForm"
        autoComplete="off"
        onSubmit={submit}
      >
        <b>{name}</b>
        <label className="liveConsent">
          <input type="checkbox" name="consent" required />
          <span>
            {cancel
              ? t(
                  "Je ferme ce lien. Les paiements déjà en cours ne seront pas annulés.",
                  "I’m closing this link. Payments already in progress won’t be canceled.",
                )
              : action.profile.enabled
                ? t(
                    "J’applique ce thème aux nouvelles sessions de paiement. Les liens déjà ouverts conservent leur apparence.",
                    "I’m applying this theme to new checkout sessions. Existing links keep their current appearance.",
                  )
                : t(
                    "J’enregistre le thème et je désactive la page de paiement. Tous les liens encore ouverts seront fermés.",
                    "I’m saving the theme and disabling checkout. All open payment links will close.",
                  )}
          </span>
        </label>
        <div className="credentialProof">
          <strong>
            <ShieldCheck />
            {t("Confirmez votre identité", "Confirm your identity")}
          </strong>
          <Password t={t} />
          <Code backup t={t} />
        </div>
        {error && <Alert>{error}</Alert>}
        <Button
          type="submit"
          loading={busy}
          variant={cancel ? "danger" : "primary"}
        >
          {label}
        </Button>
      </form>
    </Dialog>
  );
}

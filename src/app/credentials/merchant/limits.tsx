import { useState, type FormEvent } from "react";
import { Alert, Button, Dialog, Field, Input, Switch } from "@payrako/ui";
import { ShieldCheck } from "lucide-react";
import { useAccount } from "../../access/context";
import { Code, Password } from "../../access/forms";
import type { T } from "../../lib";
import { integrationRequest, explain } from "../model";
import type { Access, Change } from "./api";

type Props = { data: Access; t: T; close: () => void; done: () => void };
export function LimitDialog({ data, t, close, done }: Props) {
  const account = useAccount()!;
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    if (!form.has("consent")) return;
    const request: Change = {
      action: "limits",
      version: data.version,
      accepting: form.has("accepting"),
      consent: true,
      dailyLimit: Number(form.get("dailyLimit")),
      directMax: Number(form.get("directMax")),
      hostedMax: Number(form.get("hostedMax")),
      password: String(form.get("password")),
      factor: String(form.get("code")).trim().toLowerCase(),
    };
    wait(true);
    fail("");
    try {
      await integrationRequest(
        { merchant: account.merchant!.id, person: account.data.me.person },
        request,
        "keys",
      );
      done();
    } catch (e) {
      fail(explain(e instanceof Error ? e.message : "unavailable", t));
    } finally {
      wait(false);
    }
  }
  const c = data.ceilings;
  return (
    <Dialog
      title={t("Limites de l’API réelle", "Live API limits")}
      closeLabel={t("Fermer", "Close")}
      close={close}
      busy={busy}
    >
      <form
        autoComplete="off"
        className="p-stack credentialForm"
        onSubmit={submit}
      >
        <p>
          <b>{account.merchant!.name}</b> ·{" "}
          {t(
            "Ces règles s’appliquent à toutes les clés réelles de ce marchand.",
            "These rules apply to all live keys for this merchant.",
          )}
        </p>
        <Switch
          label={t("Autoriser les nouveaux paiements", "Accept new payments")}
          name="accepting"
          defaultChecked={data.accepting}
        />
        <p>
          {t(
            "En pause, les paiements déjà envoyés restent consultables et peuvent aboutir. Les liens existants restent valides chez le prestataire.",
            "Pausing still allows previous payments to be retrieved and completed. Existing provider links remain valid.",
          )}
        </p>
        <Field
          label={
            t("Demandes par jour", "Requests per day") +
            " · max " +
            c.dailyLimit
          }
        >
          <Input
            type="number"
            name="dailyLimit"
            required
            min={1}
            max={c.dailyLimit}
            defaultValue={data.dailyLimit}
          />
        </Field>
        <div className="accessGrid">
          <Field
            label={
              t("XOF par paiement", "XOF per payment") + " · max " + c.directMax
            }
          >
            <Input
              type="number"
              name="directMax"
              min={1}
              max={c.directMax}
              required
              defaultValue={data.directMax}
            />
          </Field>
          <Field
            label={
              t("Centimes par lien", "Cents per link") + " · max " + c.hostedMax
            }
          >
            <Input
              type="number"
              name="hostedMax"
              min={50}
              max={c.hostedMax}
              required
              defaultValue={data.hostedMax}
            />
          </Field>
        </div>
        <label className="liveConsent">
          <input type="checkbox" name="consent" required />
          <span>
            {t(
              "J’applique ces limites aux prochaines demandes de paiement réelles.",
              "Apply these limits to new live payments.",
            )}
          </span>
        </label>
        <div className="credentialProof">
          <strong>
            <ShieldCheck size={16} />
            {t("Confirmez votre identité", "Confirm your identity")}
          </strong>
          <Password t={t} />
          <Code backup t={t} />
        </div>
        {error && <Alert>{error}</Alert>}
        <Button type="submit" loading={busy}>
          {t("Enregistrer les limites", "Save limits")}
        </Button>
      </form>
    </Dialog>
  );
}

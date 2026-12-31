import { useState, type FormEvent } from "react";
import {
  Alert,
  Button,
  Dialog,
  Field,
  Input,
  Select,
  Textarea,
} from "@payrako/ui";
import { LockKeyhole } from "lucide-react";
import { useAccount } from "../../access/context";
import { Code, Password } from "../../access/forms";
import type { Scope } from "../../access/model";
import type { T } from "../../lib";
import { actions, requestCase, explain, type Task, type View } from "./model";

function Configuration({
  t,
  view,
  connect,
}: {
  t: T;
  view: View;
  connect: () => void;
}) {
  const { policy, destination } = view;
  const [alerts, set] = useState<View["policy"]["alerts"]>(
    destination?.version === policy.destinationVersion ? policy.alerts : "off",
  );
  return (
    <>
      <div className="caseTimes">
        <Field
          label={t("Délai de grâce (h)", "Grace period (h)")}
          hint={t("De 0 à 720 heures", "0 to 720 hours")}
        >
          <Input
            required
            type="number"
            min="0"
            max="720"
            name="graceHours"
            defaultValue={policy.graceHours}
          />
        </Field>
        <Field
          label={t("Délai avant priorité critique (h)", "Hours until critical")}
          hint={t("De 1 à 720 heures", "1 to 720 hours")}
        >
          <Input
            required
            type="number"
            min="1"
            max="720"
            name="escalationHours"
            defaultValue={policy.escalationHours}
          />
        </Field>
      </div>
      <small>
        {t(
          "Le délai de grâce s’applique aux crédits attendus et aux paiements en cours. À l’échéance, tout dossier encore ouvert devient critique.",
          "The grace period applies to expected credits and pending payments. Any case still open at its deadline becomes critical.",
        )}
      </small>
      <label className="liveConsent">
        <input name="orphans" type="checkbox" defaultChecked={policy.orphans} />
        {t(
          "Signaler aussi les crédits non associés et les paiements confirmés sans versement après ce délai.",
          "After this period, also flag unmatched credits and confirmed payments without a payout.",
        )}
      </label>
      <label className="liveConsent">
        <input
          name="watchRefunds"
          aria-describedby="watch-refunds-hint"
          type="checkbox"
          defaultChecked={policy.watchRefunds ?? false}
        />
        {t("Signaler les remboursements à vérifier", "Flag refunds for review")}
      </label>
      <small id="watch-refunds-hint">
        {t(
          "Après le délai choisi, Payrako signale les demandes en attente, les débits introuvables et les avoirs dont le dernier remboursement a échoué ou a été annulé.",
          "After the selected delay, Payrako flags pending requests, missing debits and credit notes whose latest refund failed or was reversed.",
        )}
      </small>
      <Field
        label={t("Alertes par webhook signé", "Signed webhook alerts")}
        hint={t(
          alerts === "off"
            ? "Les alertes dans la console restent actives."
            : "Le récepteur doit reconnaître les événements reconciliation.* (SDK Node · verifyMerchantEvent).",
          alerts === "off"
            ? "Dashboard alerts remain active."
            : "Your receiver must handle reconciliation.* events (Node SDK · verifyMerchantEvent).",
        )}
      >
        <Select
          value={alerts}
          name="alerts"
          onChange={(e) => set(e.target.value as typeof alerts)}
        >
          <option value="off">
            {t("Console uniquement", "Dashboard only")}
          </option>
          <option disabled={!destination} value="critical">
            {t("Dossiers critiques", "Critical cases")}
          </option>
          <option disabled={!destination} value="all">
            {t("Tous les niveaux", "All priorities")}
          </option>
        </Select>
      </Field>
      {destination ? (
        <div className="accessInfo">
          <b>{destination.host}</b>
          <small>
            {t(
              "Destination vérifiée · version",
              "Verified destination · version",
            )}{" "}
            {destination.version}
          </small>
        </div>
      ) : (
        <Button type="button" size="sm" variant="outline" onClick={connect}>
          {t("Configurer une destination", "Set up a destination")}
        </Button>
      )}
      {alerts !== "off" && (
        <label className="liveConsent">
          <input type="checkbox" name="consent" required />
          {t(
            "J’autorise l’envoi des nouveaux événements de rapprochement à cette destination.",
            "I authorize sending new reconciliation events to this destination.",
          )}
        </label>
      )}
    </>
  );
}
type Props = {
  scope: Scope;
  t: T;
  task: Task;
  close: () => void;
  done: () => void;
  connect: () => void;
};
export function CaseDialog({ scope, t, task, close, done, connect }: Props) {
  const account = useAccount()!;
  const [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const title = actions(t)[task.action];
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const value = (field: string) => String(form.get(field) ?? "");
    const proof = {
      password: value("password"),
      factor: value("code") || undefined,
    };
    fail("");
    wait(true);
    try {
      if (task.action === "configure") {
        const alerts = value("alerts") as View["policy"]["alerts"];
        await requestCase(scope, {
          action: "configure",
          version: task.view.policy.version,
          graceHours: Number(value("graceHours")),
          escalationHours: Number(value("escalationHours")),
          orphans: form.has("orphans"),
          watchRefunds: form.has("watchRefunds"),
          alerts,
          destinationVersion:
            alerts === "off" ? null : (task.view.destination?.version ?? null),
          ...proof,
        });
      } else if (task.action === "retry") {
        await requestCase(scope, {
          action: "retry",
          id: task.event.id,
          version: task.event.replays,
          ...proof,
        });
      } else {
        const command = {
          id: task.item.id,
          version: task.item.version,
          note: value("note").trim(),
          ...proof,
        };
        if (task.action === "defer")
          await requestCase(scope, {
            action: "defer",
            hours: Number(value("hours")),
            ...command,
          });
        else await requestCase(scope, { action: task.action, ...command });
      }
      done();
    } catch (err) {
      fail(explain(err, t));
    } finally {
      wait(false);
    }
  }
  return (
    <Dialog
      title={title}
      close={close}
      closeLabel={t("Fermer", "Close")}
      busy={busy}
    >
      <form
        autoComplete="off"
        method="post"
        className="p-stack credentialForm caseForm"
        onSubmit={save}
      >
        <small>
          {account.merchant?.name} ·{" "}
          {t("Rapprochement réel", "Live reconciliation")}
        </small>
        {task.action === "configure" ? (
          <Configuration {...{ t, view: task.view, connect }} />
        ) : task.action === "retry" ? (
          <p>
            {t(
              "La destination vérifiée recevra la même alerte avec son identifiant d’origine.",
              "This resends the same alert to the verified destination with its original ID.",
            )}
          </p>
        ) : (
          <>
            <b>{task.item.evidence.reference}</b>
            {task.action === "accept" && (
              <Alert tone="warning">
                {t(
                  "L’écart restera visible. Le dossier se rouvrira si les justificatifs changent. Cette action ne déplace pas de fonds.",
                  "The discrepancy stays visible. The case will reopen if the evidence changes. No funds will move.",
                )}
              </Alert>
            )}
            {task.action === "defer" && (
              <Field
                label={t("Reporter de (heures)", "Defer for (hours)")}
                hint={t(
                  "Le dossier réapparaîtra au plus tard à son échéance.",
                  "The case will reappear by its deadline.",
                )}
              >
                <Input
                  type="number"
                  name="hours"
                  min={1}
                  max={168}
                  defaultValue={4}
                  required
                />
              </Field>
            )}
            <Field
              label={t("Note de suivi", "Case note")}
              hint={t(
                "Entre 5 et 280 caractères. N’incluez aucune donnée personnelle ou bancaire.",
                "Use 5–280 characters. Leave out personal and bank details.",
              )}
            >
              <Textarea
                rows={3}
                name="note"
                required
                minLength={5}
                maxLength={280}
                spellCheck={false}
              />
            </Field>
          </>
        )}
        <div className="p-stack credentialProof">
          <strong>
            <LockKeyhole size={16} />
            {t("Confirmer votre identité", "Confirm your identity")}
          </strong>
          <Password t={t} />
          {account.data.me.mfa && <Code t={t} backup />}
        </div>
        {error && <Alert>{error}</Alert>}
        <Button type="submit" loading={busy}>
          {task.action === "configure"
            ? t("Enregistrer les règles", "Save rules")
            : title}
        </Button>
      </form>
    </Dialog>
  );
}

import { useState, type FormEvent } from "react";
import {
  Alert,
  Button,
  CopyButton,
  Dialog,
  Field,
  Input,
  Select,
  Switch,
  formatAmount,
  paymentBrand,
} from "@payrako/ui";
import { ShieldCheck, Link2 } from "lucide-react";
import { Code, Password } from "../../access/forms";
import type { Scope } from "../../access/model";
import type { T } from "../../lib";
import { processorName } from "../../processors";
import { cents } from "../live/model";
import {
  money,
  periods,
  reason,
  send,
  type Panel,
  type Task,
  type Terms,
  type Command,
} from "./model";

function NewPlan({
  panel,
  t,
  review,
}: {
  panel: Panel;
  t: T;
  review: (s: Terms) => void;
}) {
  const [provider, select] = useState(panel.providers[0]);
  const [currency, choose] = useState<"EUR" | "USD">("EUR"),
    [error, fail] = useState("");
  const wallet = provider === "jeko";
  const limit = wallet ? panel.directMax : panel.hostedMax;
  const maximum = formatAmount(
    limit,
    wallet ? "XOF" : currency,
    t("fr-FR", "en-GB"),
  );
  function next(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const value = (k: string) => String(fields.get(k) ?? "").trim();
    try {
      const amount =
        wallet && /^\d+$/.test(value("amount"))
          ? Number(value("amount"))
          : wallet
            ? NaN
            : cents(value("amount"));
      if (
        !Number.isSafeInteger(amount) ||
        amount < (wallet ? 1 : 50) ||
        amount > limit
      )
        throw Error("invalid_amount");
      const shared = {
        reference: value("reference"),
        amount,
        cadence: value("cadence") as Terms["cadence"],
        ...(value("cycles") ? { cycles: Number(value("cycles")) } : {}),
      };
      review(
        provider === "jeko"
          ? {
              ...shared,
              provider,
              method: value("method") as Exclude<Terms["method"], "hosted">,
              currency: "XOF",
            }
          : { ...shared, provider, method: "hosted", currency },
      );
    } catch {
      fail(reason("invalid_amount", t));
    }
  }
  return (
    <form className="p-stack credentialForm" onSubmit={next} autoComplete="off">
      <Field label={t("Référence unique", "Unique reference")}>
        <Input
          name="reference"
          placeholder="PLAN-2027-001"
          required
          minLength={3}
          maxLength={64}
          pattern="[A-Za-z0-9][A-Za-z0-9._\\-]{2,63}"
        />
      </Field>
      <div className="accessGrid">
        <Field label={t("Prestataire", "Processor")}>
          <Select
            name="provider"
            value={provider}
            onChange={(e) => select(e.target.value as typeof provider)}
          >
            {panel.providers.map((p) => (
              <option value={p} key={p}>
                {processorName(p)}
              </option>
            ))}
          </Select>
        </Field>
        {wallet ? (
          <Field label={t("Moyen de paiement", "Payment method")}>
            <Select name="method">
              {["wave", "orange", "mtn", "moov", "djamo"].map((m) => (
                <option value={m} key={m}>
                  {paymentBrand(m)?.label ?? m}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <Field label={t("Devise", "Currency")}>
            <Select
              name="currency"
              value={currency}
              onChange={(e) => choose(e.target.value as typeof currency)}
            >
              <option>EUR</option>
              <option>USD</option>
            </Select>
          </Field>
        )}
      </div>
      <Field
        label={
          t("Montant par échéance", "Amount per payment") +
          " · " +
          (wallet ? "XOF" : currency)
        }
      >
        <Input
          key={wallet ? "wallet" : "card"}
          name="amount"
          required
          inputMode={wallet ? "numeric" : "decimal"}
          placeholder={wallet ? "5 000" : "19,90"}
          maxLength={10}
        />
      </Field>
      <small>
        {t("Plafond par paiement", "Per-payment limit")} · {maximum}
      </small>
      <div className="accessGrid">
        <Field label={t("Fréquence", "Frequency")}>
          <Select name="cadence" defaultValue="month">
            {Object.entries(periods(t)).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("Nombre de paiements", "Number of payments")}>
          <Input
            type="number"
            min={2}
            max={600}
            name="cycles"
            placeholder={t("Illimité", "Unlimited")}
          />
        </Field>
      </div>
      <small>
        {t(
          "De 2 à 600 paiements, premier paiement compris. Laissez ce champ vide pour renouveler jusqu’à résiliation.",
          "Enter 2–600 payments, including the first. Leave blank to renew until canceled.",
        )}
      </small>
      <Alert tone="info">
        {wallet
          ? t(
              "Le payeur devra confirmer chaque paiement via son lien Jèko.",
              "The payer must confirm each payment using their Jèko link.",
            )
          : t(
              "Avec l’accord du payeur, le prestataire conservera le moyen de paiement pour les renouvellements automatiques.",
              "With the payer’s consent, the provider will save the payment method for automatic renewals.",
            )}
      </Alert>
      {error && <Alert>{error}</Alert>}
      <Button type="submit">
        {t("Vérifier les conditions", "Review terms")}
      </Button>
    </form>
  );
}

export function SubscriptionDialog({
  task,
  scope,
  t,
  close,
}: {
  task: Task;
  scope: Scope;
  t: T;
  close: (result?: string, id?: string) => void;
}) {
  const panel = "panel" in task ? task.panel : undefined,
    row = "row" in task ? task.row : undefined;
  const [draft, review] = useState<Terms>(),
    [key] = useState(() => crypto.randomUUID());
  const [url, reveal] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const [enabled, enable] = useState(panel?.enabled ?? false),
    [subscribe, listen] = useState(panel?.subscribed ?? false);
  const [created, save] = useState("");
  const heading = {
    settings: t("Réglages des abonnements", "Subscription settings"),
    create: t("Nouvel abonnement", "New subscription"),
    link: t("Lien privé du payeur", "Private payer link"),
    pause: t("Mettre en pause", "Pause subscription"),
    resume: t("Reprendre l’abonnement", "Resume subscription"),
    cancel: t("Résilier l’abonnement", "Cancel subscription"),
  }[task.kind];
  const note = {
    settings: t(
      "J’applique ces réglages à ce marchand.",
      "Apply these settings to this merchant.",
    ),
    create: t(
      "Je confirme le montant et la fréquence. Le premier paiement nécessite l’accord du payeur.",
      "I confirm the amount and frequency. The first payment requires payer consent.",
    ),
    link: t(
      "Je partagerai ce lien uniquement avec le payeur. Il permet aussi de résilier l’abonnement.",
      "I’ll share this link only with the payer. It also lets them cancel the subscription.",
    ),
    pause: t(
      "Je suspends les prochaines échéances jusqu’à la reprise.",
      "Pause future payments until resumed.",
    ),
    resume: t(
      "Je reprends à la prochaine échéance prévue. Les échéances passées ne seront pas prélevées.",
      "I’m resuming on the next scheduled date. Missed payments won’t be collected.",
    ),
    cancel: t(
      "Je résilie définitivement cet abonnement. Un paiement déjà envoyé peut aboutir. Aucun remboursement ne sera demandé.",
      "I’m permanently canceling this subscription. A payment already submitted may still go through. No refund will be requested.",
    ),
  }[task.kind];
  const plan = draft ?? row;
  function finish() {
    close(
      created ? t("Lien privé généré", "Private link generated") : undefined,
      created || undefined,
    );
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fields = new FormData(e.currentTarget);
    if (!fields.has("consent")) return;
    const proof = {
      password: String(fields.get("password")),
      factor: String(fields.get("code")).trim().toLowerCase(),
    };
    let c: Command;
    if (task.kind === "settings")
      c = {
        action: "settings",
        ...proof,
        version: task.panel.version,
        destinationVersion: task.panel.destinationVersion,
        enabled,
        subscribe,
        consent: true,
      };
    else if (task.kind === "create" && draft)
      c = { action: "create", input: draft, consent: true, key, ...proof };
    else if (task.kind === "link")
      c = { action: "link", id: task.row.id, ...proof };
    else if ("row" in task)
      c = {
        action: "change",
        id: task.row.id,
        key,
        input: {
          action: task.kind,
          revision: task.row.revision,
          consent: true,
        },
        ...proof,
      };
    else return;
    wait(true);
    fail("");
    try {
      const result = await send(scope, c);
      if ("url" in result && result.url) {
        save(result.id);
        reveal(result.url);
      } else
        close(
          t("Modification enregistrée", "Changes saved"),
          "id" in result ? result.id : undefined,
        );
    } catch (e) {
      fail(reason(e instanceof Error ? e.message : "unavailable", t));
    } finally {
      wait(false);
    }
  }
  return (
    <Dialog
      title={url ? t("Lien privé du payeur", "Private payer link") : heading}
      closeLabel={t("Fermer", "Close")}
      close={finish}
      busy={busy}
    >
      {url ? (
        <div className="p-stack">
          <Alert tone="warning">
            {t(
              "Réservez ce lien au payeur. Il lui permet de payer et de résilier l’abonnement.",
              "Share this link only with the payer. They can use it to pay and cancel the subscription.",
            )}
          </Alert>
          <Field label={t("Lien privé", "Private link")}>
            <Input readOnly value={url} onFocus={(e) => e.target.select()} />
          </Field>
          <CopyButton
            value={url}
            label={t("Copier le lien", "Copy link")}
            copied={t("Copié", "Copied")}
            failed={t("Copie impossible", "Copy failed")}
          >
            <Link2 />
            {t("Copier le lien", "Copy link")}
          </CopyButton>
          <Button onClick={finish}>{t("Terminé", "Done")}</Button>
        </div>
      ) : task.kind === "create" && !draft ? (
        <NewPlan panel={task.panel} t={t} review={review} />
      ) : (
        <form
          className="p-stack credentialForm"
          autoComplete="off"
          onSubmit={submit}
        >
          {task.kind === "settings" && (
            <>
              <Switch
                label={t(
                  "Autoriser les abonnements réels",
                  "Enable live subscriptions",
                )}
                checked={enabled}
                onCheckedChange={enable}
                disabled={
                  busy ||
                  (!task.panel.enabled &&
                    (!task.panel.available || task.panel.paused))
                }
              />
              <small>
                {t(
                  "La désactivation bloque les nouveaux paiements et suspend les renouvellements à leur échéance. La résiliation reste possible.",
                  "Disabling blocks new payments and pauses renewals as they fall due. Subscriptions can still be cancelled.",
                )}
              </small>
              <Switch
                label={t(
                  "Envoyer les événements subscription.updated",
                  "Send subscription.updated events",
                )}
                checked={subscribe}
                onCheckedChange={listen}
                disabled={busy || !task.panel.destinationVersion}
              />
              <small>
                {task.panel.destinationVersion
                  ? t(
                      "Vérifiez toutes les notifications avec verifySubscriptionWebhook du SDK Node (0.6 ou version ultérieure) ou une vérification équivalente.",
                      "Verify every notification with verifySubscriptionWebhook from the Node SDK (0.6 or later) or an equivalent check.",
                    )
                  : t(
                      "Vérifiez une destination dans le rapprochement réel pour recevoir les événements.",
                      "Verify a destination in live reconciliation to receive updates.",
                    )}
              </small>
            </>
          )}
          {plan && (
            <div className="subSummary">
              <strong>{plan.reference}</strong>
              <b>
                {money(plan, t)} / {periods(t)[plan.cadence].toLowerCase()}
              </b>
              <span>
                {processorName(plan.provider)} ·{" "}
                {plan.method === "hosted"
                  ? t("Automatique", "Automatic")
                  : paymentBrand(plan.method)?.label}{" "}
                ·{" "}
                {plan.cycles
                  ? plan.cycles + t(" paiements", " payments")
                  : t("Sans date de fin", "Until cancelled")}
              </span>
            </div>
          )}
          <label className="liveConsent">
            <input type="checkbox" name="consent" required />
            <span>{note}</span>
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
          <Button type="submit" loading={busy}>
            {task.kind === "settings"
              ? t("Enregistrer", "Save")
              : task.kind === "create"
                ? t("Créer le lien", "Create link")
                : task.kind === "link"
                  ? t("Afficher le lien", "Show link")
                  : heading}
          </Button>
        </form>
      )}
    </Dialog>
  );
}

import { useState, type FormEvent } from "react";
import {
  Alert,
  Button,
  Dialog,
  Field,
  Input,
  PaymentLogo,
  Select,
  Switch,
} from "@payrako/ui";
import { ShieldCheck, ArrowLeft } from "lucide-react";
import { Code, Password } from "../../access/forms";
import type { Scope } from "../../access/model";
import type { T } from "../../lib";
import { processorName } from "../../processors";
import { integrationRequest } from "../model";
import { cents } from "../live/model";
import {
  reason,
  money,
  type Payment,
  type Panel,
  type Sensitive,
  type Refund,
} from "./model";
type Task =
  { kind: "settings"; view: Panel } | { kind: "submit"; payment: Payment };
type Props = {
  task: Task;
  t: T;
  scope: Scope;
  close: () => void;
  done: (r?: Refund) => void;
};
type Draft = Omit<
  Extract<Sensitive, { action: "submit" }>,
  "password" | "factor" | "consent"
>;
function Amount({
  payment: p,
  previous,
  t,
  review,
}: {
  payment: Payment;
  previous?: Draft;
  t: T;
  review: (d: Draft) => void;
}) {
  const [partial, choose] = useState(
      !!previous && previous.input.amount < p.remaining,
    ),
    [raw, set] = useState(() =>
      previous
        ? String(previous.input.amount / (p.currency === "XOF" ? 1 : 100))
        : "",
    ),
    [ref, name] = useState(previous?.input.reference ?? "");
  let n = p.remaining;
  if (partial) {
    try {
      n =
        p.currency === "XOF"
          ? /^\d+$/.test(raw)
            ? Number(raw)
            : 0
          : cents(raw);
    } catch {
      n = 0;
    }
  }
  const valid = n > 0 && n <= p.remaining && (!partial || n < p.remaining);
  const canReview = valid && /^[a-zA-Z0-9][A-Za-z0-9._-]{2,63}$/.test(ref);
  return (
    <form
      className="p-stack credentialForm"
      onSubmit={(e) => {
        e.preventDefault();
        if (!canReview) return;
        review({
          action: "submit",
          key: crypto.randomUUID(),
          expected: p.remaining,
          input: {
            reference: ref,
            paymentId: p.paymentId,
            currency: p.currency,
            amount: n,
            reason:
              new FormData(e.currentTarget).get("reason") === "duplicate"
                ? "duplicate"
                : "requested_by_customer",
          },
        });
      }}
    >
      <div className="rfPair">
        <b>{p.orderId}</b>
        <b>{money(p.remaining, p.currency, t)}</b>
      </div>
      <fieldset className="rfChoice">
        <legend>{t("Montant à rembourser", "Refund amount")}</legend>
        {[false, true].map((value) => (
          <label key={String(value)}>
            <input
              type="radio"
              name="amountType"
              checked={value === partial}
              onChange={() => choose(value)}
            />
            {value ? t("Partiel", "Partial") : t("Solde total", "Full balance")}
          </label>
        ))}
      </fieldset>
      {partial && (
        <Field
          label={t("Montant en ", "Amount in ") + p.currency}
          error={
            raw && !valid
              ? t(
                  "Saisissez un montant supérieur à zéro et inférieur au solde disponible.",
                  "Enter an amount above zero and below the available balance.",
                )
              : undefined
          }
        >
          <Input
            name="refundAmount"
            inputMode="decimal"
            autoComplete="off"
            placeholder={t("0,00", "0.00")}
            value={raw}
            maxLength={10}
            onChange={(e) => set(e.target.value)}
          />
        </Field>
      )}
      <Field
        label={t("Référence du remboursement", "Refund reference")}
        hint={t(
          "Référence unique de retour, de 3 à 64 caractères. Lettres, chiffres, tiret, point et tiret bas.",
          "Unique return ID, 3–64 characters. Letters, numbers, dash, period and underscore.",
        )}
      >
        <Input
          name="refundReference"
          required
          placeholder="RET-1042"
          maxLength={64}
          value={ref}
          onChange={(e) => name(e.target.value)}
        />
      </Field>
      <Field label={t("Motif", "Reason")}>
        <Select name="reason" defaultValue={previous?.input.reason}>
          <option value="requested_by_customer">
            {t("Demande du client", "Customer request")}
          </option>
          <option value="duplicate">
            {t("Paiement en double", "Duplicate payment")}
          </option>
        </Select>
      </Field>
      <Button type="submit" disabled={!canReview}>
        {t("Vérifier le remboursement", "Review refund")}
      </Button>
    </form>
  );
}
export function RefundDialog({ task, t, scope, close, done }: Props) {
  const [draft, review] = useState<Draft>(),
    [previous, restore] = useState<Draft>(),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const data = task.kind === "settings" ? task.view : undefined;
  const [enabled, setEnabled] = useState(data?.enabled ?? false),
    [subscribe, setSubscribe] = useState(data?.subscribed ?? false);
  const p = task.kind === "submit" ? task.payment : null;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    if (!form.has("consent")) return;
    const proof = {
      password: String(form.get("password")),
      factor: String(form.get("code")).trim().toLowerCase(),
      consent: true as const,
    };
    const cmd: Sensitive = draft
      ? { ...draft, ...proof }
      : {
          action: "settings",
          enabled,
          subscribe,
          version: data!.version,
          destinationVersion: data!.destinationVersion,
          ...proof,
        };
    wait(true);
    fail("");
    try {
      const result = await integrationRequest(scope, cmd, "refunds");
      done(draft ? result : undefined);
    } catch (e) {
      fail(reason(e, t));
    } finally {
      wait(false);
    }
  }
  const title = data
    ? t("Réglages des remboursements", "Refund settings")
    : draft
      ? t("Confirmer le remboursement", "Confirm refund")
      : t("Rembourser le paiement", "Refund payment");
  return (
    <Dialog
      title={title}
      closeLabel={t("Fermer", "Close")}
      busy={busy}
      close={close}
    >
      {p && !draft ? (
        <Amount previous={previous} payment={p} review={review} t={t} />
      ) : (
        <form
          key="confirm"
          className="p-stack credentialForm"
          autoComplete="off"
          onSubmit={submit}
        >
          {data && (
            <>
              <Switch
                label={t(
                  "Autoriser les remboursements réels",
                  "Enable live refunds",
                )}
                checked={enabled}
                onCheckedChange={setEnabled}
                disabled={!data.enabled && (!data.available || data.paused)}
              />
              <p>
                {t(
                  "Ce réglage s’applique à la console et aux clés disposant du droit Remboursements. Le suivi continue après désactivation.",
                  "Applies to the dashboard and keys with Refunds permission. Tracking continues after disabling.",
                )}
              </p>
              <Switch
                label={t(
                  "Envoyer les événements refund.updated",
                  "Send refund.updated events",
                )}
                checked={subscribe}
                onCheckedChange={setSubscribe}
                disabled={!data.destinationVersion}
              />
              <p>
                {data.destinationVersion
                  ? t(
                      "Avant d’activer ce flux, configurez votre serveur avec verifySubscriptionWebhook du SDK Node (0.6 ou version ultérieure) ou une vérification équivalente.",
                      "Before enabling this feed, set up verifySubscriptionWebhook from the Node SDK (0.6 or later) or an equivalent check on your server.",
                    )
                  : t(
                      "Vérifiez d’abord une destination dans le rapprochement réel.",
                      "Verify a destination in live reconciliation first.",
                    )}
              </p>
            </>
          )}
          {p && draft && (
            <div className="rfReview" aria-live="polite">
              <div className="rfPair">
                <span>
                  <PaymentLogo name={p.provider} />
                  {processorName(p.provider)}
                </span>
                <b>{p.orderId}</b>
              </div>
              <strong>{money(draft.input.amount, p.currency, t)}</strong>
              <div className="rfPair">
                <span>{t("Référence", "Reference")}</span>
                <b>{draft.input.reference}</b>
              </div>
              <div className="rfPair">
                <span>{t("Motif", "Reason")}</span>
                <b>
                  {draft.input.reason === "duplicate"
                    ? t("Paiement en double", "Duplicate payment")
                    : t("Demande du client", "Customer request")}
                </b>
              </div>
              <div className="rfPair">
                <span>
                  {t("Solde après remboursement", "Balance after refund")}
                </span>
                <b>{money(p.remaining - draft.input.amount, p.currency, t)}</b>
              </div>
            </div>
          )}
          <label className="liveConsent">
            <input required type="checkbox" name="consent" />
            <span>
              {data
                ? t(
                    "J’applique ces réglages à ce marchand.",
                    "Apply these settings to this merchant.",
                  )
                : t(
                    "J’autorise ce remboursement réel sur le moyen de paiement d’origine. Cette demande ne pourra pas être annulée ici.",
                    "I authorize this live refund to the original payment method. I cannot cancel it here.",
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
          <div className="rfPair">
            {draft && (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  restore(draft);
                  review(undefined);
                  fail("");
                }}
              >
                <ArrowLeft />
                {t("Retour", "Back")}
              </Button>
            )}
            <Button loading={busy} type="submit">
              {draft
                ? t("Rembourser ", "Refund ") +
                  money(draft.input.amount, draft.input.currency, t)
                : t("Enregistrer les réglages", "Save settings")}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

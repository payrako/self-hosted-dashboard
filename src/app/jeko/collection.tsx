import { OperatorSelect } from "../operator-select";
import { useEffect, useState } from "react";
import {
  PaymentLogo,
  Alert,
  Badge,
  Button,
  CopyButton,
  Field,
  Input,
} from "@payrako/ui";
import {
  ArrowRight,
  ArrowUpRight,
  RefreshCw,
  Smartphone,
  CircleCheck,
  Banknote,
} from "lucide-react";
import { Password } from "./setup";
import {
  explanation,
  methodName,
  xof,
  type Controls,
  type Review,
  type Receipt,
  type View,
} from "./types";

export function Collection({ t, view, send, busy }: { view: View } & Controls) {
  return (
    <form
      method="post"
      className="p-stack"
      autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        send({
          action: "prepare",
          revision: view.revision,
          amount: Number(data.get("amount")),
          method: data.get("method"),
          phone: String(data.get("phone")).replace(/\s/g, ""),
        });
      }}
    >
      <div className="merchantHeading">
        <Banknote />
        <h2>{t("Tester un paiement réel", "Test a real payment")}</h2>
      </div>
      <p>
        {t(
          "Utilisez votre téléphone. Si le paiement aboutit, le magasin sélectionné recevra les fonds.",
          "Use your own phone. If the payment succeeds, the selected store will receive the funds.",
        )}
      </p>
      <Field
        label={t("Montant en F CFA", "Amount in XOF")}
        hint={
          t("Plafond par essai", "Limit per test") + " · " + xof(view.maxAmount)
        }
      >
        <Input
          name="amount"
          type="number"
          inputMode="numeric"
          placeholder="100"
          min={1}
          max={view.maxAmount}
          required
        />
      </Field>
      <Field label={t("Opérateur", "Operator")}>
        <OperatorSelect name="method" t={t} methods={view.methods} />
      </Field>
      <Field label={t("Numéro du payeur", "Payer phone")}>
        <Input
          name="phone"
          type="tel"
          autoComplete="off"
          placeholder="+225 07 00 00 00 00"
          maxLength={23}
          required
        />
      </Field>
      <Button type="submit" size="lg" loading={busy}>
        {t("Vérifier la demande", "Review request")}
        <ArrowRight />
      </Button>
    </form>
  );
}

export function Confirm({
  t,
  review,
  send,
  busy,
  cancel,
}: { review: Review; cancel: () => void } & Controls) {
  return (
    <form
      method="post"
      className="p-stack"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        event.currentTarget.reset();
        send({
          action: "confirm",
          ticket: review.ticket,
          password: data.get("password"),
          consent: data.has("consent"),
        });
      }}
    >
      <h2>
        {t(
          "Confirmer la demande de paiement réel",
          "Confirm live payment request",
        )}
      </h2>
      <strong className="merchantValue">{xof(review.amount)}</strong>
      <div>
        <div className="pair">
          {t("Magasin", "Store")}
          <b>{review.store.name}</b>
        </div>
        <div className="pair">
          {t("Opérateur", "Operator")}
          <b>
            <PaymentLogo name={review.method} /> {methodName(review.method)}
          </b>
        </div>
        <div className="pair">
          {t("Numéro à débiter", "Payer phone")}
          <b>{review.phone}</b>
        </div>
      </div>
      <Alert tone="warning">
        {t(
          "Vous allez envoyer une demande de paiement réel à Jèko. Des frais peuvent s’appliquer. Ne saisissez jamais votre code Mobile Money dans Payrako.",
          "You’re about to send a live payment request to Jèko. Fees may apply. Never enter your Mobile Money PIN in Payrako.",
        )}
      </Alert>
      <Password t={t} />
      <label className="trialConsent">
        <input type="checkbox" name="consent" required />
        {t(
          "J’autorise cette demande de paiement réel.",
          "I authorize this real payment request.",
        )}
      </label>
      <Button variant="danger" size="lg" loading={busy} type="submit">
        {t("Demander ", "Request ") + xof(review.amount)}
      </Button>
      <Button variant="ghost" disabled={busy} onClick={cancel}>
        {t("Annuler", "Cancel")}
      </Button>
    </form>
  );
}

export function Status({
  t,
  receipt: r,
  busy,
  send,
  again,
  connected,
}: { receipt: Receipt; again: () => void; connected: boolean } & Controls) {
  const open = r.status === "pending" || r.status === "unknown";
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [open]);
  const delay = Math.max(0, Math.ceil(((r.checkAfter ?? 0) - now) / 1000));
  const action =
    connected && now < r.createdAt + 1800000 ? r.nextAction : undefined;
  const label = {
    confirmed: t("Paiement confirmé", "Payment confirmed"),
    rejected: t("Demande refusée", "Request rejected"),
    declined: t("Paiement refusé", "Payment declined"),
    pending: t("En attente de validation", "Awaiting approval"),
    unknown: t("Résultat à vérifier", "Unverified payment"),
  }[r.status];
  return (
    <div className="p-stack">
      <div className="merchantHeading">
        {r.status === "confirmed" ? <CircleCheck /> : <Smartphone />}
        <h2>{label}</h2>
      </div>
      <div className="title">
        <b className="merchantValue">{xof(r.amount)}</b>
        <Badge dot={false}>
          <PaymentLogo name={r.method} />
          {methodName(r.method)}
        </Badge>
      </div>
      <p>
        {r.store.name} ·{" "}
        {new Date(r.createdAt).toLocaleString(t("fr-FR", "en-GB"))}
      </p>
      <div className="trialReference">
        <span>{t("Référence", "Reference")}</span>
        <code>{r.reference}</code>
        <CopyButton
          value={r.reference}
          copied={t("Copiée", "Copied")}
          failed={t("Échec de la copie", "Copy failed")}
          label={t("Copier la référence", "Copy reference")}
        />
      </div>
      {r.requestId && (
        <p>
          {t("Demande Jèko", "Jèko request")} · {r.requestId}
        </p>
      )}
      {r.reason && <Alert tone="warning">{explanation(r.reason, t)}</Alert>}
      {action?.type === "redirect" && (
        <a
          className="checkoutLink"
          target="_blank"
          rel="noopener noreferrer"
          href={action.url}
        >
          {t("Payer avec ", "Pay with ") + methodName(r.method)}
          <ArrowUpRight />
        </a>
      )}
      {action?.type === "ussd" && (
        <Alert tone="info">
          {t(
            "Validez la demande USSD sur votre téléphone, puis revenez ici pour vérifier le paiement.",
            "Approve the USSD request on your phone, then come back here to check the payment.",
          )}
        </Alert>
      )}
      {open && !action && (
        <Alert tone="warning">
          {t(
            "Ne relancez pas le paiement. Vérifiez sa référence dans Jèko Business, même si la demande a expiré.",
            "Don’t retry the payment. Check its reference in Jèko Business, even if the request has expired.",
          )}
        </Alert>
      )}
      {open && connected && (
        <form
          method="post"
          className="p-stack"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            send({
              action: "check",
              id: r.id,
              ...(!r.requestId ? { requestId: data.get("requestId") } : {}),
            });
          }}
        >
          {!r.requestId && (
            <Field
              label={t(
                "Identifiant de la demande dans Jèko Business",
                "Request ID from Jèko Business",
              )}
            >
              <Input name="requestId" required maxLength={36} />
            </Field>
          )}
          <Button
            variant="secondary"
            size="lg"
            loading={busy}
            disabled={delay > 0}
            type="submit"
          >
            <RefreshCw />
            {t("Vérifier le statut", "Check status")}
            {delay > 0 ? " · " + delay + " s" : ""}
          </Button>
        </form>
      )}
      {!open && connected && (
        <Button variant="secondary" onClick={again}>
          {t("Nouvel essai", "New test")}
        </Button>
      )}
    </div>
  );
}

import {
  Alert,
  Badge,
  Button,
  CopyButton,
  PaymentLogo,
  Switch,
} from "@payrako/ui";
import { Undo2 } from "lucide-react";
import { ReturnLink } from "../settlements/return-link";
import type { T } from "../../lib";
import { processorName } from "../../processors";
import { blocks, labels, money } from "../refunds/model";
import { instant } from "../subscriptions/model";
import type { Detail, Task } from "./model";

type Base = { t: T; detail: Detail };
type Entry = Base & { note: Detail["creditNotes"][number] };
function blockedReason(s: NonNullable<Detail["refundEligibility"]>, t: T) {
  return s.otherFlow
    ? t(
        "Un remboursement existe déjà en dehors de cet avoir. Rapprochez-le de la facture avant de poursuivre.",
        "A separate refund already exists. Reconcile it with the invoice before continuing.",
      )
    : s.blocked
      ? blocks(t)[s.blocked]
      : blocks(t).review;
}
function Destination({ detail, t }: Base) {
  const { invoice: i } = detail;
  return (
    <div className="billDestination">
      <PaymentLogo name={i.provider} />
      <div>
        <strong>{processorName(i.provider)}</strong>
        <small>
          {t("Moyen de paiement d’origine", "Original payment method")}
        </small>
      </div>
    </div>
  );
}
export function RefundChoice({
  detail,
  t,
  total,
  refund,
  select,
}: Base & {
  total: number;
  refund: boolean;
  select: (enabled: boolean) => void;
}) {
  const state = detail.refundEligibility;
  if (!state || state.blocked)
    return (
      <Alert tone="info">
        {state?.blocked
          ? blockedReason(state, t)
          : t("Remboursement indisponible.", "Refund unavailable.")}{" "}
        {t("Seul l’avoir sera émis.", "Only the credit note will be issued.")}
      </Alert>
    );
  return (
    <section className="billPrice billRefund" data-active={refund}>
      <Switch
        label={t("Rembourser automatiquement", "Refund automatically")}
        checked={refund}
        onCheckedChange={select}
      />
      {refund ? (
        <>
          <input type="hidden" name="refund" value="yes" />
          <Destination {...{ detail, t }} />
          <div className="subBar" aria-live="polite">
            <span>{t("À rembourser", "Refund amount")}</span>
            <strong>{money(total, detail.invoice.currency, t)}</strong>
          </div>
          {total > state.remaining ? (
            <Alert>{blocks(t).review}</Alert>
          ) : (
            <small>
              {t(
                "La demande de remboursement sera envoyée dès l’émission de l’avoir. Suivez son statut sur la facture.",
                "The refund request will be sent when you issue the credit note. Track its status on the invoice.",
              )}
            </small>
          )}
        </>
      ) : (
        <small>
          {t(
            "Vous émettez uniquement l’avoir. Vous pourrez demander un remboursement plus tard.",
            "This only issues the credit note. You can request a refund later.",
          )}
        </small>
      )}
    </section>
  );
}
export function RefundConfirmation({ t, detail, note }: Entry) {
  return (
    <>
      <div className="billAmount">
        <small>
          {note.number} · {note.invoiceNumber}
        </small>
        <strong>{money(note.total, note.currency, t)}</strong>
        <small>{note.reason}</small>
      </div>
      <Destination {...{ t, detail }} />
      <Alert tone="warning">
        {note.refunds?.length
          ? t(
              "Vous allez réessayer pour le même avoir. Avant de confirmer, vérifiez auprès du prestataire que les fonds sont revenus.",
              "You’re retrying a refund for the same credit note. Confirm with the provider that the funds were returned before continuing.",
            )
          : t(
              "Vérifiez qu’aucun remboursement n’a déjà été effectué en dehors de Payrako.",
              "Check that this credit has not already been settled outside Payrako.",
            )}
      </Alert>
    </>
  );
}
export function RefundHistory({
  note,
  detail,
  t,
  enabled,
  open,
}: Entry & { enabled: boolean; open: (task: Task) => void }) {
  const attempts = note.refunds ?? [],
    latest = attempts.at(-1),
    state = detail.refundEligibility;
  const retry = latest?.status === "failed" || latest?.status === "reversed";
  const eligible =
    state &&
    !state.blocked &&
    state.remaining >= note.total &&
    detail.invoice.status === "paid";
  return (
    <div className="billSettlement">
      {latest && (
        <>
          <div className="subBar">
            <span className="subLine">
              <PaymentLogo name={latest.provider} />
              {processorName(latest.provider)}
            </span>
            <Badge
              tone={
                retry
                  ? "danger"
                  : latest.status === "succeeded"
                    ? "success"
                    : latest.status === "accepted"
                      ? "info"
                      : "warning"
              }
            >
              {labels(t)[latest.status]}
            </Badge>
          </div>
          {(latest.status === "pending" || latest.status === "unknown") && (
            <small>{blocks(t).pending}</small>
          )}
          {latest.status === "accepted" && (
            <small>
              {t(
                "Adyen a accepté la demande. Le remboursement peut encore être annulé.",
                "Adyen accepted the request. The refund could still be reversed.",
              )}
            </small>
          )}
          <details>
            <summary>
              {t("Suivi du remboursement", "Refund history")} ·{" "}
              {attempts.length}
            </summary>
            {attempts.map((r, i) => (
              <div key={r.id} className="subBar">
                <span>
                  <strong>
                    {i + 1} · {labels(t)[r.status]}
                  </strong>
                  <small>
                    {instant(r.updatedAt, t)} · v{r.revision}
                  </small>
                  <small>{r.id}</small>
                  <ReturnLink t={t} item={r} />
                </span>
                <CopyButton
                  value={r.id}
                  label={
                    t("Copier l’identifiant", "Copy refund ID") + " " + r.id
                  }
                  copied={t("Copié", "Copied")}
                  failed={t("Erreur", "Error")}
                />
              </div>
            ))}
          </details>
        </>
      )}
      {(!latest || retry) &&
        (attempts.length >= 10 ? (
          <small>
            {t(
              "Nombre maximal de tentatives atteint. Consultez le journal des remboursements.",
              "No more attempts available. Check the refund log.",
            )}
          </small>
        ) : eligible ? (
          <Button
            size="sm"
            variant="outline"
            disabled={!enabled}
            onClick={() => open({ kind: "refundCredit", detail, note })}
          >
            <Undo2 />
            {retry
              ? t("Réessayer le remboursement", "Retry refund")
              : t("Rembourser cet avoir", "Refund credit note")}
          </Button>
        ) : (
          <small>
            {state?.blocked
              ? blockedReason(state, t)
              : t(
                  "Vérifiez le solde du paiement.",
                  "Check the payment balance.",
                )}
          </small>
        ))}
    </div>
  );
}

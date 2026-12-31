import { Badge, Button, CopyButton, PaymentLogo } from "@payrako/ui";
import {
  ArrowUpRight,
  CheckCircle2,
  CircleAlert,
  Clock3,
  FileText,
  Landmark,
  ReceiptText,
} from "lucide-react";
import type { T } from "../../lib";
import { processorName } from "../../processors";
import { labels as refundLabels } from "../refunds/model";
import { day, issueNames, money, type View } from "./model";

type Row = NonNullable<View["refunds"]>[number];
function state(t: T, { status, creditNote, refund }: Row) {
  const labels = {
    matched: t("Rapproché", "Matched"),
    review: t("À vérifier", "Needs review"),
    awaiting_provider:
      refund?.status === "unknown"
        ? t("Statut inconnu", "Status unknown")
        : t("En attente de confirmation", "Awaiting confirmation"),
    awaiting_statement: t("Débit non identifié", "Debit not identified"),
    awaiting_bank: t("Versement à confirmer", "Payout unconfirmed"),
    document_only:
      creditNote?.kind === "before_payment"
        ? t("Avoir déduit", "Credit applied")
        : t("Avoir sans remboursement lié", "No linked refund"),
    failed: t("Échec du remboursement", "Refund failed"),
    reversed: t("Fonds retournés", "Refund reversed"),
  };
  if (status === "document_only")
    return (
      <Badge tone="neutral">
        <FileText />
        {labels[status]}
      </Badge>
    );
  if (status === "matched")
    return (
      <Badge tone="success">
        <CheckCircle2 />
        {labels[status]}
      </Badge>
    );
  if (status === "failed" || status === "reversed" || status === "review")
    return (
      <Badge tone="danger">
        <CircleAlert />
        {labels[status]}
      </Badge>
    );
  return (
    <Badge tone="warning">
      <Clock3 />
      {labels[status]}
    </Badge>
  );
}
function guidance(row: Row, t: T) {
  const provider = processorName(row.provider);
  const { creditNote: note, settlement: batch } = row;
  switch (row.status) {
    case "document_only":
      return note?.kind === "before_payment"
        ? t(
            "Cet avoir a réduit le montant à payer. Aucun remboursement à attendre.",
            "This credit reduced the amount due. No refund is expected.",
          )
        : t(
            "Consultez l’historique du paiement avant de décider de la suite.",
            "Check the payment history before taking action.",
          );
    case "awaiting_provider":
      return row.refund?.status === "unknown"
        ? t(
            `Payrako n’a pas pu confirmer le résultat. Vérifiez la demande auprès de ${provider} avant toute nouvelle tentative.`,
            `Payrako couldn’t confirm the outcome. Check the request with ${provider} before trying again.`,
          )
        : t(
            `${provider} traite la demande. Attendez sa réponse avant toute nouvelle tentative.`,
            `${provider} is processing the request. Wait for a response before trying again.`,
          );
    case "awaiting_statement":
      return t(
        `Vérifiez la référence du remboursement sur le relevé de ${provider}.`,
        `Check the refund reference on the statement from ${provider}.`,
      );
    case "awaiting_bank":
      if (batch) {
        const amount = money(batch.declared, batch.currency, t);
        return t(
          `Le remboursement figure sur le relevé de ${provider}. Recherchez le versement net de ${amount} sur votre relevé bancaire.`,
          `The refund appears on the statement from ${provider}. Look for the net payout of ${amount} on your bank statement.`,
        );
      }
      break;
    case "matched":
      if (batch)
        return t(
          `Le remboursement est inclus dans le versement du ${day(batch.date, t)}.`,
          `This refund is part of the payout dated ${day(batch.date, t)}.`,
        );
      break;
    case "failed":
      return t(
        `Vérifiez le motif de l’échec et les autres tentatives auprès de ${provider}.`,
        `Check the failure reason and other attempts with ${provider}.`,
      );
    case "reversed":
      return t(
        `${provider} signale un retour de fonds. Vérifiez votre solde chez ${provider} avant toute nouvelle tentative.`,
        `${provider} reported a reversal. Check your balance with ${provider} before trying again.`,
      );
  }
  return t(
    "Consultez les justificatifs avant toute nouvelle tentative.",
    "Check the evidence before trying again.",
  );
}

function issueHelp(issue: Row["issues"][number], t: T, provider: string) {
  switch (issue) {
    case "refund_unknown":
      return t(
        "Vérifiez l’identifiant du remboursement et le compte du prestataire.",
        "Check the refund ID and provider account.",
      );
    case "refund_duplicate":
      return t(
        "Comparez les relevés avant de corriger un import.",
        "Compare the statements before correcting an import.",
      );
    case "refund_payment":
      return t(
        "Vérifiez la référence du paiement d’origine.",
        "Check the original payment reference.",
      );
    case "refund_amount":
      return t(
        "Comparez le débit et le remboursement.",
        "Compare the debit with the refund.",
      );
    case "refund_state":
      return t(
        `Vérifiez l’historique chez ${provider}.`,
        `Check the history with ${provider}.`,
      );
    case "refund_credit":
      return t(
        "Vérifiez la facture, le montant et la devise.",
        "Check the invoice, amount and currency.",
      );
    case "bank_amount":
    case "bank_currency":
    case "payout_total":
      return t(
        "Vérifiez le total du versement et les commissions.",
        "Check the payout total and fees.",
      );
    default:
      return t(
        "Consultez les justificatifs du versement.",
        "Check the payout details.",
      );
  }
}
function Identifier({
  copyLabel,
  label,
  value,
  t,
}: {
  copyLabel?: string;
  label: string;
  value: string;
  t: T;
}) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <code>{value}</code>
        <CopyButton
          value={value}
          label={copyLabel ?? t("Copier", "Copy") + " · " + label}
          copied={t("Copié", "Copied")}
          failed={t(
            "Copie impossible. Sélectionnez la référence pour la copier.",
            "Couldn’t copy the reference. Select it to copy it manually.",
          )}
        />
      </dd>
    </div>
  );
}
function Trace({
  row,
  t,
  open,
}: {
  row: Row;
  t: T;
  open: (id: string) => void;
}) {
  const { creditNote: note, refund, settlement: batch, issues } = row;
  const bank = batch?.bank;
  const names = issueNames(t);
  const complete =
    !!refund && (refund.status === "succeeded" || refund.status === "accepted");
  return (
    <article className="bankTrace">
      <header>
        <PaymentLogo name={row.provider} />
        <div>
          <b>{note?.number ?? refund?.reference}</b>
          <small>
            {processorName(row.provider)} · {day(row.createdAt, t)}
            {note && " · " + note.invoiceNumber}
          </small>
        </div>
        <strong>{money(row.amount, row.currency, t)}</strong>
        {state(t, row)}
      </header>
      {refund ? (
        <ol aria-label={t("Justificatifs", "Evidence")}>
          <li>
            <ReceiptText />
            <div>
              <small>{t("Remboursement", "Refund")}</small>
              <b>
                {refund.status === "succeeded"
                  ? t(
                      `Confirmé par ${processorName(row.provider)}`,
                      `Confirmed by ${processorName(row.provider)}`,
                    )
                  : refundLabels(t)[refund.status]}
              </b>
              <small>{row.orderId ?? refund.reference}</small>
            </div>
          </li>
          <li>
            <FileText />
            <div>
              <small>{t("Débit PSP", "PSP debit")}</small>
              <b>
                {batch
                  ? money(-batch.debit, batch.currency, t)
                  : issues.includes("refund_duplicate")
                    ? t("Plusieurs débits", "Multiple debits")
                    : complete
                      ? t("Non identifié", "Unidentified")
                      : "—"}
              </b>
              {batch && (
                <small>
                  {batch.payout} · {day(batch.date, t)}
                </small>
              )}
            </div>
          </li>
          <li>
            <Landmark />
            <div>
              <small>
                {t(
                  "Versement net sur le compte bancaire",
                  "Net payout to bank account",
                )}
              </small>
              <b>
                {bank
                  ? money(bank.amount, bank.currency, t)
                  : batch
                    ? t("Non associé", "Unlinked")
                    : "—"}
              </b>
              {bank ? (
                <small>
                  {day(bank.date, t)} ·{" "}
                  {bank.manual
                    ? t("Lien manuel", "Manual link")
                    : t("Lien automatique", "Automatic link")}
                </small>
              ) : (
                batch && (
                  <small>
                    {t("Net déclaré", "Declared net")} ·{" "}
                    {money(batch.declared, batch.currency, t)}
                  </small>
                )
              )}
            </div>
          </li>
        </ol>
      ) : null}
      {row.status !== "review" && <small>{guidance(row, t)}</small>}
      {row.status === "review" && (
        <ul>
          {issues.map((issue) => (
            <li key={issue}>
              <b>{names[issue]}</b> ·{" "}
              {issueHelp(issue, t, processorName(row.provider))}
            </li>
          ))}
        </ul>
      )}
      <footer>
        <details>
          <summary>{t("Références", "References")}</summary>
          <dl>
            {note && (
              <Identifier
                t={t}
                label={t("Avoir", "Credit note")}
                value={note.id}
              />
            )}
            {row.paymentId && (
              <Identifier
                t={t}
                label={t("Paiement", "Payment")}
                value={row.paymentId}
              />
            )}
            {refund && (
              <Identifier
                t={t}
                label={t("Remboursement", "Refund")}
                copyLabel={t(
                  "Copier la référence du remboursement",
                  "Copy refund reference",
                )}
                value={refund.id}
              />
            )}
            {batch && (
              <Identifier
                t={t}
                label={t("Ligne PSP", "PSP line")}
                value={batch.line}
              />
            )}
            {bank && (
              <Identifier
                t={t}
                label={t("Écriture bancaire", "Bank entry")}
                value={bank.entry}
              />
            )}
          </dl>
        </details>
        {batch && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => open(batch.payoutId)}
          >
            {t("Voir le versement", "View payout")} <ArrowUpRight />
          </Button>
        )}
      </footer>
    </article>
  );
}
export function ReturnRows({
  rows,
  t,
  open,
}: {
  rows: Row[];
  t: T;
  open: (id: string) => void;
}) {
  return rows.map((row) => <Trace key={row.id} {...{ row, t, open }} />);
}

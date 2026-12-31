import { useState } from "react";
import { Alert, Badge, Button, Field, Input } from "@payrako/ui";
import { RefundChoice, RefundHistory } from "./refund";
import { Download, ReceiptText } from "lucide-react";
import type { T } from "../../lib";
import type { Scope } from "../../access/model";
import { money, instant } from "../subscriptions/model";
import { cents } from "../live/model";
import {
  download,
  type Detail,
  type Input as CommandInput,
  type Task,
  message,
} from "./model";

type Props = { t: T; detail: Detail };
const amount = (s: string, wallet: boolean) => {
  if (!s) return 0;
  if (wallet) {
    if (!/^\d{1,8}$/.test(s)) throw Error("invalid_amount");
    return Number(s);
  }
  return cents(s);
};
function values(detail: Detail, read: (name: string) => string) {
  const lines = detail.lines.map((l) => ({
    line: l.line,
    amount: amount(read("credit" + l.line), detail.invoice.currency === "XOF"),
  }));
  if (lines.some((l, i) => l.amount > detail.lines[i].remaining))
    throw Error("credit_limit");
  return lines.filter((l) => l.amount > 0);
}
export function creditCommand(
  detail: Detail,
  f: FormData,
): CommandInput<"credit"> {
  const read = (k: string) => String(f.get(k) ?? "").trim();
  const { invoice: i } = detail,
    lines = values(detail, read);
  if (!lines.length) throw Error("credit_limit");
  return {
    invoiceId: i.id,
    reason: read("reason"),
    expectedCredited: i.credited ?? 0,
    kind: i.status === "paid" ? "after_payment" : "before_payment",
    lines,
    closeAgreement: f.has("closeAgreement") ? true : undefined,
    refund: f.has("refund") ? true : undefined,
  };
}

export function CreditFields({
  detail,
  t,
  refund,
  select,
  onEdit,
}: Props & {
  onEdit: () => void;
  refund: boolean;
  select: (enabled: boolean) => void;
}) {
  const { invoice: i, lines } = detail;
  const [inputs, setInputs] = useState<Record<string, string>>({});
  function setAmounts(amounts: Record<string, string>) {
    setInputs(amounts);
    onEdit();
  }
  const wallet = i.currency === "XOF",
    paid = i.status === "paid",
    remaining = i.balance ?? i.total;
  const format = (amount: number) => money({ amount, currency: i.currency }, t);
  let total = 0,
    code = "";
  try {
    total = values(detail, (k) => inputs[k]?.trim() ?? "").reduce(
      (n, l) => n + l.amount,
      0,
    );
  } catch {
    code = "credit_limit";
  }
  return (
    <>
      <div className="subBar">
        <strong>{i.number}</strong>
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            setAmounts(
              Object.fromEntries(
                lines.map((l) => [
                  "credit" + l.line,
                  wallet ? String(l.remaining) : (l.remaining / 100).toFixed(2),
                ]),
              ),
            )
          }
        >
          {t("Créditer la totalité", "Credit full amount")}
        </Button>
      </div>
      <small>
        {t(
          "Indiquez le montant à déduire pour chaque ligne, taxes comprises. Les taux de la facture d’origine s’appliquent.",
          "Enter the tax-inclusive amount to credit on each line. The original tax rates apply.",
        )}
      </small>
      {lines
        .filter((l) => l.remaining > 0)
        .map((l) => (
          <div className="billPrice" key={l.line}>
            <strong>
              {l.line} · {l.description}
            </strong>
            <Field
              label={
                t("Avoir TTC", "Gross credit") +
                " · " +
                t("max. ", "max. ") +
                format(l.remaining)
              }
            >
              <Input
                inputMode={wallet ? "numeric" : "decimal"}
                name={"credit" + l.line}
                value={inputs["credit" + l.line] ?? ""}
                placeholder="0"
                maxLength={11}
                onChange={(e) =>
                  setAmounts({ ...inputs, ["credit" + l.line]: e.target.value })
                }
              />
            </Field>
          </div>
        ))}
      <Field label={t("Motif de l’avoir", "Credit reason")}>
        <Input
          name="reason"
          onChange={onEdit}
          required
          maxLength={120}
          placeholder={t("Ex. Retour de marchandise", "E.g. Returned goods")}
        />
      </Field>
      {code ? (
        <Alert>{message(code, t)}</Alert>
      ) : (
        <div className="billAmount" aria-live="polite">
          <small>{t("Montant de l’avoir", "Credit total")}</small>
          <strong>{format(total)}</strong>
          <small>
            {paid
              ? t("Montant encore créditable", "Available to credit")
              : t("Nouveau solde à régler", "New balance due")}{" "}
            · {format(remaining - total)}
          </small>
        </div>
      )}
      {paid ? (
        <RefundChoice {...{ detail, t, refund, select, total }} />
      ) : (
        total === remaining && (
          <label className="liveConsent">
            <input name="closeAgreement" required type="checkbox" />
            <span>
              {t(
                "Je confirme la clôture du contrat. Les prochaines échéances seront annulées.",
                "I confirm that this ends the contract and cancels future installments.",
              )}
            </span>
          </label>
        )
      )}
    </>
  );
}

export function Notes({
  t,
  detail,
  scope,
  enabled,
  open,
}: Props & { scope: Scope; enabled: boolean; open: (task: Task) => void }) {
  const { invoice: i, creditNotes } = detail;
  const [busy, wait] = useState(""),
    [error, fail] = useState(false);
  const format = (amount: number) => money({ amount, currency: i.currency }, t);
  const allowed =
    ["open", "overdue", "paid"].includes(i.status) &&
    (i.balance ?? i.total) > 0;
  return (
    <>
      <h3>
        <ReceiptText />
        {t("Avoirs", "Credit notes")}
      </h3>
      {!creditNotes.length && (
        <small>
          {t(
            "Aucun avoir pour cette facture.",
            "No credit notes for this invoice.",
          )}
        </small>
      )}
      {creditNotes.map((n) => (
        <div className="billPrice" key={n.id}>
          <div className="subBar">
            <strong>{n.number}</strong>
            <b>{format(-n.total)}</b>
          </div>
          <small>
            {instant(n.issuedAt, t)} · {t("Taxe", "Tax")} {format(-n.tax)}
          </small>
          <span>{n.reason}</span>
          {n.kind === "after_payment" && (
            <RefundHistory {...{ detail, t, enabled, note: n, open }} />
          )}
          <div className="subBar">
            <Badge tone={n.kind === "after_payment" ? "warning" : "neutral"}>
              {n.kind === "after_payment"
                ? t("Après paiement", "After payment")
                : t("Déduit", "Deducted")}
            </Badge>
            <Button
              size="sm"
              variant="outline"
              aria-label={"PDF " + n.number}
              loading={busy === n.id}
              disabled={!!busy}
              onClick={async () => {
                wait(n.id);
                fail(false);
                try {
                  await download(scope, i.id, n.id);
                } catch {
                  fail(true);
                } finally {
                  wait("");
                }
              }}
            >
              <Download /> PDF
            </Button>
          </div>
        </div>
      ))}
      {error && (
        <Alert>
          {t(
            "Téléchargement impossible. Réessayez dans un instant.",
            "Couldn’t download the file. Try again shortly.",
          )}
        </Alert>
      )}
      {allowed && (
        <Button
          variant="outline"
          disabled={!enabled}
          onClick={() => open({ kind: "credit", detail })}
        >
          {t("Émettre un avoir", "Issue credit note")}
        </Button>
      )}
    </>
  );
}

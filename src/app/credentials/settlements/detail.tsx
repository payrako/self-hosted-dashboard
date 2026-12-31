import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  ProcessorIdentity,
  Skeleton,
} from "@payrako/ui";
import { CirclePlus, Download, Landmark, Link2, Unlink } from "lucide-react";
import type { Scope } from "../../access/model";
import {
  type Controls,
  type Detail,
  day,
  describe,
  detail,
  issueNames,
  money,
  tariff,
} from "./model";
import { Lookup, Pages, Status } from "./parts";
import { exportReport } from "./files";

type Props = Controls & { scope: Scope; id: string; paused: boolean };
function Report({ p, t, edit, disabled }: Controls & { p: Detail }) {
  const format = (n: number | null) => money(n, p.currency, t);
  const labels = issueNames(t);
  const kinds = {
    payment: t("Paiement", "Payment"),
    refund: t("Remboursement", "Refund"),
    chargeback: t("Contestation", "Chargeback"),
    fee: t("Frais", "Fee"),
    adjustment: t("Ajustement", "Adjustment"),
  };
  const [page, go] = useState(0);
  const offset = page * 20;
  return (
    <>
      <Card className="p-stack bankCalculation">
        <div className="title">
          <h3>{t("Décompte du PSP", "Payout breakdown")}</h3>
          <Status t={t} status={p.status} />
        </div>
        <dl>
          {(
            [
              [t("Paiements bruts", "Gross payments"), p.gross],
              [
                t("Ajustements et retours", "Adjustments and returns"),
                p.adjustments,
              ],
              [t("Commissions déduites", "Fees deducted"), p.fees],
              [t("Net des lignes", "Net of items"), p.net],
              [t("Net déclaré", "Declared net"), p.declared],
              [t("Écart bancaire", "Bank difference"), p.variance],
              [
                t(
                  "Écart de commission sur paiements",
                  "Payment fee difference",
                ),
                p.feeDelta,
              ],
            ] as const
          ).map(([label, n]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{format(n)}</dd>
            </div>
          ))}
        </dl>
        {p.rate ? (
          <small>
            {t("Tarif applicable", "Applicable rate")} · {tariff(p.rate, t)} ·{" "}
            {day(p.rate.effective, t)}
          </small>
        ) : (
          <Button
            size="sm"
            variant="outline"
            disabled={disabled}
            onClick={() =>
              edit({
                action: "rate",
                account: { provider: p.provider, store: p.store },
              })
            }
          >
            <CirclePlus />
            {t("Ajouter un tarif", "Add rate")}
          </Button>
        )}
        {!!p.issues.length && (
          <div className="row">
            {p.issues.map((issue) => (
              <Badge
                key={issue}
                tone={issue === "missing_credit" ? "neutral" : "warning"}
              >
                {labels[issue]}
              </Badge>
            ))}
          </div>
        )}
      </Card>
      <Card className="bankItems">
        <div className="title">
          <h3>
            {t("Lignes du versement", "Payout items")} · {p.lines.length}
          </h3>
          <Button variant="outline" size="sm" onClick={() => exportReport(p)}>
            <Download />
            {t("Exporter le détail", "Export details")}
          </Button>
        </div>
        {p.lines.slice(offset, offset + 20).map((l) => (
          <div key={l.item} className="bankLine">
            <div>
              <b>{l.payment?.orderId ?? l.paymentRef ?? l.item}</b>
              <small>
                {kinds[l.kind]} · {l.item}
              </small>
              {l.refundRef && (
                <small>
                  {t("Référence du remboursement", "Refund reference")} ·{" "}
                  {l.refundRef}
                </small>
              )}
              {l.refund?.noteNumber && (
                <small>
                  {t("Avoir", "Credit note")} · {l.refund.noteNumber}
                </small>
              )}
              {l.payment && (
                <small>
                  Payrako · {money(l.payment.amount, l.payment.currency, t)}
                </small>
              )}
            </div>
            <div>
              <small>{t("Brut", "Gross")}</small>
              {format(l.gross)}
            </div>
            <div>
              <small>{t("Commission", "Fee")}</small>
              {format(l.fee)}
            </div>
            <div>
              <small>{t("Attendue", "Expected")}</small>
              {format(l.expected)}
            </div>
            <div>
              <small>Net</small>
              <b>{format(l.net)}</b>
            </div>
            {!!l.issues.length && (
              <div className="row">
                {l.issues.map((i) => (
                  <Badge key={i} tone="warning">
                    {labels[i]}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        ))}
        <Pages {...{ page, go, t }} more={offset + 20 < p.lines.length} />
      </Card>
    </>
  );
}
export function Payout({ t, scope, id, edit, paused, disabled }: Props) {
  const [entry, apply] = useState<string>();
  const query = useQuery({
    queryKey: ["live", "settlements", scope, id, entry],
    queryFn: () => detail(scope, id, entry),
    retry: false,
    gcTime: 0,
    refetchInterval: paused ? false : 15000,
  });
  if (query.error) return <Alert>{describe(query.error, t)}</Alert>;
  const p = query.data;
  if (!p) return <Skeleton className="skeleton" />;
  const credit = p.credit;
  const pick =
    !p.issues.includes("source_changed") &&
    !p.manual &&
    (!credit || p.issues.includes("bank_date"));
  const link = (c: Detail["candidates"][number] | null) =>
    edit({
      action: "link",
      id,
      credit: c?.id ?? null,
      label:
        p.payout +
        " · " +
        (c?.entry ?? credit?.entry) +
        " · " +
        money(p.declared, p.currency, t),
    });
  return (
    <div className="bankDetail">
      <div className="title">
        <div className="accessInfo">
          <h2>{p.payout}</h2>
          <small>
            {day(p.date, t)} · {p.store} · {p.reference}
          </small>
        </div>
        <ProcessorIdentity name={p.provider} />
      </div>
      <Report {...{ p, t, edit, disabled }} />
      <Card className="p-stack bankMatch">
        <div className="title">
          <h3>
            <Landmark size={18} />
            {t("Crédit bancaire", "Bank credit")}
          </h3>
          {credit && (
            <Badge tone="info">
              {p.manual ? t("Manuel", "Manual") : t("Automatique", "Automatic")}
            </Badge>
          )}
        </div>
        {credit ? (
          <div className="accessInfo">
            <strong>{money(credit.amount, credit.currency, t)}</strong>
            <b>
              {credit.entry} · {day(credit.date, t)}
            </b>
            <small>
              {credit.reference ?? t("Sans référence", "No reference")}
            </small>
          </div>
        ) : (
          <small>
            {t("Aucun crédit unique pour la référence", "No unique credit for")}{" "}
            · {p.reference}
          </small>
        )}
        {p.manual && (
          <Button
            disabled={disabled}
            variant="outline"
            size="sm"
            onClick={() => link(null)}
          >
            <Unlink />
            {t("Dissocier le crédit", "Unlink credit")}
          </Button>
        )}
        {pick && (
          <>
            <small>
              {t(
                "Jusqu’à 25 crédits de même montant et devise, par proximité de date. Vérifiez le justificatif avant toute association.",
                "Up to 25 credits of equal amount and currency, nearest dates first. Check the statement before linking.",
              )}
            </small>
            <Lookup
              t={t}
              label={t("Identifiant du crédit", "Bank entry ID")}
              term={entry}
              apply={apply}
            />
            {p.candidates.map((c) => (
              <div className="bankCandidate" key={c.id}>
                <div className="accessInfo">
                  <b>{c.entry}</b>
                  <small>
                    {day(c.date, t)} · {money(c.amount, c.currency, t)}
                  </small>
                  <small>{c.reference}</small>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  onClick={() => link(c)}
                >
                  <Link2 />
                  {t("Associer", "Link")}
                </Button>
              </div>
            ))}
            {!p.candidates.length && (
              <small>
                {t("Aucun crédit disponible.", "No available credit.")}
              </small>
            )}
          </>
        )}
      </Card>
    </div>
  );
}

import { useQuery } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  Alert,
  CopyButton,
  PaymentLogo,
  Skeleton,
} from "@payrako/ui";
import { Clock3, ArrowUpRight, History } from "lucide-react";
import type { Scope } from "../../access/model";
import type { T } from "../../lib";
import { processorName } from "../../processors";
import {
  actionNeeded,
  detail,
  labels,
  sources,
  instant,
  money,
  reason,
  outcomes,
  funds,
  type Detail,
  type Row,
} from "./model";

export function Status({ r, t }: { r: Row; t: T }) {
  return (
    <Badge
      tone={
        r.status === "won"
          ? "success"
          : r.status === "lost"
            ? "danger"
            : actionNeeded(r) || r.status === "review"
              ? "warning"
              : r.status === "closed"
                ? "neutral"
                : "info"
      }
    >
      {labels(t)[r.status]}
    </Badge>
  );
}

function Identifier({
  value,
  label,
  t,
}: {
  value: string;
  label: string;
  t: T;
}) {
  return (
    <div className="dpPair">
      <dt>{label}</dt>
      <dd className="dpInline">
        <code title={value}>
          {value.slice(0, 8)}…{value.slice(-6)}
        </code>
        <CopyButton
          value={value}
          label={t("Copier · ", "Copy · ") + label}
          copied={t("Copié", "Copied")}
          failed={t("Erreur", "Failed")}
        />
      </dd>
    </div>
  );
}
export function CaseFile({
  scope,
  t,
  row,
  active,
  paused,
  respond,
}: {
  scope: Scope;
  t: T;
  row: Row;
  active: boolean;
  paused: boolean;
  respond: (r: Detail) => void;
}) {
  const q = useQuery({
    queryKey: ["disputes", scope, "detail", row.id, row.revision],
    queryFn: () => detail(scope, row.id),
    retry: false,
    gcTime: 0,
    refetchInterval: paused ? false : 20000,
  });
  if (q.isError)
    return (
      <Alert>
        {reason(q.error, t)}{" "}
        <Button size="sm" onClick={() => void q.refetch()}>
          {t("Réessayer", "Retry")}
        </Button>
      </Alert>
    );
  const r = q.data;
  if (!r) return <Skeleton className="skeleton" />;
  const needed = actionNeeded(r),
    expired = !!r.dueAt && Date.parse(r.dueAt) <= Date.now();
  return (
    <Card className="dpCase p-stack">
      <div className="dpPair">
        <div className="dpInline">
          <PaymentLogo name={r.provider} />
          <div>
            <small>{processorName(r.provider)}</small>
            <h3>{r.orderId}</h3>
          </div>
        </div>
        <Status r={r} t={t} />
      </div>
      <div>
        <small>{t("Montant contesté", "Disputed amount")}</small>
        <strong className="dpAmount">{money(r, t)}</strong>
      </div>
      <dl className="dpFacts">
        <Identifier
          label={t("Paiement", "Payment")}
          value={r.paymentId}
          t={t}
        />
        <Identifier label={t("Litige", "Dispute")} value={r.id} t={t} />
        {r.reason && (
          <div className="dpPair">
            <dt>{t("Motif PSP", "Processor reason")}</dt>
            <dd>
              {r.reason === "fraudulent"
                ? t("Fraude signalée", "Reported fraud")
                : r.reason.replaceAll("_", " ")}
            </dd>
          </div>
        )}
        <div className="dpPair">
          <dt>{t("Fonds", "Funds")}</dt>
          <dd>{funds(t)[r.funds]}</dd>
        </div>
        <div className="dpPair">
          <dt>{t("Réponse", "Response")}</dt>
          <dd>{outcomes(t)[r.response]}</dd>
        </div>
      </dl>
      {needed && (
        <div className="dpDeadline">
          <Clock3 />
          <div>
            <b>
              {expired
                ? t("Échéance dépassée", "Deadline passed")
                : t("Échéance de réponse", "Response deadline")}
            </b>
            <span>
              {r.dueAt
                ? instant(r.dueAt, t)
                : t("À consulter chez ", "Check with ") +
                  processorName(r.provider)}
            </span>
          </div>
        </div>
      )}
      {needed && !expired && (
        <Button disabled={!active || q.isFetching} onClick={() => respond(r)}>
          {t("Répondre au litige", "Respond to dispute")}
          <ArrowUpRight />
        </Button>
      )}
      {r.response === "unknown" && (
        <Alert>
          {t(
            "Envoi non confirmé. Vérifiez le dossier chez le prestataire avant toute nouvelle tentative.",
            "Submission unconfirmed. Check the case with your provider before trying again.",
          )}
        </Alert>
      )}
      {r.response === "failed" && (
        <Alert>
          {t(
            "Le prestataire a refusé l’envoi. Vérifiez les pièces déjà reçues et les exigences du dossier.",
            "Submission rejected. Check the files already received and the case requirements.",
          )}
        </Alert>
      )}
      {r.status === "reversed" && (
        <Alert tone="info">
          {t(
            "Un nouveau débit reste possible. Le remboursement est toujours bloqué.",
            "The funds could be debited again. Refunds are still blocked.",
          )}
        </Alert>
      )}
      {r.status === "review" && (
        <Alert>
          {t(
            "Consultez le dossier chez le prestataire pour vérifier les détails.",
            "Check the case details with your provider.",
          )}
        </Alert>
      )}
      <h3 className="dpInline">
        <History />
        {t("Historique", "History")}
      </h3>
      <ol className="dpTimeline">
        {r.history.map((h) => (
          <li key={h.revision}>
            <b>{sources(t)[h.source]}</b>
            <span>
              {labels(t)[h.status]} · {funds(t)[h.funds]}
            </span>
            <small>
              {instant(h.at, t)} · v{h.revision}
            </small>
          </li>
        ))}
      </ol>
    </Card>
  );
}

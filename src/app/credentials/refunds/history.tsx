import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  CopyButton,
  formatInstant,
  PaymentLogo,
  Skeleton,
} from "@payrako/ui";
import { History, RefreshCw } from "lucide-react";
import type { Scope } from "../../access/model";
import { ReturnLink } from "../settlements/return-link";
import type { T } from "../../lib";
import { processorName } from "../../processors";
import { labels, reason, history, money, type Panel } from "./model";
import { Pages } from "../pages";
export function Journal({
  t,
  scope,
  initial,
  paymentId,
  check,
  busy,
}: {
  t: T;
  scope: Scope;
  initial: Panel["history"];
  paymentId?: string;
  check: (id: string) => void;
  busy: string;
}) {
  const [stack, move] = useState<string[]>([]);
  const [all, select] = useState(true);
  const id = all ? undefined : paymentId;
  const query = useQuery({
    queryKey: ["refunds", scope, "history", id, stack.at(-1)],
    queryFn: () => history(scope, id, stack.at(-1)),
    enabled: !!id || stack.length > 0,
    retry: false,
    gcTime: 0,
  });
  const page = id || stack.length ? query.data : initial;
  return (
    <Card className="p-stack rfHistory">
      <div className="rfPair">
        <h2>
          <History />
          {t("Journal des remboursements", "Refund history")}
        </h2>
        {paymentId && (
          <Button
            variant="outline"
            size="sm"
            aria-pressed={!all}
            onClick={() => {
              select(!all);
              move([]);
            }}
          >
            {all
              ? t("Paiement sélectionné", "Selected payment")
              : t("Tout afficher", "Show all")}
          </Button>
        )}
      </div>
      {query.isError ? (
        <Alert>{reason(query.error, t)}</Alert>
      ) : !page ? (
        <Skeleton className="skeleton" />
      ) : !page.data.length ? (
        <p>
          {t(
            "Les demandes de remboursement créées ici ou via l’API s’afficheront dans cet historique.",
            "Refund requests created here or through the API will appear in this history.",
          )}
        </p>
      ) : (
        page.data.map((r) => (
          <article className="rfEvent" key={r.id}>
            <div className="rfIdentity">
              <PaymentLogo name={r.provider} />
              <div>
                <b>
                  {r.creditNoteId
                    ? t("Avoir ", "Credit note ") + r.reference.split(".")[0]
                    : r.reference}
                </b>
                <small>
                  {processorName(r.provider)} ·{" "}
                  {formatInstant(r.updatedAt, t("fr-FR", "en-GB"))} UTC
                </small>
              </div>
            </div>
            <strong>{money(r.amount, r.currency, t)}</strong>
            <Badge
              tone={
                r.status === "succeeded"
                  ? "success"
                  : r.status === "accepted"
                    ? "info"
                    : r.status === "failed" || r.status === "reversed"
                      ? "danger"
                      : "warning"
              }
            >
              {labels(t)[r.status]}
            </Badge>
            <div className="rfTools">
              {r.provider === "stripe" &&
                (r.status === "unknown" || r.status === "pending") && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!!busy}
                    loading={busy === r.id}
                    onClick={() => check(r.id)}
                  >
                    <RefreshCw />
                    {t("Vérifier", "Check")}
                  </Button>
                )}
              <CopyButton
                value={r.id}
                label={
                  t("Copier le remboursement ", "Copy refund ID ") + r.reference
                }
                copied={t("Copié", "Copied")}
                failed={t("Erreur", "Error")}
              />
            </div>
            <details>
              <summary>{t("Détails", "Details")}</summary>
              <ReturnLink t={t} item={r} />
              <p>
                {r.reason === "duplicate"
                  ? t("Paiement en double", "Duplicate payment")
                  : t("Demande du client", "Customer request")}{" "}
                · v{r.revision}
              </p>
              {r.creditNoteId && (
                <p>
                  {t("Référence", "Reference")} <code>{r.reference}</code>
                </p>
              )}
              {r.creditNoteId && (
                <p>
                  {t("Avoir", "Credit note")} <code>{r.creditNoteId}</code>
                </p>
              )}
              <p>
                {t("Paiement", "Payment")} <code>{r.paymentId}</code>
              </p>
              <p>
                {t("Remboursement", "Refund")} <code>{r.id}</code>
              </p>
              {(r.status === "pending" || r.status === "unknown") && (
                <p>
                  {t(
                    "Le montant reste réservé. Attendez la réponse du prestataire avant de demander un autre remboursement.",
                    "The amount is still reserved. Wait for the provider’s response before requesting another refund.",
                  )}
                </p>
              )}
              {r.status === "accepted" && (
                <p>
                  {t(
                    "Adyen a accepté la demande. Le remboursement peut encore échouer ou être annulé.",
                    "Adyen accepted the request. The refund could still fail or be reversed.",
                  )}
                </p>
              )}
            </details>
          </article>
        ))
      )}
      {page && <Pages t={t} stack={stack} next={page.nextCursor} move={move} />}
    </Card>
  );
}

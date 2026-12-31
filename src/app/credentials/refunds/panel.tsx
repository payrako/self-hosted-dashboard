import { useState, type ComponentProps } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  Input,
  Alert,
  PaymentLogo,
  Skeleton,
} from "@payrako/ui";
import {
  ArrowUpLeft,
  ShieldCheck,
  SlidersHorizontal,
  Search,
  ChevronRight,
  ReceiptText,
} from "lucide-react";
import type { T } from "../../lib";
import type { Scope } from "../../access/model";
import type { Go } from "../../navigation";
import { processorName } from "../../processors";
import { integrationRequest } from "../model";
import {
  blocks,
  labels,
  read,
  reason,
  money,
  type Refund,
  type Payment,
  type Command,
} from "./model";
import { Pages } from "../pages";
import { Journal } from "./history";
import { RefundDialog } from "./dialog";
import "./style.css";
function Breakdown({
  t,
  p,
  issue,
  can,
}: {
  t: T;
  p: Payment;
  issue: () => void;
  can: boolean;
}) {
  const label =
    p.blocked && p.blocked !== "complete"
      ? t("Solde avant vérification", "Balance before verification")
      : t("Solde remboursable", "Refundable balance");
  const rows = [
    [t("Montant encaissé", "Collected"), p.amount],
    [t("Déjà remboursé ou accepté", "Refunded or accepted"), p.refunded],
    [t("En vérification", "Being verified"), p.reserved],
  ] as const;
  return (
    <Card className="p-stack rfBreakdown">
      <div className="rfIdentity">
        <PaymentLogo name={p.provider} variant="full" />
        <div>
          <b>{processorName(p.provider)}</b>
          <small>{p.orderId}</small>
        </div>
      </div>
      <div>
        <small>{label}</small>
        <strong className="rfTotal">{money(p.remaining, p.currency, t)}</strong>
      </div>
      <meter min={0} max={p.amount} value={p.remaining} aria-label={label} />
      <dl>
        {rows.map(([label, amount]) => (
          <div className="rfPair" key={label}>
            <dt>{label}</dt>
            <dd>{money(amount, p.currency, t)}</dd>
          </div>
        ))}
      </dl>
      {p.blocked ? (
        <p>
          {p.otherFlow
            ? t(
                "Ce paiement est remboursé par avoirs. Pour le solde, ouvrez la facture dans Facturation.",
                "This payment uses credit notes. Open the invoice in Billing to refund the balance.",
              )
            : blocks(t)[p.blocked]}
        </p>
      ) : (
        <Button disabled={!can} onClick={issue}>
          <ArrowUpLeft />
          {t("Rembourser", "Refund")}
        </Button>
      )}
    </Card>
  );
}
export function RefundCenter({ t, scope, go }: { t: T; scope: Scope; go: Go }) {
  const client = useQueryClient();
  const [filter, search] = useState(""),
    [stack, move] = useState<string[]>([]),
    [current, pick] = useState("");
  const [task, open] = useState<ComponentProps<typeof RefundDialog>["task"]>();
  const [notice, say] = useState(""),
    [busy, wait] = useState("");
  const q = useQuery({
    queryKey: ["refunds", scope, "panel", filter, stack.at(-1)],
    queryFn: () => read(scope, filter, stack.at(-1)),
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const data = q.data;
  function refresh() {
    void client.invalidateQueries({ queryKey: ["refunds", scope] });
    void client.invalidateQueries({ queryKey: ["billing", scope] });
    void client.invalidateQueries({ queryKey: ["credentials", scope] });
  }
  function done(r?: Refund) {
    open(undefined);
    say(
      r
        ? r.reference + " · " + labels(t)[r.status]
        : t("Réglages enregistrés.", "Settings saved."),
    );
    refresh();
  }
  async function check(id: string) {
    wait(id);
    say("");
    try {
      const r: Refund = await integrationRequest(
        scope,
        { action: "refresh", id } satisfies Command,
        "refunds",
      );
      done(r);
    } catch (e) {
      say(reason(e, t));
    } finally {
      wait("");
    }
  }
  if (q.isError)
    return (
      <Alert>
        {reason(q.error, t)}{" "}
        <Button onClick={() => void q.refetch()}>
          {t("Réessayer", "Retry")}
        </Button>
      </Alert>
    );
  if (!data) return <Skeleton className="skeleton" />;
  const p =
    data.payments.find((x) => x.paymentId === current) ?? data.payments[0];
  const active = data.available && data.enabled && !data.paused;
  const can = data.mfa && !q.isFetching && !busy;
  return (
    <div className="p-stack rfCenter">
      <div className="rfPair">
        <div className="rfTools">
          <h2>{t("Remboursements réels", "Live refunds")}</h2>
          <Badge tone={active ? "success" : "neutral"}>
            {active ? t("Activés", "Enabled") : t("Désactivés", "Disabled")}
          </Badge>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={!can || (!data.enabled && !data.available)}
          onClick={() => open({ kind: "settings", view: data })}
        >
          <SlidersHorizontal />
          {t("Réglages", "Settings")}
        </Button>
      </div>
      {!data.available && (
        <Alert tone="info">
          {t(
            "L’opérateur doit autoriser ce marchand avant tout remboursement réel.",
            "The operator must approve this merchant before any live refund.",
          )}
        </Alert>
      )}
      {!data.mfa && (
        <Button
          variant="outline"
          onClick={() => go("settings", { section: "security" })}
        >
          <ShieldCheck />
          {t(
            "Activer la double authentification",
            "Enable two-factor authentication",
          )}
        </Button>
      )}
      {notice && (
        <div role="status">
          <Alert tone="info">{notice}</Alert>
        </div>
      )}
      <div className="rfGrid">
        <Card className="p-stack rfPayments">
          <h3>{t("Paiements confirmés", "Confirmed payments")}</h3>
          <form
            className="rfSearch"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              search(String(new FormData(e.currentTarget).get("find")).trim());
              move([]);
              pick("");
            }}
          >
            <Input
              type="search"
              name="find"
              maxLength={64}
              defaultValue={filter}
              placeholder={t(
                "Commande ou identifiant de paiement",
                "Order or payment ID",
              )}
              aria-label={t("Rechercher un paiement", "Search payments")}
            />
            <Button
              type="submit"
              size="sm"
              variant="outline"
              aria-label={t(
                "Rechercher dans les paiements",
                "Search in payments",
              )}
            >
              <Search />
            </Button>
          </form>
          {!data.payments.length ? (
            <div className="rfEmpty">
              <ReceiptText />
              <p>
                {filter
                  ? t(
                      "Aucun résultat pour cette recherche.",
                      "No matching payments.",
                    )
                  : t(
                      "Les paiements confirmés apparaîtront ici.",
                      "Confirmed payments will appear here.",
                    )}
              </p>
            </div>
          ) : (
            <div>
              {data.payments.map((item) => (
                <button
                  type="button"
                  key={item.paymentId}
                  className="rfRow"
                  aria-pressed={item === p}
                  onClick={() => pick(item.paymentId)}
                >
                  <span className="rfIdentity">
                    <PaymentLogo name={item.provider} />
                    <span>
                      <b>{item.orderId}</b>
                      <small>{processorName(item.provider)}</small>
                    </span>
                  </span>
                  <span className="rfFigures">
                    <b>{money(item.amount, item.currency, t)}</b>
                    <small>
                      {item.reserved
                        ? t("En vérification", "Under review")
                        : !item.remaining
                          ? t("Intégral", "Full")
                          : item.refunded
                            ? t("Partiel", "Partial")
                            : item.blocked
                              ? t("Indisponible", "Unavailable")
                              : t("Éligible", "Eligible")}
                    </small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </div>
          )}
          <Pages
            t={t}
            stack={stack}
            move={(s) => {
              move(s);
              pick("");
            }}
            next={data.nextCursor}
          />
        </Card>
        {p ? (
          <Breakdown
            t={t}
            p={p}
            can={can}
            issue={() => open({ kind: "submit", payment: p })}
          />
        ) : (
          <Card className="p-stack">
            <h3>
              {t("Moyen de paiement d’origine", "Original payment method")}
            </h3>
            <p>
              {t(
                "Sélectionnez une commande pour consulter son solde. Les remboursements utilisent le compte Stripe ou Adyen de l’encaissement.",
                "Select an order to check the balance. Refunds use the original Stripe or Adyen account.",
              )}
            </p>
            <Button
              variant="outline"
              onClick={() => go("developers", { status: "vault" })}
            >
              {t("Ouvrir le coffre PSP", "Open PSP vault")}
            </Button>
          </Card>
        )}
      </div>
      <Journal
        key={p?.paymentId ?? "all"}
        t={t}
        scope={scope}
        paymentId={p?.paymentId}
        initial={data.history}
        busy={busy}
        check={check}
      />
      {task && (
        <RefundDialog
          task={task}
          t={t}
          scope={scope}
          close={() => {
            open(undefined);
            refresh();
          }}
          done={done}
        />
      )}
    </div>
  );
}

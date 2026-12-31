import { useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  Select,
  PaymentLogo,
  Skeleton,
} from "@payrako/ui";
import {
  Search,
  Download,
  ChevronRight,
  FileText,
  Clock3,
  ArrowRight,
} from "lucide-react";
import type { Scope } from "../../access/model";

import type { T } from "../../lib";
import { Notes } from "./credits";
import { Pages } from "../pages";
import { money, instant, labels } from "../subscriptions/model";
import {
  alternatives,
  detail,
  download,
  message,
  states,
  catalog,
  page,
  type Task,
  type Panel,
  type Invoice,
} from "./model";
type Props = {
  scope: Scope;
  t: T;
  panel: Panel;
  manage: (ref: string) => void;
  open: (task: Task) => void;
  enabled: boolean;
};
type Filter = { reference?: string; status?: Invoice["status"] };
function FilterBar({
  t,
  filter,
  invoices = false,
}: {
  t: T;
  filter: (v: Filter) => void;
  invoices?: boolean;
}) {
  return (
    <form
      className="subTools"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        filter({
          reference: String(f.get("reference") ?? "").trim() || undefined,
          status: (f.get("status") || undefined) as
            Invoice["status"] | undefined,
        });
      }}
    >
      <Input
        name="reference"
        placeholder={t("Référence exacte", "Exact reference")}
        aria-label={t("Référence exacte", "Exact reference")}
        maxLength={64}
      />
      {invoices && (
        <Select
          name="status"
          aria-label={t("Statut de la facture", "Invoice status")}
        >
          <option value="">{t("Tous les statuts", "All statuses")}</option>
          {Object.entries(states(t)).map(([value, label]) => (
            <option value={value} key={value}>
              {label}
            </option>
          ))}
        </Select>
      )}
      <Button variant="outline" type="submit" size="sm">
        <Search />
        {t("Rechercher", "Search")}
      </Button>
      <Button size="sm" variant="ghost" type="reset" onClick={() => filter({})}>
        {t("Effacer", "Clear")}
      </Button>
    </form>
  );
}
function useFilters() {
  const [stack, move] = useState<string[]>([]),
    [filters, set] = useState<Filter>({});
  return {
    stack,
    move,
    filters,
    after: stack.at(-1),
    filter: (next: Filter) => {
      set(next);
      move([]);
    },
  };
}
export function Agreements({ scope, t, panel, manage, open, enabled }: Props) {
  const { stack, move, filters, after, filter } = useFilters();
  const q = useQuery({
    queryKey: ["billing", scope, "contracts", filters, after],
    queryFn: () => catalog(scope, filters.reference, after),
    enabled: !!(filters.reference || after),
    retry: false,
    gcTime: 0,
    refetchInterval: 30000,
  });
  const data = filters.reference || after ? q.data : panel;
  return (
    <Card className="subList">
      <FilterBar {...{ t, filter }} />
      {q.isError ? (
        <Alert>{message(q.error.message, t)}</Alert>
      ) : !data ? (
        <Skeleton className="skeleton" />
      ) : !data.agreements.length ? (
        <div className="subEmpty">
          {t("Aucun contrat trouvé.", "No matching agreements.")}
        </div>
      ) : (
        data.agreements.map((row) => {
          const p = panel.plans.find((p) => p.id === row.planId);
          if (!p) return null;
          const trial = row.trialUntil && !row.paid && row.status === "active";
          return (
            <div className="billContract" key={row.id}>
              <PaymentLogo name={row.provider} />
              <div>
                <strong>{row.reference}</strong>
                <small>
                  {p.product} · {p.name}
                </small>
              </div>
              <div>
                <b>
                  {money(
                    {
                      ...p,
                      amount: (row.basketTotal ?? p.amount) + row.adjustment,
                    },
                    t,
                  )}
                </b>
                <small>{row.nextDue ? instant(row.nextDue, t) : "—"}</small>
              </div>
              <Badge
                tone={
                  row.status === "active"
                    ? "success"
                    : row.status === "past_due"
                      ? "danger"
                      : "neutral"
                }
              >
                {trial
                  ? t("En essai", "Trial")
                  : row.pending
                    ? t("Tarif accepté", "Price accepted")
                    : (labels(t)[
                        row.status as keyof ReturnType<typeof labels>
                      ] ?? row.status)}
              </Badge>
              <div className="subLine">
                {row.status === "active" &&
                  row.paid > 0 &&
                  !row.pending &&
                  !row.basketTotal &&
                  alternatives(p, panel.plans).length > 0 && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!enabled}
                      onClick={() => open({ kind: "quote", plan: p, row })}
                    >
                      {t("Proposer un tarif", "Propose price")}
                    </Button>
                  )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => manage(row.reference)}
                >
                  {t("Gérer", "Manage")}
                  <ArrowRight />
                </Button>
              </div>
            </div>
          );
        })
      )}
      <Pages {...{ t, stack, move }} next={data?.nextCursor ?? null} />
    </Card>
  );
}
function InvoiceBadge({ status, t }: { status: Invoice["status"]; t: T }) {
  return (
    <Badge
      tone={
        status === "paid"
          ? "success"
          : status === "overdue"
            ? "danger"
            : status === "review"
              ? "warning"
              : status === "void"
                ? "neutral"
                : "info"
      }
    >
      {states(t)[status]}
    </Badge>
  );
}
function Breakdown({
  scope,
  t,
  row,
  open,
  enabled,
}: Pick<Props, "scope" | "t" | "open" | "enabled"> & { row: Invoice }) {
  const q = useQuery({
    queryKey: ["billing", scope, "details", row.id, row.status],
    queryFn: () => detail(scope, row.id),
    gcTime: 0,
    retry: false,
    refetchInterval: 30000,
  });
  const [busy, wait] = useState(false),
    [error, fail] = useState(false);
  const i = q.data?.invoice ?? row;
  const amount = (amount: number) => money({ currency: i.currency, amount }, t);
  const reminders = {
    queued: t("Prévue", "Scheduled"),
    sending: t("Envoi en cours", "Sending"),
    sent: t("Acceptée par le prestataire", "Accepted by provider"),
    failed: t("Échec", "Failed"),
    uncertain: t("À vérifier", "Check delivery"),
    cancelled: t("Annulée", "Cancelled"),
  };
  return (
    <Card className="p-stack billDetails">
      <div className="subBar">
        <h3>
          <FileText />
          {i.number}
        </h3>
        <InvoiceBadge status={i.status} t={t} />
      </div>
      <div className="billAmount">
        <small>
          {i.credited && i.amountDue
            ? t("Solde à régler", "Balance due")
            : t("Total TTC", "Total incl. tax")}
        </small>
        <strong>
          {amount(i.credited && i.amountDue ? i.amountDue : i.total)}
        </strong>
        <small>
          {i.breakdown
            ? i.breakdown.country +
              " · " +
              i.breakdown.lines.length +
              (i.breakdown.lines.length === 1
                ? t(" ligne", " item")
                : t(" lignes", " items"))
            : i.product + " · " + i.plan}
        </small>
      </div>
      {i.breakdown?.lines.map((l) => (
        <div className="billItem" key={l.line}>
          <div className="subBar">
            <strong>
              {l.quantity} × {l.description}
            </strong>
            <b>{amount(l.total)}</b>
          </div>
          <small>
            {l.rule?.label} · {l.rule?.category} ·{" "}
            {(l.taxBps / 100).toLocaleString(t("fr", "en"))} % · {amount(l.tax)}
          </small>
          {l.rule?.basis && <small>{l.rule.basis}</small>}
        </div>
      ))}
      <dl>
        {[
          [t("Référence", "Reference"), i.reference],
          [t("Émise le", "Issued"), instant(i.issuedAt, t)],
          [t("Échéance", "Due"), instant(i.dueAt, t)],
          ...(i.periodEnd
            ? [[t("Fin de période", "Period end"), instant(i.periodEnd, t)]]
            : []),
          ...(i.breakdown
            ? []
            : [
                [t("Prix", "Price"), amount(i.amount)],
                [t("Prorata", "Adjustment"), amount(i.adjustment)],
              ]),
          [t("Total HT", "Net"), amount(i.net)],
          ...(i.credited
            ? [[t("TTC d’origine", "Original total"), amount(i.total)]]
            : []),
          [
            i.breakdown
              ? t("Taxes", "Tax")
              : t("Taxe incluse", "Tax included") +
                " · " +
                i.taxBps / 100 +
                " %",
            amount(i.tax),
          ],
          ...(i.credited
            ? [
                [t("Avoirs émis", "Credits issued"), amount(-i.credited)],
                [
                  i.status === "paid"
                    ? t("TTC après avoirs", "Gross after credits")
                    : t("Solde après avoirs", "Balance after credits"),
                  amount(i.balance ?? 0),
                ],
              ]
            : []),
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <Button
        loading={busy}
        onClick={async () => {
          wait(true);
          fail(false);
          try {
            await download(scope, i.id);
          } catch {
            fail(true);
          } finally {
            wait(false);
          }
        }}
      >
        <Download />
        {t("Télécharger le PDF", "Download PDF")}
      </Button>
      {error && (
        <Alert>
          {t(
            "Téléchargement impossible. Réessayez.",
            "Download failed. Try again.",
          )}
        </Alert>
      )}
      {q.data?.creditNotes && (
        <Notes {...{ t, scope, detail: q.data, open, enabled }} />
      )}
      <h3>
        <Clock3 />
        {t("Relances", "Reminders")}
      </h3>
      {q.isError ? (
        <Alert>{message(q.error.message, t)}</Alert>
      ) : !q.data ? (
        <Skeleton className="skeleton" />
      ) : !q.data.reminders.length ? (
        <p>
          {t(
            "Aucune relance pour cette facture.",
            "No reminders for this invoice.",
          )}
        </p>
      ) : (
        q.data.reminders.map((r) => (
          <div className="subBar" key={r.id}>
            <small>{instant(r.dueAt, t)}</small>
            <Badge
              tone={
                r.state === "failed" || r.state === "uncertain"
                  ? "warning"
                  : "neutral"
              }
            >
              {reminders[r.state]}
            </Badge>
          </div>
        ))
      )}
    </Card>
  );
}
export function Invoices({ scope, t, panel, enabled, open }: Props) {
  const { stack, move, filters, after, filter } = useFilters();
  const [id, select] = useState(""),
    selected = useRef<HTMLDivElement>(null);
  const filtered = !!(filters.reference || filters.status || after);
  const q = useQuery({
    queryKey: ["billing", scope, "list", filters, after],
    queryFn: () => page(scope, filters.reference, filters.status, after),
    enabled: filtered,
    retry: false,
    gcTime: 0,
    refetchInterval: 30000,
  });
  const data = filtered ? q.data : panel.invoices;
  const row = data?.data.find((x) => x.id === id) ?? data?.data[0];
  return (
    <div className="subGrid" data-empty={!row}>
      <Card className="subList">
        <FilterBar {...{ t, filter }} invoices />
        {q.isError ? (
          <Alert>{message(q.error.message, t)}</Alert>
        ) : !data ? (
          <Skeleton className="skeleton" />
        ) : !data.data.length ? (
          <div className="subEmpty">
            <FileText />
            {t("Aucune facture trouvée.", "No invoices found.")}
          </div>
        ) : (
          data.data.map((i) => (
            <button
              type="button"
              className="subRow"
              key={i.id}
              aria-pressed={row?.id === i.id}
              onClick={() => {
                select(i.id);
                if (
                  selected.current &&
                  selected.current.getBoundingClientRect().top >=
                    window.innerHeight
                )
                  selected.current.scrollIntoView({ block: "start" });
              }}
            >
              <PaymentLogo name={i.provider} />
              <span>
                <strong>{i.number}</strong>
                <small>{i.reference}</small>
              </span>
              <span>
                <b>{money({ ...i, amount: i.total }, t)}</b>
                <small>{instant(i.issuedAt, t)}</small>
              </span>
              {i.credited ? (
                <Badge tone="info">
                  {!i.balance
                    ? t("Créditée", "Credited")
                    : t("Avoir partiel", "Partial credit")}
                </Badge>
              ) : (
                <InvoiceBadge status={i.status} t={t} />
              )}
              <ChevronRight />
            </button>
          ))
        )}
        <Pages {...{ t, stack, move }} next={data?.nextCursor ?? null} />
      </Card>
      {row && (
        <div ref={selected}>
          <Breakdown key={row.id} {...{ t, scope, row, open, enabled }} />
        </div>
      )}
    </div>
  );
}

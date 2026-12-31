import { useProcessors } from "./processors";
import { useState, useEffect } from "react";
import { useProduction } from "./access/context";
import {
  useOperations,
  type Operation as Row,
  validSearch,
  statusTone,
  liveCurrencies,
} from "./reporting";
import {
  DataTable,
  TableHeader,
  TableHead,
  TableBody,
  TableCell,
  TableRow,
  Checkbox,
  ProcessorIdentity,
  TransactionStatus,
  Pagination,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
  FilterBar,
  Input,
  Select,
  CopyButton,
  EmptyState,
  ErrorState,
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@payrako/ui";
import {
  Download,
  Search,
  Columns3,
  SlidersHorizontal,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronRight,
  X,
} from "lucide-react";
import { date, localized, currencies, exportCsv, money, type T } from "./lib";
import type { Destination } from "./navigation";
const sandboxKinds = [
  "payment",
  "capture",
  "cancel",
  "refund",
  "split",
  "payout",
  "transfer",
  "recurring",
];
const sandboxStates = [
  "succeeded",
  "failed",
  "unknown",
  "requires_action",
  "approval",
  "queued",
  "processing",
  "authorized",
  "expired",
  "canceled",
  "captured",
  "returned",
];
type Sort = "createdAt" | "amount" | "state" | "kind" | "provider" | "id";
export default function Payments({
  action,
  initial,
  pick,
  t,
  en,
}: {
  action: React.ReactNode;
  initial: Destination;
  pick: (id: string) => void;
  t: T;
  en: boolean;
}) {
  const live = useProduction();
  const unavailable = live && initial.page === "transfers";
  const periods = live ? ["1", "7", "14", "30", "90"] : ["1", "7", "30", "90"];
  const processors = useProcessors();
  const states = live
    ? [
        "succeeded",
        "declined",
        "rejected",
        "authorized",
        "pending",
        "unknown",
        "accepted",
        "failed",
        "reversed",
      ]
    : sandboxStates;
  const kinds = live ? ["payment", "refund", "recurring"] : sandboxKinds;
  const availableCurrencies = live ? liveCurrencies : currencies;
  const fixed =
    (
      {
        refunds: "refund",
        recurring: "recurring",
        transfers: "transfer",
      } as Record<string, string>
    )[initial.page] ?? "";
  const defaults = {
    search: "",
    state: "",
    kind: fixed,
    days: "",
    provider: "",
    currency: "",
  };
  const [filters, set] = useState({
    ...defaults,
    search: initial.search ?? "",
    state:
      initial.status && states.includes(initial.status) ? initial.status : "",
    currency:
      initial.currency && availableCurrencies.includes(initial.currency)
        ? initial.currency
        : "",
    provider:
      initial.processor && (!live || processors.includes(initial.processor))
        ? initial.processor
        : "",
    days: initial.days && periods.includes(initial.days) ? initial.days : "",
  });
  const [expanded, expand] = useState(false);
  const criteria = Object.entries(filters).filter(
    ([key, v]) =>
      key !== "search" && v !== defaults[key as keyof typeof defaults],
  );
  const [selected, choose] = useState<string[]>([]),
    [cursors, page] = useState<string[]>([]),
    [hidden, hide] = useState<string[]>([]),
    [dense, compact] = useState(false);
  const [sort, order] = useState<Sort>("createdAt"),
    [ascending, asc] = useState(false);
  const [tab, switchTab] = useState("all");
  const [term, search] = useState(filters.search);
  useEffect(() => {
    const timer = setTimeout(() => search(filters.search), 200);
    return () => clearTimeout(timer);
  }, [filters.search]);
  function reset() {
    page([]);
    choose([]);
  }
  function update(field: keyof typeof defaults, value: string) {
    reset();
    set({ ...filters, [field]: value });
  }
  function clear() {
    set(defaults);
    switchTab("all");
    reset();
  }
  const q = new URLSearchParams({ limit: "10" });
  for (const [name, value] of Object.entries({
    ...filters,
    search: term,
    before: cursors.at(-1),
  }))
    if (value) q.set(name, value);
  const { data, isError, refetch } = useOperations(
    q,
    !unavailable && validSearch(term, live),
    !!selected.length,
  );
  const rows = [...(data?.items ?? [])].sort((a, b) => {
    if (sort === "createdAt" && a.createdAt === b.createdAt) return 0;
    return (
      (ascending ? 1 : -1) *
      (sort === "amount"
        ? a.currency.localeCompare(b.currency) || a.amount - b.amount
        : String(a[sort] ?? "").localeCompare(String(b[sort] ?? "")))
    );
  });
  const shown = rows.filter((r) => selected.includes(r.id));
  const exports = selected.length ? shown : rows;
  const columns = {
    id: t("Identifiant", "Payment ID"),
    kind: "Type",
    state: t("Statut", "Status"),
    provider: "PSP",
    createdAt: t("Date de création", "Created at") + " · UTC",
    amount: t("Montant", "Amount"),
  };
  const keys = (Object.keys(columns) as Sort[]).filter(
    (k) => !hidden.includes(k),
  );
  const clearLabel = t("Effacer les filtres", "Clear filters");
  const filter = (
    k: keyof typeof defaults,
    label: string,
    items: string[],
    disabled = false,
  ) => (
    <Select
      value={filters[k]}
      disabled={disabled}
      data-filtered={!!filters[k]}
      aria-label={label}
      onChange={(e) => update(k, e.target.value)}
    >
      <option value="">{label}</option>
      {items.map((x) => (
        <option key={x} value={x}>
          {k === "days"
            ? x === "1"
              ? "24 h"
              : x + t(" jours", " days")
            : k === "provider"
              ? x[0].toUpperCase() + x.slice(1)
              : localized(x, t)}
        </option>
      ))}
    </Select>
  );
  function cell(o: Row, k: Sort) {
    switch (k) {
      case "id":
        return (
          <div className="row">
            <button
              title={o.id}
              className="identifier"
              onClick={(e) => {
                e.stopPropagation();
                pick(o.id);
              }}
            >
              {o.id.slice(0, 8)}…{o.id.slice(-4)}
            </button>
            <span onClick={(e) => e.stopPropagation()}>
              <CopyButton
                label={t("Copier ", "Copy ") + o.id}
                value={o.id}
                copied={t("Copié", "Copied")}
                failed={t("Copie impossible", "Copy failed")}
              />
            </span>
          </div>
        );
      case "state":
        return (
          <TransactionStatus
            state={statusTone(o.state)}
            label={localized(o.state, t)}
          />
        );
      case "provider":
        return <ProcessorIdentity name={o.provider} />;
      case "kind":
        return localized(o.kind, t);
      case "createdAt":
        return date(o.createdAt, en);
      case "amount":
        return money(o.amount, o.currency, en);
    }
  }
  const panel = (
    <div className="p-stack">
      {!live && initial.processor && filters.provider === initial.processor && (
        <p>
          {t(
            "Toutes les opérations de ce PSP sur une période glissante. Pour consulter les 14 derniers jours, ouvrez Analyses.",
            "All operations for this provider over a rolling period. For the last 14 days, open Analytics.",
          )}
        </p>
      )}
      <FilterBar label={t("Filtres", "Filters")}>
        <div className="find">
          <Search />
          <Input
            type="search"
            aria-label={t("Rechercher par ID", "Search by ID")}
            placeholder={
              live
                ? t("ID ou référence…", "ID or reference…")
                : t("Identifiant…", "Payment ID…")
            }
            value={filters.search}
            maxLength={live ? 64 : 36}
            onChange={(e) => update("search", e.target.value.trim())}
          />
        </div>
        <Button
          className="filtersToggle"
          variant="secondary"
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          <SlidersHorizontal />
          {t("Filtres", "Filters")}
          {criteria.length ? " (" + criteria.length + ")" : ""}
        </Button>
        <div className="criteria" data-open={expanded}>
          {filter("days", t("Période", "Period"), periods)}
          {filter("state", columns.state, states, tab === "paid")}
          {!fixed && filter("kind", "Type", kinds, tab === "refund")}
          {filter("provider", "PSP", processors)}
          {filter("currency", t("Devise", "Currency"), availableCurrencies)}
        </div>
        {Object.keys(defaults).some(
          (k) =>
            filters[k as keyof typeof defaults] !==
            defaults[k as keyof typeof defaults],
        ) && (
          <Button
            variant="ghost"
            title={clearLabel}
            aria-label={clearLabel}
            onClick={clear}
          >
            <X />
          </Button>
        )}
        <div className="tableActions">
          <DropdownMenu>
            <DropdownMenuTrigger
              className="p-btn"
              aria-label={t("Colonnes et densité", "Columns and density")}
            >
              <Columns3 />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {(["kind", "provider", "createdAt"] as const).map((k) => (
                <DropdownMenuCheckboxItem
                  key={k}
                  checked={!hidden.includes(k)}
                  onCheckedChange={(checked) =>
                    hide(
                      checked ? hidden.filter((x) => x !== k) : [...hidden, k],
                    )
                  }
                >
                  {columns[k]}
                </DropdownMenuCheckboxItem>
              ))}
              <DropdownMenuCheckboxItem
                checked={dense}
                onCheckedChange={compact}
              >
                {t("Vue compacte", "Compact rows")}
              </DropdownMenuCheckboxItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="secondary"
            disabled={!exports.length || term !== filters.search}
            onClick={() =>
              exportCsv("payrako-payments", [
                [
                  "id",
                  "state",
                  "amount_minor",
                  "currency",
                  "type",
                  "PSP",
                  "UTC",
                ],
                ...exports.map((o) => [
                  o.id,
                  o.state,
                  o.amount,
                  o.currency,
                  o.kind,
                  o.provider ?? "",
                  o.createdAt,
                ]),
              ])
            }
          >
            <Download />
            {selected.length
              ? t("Exporter", "Export") + " (" + shown.length + ")"
              : t("Exporter la page", "Export page")}
          </Button>
        </div>
      </FilterBar>
      {criteria.length > 0 && !expanded && (
        <small className="activeCriteria">
          {criteria
            .map(([key, v]) =>
              key === "days"
                ? v === "1"
                  ? "24 h"
                  : v + t(" jours", " days")
                : localized(v, t),
            )
            .join(" · ")}
        </small>
      )}
      {unavailable ? (
        <EmptyState
          title={t(
            "Transferts indisponibles en production",
            "Transfers unavailable in production",
          )}
          description={t(
            "Passez en Sandbox pour simuler un transfert.",
            "Switch to Sandbox to simulate a transfer.",
          )}
        />
      ) : !validSearch(filters.search, live) ? (
        <p role="alert">
          {live
            ? t(
                "Saisissez le début de l’identifiant ou de la référence.",
                "Enter the start of an ID or reference.",
              )
            : t(
                "Saisissez les premiers caractères de l’identifiant (0 à 9, a à f).",
                "Enter the first characters of the ID (0–9, a–f).",
              )}
        </p>
      ) : isError ? (
        <ErrorState
          message={t(
            "Impossible de charger les opérations.",
            "Unable to load operations.",
          )}
          retry={refetch}
          label={t("Réessayer", "Retry")}
        />
      ) : !data || term !== filters.search ? (
        <Skeleton className="skeleton" />
      ) : !rows.length ? (
        <EmptyState
          title={t("Aucun résultat", "No results")}
          description={t(
            "Vérifiez l’identifiant ou modifiez les filtres.",
            "Check the ID or change the filters.",
          )}
          action={
            <Button variant="secondary" onClick={clear}>
              {clearLabel}
            </Button>
          }
        />
      ) : (
        <>
          <DataTable dense={dense}>
            <TableHeader>
              <TableRow>
                <TableHead>
                  <Checkbox
                    aria-label={t("Sélectionner la page", "Select page")}
                    checked={
                      shown.length === rows.length
                        ? true
                        : shown.length
                          ? "indeterminate"
                          : false
                    }
                    onCheckedChange={(checked) =>
                      choose(checked ? rows.map((r) => r.id) : [])
                    }
                  />
                </TableHead>
                {keys.map((k) => (
                  <TableHead
                    key={k}
                    data-col={k}
                    className={k === "amount" ? "num" : ""}
                    aria-sort={
                      sort === k
                        ? ascending
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                  >
                    <button
                      onClick={() => {
                        asc(sort === k ? !ascending : true);
                        order(k);
                      }}
                    >
                      {columns[k]}
                      {sort === k ? (
                        ascending ? (
                          <ArrowUp />
                        ) : (
                          <ArrowDown />
                        )
                      ) : (
                        <ArrowUpDown />
                      )}
                    </button>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((o) => (
                <TableRow
                  key={o.id}
                  onClick={() => pick(o.id)}
                  data-state={selected.includes(o.id) ? "selected" : undefined}
                >
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      aria-label={o.id}
                      checked={selected.includes(o.id)}
                      onCheckedChange={(check) =>
                        choose(
                          check
                            ? [...selected, o.id]
                            : selected.filter((x) => x !== o.id),
                        )
                      }
                    />
                  </TableCell>
                  {keys.map((k) => (
                    <TableCell
                      key={k}
                      data-col={k}
                      className={k === "amount" ? "num" : ""}
                    >
                      {cell(o, k)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </DataTable>
          <Pagination
            previous={t("Précédent", "Previous")}
            next={t("Suivant", "Next")}
            back={
              cursors.length
                ? () => {
                    page(cursors.slice(0, -1));
                    choose([]);
                  }
                : undefined
            }
            forward={
              data.next
                ? () => {
                    page([...cursors, data.next!]);
                    choose([]);
                  }
                : undefined
            }
          >
            Page {cursors.length + 1} ·{" "}
            {t("Tri sur cette page", "Sorted within page")} · {columns[sort]}{" "}
            {ascending ? "↑" : "↓"}
          </Pagination>
        </>
      )}
    </div>
  );
  return (
    <div className="payments">
      {fixed ? (
        <>
          <div className="ledgerHead">{action}</div>
          {panel}
        </>
      ) : (
        <Tabs
          value={tab}
          onValueChange={(v) => {
            switchTab(v);
            set({
              ...filters,
              kind: v === "refund" ? "refund" : "",
              state: v === "paid" ? "succeeded" : "",
            });
            reset();
          }}
        >
          <div className="ledgerHead">
            <TabsList variant="line" aria-label={t("Catégorie", "Category")}>
              {["all", "paid", "refund"].map((v, i) => (
                <TabsTrigger key={v} value={v}>
                  {
                    [
                      t("Toutes", "All payments"),
                      t("Réussies", "Succeeded"),
                      t("Remboursements", "Refunds"),
                    ][i]
                  }
                </TabsTrigger>
              ))}
            </TabsList>
            {action}
          </div>
          {["all", "paid", "refund"].map((v) => (
            <TabsContent key={v} value={v}>
              {tab === v && panel}
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  );
}

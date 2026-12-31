import { useProcessors, processorName } from "./processors";
import { Performance, useSignals } from "./signals";
import { useState } from "react";
import {
  type Day,
  useLiveMetrics,
  useSeries,
  useProcessorAccounts,
  liveCurrencies,
} from "./reporting";
import {
  Badge,
  AmountDisplay,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuItem,
  PeriodChart,
  DonutChart,
  Button,
  Card,
  ErrorState,
  Select,
  Chart,
  ProcessorIdentity,
  Skeleton,
  EmptyState,
  CurrencySelector,
  Table,
  TableBody,
  TableRow,
  TableCell,
  TableHead,
  TableHeader,
  Tooltip,
} from "@payrako/ui";
import {
  AreaChart,
  Area,
  CartesianGrid,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip as Hover,
} from "recharts";
import {
  Wallet,
  EllipsisVertical,
  Plus,
  ChartNoAxesCombined,
  ArrowLeftRight,
  CircleCheck,
  Blocks,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  Download,
  ChevronRight,
  Clock3,
  FileSearch,
  Webhook,
  Info,
  Check,
  TriangleAlert,
} from "lucide-react";
import { currencies, money, localeFor, exportCsv, type T } from "./lib";
import type { Go } from "./navigation";

function counts(day: Day): Record<string, number> {
  return day.byProvider ?? { atlas: day.atlas ?? 0, boreal: day.boreal ?? 0 };
}
function totals(rows: Day[]) {
  const sum = (k: "count" | "success") => rows.reduce((s, d) => s + d[k], 0);
  const count = sum("count"),
    success = sum("success"),
    volume = rows.reduce((s, d) => s + BigInt(d.volume), 0n);
  return {
    volume,
    count,
    success,
    rate: count ? (100 * success) / count : null,
    failed: count - success,
    average: success
      ? (volume + BigInt(Math.floor(success / 2))) / BigInt(success)
      : 0n,
  };
}
type Key = "volume" | "count" | "rate" | "failed";
type Props = {
  en: boolean;
  t: T;
  go: Go;
  expanded: boolean;
  start: () => void;
};
import { useAccount, usePermissions, useProduction } from "./access/context";
export default function Overview({ en, t, go, expanded, start }: Props) {
  const live = useProduction();
  const account = useAccount(),
    permissions = usePermissions();
  const [days, setDays] = useState(30),
    [chosen, setCurrency] = useState(""),
    [compare, toggle] = useState(true),
    [key, select] = useState<Key>("volume");
  const locale = localeFor(en);
  const { series, currency } = useSeries(
    days,
    chosen,
    account?.merchant?.currency ?? "EUR",
  );
  const accounts = useProcessorAccounts();
  const current =
      series.data?.series.length === days * 2
        ? series.data.series.slice(days)
        : [],
    previous = series.data?.series.slice(0, days) ?? [];
  const processors = [
    ...new Set([
      ...useProcessors(),
      ...current.flatMap((d) => Object.keys(counts(d))),
    ]),
  ];
  const collected = Object.fromEntries(
    processors.map((id) => [
      id,
      current.reduce((total, day) => total + (counts(day)[id] ?? 0), 0),
    ]),
  );
  const all = totals(current),
    past = totals(previous);
  const metrics = {
    volume: t("Volume encaissé", "Gross volume"),
    count: "Transactions",
    rate: t("Taux de réussite", "Success rate"),
    failed: t("Échecs", "Failed payments"),
  };
  const metricIcons = {
    volume: Wallet,
    count: ArrowLeftRight,
    rate: CircleCheck,
  };
  const desc =
    (live
      ? t(
          "Paiements confirmés ou refusés en ",
          "Confirmed or declined payments in ",
        )
      : t(
          "Paiements, captures, répartitions et récurrences finalisés en ",
          "Finalized payments, captures, splits and recurring payments in ",
        )) +
    currency +
    t(". Comparaison avec les ", ". Compared with the previous ") +
    days +
    t(" jours précédents, en UTC.", " days in UTC.");
  const pct = (n: number) =>
    (n / 100).toLocaleString(locale, {
      style: "percent",
      maximumFractionDigits: 1,
      minimumFractionDigits: 1,
    });
  const display = (k: Key, v: bigint | number | null) =>
    v == null
      ? "—"
      : k === "volume"
        ? money(v, currency, en)
        : k === "rate"
          ? pct(Number(v))
          : v.toLocaleString(locale);
  const labelDate = (date: string) =>
    new Date(date + "T00:00:00Z").toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const points = (expanded ? current : []).map((day, i) => {
    const val = totals([day])[key],
      prior = totals([previous[i]])[key];
    return {
      label: labelDate(day.date),
      day: day.date,
      exact: val,
      exactPrevious: prior,
      val: val === null ? null : Number(val),
      prior: prior === null ? null : Number(prior),
      previous: labelDate(previous[i].date),
    };
  });
  const axis = (v: number) =>
    key === "volume"
      ? new Intl.NumberFormat(locale, {
          notation: "compact",
          maximumFractionDigits: 1,
        }).format(
          v /
            10 **
              (new Intl.NumberFormat(locale, {
                style: "currency",
                currency,
              }).resolvedOptions().maximumFractionDigits ?? 2),
        )
      : key === "rate"
        ? v + "%"
        : v.toLocaleString(locale);
  const variation = (k: Key, withPeriod = false) => {
    const base = past[k],
      value = all[k];
    const delta =
      value == null || base == null
        ? null
        : k === "rate"
          ? Number(value) - Number(base)
          : base
            ? (100 * (Number(value) - Number(base))) / Number(base)
            : null;
    const tone = !delta
      ? "neutral"
      : delta > 0 !== (k === "failed")
        ? "success"
        : "danger";
    return (
      <>
        <Badge tone={tone} dot={false} title={desc}>
          {delta !== null ? (
            <>
              {delta < 0 ? (
                <ArrowDownRight />
              ) : delta > 0 ? (
                <ArrowUpRight />
              ) : null}
              {delta > 0 ? "+" : ""}
              {delta.toLocaleString(locale, { maximumFractionDigits: 1 })}
              {k === "rate" ? " pt" : t(" %", "%")}
            </>
          ) : (
            t("Non comparable", "No comparison")
          )}
        </Badge>
        {withPeriod && delta !== null && (
          <span>{t("vs période précédente", "vs previous period")}</span>
        )}
      </>
    );
  };
  const amount = (k: Key) =>
    k === "volume" ? (
      <AmountDisplay
        amount={all.volume}
        currency={currency}
        locale={locale}
        soften
      />
    ) : (
      display(k, all[k])
    );
  const buckets = days % 30 === 0 ? 5 : 7;
  const span = days / buckets;
  const grouped = Array.from(
    {
      length: current.length === days && previous.length === days ? buckets : 0,
    },
    (_, index) => {
      const begin = index * span,
        end = begin + span;
      const sum = totals(current.slice(begin, end));
      const prior = totals(previous.slice(begin, end));
      const dateRange = (rows: Day[]) =>
        span === 1
          ? labelDate(rows[begin].date)
          : labelDate(rows[begin].date) + " – " + labelDate(rows[end - 1].date);
      return {
        label: dateRange(current),
        shortLabel: new Intl.DateTimeFormat(locale, {
          timeZone: "UTC",
          day: "2-digit",
          month: "2-digit",
        }).format(new Date(current[begin].date + "T00:00:00Z")),
        detail:
          key === "count"
            ? metrics.count
            : sum.count.toLocaleString(locale) +
              (sum.count === 1
                ? t(" opération", " operation")
                : t(" opérations", " operations")),
        display: display(key, sum[key]),
        value: sum[key] === null ? null : Number(sum[key]),
        comparison: dateRange(previous) + " · " + display(key, prior[key]),
      };
    },
  );
  const peak = Math.max(1, ...grouped.map((d) => d.value ?? 0));
  const tickUnit = 10 ** Math.floor(Math.log10(peak / 4));
  const ceiling =
    key === "rate"
      ? 100
      : Math.ceil((peak * 1.36) / (tickUnit * 5)) * tickUnit * 5;
  const exportAction = (
    <Button
      className="export"
      variant="outline"
      aria-label={t("Exporter", "Export")}
      title={t("Exporter", "Export")}
      disabled={!current.length}
      onClick={() =>
        exportCsv("payrako-" + currency, [
          [
            "UTC",
            "currency",
            "volume_minor",
            "payments",
            "success",
            ...processors,
          ],
          ...current.map((d) => [
            d.date,
            currency,
            d.volume,
            d.count,
            d.success,
            ...processors.map((id) => counts(d)[id] ?? 0),
          ]),
        ])
      }
    >
      <Download />
    </Button>
  );
  const period = (
    <Select
      aria-label={t("Période", "Period")}
      value={days}
      onChange={(e) => setDays(Number(e.target.value))}
    >
      {(live ? [7, 14, 30, 90] : [7, 14, 30]).map((d) => (
        <option value={d} key={d}>
          {t(d + " jours", d + " days")}
        </option>
      ))}
    </Select>
  );
  const currencyPicker = (
    <CurrencySelector
      label={t("Devise des indicateurs", "Reporting currency")}
      value={currency}
      currencies={live ? liveCurrencies : currencies}
      onChange={setCurrency}
    />
  );
  return (
    <>
      {series.isError ||
      (series.data && series.data.series.length !== days * 2) ? (
        <ErrorState
          message={t(
            "Impossible de charger les indicateurs.",
            "Couldn’t load metrics.",
          )}
          retry={() => void series.refetch()}
          label={t("Réessayer", "Retry")}
        />
      ) : !series.data ? (
        <Skeleton className="skeleton" />
      ) : (
        <>
          <div
            className="metrics mainMetrics"
            role="group"
            aria-label={t("Indicateurs de paiement", "Payment summary")}
          >
            {(["volume", "count", "rate", "accounts"] as const).map((k) => {
              const isAccounts = k === "accounts";
              const Icon = isAccounts ? Blocks : metricIcons[k];
              const title = isAccounts
                ? t("PSP actifs", "Active processors")
                : metrics[k];
              const open = () => (isAccounts ? go("processors") : select(k));
              const details = () =>
                isAccounts
                  ? go("routing")
                  : go("payments", {
                      currency,
                      days: !live && days === 14 ? undefined : String(days),
                      status: k === "rate" ? "succeeded" : undefined,
                    });
              return (
                <article
                  className={"metric " + (isAccounts ? "activeAccounts" : k)}
                  key={k}
                >
                  <button
                    className="metricChoice"
                    aria-pressed={isAccounts ? undefined : k === key}
                    onClick={open}
                  >
                    <span className="metricHeading">
                      <i>
                        <Icon />
                      </i>
                      {title}
                    </span>
                    <strong>
                      {isAccounts
                        ? (accounts.data?.enabled.length ?? "—")
                        : amount(k)}
                    </strong>
                    <span className="metricNote">
                      {isAccounts
                        ? live
                          ? t("Comptes PSP", "PSP accounts")
                          : t("Simulateurs locaux", "Local simulators")
                        : k === "rate"
                          ? all.count === 0
                            ? t("Aucune opération", "No transactions") +
                              " · " +
                              currency
                            : all.success.toLocaleString(locale) +
                              " / " +
                              all.count.toLocaleString(locale) +
                              " · " +
                              currency
                          : t("Sur ", "Last ") +
                            days +
                            t(" jours", " days") +
                            " · " +
                            currency}
                    </span>
                    {isAccounts ? (
                      <Badge
                        tone={
                          accounts.data?.enabled.length ? "success" : "neutral"
                        }
                      >
                        {accounts.isError
                          ? t("À vérifier", "Check status")
                          : !accounts.data
                            ? t("Chargement…", "Loading…")
                            : accounts.data.enabled.length
                              ? t("Connectés", "Connected")
                              : t("Déconnectés", "Disconnected")}
                      </Badge>
                    ) : (
                      variation(k)
                    )}
                  </button>
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      className="more"
                      aria-label={t("Options · ", "Options · ") + title}
                    >
                      <EllipsisVertical />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={open}>
                        {isAccounts
                          ? t("Voir les connecteurs", "View processors")
                          : t("Afficher sur le graphique", "Plot this metric")}
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={details}>
                        {isAccounts
                          ? t("Configurer le routage", "Configure routing")
                          : t("Consulter les paiements", "View payments")}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => go(expanded ? "overview" : "analytics")}
                      >
                        <ChartNoAxesCombined />
                        {expanded
                          ? t("Vue d’ensemble", "Overview")
                          : t("Détail journalier", "Daily figures")}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </article>
              );
            })}
            <button
              className="addPayment"
              disabled={!permissions.canCreate}
              onClick={start}
              aria-label={t("Nouvelle opération", "New operation")}
              title={t("Nouvelle opération", "New operation")}
            >
              <Plus />
              <span>{t("Nouvelle opération", "New operation")}</span>
            </button>
          </div>
          {!expanded ? (
            <div className="paymentGrid">
              <Card className="plot grouped" data-metric={key}>
                <div className="plotHeading">
                  <h2>
                    {key === "volume"
                      ? t("Vue des paiements", "Payment overview")
                      : metrics[key]}
                  </h2>
                  <div className="plotTools">
                    {currencyPicker}
                    {period}
                    {exportAction}
                  </div>
                </div>
                <div className="volumeLabel">
                  {metrics[key]} · {currency}
                </div>
                <div className="displayAmount">
                  <strong>{amount(key)}</strong>
                  <div className="growth">
                    <Tooltip label={desc}>
                      <button>{variation(key, true)}</button>
                    </Tooltip>
                  </div>
                </div>
                {all.count ? (
                  <PeriodChart
                    key={key + days + currency}
                    data={grouped}
                    label={metrics[key] + " · " + currency + " · UTC"}
                    tick={axis}
                    ceiling={ceiling}
                  />
                ) : (
                  <div className="p-chart chart">
                    <EmptyState
                      title={t(
                        "Aucun paiement finalisé",
                        "No finalized payments",
                      )}
                      description={t(
                        "Essayez une autre devise ou une autre période.",
                        "Try another currency or date range.",
                      )}
                      action={
                        <Button
                          disabled={!permissions.canCreate}
                          onClick={start}
                        >
                          {live
                            ? t("Créer un paiement", "Create payment")
                            : t("Simuler un paiement", "Simulate payment")}
                        </Button>
                      }
                    />
                  </div>
                )}
                <div className="chartFoot">
                  <span>
                    UTC · {current.length > 0 && labelDate(current[0].date)} –{" "}
                    {current.length > 0 &&
                      labelDate(current[current.length - 1].date)}
                  </span>
                  <button
                    aria-pressed={key === "failed"}
                    onClick={() =>
                      select(key === "failed" ? "volume" : "failed")
                    }
                  >
                    {t("Échecs", "Failures")} <b>{all.failed}</b>
                    <ChevronRight />
                  </button>
                </div>
              </Card>
              <Performance
                {...{ en, t, currency, go }}
                compact
                average={all.success ? money(all.average, currency, en) : "—"}
              />
            </div>
          ) : (
            <>
              <div className="analysisTools">
                {period}
                {currencyPicker}
                <Tooltip label={desc}>
                  <button className="context">
                    <Info />
                    {t("vs période précédente", "vs previous period")}
                  </button>
                </Tooltip>
                {exportAction}
              </div>
              <div className="insights">
                <Card className="plot">
                  <div className="title">
                    <h2>
                      {key === "volume"
                        ? t("Volume des paiements", "Payment volume")
                        : metrics[key]}
                      <small>{key === "volume" ? " · " + currency : ""}</small>
                    </h2>
                    <button
                      className="legend"
                      aria-pressed={compare}
                      onClick={() => toggle(!compare)}
                    >
                      <i />
                      {t("Période précédente", "Previous period")}
                    </button>
                  </div>
                  <Chart
                    label={
                      metrics[key] +
                      " · " +
                      currency +
                      " · " +
                      days +
                      t(" jours", " days") +
                      " UTC"
                    }
                  >
                    {!all.count ? (
                      <EmptyState
                        title={t(
                          "Aucun paiement finalisé",
                          "No finalized payments",
                        )}
                        description={t(
                          "Essayez une autre devise ou une autre période.",
                          "Try another currency or date range.",
                        )}
                        action={
                          <Button
                            variant="secondary"
                            disabled={!permissions.canCreate}
                            onClick={start}
                          >
                            {live
                              ? t("Créer un paiement", "Create payment")
                              : t("Simuler un paiement", "Simulate payment")}
                          </Button>
                        }
                      />
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                          data={points}
                          margin={{ top: 8, right: 12, bottom: 4, left: 0 }}
                        >
                          <defs>
                            <linearGradient
                              id="volume-ink"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="0%"
                                stopColor="var(--p-chart-1)"
                                stopOpacity={0.18}
                              />
                              <stop
                                offset="100%"
                                stopColor="var(--p-chart-1)"
                                stopOpacity={0.005}
                              />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            vertical={false}
                            stroke="var(--p-line)"
                            strokeDasharray="3 4"
                          />
                          <XAxis
                            dataKey="label"
                            axisLine={false}
                            tickLine={false}
                            tickMargin={10}
                            minTickGap={32}
                            tick={{ fontSize: 11, fill: "var(--p-muted)" }}
                          />
                          <YAxis
                            axisLine={false}
                            tickLine={false}
                            domain={key === "rate" ? [0, 100] : [0, "auto"]}
                            allowDecimals={false}
                            width={48}
                            tickMargin={8}
                            tickFormatter={axis}
                            tick={{ fontSize: 11, fill: "var(--p-muted)" }}
                          />
                          <Hover
                            cursor={{
                              stroke: "var(--p-chart-3)",
                              strokeDasharray: "3 3",
                            }}
                            content={({ active, payload }) => {
                              const d = payload?.[0]?.payload as
                                (typeof points)[number] | undefined;
                              return active && d ? (
                                <div className="tip">
                                  <div>
                                    {d.label} <b>{display(key, d.exact)}</b>
                                  </div>
                                  {compare && (
                                    <div>
                                      {d.previous}{" "}
                                      <b>{display(key, d.exactPrevious)}</b>
                                    </div>
                                  )}
                                </div>
                              ) : null;
                            }}
                          />
                          {compare && (
                            <Area
                              dataKey="prior"
                              stroke="var(--p-chart-3)"
                              strokeDasharray="4 5"
                              strokeWidth={1.6}
                              type="monotone"
                              fill="none"
                              isAnimationActive={false}
                            />
                          )}
                          <Area
                            dataKey="val"
                            type="monotone"
                            stroke="var(--p-chart-1)"
                            strokeWidth={2.5}
                            activeDot={{ r: 5 }}
                            fill="url(#volume-ink)"
                            isAnimationActive={false}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    )}
                  </Chart>
                  <div className="chartFoot">
                    <span>
                      {current.length
                        ? labelDate(current[0].date) +
                          " – " +
                          labelDate(current[current.length - 1].date)
                        : "—"}{" "}
                      · UTC
                    </span>
                    <button
                      aria-pressed={key === "failed"}
                      onClick={() =>
                        select(key === "failed" ? "volume" : "failed")
                      }
                    >
                      {t("Échecs", "Failures")} <b>{all.failed}</b>
                      <ChevronRight />
                    </button>
                  </div>
                </Card>
                <Card className="sideStats">
                  <h2>{t("Répartition par PSP", "Processor split")}</h2>
                  <div className="allocation">
                    <DonutChart
                      label={
                        t("Encaissements par PSP", "Collections by processor") +
                        " · " +
                        currency +
                        " · " +
                        days +
                        t(" jours", " days")
                      }
                      data={processors.map((id) => ({
                        label: processorName(id),
                        value: collected[id],
                      }))}
                    >
                      <strong>{all.success.toLocaleString(locale)}</strong>
                      {t("Réussites", "Succeeded")}
                    </DonutChart>
                  </div>
                  {processors.map((p, index) => (
                    <button
                      key={p}
                      data-series={p}
                      data-color={(index % 4) + 1}
                      onClick={() =>
                        go("payments", {
                          processor: p,
                          days: !live && days === 14 ? undefined : String(days),
                          currency,
                          status: "succeeded",
                        })
                      }
                    >
                      <ProcessorIdentity name={p} />
                      <span>{collected[p].toLocaleString(locale)}</span>
                      <strong>
                        {all.success
                          ? pct((100 * collected[p]) / all.success)
                          : "—"}
                      </strong>
                      <ChevronRight />
                    </button>
                  ))}
                  <div className="average">
                    <span>{t("Panier moyen", "Average payment")}</span>
                    <b>
                      {all.success ? money(all.average, currency, en) : "—"}
                    </b>
                  </div>
                </Card>
              </div>
              <div className="daily">
                <Performance {...{ en, t, currency, go }} />
                <h2>{t("Détail journalier", "Daily figures")} · UTC</h2>
                <p>{desc}</p>
                <Table
                  tabIndex={0}
                  aria-label={t("Données journalières", "Daily results")}
                >
                  <TableHeader>
                    <TableRow>
                      {["Date", ...Object.values(metrics)].map((x) => (
                        <TableHead key={x}>{x}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...current].reverse().map((d) => (
                      <TableRow key={d.date}>
                        <TableCell>{labelDate(d.date)}</TableCell>
                        {(Object.keys(metrics) as Key[]).map((k) => (
                          <TableCell className="num" key={k}>
                            {display(k, totals([d])[k])}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </>
      )}
      {expanded && <Monitoring t={t} go={go} />}
    </>
  );
}
export function Monitoring({ t, go }: Pick<Props, "go" | "t">) {
  const live = useProduction(),
    monitor = useLiveMetrics(),
    local = useSignals(!live);
  const { data, isError, refetch } = live ? monitor : local;
  if (isError)
    return (
      <ErrorState
        message={t(
          "Impossible de charger le suivi.",
          "Couldn’t load monitoring data.",
        )}
        label={t("Réessayer", "Retry")}
        retry={refetch}
      />
    );
  if (!data) return <Skeleton />;
  const actions = [
    [
      Clock3,
      live
        ? t("Paiements en cours", "Open payments")
        : t("Résultats incertains", "Uncertain outcomes"),
      data.uncertain,
      () =>
        live
          ? go("reviews", { section: "payments" })
          : go("payments", { status: "unknown" }),
    ],
    [
      Webhook,
      t("Webhooks en échec", "Failed webhooks"),
      data.dead,
      () => go("activity", { status: "dead" }),
    ],
    [
      FileSearch,
      t("Écarts de rapprochement", "Reconciliation issues"),
      data.reviews,
      () => go("reviews"),
    ],
  ] as const;
  return (
    <div className="watch">
      <span>{t("À surveiller", "Monitor")}</span>
      {actions.map(([Icon, label, n, action]) => (
        <button key={label} onClick={action} data-warning={Number(n) > 0}>
          <Icon />
          {label}
          <b>{n}</b>
          <ChevronRight />
        </button>
      ))}
    </div>
  );
}

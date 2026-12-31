import { useOperations, useProcessorAccounts } from "./reporting";
import { summary as noticeSummary } from "./credentials/notifications/model";
import { summary as caseSummary } from "./credentials/discrepancies/model";
import { useAccount, usePermissions, useProduction } from "./access/context";
import { useProcessors, processorName } from "./processors";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import {
  ActivityTimeline,
  Card,
  Button,
  ErrorState,
  EmptyState,
  Skeleton,
  ProcessorIdentity,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  StatusIndicator,
  BarChart,
  TransactionBreakdown,
} from "@payrako/ui";
import { Bell, ArrowRight, ChevronRight } from "lucide-react";
import { type T, type Result, request, localized, date, money } from "./lib";
import type { Go } from "./navigation";
type Journal = Result<"/v1/activity">;
type LocalChange =
  | { kind: "routing"; version: number }
  | { kind: "processors"; name: string; enabled: boolean };
type Change = LocalChange & { created: string };
const changes = ["console", "changes"] as const;
export function recordChange(client: QueryClient, event: LocalChange) {
  client.setQueryDefaults(changes, { gcTime: Infinity });
  client.setQueryData<Change[]>(changes, (old) =>
    [{ ...event, created: new Date().toISOString() }, ...(old ?? [])].slice(
      0,
      12,
    ),
  );
}
export const deliveryStatuses = ["queued", "delivered", "dead"] as const;
export function useActivity(status = "") {
  const live = useProduction();
  return useQuery({
    enabled: !live,
    queryKey: ["activity", "deliveries", status],
    queryFn: () =>
      request<Journal>(
        "activity" + (status ? "?status=" + encodeURIComponent(status) : ""),
      ),
    refetchInterval: 15000,
  });
}
export function useSignals(enabled = true) {
  return useQuery({
    enabled,
    queryKey: ["activity", "metrics"],
    queryFn: () => request<Result<"/v1/metrics">>("metrics"),
    refetchInterval: 15000,
  });
}
export function Notifications({ t, go }: { t: T; go: Go }) {
  const production = useProduction();
  const { data, isError } = useSignals(!production);
  const account = useAccount(),
    permissions = usePermissions();
  const scope =
    production && account?.merchant && permissions.manage
      ? { person: account.data.me.person, merchant: account.merchant.id }
      : undefined;
  const inbox = useQuery({
    queryKey: ["live", "cases", scope, "summary"],
    queryFn: () => caseSummary(scope!),
    enabled: !!scope,
    retry: false,
    gcTime: 0,
    refetchInterval: 30000,
  });
  const deliveries = useQuery({
    queryKey: ["live", "notifications", scope, "summary"],
    queryFn: () => noticeSummary(scope!),
    enabled: !!scope && inbox.isSuccess,
    retry: false,
    gcTime: 0,
    refetchInterval: 30000,
  });
  const issues = scope && !deliveries.isError ? deliveries.data : undefined;
  const alerts = scope && !inbox.isError ? inbox.data : undefined;
  const needsAttention =
    issues ||
    alerts?.counts.unread ||
    alerts?.counts.failed ||
    alerts?.scanError ||
    (data &&
      [data.dead, data.reviews, data.uncertain].some((x) => Number(x) > 0));
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="p-btn alertsButton"
        aria-label={t("Notifications", "Notifications")}
        title={t("Notifications", "Notifications")}
      >
        <Bell />
        {!!needsAttention && <i />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {alerts && (
          <DropdownMenuItem
            onSelect={() =>
              go("reviews", {
                status: "cases",
                section: alerts.counts.unread ? "unread" : undefined,
              })
            }
          >
            {t("Écarts réels non lus", "Unread live cases")} ·{" "}
            {alerts.counts.unread}
          </DropdownMenuItem>
        )}
        {!!issues && (
          <DropdownMenuItem
            onSelect={() =>
              go("reviews", { status: "notifications", section: "issues" })
            }
          >
            {t("E-mails et SMS à examiner", "Review email and SMS")} · {issues}
          </DropdownMenuItem>
        )}
        {!!alerts?.counts.failed && (
          <DropdownMenuItem
            onSelect={() =>
              go("reviews", { status: "cases", section: "failed" })
            }
          >
            {t("Alertes en échec", "Failed alerts")} · {alerts.counts.failed}
          </DropdownMenuItem>
        )}
        {production ? (
          <DropdownMenuItem
            onSelect={() => go("reviews", { status: "notifications" })}
          >
            {t("Suivi des alertes", "Alert delivery")}
          </DropdownMenuItem>
        ) : data && !isError ? (
          <>
            <DropdownMenuItem
              onSelect={() => go("payments", { status: "unknown" })}
            >
              {t("Résultats incertains", "Uncertain outcomes")} ·{" "}
              {data.uncertain}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => go("activity", { status: "dead" })}
            >
              {t("Webhooks en échec", "Failed webhooks")} · {data.dead}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => go("reviews")}>
              {t("Écarts enregistrés", "Discrepancies")} · {data.reviews}
            </DropdownMenuItem>
          </>
        ) : (
          <DropdownMenuItem disabled>
            {isError
              ? t("Suivi indisponible", "Monitoring unavailable")
              : t("Chargement…", "Loading…")}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => go("activity")}>
          {t("Ouvrir le journal", "Open log")}
          <ArrowRight />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
type Common = { t: T; go: Go; en: boolean };
export function Feed({
  t,
  en,
  go,
  pick,
}: Common & { pick: (id: string) => void }) {
  const live = useProduction(),
    events = useActivity();
  const recent = useOperations(
    new URLSearchParams({ limit: "6", days: "30" }),
    live,
  );
  const feed = live ? recent : events;
  const local = useQuery<Change[]>({
    queryKey: changes,
    queryFn: async () => [],
    enabled: false,
    gcTime: Infinity,
  });
  const seen = new Set<string>();
  const actions = (events.data?.deliveries ?? []).flatMap((d) => {
    const failed = d.status === "dead";
    if (!failed && seen.has(d.operation)) return [];
    seen.add(d.operation);
    const [kind, state] = d.type.split(".");
    const title = failed
      ? t("Webhook en échec", "Webhook failed")
      : localized(kind, t) + " · " + localized(state ?? d.status, t);
    return [
      {
        id: d.id,
        created: d.created,
        title,
        warning: failed || ["unknown", "failed"].includes(state),
        open: () =>
          failed ? go("activity", { status: "dead" }) : pick(d.operation),
      },
    ];
  });
  const entries = [
    ...(recent.data?.items ?? []).map((o) => ({
      id: o.id,
      created: o.createdAt,
      title: localized(o.kind, t) + " · " + localized(o.state, t),
      warning: [
        "unknown",
        "failed",
        "declined",
        "rejected",
        "reversed",
      ].includes(o.state),
      open: () => pick(o.id),
    })),
    ...actions,
    ...(events.data?.reviews ?? []).map((r) => ({
      id: r.operation + r.reason,
      created: r.created,
      title: localized(r.reason, t),
      warning: true,
      open: () => pick(r.operation),
    })),
    ...(local.data ?? []).map((c) => ({
      id: c.created,
      created: c.created,
      title:
        c.kind === "routing"
          ? t("Règle publiée", "Rule published") + " · v" + c.version
          : c.name +
            " · " +
            (c.enabled
              ? t("Connecté", "Connected")
              : t("Déconnecté", "Disconnected")),
      warning: false,
      open: () => go(c.kind),
    })),
  ]
    .sort((a, b) => b.created.localeCompare(a.created))
    .slice(0, 5);
  return (
    <Card className="eventFeed">
      <div className="title">
        <h2>{t("Activité récente", "Recent activity")}</h2>
        <Button
          variant="ghost"
          size="sm"
          className="link"
          onClick={() => go("activity")}
        >
          {t("Journal", "Log")}
          <ArrowRight />
        </Button>
      </div>
      {feed.isLoading ? (
        <Skeleton />
      ) : feed.isError ? (
        <ErrorState
          message={t(
            "Impossible de charger le journal.",
            "Couldn’t load the log.",
          )}
          label={t("Réessayer", "Retry")}
          retry={feed.refetch}
        />
      ) : entries.length ? (
        <ActivityTimeline>
          {entries.map((e) => (
            <li data-warning={e.warning} key={e.id}>
              <button onClick={e.open}>
                <span>
                  {e.title}
                  <small>{date(e.created, en, true)} UTC</small>
                </span>
                <ChevronRight />
              </button>
            </li>
          ))}
        </ActivityTimeline>
      ) : (
        <EmptyState
          title={t("Aucun événement", "No events")}
          description={t(
            "Créez une opération pour voir son activité ici.",
            "Create an operation to see its activity here.",
          )}
        />
      )}
      <small>
        {live
          ? t(
              "Les cinq dernières opérations des 30 derniers jours.",
              "The five most recent operations in the last 30 days.",
            )
          : t(
              "Vous verrez ici les changements de PSP et de routage effectués pendant cette session.",
              "Provider and routing changes from this session will appear here.",
            )}
      </small>
    </Card>
  );
}
export function Performance({
  currency,
  compact = false,
  average,
  en,
  t,
  go,
}: Common & { currency: string; compact?: boolean; average?: string }) {
  const history = useOperations(new URLSearchParams({ limit: "50", currency }));
  const accounts = useProcessorAccounts();
  const samples = history.data?.items ?? [];
  const connected: string[] = accounts.data?.enabled ?? [];
  const comparison = useProcessors().map((name) => {
    const rows = samples.filter(
      (x) =>
        x.provider === name &&
        ["payment", "capture", "split", "recurring"].includes(x.kind) &&
        ["failed", "declined", "rejected", "succeeded"].includes(x.state),
    );
    const success = rows.filter((x) => x.state === "succeeded");
    const volume = success.reduce((total, x) => total + BigInt(x.amount), 0n);
    const rate = rows.length
      ? (success.length / rows.length).toLocaleString(en ? "en-GB" : "fr-FR", {
          style: "percent",
          maximumFractionDigits: 1,
        })
      : null;
    const results = rows.length
      ? `${success.length}/${rows.length}`
      : t("Aucune opération", "No transactions");
    return { name, rate, volume, results };
  });
  const heading = t("Performance par processeur", "Processor performance");
  if (compact)
    return (
      <Card className="health">
        <h2>{t("État des processeurs", "Processor health")}</h2>
        {history.isError ? (
          <ErrorState
            label={t("Réessayer", "Retry")}
            retry={history.refetch}
            message={t("Suivi indisponible", "Monitoring unavailable")}
          />
        ) : history.isLoading ? (
          <Skeleton />
        ) : (
          <div className="healthList">
            {comparison.map((x) => (
              <button
                key={x.name}
                onClick={() => go("payments", { processor: x.name, currency })}
              >
                <span>
                  <ProcessorIdentity name={x.name} />
                  <small>
                    {!accounts.data
                      ? t("Connexion inconnue", "Unknown connection")
                      : connected.includes(x.name)
                        ? t("Connecté", "Connected")
                        : t("Déconnecté", "Disconnected")}
                  </small>
                </span>
                <span>
                  <b>{money(x.volume, currency, en)}</b>
                  <small>
                    {x.rate && x.rate + " · "}
                    {x.results}
                  </small>
                </span>
                <ChevronRight />
              </button>
            ))}
          </div>
        )}
        <p>
          {t(
            "Encaissements finalisés parmi les 50 dernières opérations en ",
            "Completed payments among the last 50 transactions in ",
          )}
          {currency}.
        </p>
        <dl>
          <div>
            <dt>
              {t("Panier moyen sur la période", "Average payment this period")}
            </dt>
            <dd>{average}</dd>
          </div>
          <div>
            <dt>{t("Disponibilité", "Availability")}</dt>
            <dd>{t("Non mesurée", "Not measured")}</dd>
          </div>
          <div>
            <dt>{t("Temps de réponse", "Response time")}</dt>
            <dd>{t("Non mesuré", "Not measured")}</dd>
          </div>
        </dl>
        <Button size="lg" onClick={() => go("processors")}>
          {t("Gérer les connecteurs", "Manage processors")}
        </Button>
      </Card>
    );
  return (
    <Card className="p-stack performance">
      <h2>{heading}</h2>
      <p>
        {t(
          "Échantillon distinct du graphique. Sur les 50 dernières opérations en ",
          "Separate sample from the chart. Of the last 50 operations in ",
        )}
        {currency}
        {t(
          ", seuls les encaissements finalisés avec un PSP identifié sont comparés. La latence et la disponibilité ne sont pas mesurées.",
          ", only finalized collections attributed to a processor are compared. Latency and availability are not measured.",
        )}
      </p>
      {history.isLoading ? (
        <Skeleton />
      ) : history.isError ? (
        <ErrorState
          message={t(
            "Impossible de charger l’historique.",
            "Couldn’t load transaction history.",
          )}
          retry={history.refetch}
          label={t("Réessayer", "Retry")}
        />
      ) : (
        <>
          <BarChart
            label={heading + " · " + currency}
            data={comparison.map((x) => ({
              label: processorName(x.name),
              value: Number(x.volume),
              display: money(x.volume, currency, en),
            }))}
          />
          <div className="dual">
            {comparison.map((x) => (
              <div key={x.name}>
                <div className="title">
                  <ProcessorIdentity name={x.name} />
                  <StatusIndicator
                    tone={connected.includes(x.name) ? "success" : "neutral"}
                  >
                    {!accounts.data
                      ? t("Connexion inconnue", "Unknown connection")
                      : connected.includes(x.name)
                        ? t("Connecté", "Connected")
                        : t("Déconnecté", "Disconnected")}
                  </StatusIndicator>
                </div>
                <TransactionBreakdown
                  items={[
                    [t("Réussites", "Succeeded"), x.results],
                    [t("Taux de réussite", "Success rate"), x.rate],
                  ]}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    go("payments", { processor: x.name, currency })
                  }
                >
                  {t("Voir les opérations", "View operations")}
                  <ArrowRight />
                </Button>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

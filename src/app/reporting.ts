import { useQuery } from "@tanstack/react-query";
import type { paths } from "../live-api";
import { useAccount, useProduction } from "./access/context";
import { integrationRequest } from "./credentials/model";
import { initial, load } from "./credentials/monitor/model";
import { request, type List, type Result, type Series } from "./lib";

type Overview =
  paths["/v1/live/overview"]["get"]["responses"][200]["content"]["application/json"];
type Ledger =
  paths["/v1/live/operations"]["post"]["responses"][200]["content"]["application/json"];
export type Operation = List["items"][number] | Ledger["items"][number];
export const liveCurrencies = ["XOF", "EUR", "USD"];
export function validSearch(value: string, live: boolean) {
  return (live ? /^[a-z0-9._-]{0,64}$/i : /^[a-f0-9-]{0,36}$/i).test(value);
}
export function statusTone(state: string) {
  if (state === "pending" || state === "accepted") return "processing";
  if (state === "rejected" || state === "reversed") return "failed";
  return state;
}
export function useLiveScope() {
  const account = useAccount();
  return useProduction() &&
    account?.merchant &&
    account.team?.permissions.manage
    ? { person: account.data.me.person, merchant: account.merchant.id }
    : undefined;
}
export function useOperations(
  query: URLSearchParams,
  enabled = true,
  paused = false,
) {
  const live = useProduction(),
    scope = useLiveScope();
  const path = "operations?" + query;
  return useQuery<List | Ledger>({
    queryKey: live ? ["live", "operations", scope, path] : ["payments", path],
    enabled: enabled && (!live || !!scope),
    queryFn: () =>
      live
        ? integrationRequest(
            scope!,
            { ...Object.fromEntries(query), limit: Number(query.get("limit")) },
            "operations",
          )
        : request<List>(path),
    refetchInterval: paused ? false : 15000,
    refetchOnWindowFocus: !paused,
    retry: live ? false : 1,
  });
}
function useOverview() {
  const scope = useLiveScope();
  return useQuery({
    queryKey: ["live", "overview", scope],
    enabled: !!scope,
    queryFn: async () => {
      const data: Overview = await integrationRequest(
        scope!,
        undefined,
        "overview",
      );
      if (data.environment !== "production") throw Error("environment_changed");
      return data;
    },
    retry: false,
    refetchInterval: 30000,
  });
}
export function useProcessorAccounts() {
  const live = useProduction(),
    report = useOverview();
  const accounts = useQuery({
    queryKey: ["accounts"],
    enabled: !live,
    queryFn: () => request<Result<"/v1/accounts">>("accounts"),
    refetchInterval: 30000,
  });
  return live
    ? { ...report, data: report.data && { enabled: report.data.connected } }
    : accounts;
}

export type Day = Omit<Series["series"][number], "atlas" | "boreal"> & {
  atlas?: number;
  boreal?: number;
  byProvider?: Record<string, number>;
};
// Both chart periods end on the server's UTC calendar, including days without payments.
function seriesFor(view: Overview, days: number, currency: string) {
  const last = Date.parse(view.today + "T00:00:00Z");
  const series = Array.from({ length: days * 2 }, (_, i): Day => ({
    date: new Date(last - (days * 2 - i - 1) * 86400000)
      .toISOString()
      .slice(0, 10),
    count: 0,
    success: 0,
    volume: "0",
    byProvider: {},
  }));
  const index = new Map(series.map((row) => [row.date, row]));
  for (const row of view.days) {
    const day = index.get(row.date);
    if (row.currency !== currency || !day) continue;
    day.success += row.confirmed;
    day.count += row.confirmed + row.failed;
    day.volume = String(BigInt(day.volume) + BigInt(row.gross));
    const counts = day.byProvider!;
    counts[row.provider] = (counts[row.provider] ?? 0) + row.confirmed;
  }
  return { series };
}
function defaultCurrency(view: Overview | undefined, preferred: string) {
  if (view?.days.some((row) => row.currency === preferred)) return preferred;
  const recent = view?.days.at(-1);
  if (recent) return recent.currency;
  if (view?.connected.length === 1 && view.connected[0] === "jeko")
    return "XOF";
  return liveCurrencies.includes(preferred) ? preferred : "XOF";
}
export function useSeries(days: number, chosen: string, preferred: string) {
  const live = useProduction(),
    report = useOverview();
  const currency =
    chosen || (live ? defaultCurrency(report.data, preferred) : preferred);
  const local = useQuery({
    queryKey: ["analytics", days, currency],
    enabled: !live,
    queryFn: () =>
      request<Series>("analytics?days=" + days + "&currency=" + currency),
    refetchInterval: 30000,
  });
  return {
    currency,
    series: live
      ? {
          ...report,
          data: report.data && seriesFor(report.data, days, currency),
        }
      : local,
  };
}
export function useLiveMetrics() {
  const scope = useLiveScope();
  return useQuery({
    queryKey: ["live", "monitor", scope, "metrics"],
    enabled: !!scope,
    queryFn: async () => {
      const { summary } = await load(scope!, {
        ...initial,
        section: "deliveries",
      });
      return {
        uncertain: summary.pending,
        dead: summary.dead,
        reviews: summary.issues,
      };
    },
    retry: false,
    refetchInterval: 30000,
  });
}

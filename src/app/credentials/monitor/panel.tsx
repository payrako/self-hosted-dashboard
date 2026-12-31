import { useCallback, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, IconButton, Skeleton } from "@payrako/ui";
import {
  Clock3,
  Inbox,
  LockKeyhole,
  RefreshCw,
  Send,
  TriangleAlert,
} from "lucide-react";
import type { T } from "../../lib";
import type { Go } from "../../navigation";
import { ActivityLayout } from "../../activity-layout";
import type { Scope } from "../../access/model";
import { RefundEntry } from "../refunds/entry";
import { providers, execute, liveTab } from "../live/model";
import { Issued } from "../dialog";
import { CaseEntry } from "../discrepancies/panel";
import { BankEntry } from "../settlements/panel";
import { DestinationDialog } from "./dialog";
import { Connections } from "./connections";
import { Journal } from "./journal";
import {
  change,
  describe,
  initial,
  load,
  type Filter,
  type Task,
  type View,
} from "./model";
function counters(t: T, view: View, set: (filter: Filter) => void) {
  const metrics = [
    ["pending", Clock3, t("Paiements en cours", "Open payments"), "payments"],
    [
      "issues",
      TriangleAlert,
      t("Écarts à examiner", "Open discrepancies"),
      "receipts",
    ],
    ["queued", Send, t("Envois en cours", "In progress"), "deliveries"],
    ["dead", Inbox, t("Envois en échec", "Failed deliveries"), "deliveries"],
  ] as const;
  return metrics.map(
    ([key, Icon, label, section]) =>
      [
        Icon,
        label,
        view.summary[key],
        () =>
          set({
            ...initial,
            section,
            open: key !== "queued",
            queued: key === "queued",
          }),
      ] as const,
  );
}
export function Monitor({
  scope,
  t,
  go,
  activity = false,
  initialSection,
  orderId,
  allDeliveries = false,
}: {
  scope: Scope;
  t: T;
  go: Go;
  activity?: boolean;
  initialSection?: string;
  orderId?: string;
  allDeliveries?: boolean;
}) {
  const client = useQueryClient();
  const [filter, setFilter] = useState<Filter>(() =>
      initialSection === "receipts" ||
      initialSection === "deliveries" ||
      initialSection === "payments"
        ? { ...initial, section: initialSection, open: !allDeliveries }
        : orderId
          ? { ...initial, orderId }
          : initial,
    ),
    [task, edit] = useState<Task>(),
    [secret, issue] = useState<string>();
  const [pending, wait] = useState(""),
    [error, fail] = useState(""),
    [notice, say] = useState("");
  const dismiss = useCallback(() => issue(undefined), []);
  const query = useQuery({
    queryKey: ["live", "monitor", scope, filter],
    queryFn: () => load(scope, filter),
    retry: false,
    gcTime: 0,
    refetchInterval: task || secret || pending ? false : 10000,
    placeholderData: (previous) => previous,
  });
  const view = query.data;
  function connect(id: string) {
    const provider = providers.find((p) => p === id);
    if (provider) go("developers", { status: liveTab(provider) });
  }
  function refresh() {
    void query.refetch();
    void client.invalidateQueries({ queryKey: ["credentials", scope] });
  }
  function reset() {
    fail("");
    say("");
  }
  function set(value: Filter) {
    reset();
    setFilter(value);
  }
  async function perform(
    name: string,
    action: () => Promise<unknown>,
    message: string,
  ) {
    if (pending) return;
    wait(name);
    reset();
    try {
      await action();
      say(message);
    } catch (err) {
      fail(describe(err, t));
    } finally {
      wait("");
      refresh();
    }
  }
  function check(item: View["payments"][number]) {
    const provider = providers.find((p) => p === item.provider);
    if (provider)
      void perform(
        "check",
        () => execute(scope, { action: "check", id: item.id }, provider),
        t(
          "Contrôle demandé au PSP d’origine.",
          "Requested a status check from the original provider.",
        ),
      );
  }
  function done(key?: string) {
    reset();
    if (key) issue(key);
    else
      say(
        task?.action === "replay"
          ? t("Notification remise en file.", "Notification requeued.")
          : t("Destination retirée.", "Destination removed."),
      );
    edit(undefined);
    refresh();
  }
  const busy = !!pending || query.isPlaceholderData || query.isError;
  return (
    <div className="p-stack accessArea credentialsArea livePanel syncPanel">
      {query.isPending && <Skeleton className="skeleton" />}
      {query.error && <Alert>{describe(query.error, t)}</Alert>}
      {error && <Alert>{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      {view && !query.isError && (
        <>
          <ActivityLayout
            t={t}
            go={go}
            reviews={!activity}
            stats={counters(t, view, set)}
          >
            <div className="p-stack">
              <div className="row">
                <RefundEntry {...{ t, go }} />
                <BankEntry {...{ t, go }} />
                <CaseEntry {...{ t, go }} />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => go("developers", { status: "vault" })}
                >
                  <LockKeyhole />
                  {t("Coffre PSP", "PSP vault")}
                </Button>
                <IconButton
                  variant="outline"
                  loading={query.isFetching}
                  label={t("Actualiser le suivi", "Refresh reconciliation")}
                  onClick={() => {
                    reset();
                    refresh();
                  }}
                >
                  <RefreshCw />
                </IconButton>
              </div>

              <div className="syncLayout">
                <Journal
                  {...{ t, filter, view, set, busy, check, connect, edit }}
                  loading={query.isPlaceholderData}
                  review={(id) =>
                    void perform(
                      "review",
                      () => change(scope, { action: "review", id }),
                      t("Écart marqué comme examiné.", "Marked as reviewed."),
                    )
                  }
                />
                <Connections
                  {...{ t, view, busy, edit, connect }}
                  testing={pending === "test"}
                  test={() =>
                    void perform(
                      "test",
                      () =>
                        change(scope, {
                          action: "test",
                          version: view.destination.version,
                        }),
                      t(
                        "Test vérifié. Les envois sont activés.",
                        "Test verified. Deliveries are enabled.",
                      ),
                    )
                  }
                />
              </div>
            </div>
          </ActivityLayout>
        </>
      )}
      {task && (
        <DestinationDialog
          {...{ scope, t, task, done }}
          close={() => edit(undefined)}
        />
      )}
      {secret && (
        <Issued
          t={t}
          title={t("Clé de signature du webhook", "Webhook signing key")}
          secret={secret}
          close={dismiss}
        />
      )}
    </div>
  );
}

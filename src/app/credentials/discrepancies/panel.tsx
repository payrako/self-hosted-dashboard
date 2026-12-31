import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Card, Skeleton } from "@payrako/ui";
import {
  Mail,
  ArrowLeft,
  ListChecks,
  RefreshCw,
  Settings2,
} from "lucide-react";
import type { T } from "../../lib";
import type { Destination, Go } from "../../navigation";
import type { Scope } from "../../access/model";
import { useAccount } from "../../access/context";
import { stamp } from "../routing/model";
import { CaseDetail } from "./detail";
import { CaseDialog } from "./dialog";
import { CaseInbox } from "./inbox";
import {
  actions,
  explain,
  requestCase,
  getCase,
  snapshot,
  type Filter,
  type Ticket,
  type Task,
} from "./model";

type Props = { t: T; go: Go };
export function CaseEntry({ t, go }: Props) {
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() => go("reviews", { status: "cases" })}
    >
      <ListChecks />
      {t("Écarts et alertes", "Cases and alerts")}
    </Button>
  );
}
export function Cases({
  scope,
  go,
  t,
  initial,
}: Props & { scope: Scope; initial?: Destination }) {
  const account = useAccount()!,
    client = useQueryClient();
  const [filter, set] = useState<Filter>({
    action: "history",
    filter:
      initial?.section === "unread" || initial?.section === "failed"
        ? initial.section
        : "active",
    page: 0,
  });
  const [id, select] = useState<string | undefined>(
      initial?.section === "case" &&
        initial.search &&
        /^[a-f0-9-]{36}$/.test(initial.search)
        ? initial.search
        : undefined,
    ),
    [page, paginate] = useState(0),
    [task, edit] = useState<Task>();
  const [pending, wait] = useState(""),
    [error, fail] = useState(""),
    [notice, say] = useState("");
  const key = ["live", "cases", scope],
    interval = task || pending ? false : 10000;
  const query = useQuery({
    queryKey: [...key, "list", filter],
    queryFn: () => snapshot(scope, filter),
    retry: false,
    gcTime: 0,
    refetchInterval: interval,
  });
  const detail = useQuery({
    queryKey: [...key, "detail", id, page],
    queryFn: () => getCase(scope, id!, page),
    enabled: !!id,
    retry: false,
    gcTime: 0,
    refetchInterval: interval,
  });
  const view = query.isError ? undefined : query.data;
  const disabled = !!pending || !view || view.paused;
  function reset() {
    fail("");
    say("");
  }
  function change(q: Partial<Filter>) {
    reset();
    set((previous) => ({ ...previous, page: 0, ...q }));
  }
  function open(id?: string) {
    reset();
    paginate(0);
    select(id);
    window.scrollTo(0, 0);
  }
  function refresh() {
    void client.invalidateQueries({ queryKey: key });
  }
  function done() {
    edit(undefined);
    reset();
    paginate(0);
    refresh();
    say(t("Modification enregistrée.", "Changes saved."));
  }
  async function run(item?: Ticket) {
    if (disabled) return;
    reset();
    wait(item ? "seen" : "scan");
    try {
      await requestCase(
        scope,
        item
          ? { action: "seen", id: item.id, version: item.version }
          : { action: "scan" },
      );
      if (!item)
        say(
          t(
            "Contrôle terminé. Les prochains lots seront vérifiés automatiquement.",
            "Check complete. Upcoming batches will be checked automatically.",
          ),
        );
      refresh();
    } catch (e) {
      fail(explain(e, t));
    } finally {
      wait("");
    }
  }
  return (
    <div className="p-stack accessArea credentialsArea livePanel bankPanel casePanel">
      <div className="title">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => (id ? open() : go("reviews", { status: "live" }))}
        >
          <ArrowLeft />
          {id
            ? t("Tous les dossiers", "All cases")
            : t("Rapprochement réel", "Live reconciliation")}
        </Button>
        <div className="row">
          <Button
            size="sm"
            variant="outline"
            onClick={() => go("reviews", { status: "notifications" })}
          >
            <Mail />
            {t("E-mail et SMS", "Email and SMS")}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={disabled}
            onClick={() => view && edit({ action: "configure", view })}
          >
            <Settings2 />
            {actions(t).configure}
          </Button>
          <Button
            size="sm"
            loading={pending === "scan"}
            disabled={disabled}
            onClick={() => run()}
          >
            <RefreshCw />
            {t("Contrôler maintenant", "Check now")}
          </Button>
        </div>
      </div>
      <div className="accessInfo">
        <h2>
          {id
            ? t("Détail du dossier", "Case detail")
            : t("Écarts et alertes", "Cases and alerts")}
        </h2>
        <small>
          {account.merchant?.name} ·{" "}
          {view?.lastScan
            ? t("Dernier contrôle le ", "Last checked ") +
              stamp(view.lastScan, t)
            : t(
                "Surveillance automatique du rapprochement",
                "Automatic reconciliation monitoring",
              )}
        </small>
      </div>
      {query.isPending && <Skeleton className="skeleton" />}
      {query.error && <Alert>{explain(query.error, t)}</Alert>}
      {view?.paused && (
        <Alert tone="warning">
          {t(
            "Marchand suspendu. Consultation uniquement.",
            "Merchant suspended. Read only.",
          )}
        </Alert>
      )}
      {view?.scanError && (
        <Alert tone="warning">
          {t(
            "Le dernier contrôle a été interrompu. Payrako réessaiera automatiquement.",
            "The last check was interrupted. Payrako will try again automatically.",
          )}
        </Alert>
      )}
      {error && <Alert>{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      {view &&
        (id ? (
          detail.isError ? (
            <Alert>{explain(detail.error, t)}</Alert>
          ) : detail.data ? (
            <CaseDetail
              {...{
                t,
                go,
                person: scope.person,
                edit,
                disabled,
                seen: run,
                page,
                change: paginate,
                data: detail.data,
              }}
            />
          ) : (
            <Skeleton className="skeleton" />
          )
        ) : (
          <>
            <CaseInbox {...{ t, view, filter, change, open }} />
            <Card className="casePolicy">
              <span>
                {t("Délai de grâce", "Grace period")} · {view.policy.graceHours}{" "}
                h
              </span>
              <span>
                {t("Priorité critique après", "Escalation after")} ·{" "}
                {view.policy.escalationHours} h
              </span>
              <span>
                {view.policy.alerts === "off"
                  ? t("Alertes dans la console", "Dashboard alerts")
                  : view.policy.alerts === "critical"
                    ? t(
                        "Webhook · dossiers critiques",
                        "Webhook · critical cases",
                      )
                    : t(
                        "Webhook · tous les niveaux",
                        "Webhook · all priorities",
                      )}
              </span>
            </Card>
          </>
        ))}
      {task && view && (
        <CaseDialog
          {...{
            scope,
            t,
            task,
            done,
            close: () => edit(undefined),
            connect: () => go("reviews", { status: "live" }),
          }}
        />
      )}
    </div>
  );
}

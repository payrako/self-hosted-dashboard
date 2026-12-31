import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, IconButton, Skeleton } from "@payrako/ui";
import { ArrowLeft, RefreshCw, TriangleAlert } from "lucide-react";
import { useAccount } from "../../access/context";
import type { Scope } from "../../access/model";
import type { Go, Destination } from "../../navigation";
import type { T } from "../../lib";
import { Channels } from "./channels";
import { Journal } from "./journal";
import { NotificationDialog } from "./dialog";
import { history, describe, type Task, type Filter } from "./model";
type Props = { scope: Scope; t: T; go: Go; initial?: Destination };
export function NotificationCenter({ scope, t, go, initial }: Props) {
  const account = useAccount()!,
    client = useQueryClient();
  const [{ filter, page }, set] = useState<{ filter: Filter; page: number }>({
    filter: initial?.section === "issues" ? "issues" : "all",
    page: 0,
  });
  const [task, edit] = useState<Task>(),
    [notice, say] = useState("");
  const key = ["live", "notifications", scope];
  const query = useQuery({
    queryKey: [...key, filter, page],
    queryFn: () => history(scope, filter, page),
    retry: false,
    gcTime: 0,
    refetchInterval: ({ state }) =>
      task
        ? false
        : state.data?.jobs.some(
              (j) => j.state === "queued" || j.state === "sending",
            )
          ? 2500
          : 15000,
  });
  const view = query.isError ? undefined : query.data;
  function refresh() {
    void client.invalidateQueries({ queryKey: key });
  }
  function change(filter: Filter, page: number) {
    say("");
    set({ filter, page });
  }
  function close() {
    edit(undefined);
    refresh();
  }
  function done() {
    const a = task?.action;
    close();
    set({ filter: "all", page: 0 });
    say(
      a === "track"
        ? t(
            "Suivi configuré. Envoyez un test pour vérifier que le fournisseur transmet les statuts.",
            "Tracking set up. Send a test to check that the provider returns delivery updates.",
          )
        : a === "untrack"
          ? t(
              "Suivi désactivé. Les règles d’envoi restent identiques.",
              "Tracking disabled. Sending rules are unchanged.",
            )
          : a === "enroll" || a === "resend"
            ? t(
                "Code demandé. Suivez l’envoi dans le journal, puis saisissez le code reçu pour activer le canal.",
                "Code requested. Track it in the log, then enter the code to activate the channel.",
              )
            : a === "verify"
              ? t(
                  "Destinataire vérifié. Le canal est actif.",
                  "Recipient verified. Channel active.",
                )
              : a === "test" || a === "retry"
                ? t(
                    "Envoi programmé. Consultez le journal pour suivre la livraison.",
                    "Message scheduled. Track delivery in the log.",
                  )
                : t("Modification enregistrée.", "Changes saved."),
    );
  }
  const controls = {
    t,
    edit,
    disabled: !!view?.paused || (query.isFetching && query.isPending),
  };
  return (
    <div className="p-stack accessArea credentialsArea livePanel bankPanel noticePanel">
      <div className="title">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => go("reviews", { status: "cases" })}
        >
          <ArrowLeft />
          {t("Écarts et alertes", "Cases and alerts")}
        </Button>
        <IconButton
          variant="outline"
          loading={query.isFetching}
          label={t("Actualiser les envois", "Refresh messages")}
          onClick={() => {
            say("");
            refresh();
          }}
        >
          <RefreshCw />
        </IconButton>
      </div>
      <div className="title">
        <div className="accessInfo">
          <h2>{t("Alertes e-mail et SMS", "Email and SMS alerts")}</h2>
          <small>
            {account.merchant?.name} ·{" "}
            {t(
              "Choisissez les alertes à envoyer à chaque destinataire.",
              "Configure each recipient’s alerts.",
            )}
          </small>
        </div>
        {!!view?.issues && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => change("issues", 0)}
          >
            <TriangleAlert />
            {t("Envois à examiner", "Review deliveries")} · {view.issues}
          </Button>
        )}
      </div>
      {query.isPending && <Skeleton className="skeleton" />}
      {query.error && <Alert>{describe(query.error, t)}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      {view?.paused && (
        <Alert tone="warning">
          {t(
            "Marchand suspendu. Consultation uniquement.",
            "Suspended merchant. Read only.",
          )}
        </Alert>
      )}
      {view && (
        <>
          <Channels {...controls} channels={view.channels} />
          <Journal {...controls} {...{ view, go, change, filter, page }} />
        </>
      )}
      {task && view && !view.paused && (
        <NotificationDialog {...{ scope, t, task, done, close }} />
      )}
    </div>
  );
}

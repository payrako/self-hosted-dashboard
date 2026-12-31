import { ActivityLayout } from "./activity-layout";
import { usePermissions } from "./access/context";
import { deliveryStatuses, useActivity, useSignals } from "./signals";
import type { Go, Destination } from "./navigation";
import {
  Dialog,
  DetailPanel,
  RequestResponseViewer,
  TransactionStatus,
} from "@payrako/ui";
import { date, type Detail } from "./lib";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableCell,
  TableRow,
} from "@payrako/ui";
import {
  ArrowUpRight,
  RefreshCw,
  Webhook,
  Clock3,
  FileSearch,
  CircleAlert,
} from "lucide-react";
import { localized, request, type Result, type T } from "./lib";

type Journal = Result<"/v1/activity">;

export default function Activity({
  t,
  en,
  pick,
  go,
  initial,
}: {
  t: T;
  en: boolean;
  pick: (id: string) => void;
  go: Go;
  initial: Destination;
}) {
  const status = deliveryStatuses.find((s) => s === initial.status) ?? "";
  const [pending, confirm] = useState("");
  const [current, inspect] = useState<Journal["deliveries"][number]>();
  const detail = useQuery({
    queryKey: ["detail", current?.operation],
    queryFn: () => request<Detail>("operations/" + current!.operation),
    enabled: !!current,
  });

  const client = useQueryClient();
  const feed = useActivity(status);
  const summary = useSignals();
  const { operate } = usePermissions();
  const replay = useMutation({
    mutationFn: (id: string) => request("events/" + id + "/replay", {}),
    onSuccess: () => confirm(""),
    onSettled: () => client.invalidateQueries({ queryKey: ["activity"] }),
  });
  if (feed.isError || summary.isError)
    return (
      <Alert>
        {t(
          "Impossible de charger le journal d’activité.",
          "Couldn’t load the activity log.",
        )}{" "}
        <Button
          variant="secondary"
          onClick={() =>
            void client.invalidateQueries({ queryKey: ["activity"] })
          }
        >
          {t("Réessayer", "Retry")}
        </Button>
      </Alert>
    );
  if (!feed.data || !summary.data) return <Skeleton className="skeleton" />;
  const { deliveries, reviews } = feed.data;
  const m = summary.data;
  const stats = [
    [Clock3, t("Livraisons en attente", "Pending deliveries"), m.backlog],
    [Webhook, t("Livraisons en échec", "Failed deliveries"), m.dead],
    [CircleAlert, t("Résultats incertains", "Unknown outcomes"), m.uncertain],
    [FileSearch, t("Écarts enregistrés", "Review records"), m.reviews],
  ] as const;
  const time = (s: string) => date(s, en, true) + " UTC";
  const link = (id: string) => (
    <Button
      variant="ghost"
      className="link"
      size="sm"
      aria-label={t("Ouvrir ", "Open ") + id}
      onClick={() => pick(id)}
    >
      {id.slice(0, 8)} <ArrowUpRight size={14} />
    </Button>
  );
  return (
    <div className="activity">
      <ActivityLayout
        t={t}
        go={go}
        reviews={initial.page === "reviews"}
        stats={stats}
      >
        {initial.page !== "reviews" ? (
          <>
            <div className="title">
              <p>
                {t(
                  "Les 30 derniers événements, hors exemples.",
                  "The 30 most recent events, excluding sample data.",
                )}
              </p>
              <Select
                aria-label={t("Livraison", "Delivery")}
                value={status}
                onChange={(e) => {
                  go(
                    "activity",
                    e.target.value ? { status: e.target.value } : {},
                  );
                  replay.reset();
                }}
              >
                <option value="">
                  {t("Tous les statuts", "All statuses")}
                </option>
                {deliveryStatuses.map((s) => (
                  <option key={s} value={s}>
                    {localized(s, t)}
                  </option>
                ))}
              </Select>
            </div>
            {replay.isError && !pending && (
              <Alert>
                {t(
                  "Échec du renvoi. Vérifiez le statut du webhook avant de réessayer.",
                  "Couldn’t resend the webhook. Check its delivery status before trying again.",
                )}
              </Alert>
            )}
            {replay.isSuccess && (
              <Alert tone="success">
                {t(
                  "Renvoi demandé. Suivez sa progression dans le journal.",
                  "Resend requested. Check the activity log for updates.",
                )}
              </Alert>
            )}
            {!deliveries.length ? (
              <EmptyState
                title={t("Aucune livraison", "No deliveries")}
                description={t(
                  "Vous verrez ici le statut de chaque webhook envoyé.",
                  "Track each webhook here once it’s sent.",
                )}
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("Événement", "Event")}</TableHead>
                    <TableHead>{t("Opération", "Operation")}</TableHead>
                    <TableHead>{t("Livraison", "Delivery")}</TableHead>
                    <TableHead>{t("Tentatives", "Attempts")}</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {deliveries.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell>
                        <button
                          className="eventLink"
                          onClick={() => inspect(d)}
                        >
                          <code>{d.type}</code>
                        </button>
                        <small title={d.id}>{d.id.slice(0, 8)}</small>
                      </TableCell>
                      <TableCell>{link(d.operation)}</TableCell>
                      <TableCell>
                        <TransactionStatus
                          state={d.status}
                          label={localized(d.status, t)}
                        />{" "}
                        {d.status === "dead" && (
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={!operate || replay.isPending}
                            onClick={() => {
                              replay.reset();
                              confirm(d.id);
                            }}
                          >
                            <RefreshCw size={14} />
                            {t("Renvoyer", "Resend")}
                          </Button>
                        )}
                      </TableCell>
                      <TableCell>{d.tries}</TableCell>
                      <TableCell>{time(d.created)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </>
        ) : (
          <>
            <p>
              {t(
                "Les 30 derniers écarts entre vos opérations et les réponses des simulateurs.",
                "The 30 most recent differences between your operations and the simulators’ responses.",
              )}
            </p>
            {!reviews.length ? (
              <EmptyState
                title={t("Aucun écart enregistré", "No discrepancies recorded")}
                description={t(
                  "Ce contrôle ne déplace pas de fonds.",
                  "This check doesn’t move funds.",
                )}
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("Motif", "Reason")}</TableHead>
                    <TableHead>{t("Opération", "Operation")}</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reviews.map((r) => (
                    <TableRow key={r.operation + r.reason}>
                      <TableCell>{localized(r.reason, t)}</TableCell>
                      <TableCell>{link(r.operation)}</TableCell>
                      <TableCell>{time(r.created)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </>
        )}
      </ActivityLayout>
      {pending && (
        <Dialog
          title={t("Renvoyer ce webhook ?", "Resend this webhook?")}
          closeLabel={t("Fermer", "Close")}
          close={() => confirm("")}
          busy={replay.isPending}
        >
          <p>
            {t(
              "Le récepteur local recevra le même événement. Aucun nouveau paiement ne sera créé.",
              "This sends the same event to the local receiver. It won’t create another payment.",
            )}
          </p>
          <code>{pending}</code>
          {replay.isError && (
            <Alert>
              {t(
                "Vérifiez le statut de cette livraison.",
                "Check the delivery status.",
              )}
            </Alert>
          )}
          <Button
            loading={replay.isPending}
            onClick={() => replay.mutate(pending)}
          >
            {t("Renvoyer le webhook", "Resend webhook")}
          </Button>
        </Dialog>
      )}
      {current && (
        <DetailPanel
          title={current.type}
          close={() => inspect(undefined)}
          closeLabel={t("Fermer", "Close")}
        >
          <div className="p-stack">
            <TransactionStatus
              state={current.status}
              label={localized(current.status, t)}
            />
            <code>{current.id}</code>
            <p>
              {time(current.created)} · {t("Tentatives", "Attempts")}{" "}
              {current.tries}
            </p>
            {detail.isLoading ? (
              <Skeleton />
            ) : detail.isError ? (
              <Alert>
                {t(
                  "Impossible de charger cet événement.",
                  "Couldn’t load this event.",
                )}
              </Alert>
            ) : (
              <RequestResponseViewer
                request={
                  detail.data?.events.find((e) => e.payload.id === current.id)
                    ?.payload
                }
                requestLabel={t("Corps de la requête", "Request body")}
                responseLabel={t("Réponse HTTP", "HTTP response")}
                missing={t(
                  "Information indisponible.",
                  "Information unavailable.",
                )}
              />
            )}
            <Button
              onClick={() => {
                inspect(undefined);
                pick(current.operation);
              }}
            >
              {t("Ouvrir la transaction", "View transaction")}
            </Button>
          </div>
        </DetailPanel>
      )}
    </div>
  );
}

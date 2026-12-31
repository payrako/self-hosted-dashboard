import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  IconButton,
  PaymentLogo,
  Skeleton,
} from "@payrako/ui";
import {
  ArrowLeft,
  CalendarClock,
  Landmark,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Settings2,
  WalletCards,
} from "lucide-react";
import type { T } from "../../lib";
import type { Go } from "../../navigation";
import { useAccount } from "../../access/context";
import type { Scope } from "../../access/model";
import { stamp } from "../routing/model";
import { describe } from "../settlements/model";
import { Pages } from "../settlements/parts";
import { SourceDialog } from "./dialog";
import {
  cadence,
  drivers,
  history,
  labels,
  outcomes,
  problem,
  type Source,
  type Task,
  type View,
} from "./model";

type Controls = { t: T; edit: (task: Task) => void; paused: boolean };
function State({ s, t }: { s: Source; t: T }) {
  if (s.state === "paused")
    return <Badge tone="neutral">{t("En pause", "Paused")}</Badge>;
  if (s.state === "attention")
    return <Badge tone="warning">{t("À examiner", "Needs review")}</Badge>;
  if (s.busy) return <Badge tone="info">{t("En cours", "Running")}</Badge>;
  if (s.failures)
    return (
      <Badge tone="warning">{t("Nouvel essai prévu", "Retry scheduled")}</Badge>
    );
  if (!s.lastSuccess)
    return <Badge tone="neutral">{t("Programmée", "Scheduled")}</Badge>;
  return <Badge tone="success">{t("Active", "Active")}</Badge>;
}
function position(s: Source, t: T) {
  if (s.driver === "qonto" || s.driver === "stripe")
    return (
      t("Position UTC", "UTC position") +
      " · " +
      new Date(s.position * 1000).toISOString().slice(0, 16).replace("T", " ")
    );
  return (
    (s.driver === "adyen"
      ? t("Prochain lot", "Next batch")
      : t("Prochain fichier", "Next file")) +
    " · " +
    s.position
  );
}
function SourceRow({ s, t, edit, paused }: Controls & { s: Source }) {
  const stopped = s.state === "paused",
    action = stopped ? "resume" : "pause";
  return (
    <article className="sourceRecord" aria-label={s.label}>
      <div className="sourceLine">
        <div className="sourceName">
          {s.provider ? (
            <PaymentLogo name={s.provider} />
          ) : (
            <span className="sourceIcon">
              <Landmark size={19} />
            </span>
          )}
          <div className="accessInfo">
            <div className="row">
              <b>{s.label}</b>
              <State s={s} t={t} />
            </div>
            <small>
              {drivers(t)[s.driver]} · {s.store ?? s.host}
            </small>
          </div>
        </div>
        <div className="row">
          <Button
            size="sm"
            variant="outline"
            disabled={paused || s.busy || stopped}
            onClick={() => edit({ source: s, action: "run" })}
          >
            <RefreshCw />
            {labels(t).run}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={stopped && paused}
            onClick={() => edit({ source: s, action })}
          >
            {stopped ? <Play /> : <Pause />}
            {labels(t)[action]}
          </Button>
          <IconButton
            variant="ghost"
            label={t("Gérer la source", "Manage source") + " · " + s.label}
            onClick={() =>
              edit({
                source: s,
                action: paused ? "disconnect" : s.busy ? "rotate" : "schedule",
              })
            }
          >
            <Settings2 />
          </IconButton>
        </div>
      </div>
      <dl className="sourceTimes">
        <div>
          <dt>{t("Fréquence", "Frequency")}</dt>
          <dd>{cadence(s.minutes, t)}</dd>
        </div>
        <div>
          <dt>{t("Dernière lecture réussie", "Last successful read")}</dt>
          <dd>{s.lastSuccess ? stamp(s.lastSuccess, t) : "—"}</dd>
        </div>
        <div>
          <dt>{t("Prochaine lecture", "Next read")}</dt>
          <dd>{!paused && !s.busy && s.due ? stamp(s.due, t) : "—"}</dd>
        </div>
        <div>
          <dt>{t("Reprise", "Checkpoint")}</dt>
          <dd>{position(s, t)}</dd>
        </div>
      </dl>
      {s.error && <Alert tone="warning">{problem(s.error, t)}</Alert>}
    </article>
  );
}
function Start({ edit, t, paused }: Controls) {
  return (
    <div className="sourceChoices">
      <section>
        <span className="sourceIcon">
          <Landmark size={20} />
        </span>
        <div className="accessInfo">
          <b>{t("Crédits bancaires", "Bank credits")}</b>
          <small>
            {t(
              "Lisez les crédits Qonto ou reliez votre banque via une passerelle HTTPS.",
              "Read Qonto credits or connect your bank with an HTTPS gateway.",
            )}
          </small>
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={paused}
          onClick={() => edit({ driver: "qonto" })}
        >
          <Plus />
          {t("Connecter une banque", "Connect a bank")}
        </Button>
      </section>
      <section>
        <span className="sourceIcon">
          <WalletCards size={20} />
        </span>
        <div className="accessInfo">
          <b>{t("Versements PSP", "PSP payouts")}</b>
          <small>
            {t(
              "Collectez les lots Stripe ou Adyen, ou utilisez une passerelle pour Jèko.",
              "Collect Stripe or Adyen reports, or use a gateway for Jèko.",
            )}
          </small>
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={paused}
          onClick={() => edit({ driver: "stripe" })}
        >
          <Plus />
          {t("Connecter un PSP", "Connect a PSP")}
        </Button>
      </section>
    </div>
  );
}
function Journal({
  t,
  view,
  page,
  set,
}: {
  t: T;
  view: View;
  page: number;
  set: (p: number) => void;
}) {
  return (
    <Card className="sourceJournal">
      <div className="title">
        <h3>{t("Journal des synchronisations", "Sync history")}</h3>
        <small>{t("Du plus récent au plus ancien", "Newest first")}</small>
      </div>
      {view.runs.length === 0 && (
        <p className="sourceBlank">
          {t(
            "Chaque synchronisation s’affichera ici, même si aucune nouvelle écriture n’est trouvée.",
            "Every sync will appear here, even when there are no new entries.",
          )}
        </p>
      )}
      {view.runs.map((r) => (
        <div className="sourceRun" key={r.id}>
          <div className="accessInfo">
            <b>{r.label}</b>
            <small>{stamp(r.started, t)}</small>
          </div>
          <div>
            <Badge
              tone={
                r.outcome === "imported" || r.outcome === "unchanged"
                  ? "success"
                  : r.code || r.outcome === "expired"
                    ? "warning"
                    : "neutral"
              }
            >
              {outcomes(t)[r.outcome]}
            </Badge>
          </div>
          <small>
            {r.code
              ? problem(r.code, t)
              : r.outcome === "waiting"
                ? t(
                    "Prochain relevé ou détail de versement indisponible.",
                    "Next statement or payout details not yet available.",
                  )
                : r.outcome === "running"
                  ? "…"
                  : t("Ajouts", "Added") +
                    " · " +
                    r.added +
                    "   /   " +
                    t("Déjà connus", "Already known") +
                    " · " +
                    r.ignored}
          </small>
        </div>
      ))}
      <Pages {...{ t, page, more: view.more, go: set }} />
    </Card>
  );
}
export function Sources({ scope, t, go }: { t: T; go: Go; scope: Scope }) {
  const account = useAccount()!,
    client = useQueryClient();
  const [page, set] = useState(0),
    [task, edit] = useState<Task>();
  const query = useQuery({
    queryKey: ["live", "sources", scope, page],
    queryFn: () => history(scope, page),
    retry: false,
    gcTime: 0,
    refetchInterval: task ? false : 5000,
  });
  const view = query.isError ? undefined : query.data;
  const refresh = () =>
    void client.invalidateQueries({ queryKey: ["live", "sources", scope] });
  function done() {
    edit(undefined);
    set(0);
    refresh();
    void client.invalidateQueries({ queryKey: ["live", "settlements", scope] });
  }
  return (
    <div className="p-stack accessArea credentialsArea livePanel bankPanel sourcePanel">
      <div className="title">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => go("reviews", { status: "bank" })}
        >
          <ArrowLeft />
          {t("Versements bancaires", "Bank payouts")}
        </Button>
        <div className="row">
          <IconButton
            variant="outline"
            label={t("Actualiser les sources", "Refresh sources")}
            loading={query.isFetching}
            onClick={refresh}
          >
            <RefreshCw />
          </IconButton>
          <Button
            size="sm"
            disabled={!view || view.paused || view.sources.length >= 20}
            onClick={() => edit({ driver: "qonto" })}
          >
            <Plus />
            {t("Ajouter une source", "Add source")}
          </Button>
        </div>
      </div>
      <div className="accessInfo">
        <h2>{t("Synchronisation des relevés", "Statement sync")}</h2>
        <small>
          {account.merchant?.name} ·{" "}
          {t(
            "Les nouvelles écritures alimentent automatiquement le rapprochement bancaire.",
            "New entries are automatically included in bank reconciliation.",
          )}
        </small>
      </div>
      {query.isPending && <Skeleton className="skeleton" />}
      {query.error && <Alert>{describe(query.error, t)}</Alert>}
      {view && (
        <>
          {view.paused && (
            <Alert tone="warning">
              {t(
                "Marchand suspendu. La synchronisation est en pause.",
                "Merchant suspended. Syncing is paused.",
              )}
            </Alert>
          )}
          <Card className="sourceCatalog">
            <div className="title">
              <h3>
                {t("Sources", "Sources")} · {view.sources.length}/20
              </h3>
              <small className="row">
                <CalendarClock size={15} />
                {t("Lecture seule", "Read only")}
              </small>
            </div>
            {view.sources.length ? (
              view.sources.map((s) => (
                <SourceRow
                  key={s.id}
                  {...{ s, t, edit, paused: view.paused }}
                />
              ))
            ) : (
              <Start {...{ t, edit, paused: view.paused }} />
            )}
          </Card>
          <Journal {...{ t, view, page, set }} />
          {task && (
            <SourceDialog
              {...{
                scope,
                t,
                task,
                done,
                accounts: view.accounts,
                paused: view.paused,
              }}
              close={() => edit(undefined)}
              vault={() => go("developers", { status: "vault" })}
            />
          )}
        </>
      )}
    </div>
  );
}

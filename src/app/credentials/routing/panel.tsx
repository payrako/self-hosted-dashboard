import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  IconButton,
  ProcessorIdentity,
  PaymentLogo,
  Skeleton,
} from "@payrako/ui";
import {
  ArrowRight,
  ArrowUpRight,
  History,
  Workflow,
  RefreshCw,
  Plus,
  LockKeyhole,
  Activity,
} from "lucide-react";
import { useAccount } from "../../access/context";
import type { Scope } from "../../access/model";
import type { T } from "../../lib";
import type { Go } from "../../navigation";
import { processorName } from "../../processors";
import { formatHosted, liveTab, providers } from "../live/model";
import {
  load,
  errorText,
  stamp,
  strategies,
  type Policy,
  type Run,
  type View,
} from "./model";
import { Editor } from "./editor";
import { Approval, Preview, RoutePlan, type Task } from "./review";

type Navigation = { t: T; go: Go };
export function RoutingEntry({ t, go }: Navigation) {
  return (
    <div className="routeEntry">
      <Button
        size="sm"
        variant="outline"
        onClick={() => go("routing", { status: "live" })}
      >
        <Workflow />
        {t("Routage réel", "Live routing")}
        <ArrowRight />
      </Button>
    </div>
  );
}
function HistoryCard({
  t,
  view,
  restore,
}: {
  t: T;
  view: View;
  restore: (policy: Policy) => void;
}) {
  const labels = strategies(t);
  return (
    <Card className="p-stack">
      <h2>
        <History />
        {t("Versions publiées", "Published versions")}
      </h2>
      {!view.revisions.length && (
        <p>
          {t(
            "La première publication enregistrera la version 1.",
            "Publish your first policy to save version 1.",
          )}
        </p>
      )}
      {view.revisions.map(({ version, policy, createdAt }) => (
        <div key={version} className="title routeRevision">
          <div className="accessInfo">
            <b>
              v{version} ·{" "}
              {policy.enabled ? labels[policy.strategy] : t("Désactivé", "Off")}
            </b>
            <small>{stamp(createdAt, t)}</small>
          </div>
          {version === view.version ? (
            <Badge>{t("Actuelle", "Current")}</Badge>
          ) : (
            <Button size="sm" variant="outline" onClick={() => restore(policy)}>
              {t("Reprendre", "Restore")} v{version}
            </Button>
          )}
        </div>
      ))}
    </Card>
  );
}
type Connect = (provider: string) => void;
function Trace({ t, run, connect }: { t: T; run: Run; connect: Connect }) {
  const labels = {
    confirmed:
      run.provider === "adyen"
        ? t("Autorisé", "Authorised")
        : t("Confirmé", "Confirmed"),
    pending: t("En attente", "Pending"),
    unknown: t("À vérifier", "Needs review"),
    rejected: t("Rejeté", "Rejected"),
    declined: t("Refusé ou expiré", "Declined or expired"),
    checking: t("En vérification", "Checking"),
    dispatched: t("Envoyé", "Submitted"),
    unavailable: t("Aucun envoi", "No submission"),
    stopped: t("Interrompu", "Stopped"),
  };
  const checks = {
    unavailable: t("Indisponible", "Unavailable"),
    throttled: t("Limite atteinte", "Rate limited"),
    ready: t("Disponible", "Ready"),
    disabled: t("Compte désactivé", "Account disabled"),
    credentials: t("Accès refusé", "Access denied"),
    mismatch: t("Compte inattendu", "Unexpected account"),
  };
  const switched =
    run.provider && run.provider !== run.decision.candidates[0]?.provider;
  return (
    <article className="routeTrace">
      <div className="title">
        <div className="accessInfo">
          <b>{run.order.orderId}</b>
          <small>
            {stamp(run.createdAt, t)} · v{run.version}
          </small>
        </div>
        <b>{formatHosted(run.order.amount, run.order.currency, t)}</b>
        <div className="row">
          {switched && <small>{t("Bascule vers", "Failover to")}</small>}
          {run.provider && <ProcessorIdentity name={run.provider} />}
          <Badge
            tone={
              run.status === "confirmed"
                ? "success"
                : run.state === "unavailable" || run.status === "rejected"
                  ? "danger"
                  : "warning"
            }
          >
            {labels[run.status ?? run.state]}
          </Badge>
        </div>
      </div>
      <div className="title">
        <div className="row routeSteps">
          {run.probes.map((p) => (
            <span key={p.provider}>
              <PaymentLogo name={p.provider} />
              {processorName(p.provider)} · {checks[p.code]} · {p.latencyMs} ms
            </span>
          ))}
        </div>
        {run.provider && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => connect(run.provider!)}
          >
            {t("Voir chez ", "View in ") + processorName(run.provider)}
            <ArrowUpRight />
          </Button>
        )}
      </div>
      {run.state === "unavailable" && (
        <p>
          {t(
            "Aucun lien demandé. Contrôlez les comptes avant de reprendre cette commande.",
            "No link requested. Check your accounts before trying this order again.",
          )}
        </p>
      )}
      {run.status === "unknown" && (
        <Alert tone="warning">
          {t(
            "Demande envoyée, résultat non confirmé. Vérifiez le paiement chez le PSP d’origine avant toute nouvelle demande.",
            "Request sent, outcome unconfirmed. Check the payment with the original provider before sending another request.",
          )}
        </Alert>
      )}
      <details className="pastKeys">
        <summary>{t("Détail de la décision", "Decision details")}</summary>
        <RoutePlan t={t} decision={run.decision} accounts />
        <code>{run.id}</code>
      </details>
    </article>
  );
}

export function SmartRouting({ t, go, scope }: Navigation & { scope: Scope }) {
  const account = useAccount()!;
  const client = useQueryClient();
  const [draft, setDraft] = useState<{ version: number; policy: Policy }>();
  const [task, show] = useState<Task>();
  const [last, setLast] = useState<string>();
  const [notice, say] = useState("");
  const query = useQuery({
    queryKey: ["live", "routing", scope],
    queryFn: () => load(scope),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: (q) =>
      q.state.data?.runs.some(
        (r) =>
          r.state === "checking" ||
          r.status === "pending" ||
          r.status === "unknown",
      )
        ? 10000
        : q.state.data?.rails.some((r) => r.cooldownUntil)
          ? 15000
          : false,
  });
  const view = query.data;
  const current = view?.runs.find((run) => run.id === last);
  const policy = draft?.policy ?? view?.policy;
  const stale = !!draft && draft.version !== view?.version;
  const dirty =
    !!draft &&
    (stale || JSON.stringify(draft.policy) !== JSON.stringify(view?.policy));
  function connect(id: string) {
    const provider = providers.find((p) => p === id);
    if (provider) go("developers", { status: liveTab(provider) });
  }
  function change(policy: Policy) {
    setLast(undefined);
    if (view) setDraft({ policy, version: draft?.version ?? view.version });
    say("");
  }
  function done(ticket?: string) {
    setLast(ticket);
    if (task?.action === "publish") {
      setDraft(undefined);
      say(t("Nouvelle version publiée.", "New version published."));
    }
    show(undefined);
    void query.refetch();
    void client.invalidateQueries({ queryKey: ["credentials", scope] });
  }
  return (
    <div className="p-stack accessArea credentialsArea livePanel routingPanel">
      <div className="title">
        <div className="row">
          <Button
            size="sm"
            variant="outline"
            onClick={() => go("developers", { status: "vault" })}
          >
            <LockKeyhole />
            {t("Coffre PSP", "PSP vault")}
          </Button>
          <IconButton
            variant="outline"
            label={t("Actualiser le routage", "Refresh routing")}
            loading={query.isFetching}
            onClick={() => void query.refetch()}
          >
            <RefreshCw />
          </IconButton>
        </div>
      </div>
      <div className="title">
        <div className="accessInfo">
          <div className="row">
            <h2>{t("Routage réel", "Live routing")}</h2>
            {view && (
              <Badge tone={view.policy.enabled ? "success" : "neutral"}>
                {view.policy.enabled
                  ? t("Actif", "Active")
                  : t("Inactif", "Inactive")}{" "}
                · v{view.version}
              </Badge>
            )}
            {dirty && <Badge tone="warning">{t("Brouillon", "Draft")}</Badge>}
          </div>
          <small>
            {account.merchant?.name} · {t("Liens de paiement", "Payment links")}{" "}
            · EUR / USD
          </small>
        </div>
        {view && !account.collectionsPending && (
          <Button
            disabled={
              query.isError ||
              query.isFetching ||
              view.paused ||
              !view.policy.enabled ||
              dirty
            }
            onClick={() => {
              say("");
              show({
                action: "prepare",
                version: view.version,
                policy: view.policy,
              });
            }}
          >
            <Plus />
            {t("Créer un lien", "Create link")}
          </Button>
        )}
      </div>
      {query.isPending && <Skeleton className="skeleton" />}
      {query.error && <Alert>{errorText(query.error, t)}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      {stale && (
        <Alert tone="warning">
          {t(
            "La version publiée a changé. Annulez vos modifications pour recharger la règle.",
            "The current version changed. Discard edits to reload the policy.",
          )}
        </Alert>
      )}
      {view && policy && !query.isError && (
        <>
          {current && (
            <Card className="p-stack routeLog">
              <h2>
                <Activity />
                {t("Dernière demande", "Latest request")}
              </h2>
              <Trace t={t} run={current} connect={connect} />
            </Card>
          )}
          <div className="cards routingLayout">
            <Editor
              {...{ view, policy, change, t, dirty, stale, connect }}
              reset={() => {
                setDraft(undefined);
                say("");
              }}
              publish={() => {
                say("");
                show({ action: "publish", policy, version: view.version });
              }}
            />
            <aside className="p-stack">
              <Preview
                revision={JSON.stringify([policy, view.rails])}
                {...{ scope, t, policy }}
              />
              <HistoryCard
                {...{ view, t }}
                restore={(p) => {
                  change(p);
                  say(
                    t(
                      "Version chargée en brouillon. Vérifiez la règle avant de la publier.",
                      "Version loaded as a draft. Review the rule before publishing.",
                    ),
                  );
                }}
              />
              <Card className="p-stack routeDirect">
                <div className="title">
                  <ProcessorIdentity name="jeko" />
                  <Badge dot={false}>XOF</Badge>
                </div>
                <p>
                  {t(
                    "Les paiements mobiles directs suivent leur propre parcours.",
                    "Direct mobile payments use a separate flow.",
                  )}
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => connect("jeko")}
                >
                  {t("Ouvrir Jèko", "Open Jèko")}
                  <ArrowUpRight />
                </Button>
              </Card>
            </aside>
          </div>
          {(!current || view.runs.length > 1) && (
            <Card className="p-stack routeLog">
              <div className="title">
                <h2>
                  <Activity />
                  {t("Journal de routage", "Routing log")}
                </h2>
                <Badge dot={false}>
                  {view.runs.length - Number(!!current)}
                </Badge>
              </div>
              {!view.runs.length && (
                <p>
                  {t(
                    "Vous verrez ici les 25 dernières décisions de routage et les contrôles de disponibilité.",
                    "The last 25 routing decisions and availability checks will appear here.",
                  )}
                </p>
              )}
              {view.runs
                .filter((r) => r !== current)
                .map((run) => (
                  <Trace key={run.id} {...{ run, t, connect }} />
                ))}
            </Card>
          )}
        </>
      )}
      {task && (
        <Approval {...{ scope, t, task, done }} close={() => show(undefined)} />
      )}
    </div>
  );
}

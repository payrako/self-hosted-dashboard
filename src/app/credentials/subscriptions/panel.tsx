import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  CopyButton,
  Input,
  PaymentLogo,
  Select,
  Skeleton,
} from "@payrako/ui";
import {
  CalendarDays,
  CalendarClock,
  ChevronRight,
  Link2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import type { Go } from "../../navigation";
import type { Scope } from "../../access/model";
import type { T } from "../../lib";
import { processorName } from "../../processors";
import { Pages } from "../pages";
import { SubscriptionDialog } from "./dialog";
import {
  detail,
  ended,
  instant,
  labels,
  list,
  money,
  periods,
  reason,
  type Filter,
  type Row,
  type Task,
} from "./model";
import "./style.css";

function Status({ s, t }: { s: Row["status"]; t: T }) {
  return (
    <Badge
      tone={
        s === "active"
          ? "success"
          : s === "past_due"
            ? "danger"
            : ["review", "due"].includes(s)
              ? "warning"
              : ["processing", "pending"].includes(s)
                ? "info"
                : "neutral"
      }
    >
      {labels(t)[s]}
    </Badge>
  );
}
function Identifier({ id, t }: { id: string; t: T }) {
  return (
    <div className="subLine">
      <code>{id}</code>
      <CopyButton
        value={id}
        label={t("Copier l’identifiant", "Copy ID")}
        copied={t("Copié", "Copied")}
        failed={t("Copie impossible", "Copy failed")}
      />
    </div>
  );
}
function RecordView({
  row,
  t,
  scope,
  enabled,
  mfa,
  open,
  watch,
}: {
  row: Row;
  t: T;
  scope: Scope;
  enabled: boolean;
  mfa: boolean;
  open: (task: Task) => void;
  watch: boolean;
}) {
  const q = useQuery({
    queryKey: ["subscriptions", scope, "detail", row.id, row.revision],
    queryFn: () => detail(scope, row.id),
    retry: false,
    gcTime: 0,
    refetchInterval:
      watch && ["processing", "review"].includes(row.status) ? 12000 : false,
  });
  const s = q.data;
  if (q.isError) return <Alert>{reason(q.error.message, t)}</Alert>;
  if (!s) return <Skeleton className="skeleton" />;
  const interactive = mfa && !ended(s);
  const statuses = {
    pending: t("En cours", "Pending"),
    confirmed: t("Confirmé", "Confirmed"),
    declined: t("Refusé", "Declined"),
    rejected: t("Rejeté", "Rejected"),
    unknown: t("À vérifier", "Unverified"),
  };
  const kinds = {
    approval: t("Paiement manuel", "Manual payment"),
    enrollment: t("Autorisation", "Enrollment"),
    renewal: t("Renouvellement", "Renewal"),
  };
  return (
    <Card className="subDetail">
      <div className="subBar">
        <div className="subLine">
          <PaymentLogo name={s.provider} />
          <strong>{processorName(s.provider)}</strong>
        </div>
        <Status s={s.status} t={t} />
      </div>
      <div>
        <h3>{s.reference}</h3>
        <Identifier id={s.id} t={t} />
      </div>
      <div className="subSummary">
        <div className="subPrice">
          <b>{money(s, t)}</b> /{" "}
          {s.cycles === 1
            ? t("unique", "once")
            : periods(t)[s.cadence].toLowerCase()}
        </div>
        <div className="subBar">
          <span>{t("Échéances validées", "Verified payments")}</span>
          <b>
            {s.paid} / {s.cycles ?? "∞"}
          </b>
        </div>
        {s.cycles && (
          <progress
            aria-label={t("Échéances validées", "Verified payments")}
            value={s.paid}
            max={s.cycles}
          />
        )}
        <div className="subLine">
          <CalendarDays />
          {s.status === "pending"
            ? t("Lien valable jusqu’au ", "Link valid until ") +
              instant(s.expiresAt, t)
            : s.nextDue
              ? (s.status === "due"
                  ? t("Échéance du ", "Due ")
                  : t("Prochaine échéance le ", "Next due ")) +
                instant(s.nextDue, t)
              : t("Aucune échéance programmée", "No payment scheduled")}
        </div>
      </div>
      <small>
        {s.cycles === 1
          ? t(
              "Paiement unique, sans renouvellement.",
              "One payment, no renewal.",
            )
          : s.automatic
            ? t(
                "Renouvellement automatique après autorisation du payeur.",
                "Automatic renewal after payer authorization.",
              )
            : t(
                "Validation du payeur à chaque échéance via ",
                "Payer approval for every payment via ",
              ) + processorName(s.method)}
      </small>
      {s.provider === "adyen" && (
        <small>
          {t(
            "La confirmation d’Adyen indique que le paiement est autorisé. Vérifiez le versement séparément.",
            "Adyen’s confirmation means the payment is authorized. Check the payout separately.",
          )}
        </small>
      )}
      {s.reason && <Alert tone="warning">{reason(s.reason, t)}</Alert>}
      {interactive && (
        <div className="subLine">
          <Button
            size="sm"
            variant="outline"
            onClick={() => open({ kind: "link", row: s })}
          >
            <Link2 />
            {t("Lien privé", "Private link")}
          </Button>
          {s.anchor && ["active", "due"].includes(s.status) && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => open({ kind: "pause", row: s })}
            >
              <Pause />
              {t("Mettre en pause", "Pause")}
            </Button>
          )}
          {s.status === "paused" && (
            <Button
              size="sm"
              disabled={!enabled}
              onClick={() => open({ kind: "resume", row: s })}
            >
              <Play />
              {t("Reprendre", "Resume")}
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => open({ kind: "cancel", row: s })}
          >
            {t("Résilier", "Cancel subscription")}
          </Button>
        </div>
      )}
      {s.payments.length > 0 && (
        <section>
          <h3>{t("Paiements", "Payments")}</h3>
          <ol>
            {s.payments.map((p) => (
              <li key={p.id}>
                <div className="subBar">
                  <b>{kinds[p.kind]}</b>
                  <span>{statuses[p.status]}</span>
                </div>
                <small>{instant(p.dueAt, t)}</small>
                {p.approvedAt && (
                  <small>
                    {t("Accord du payeur le ", "Payer consent on ") +
                      instant(p.approvedAt, t)}
                  </small>
                )}
                <Identifier t={t} id={p.id} />
              </li>
            ))}
          </ol>
        </section>
      )}
      <section>
        <h3>{t("Historique", "History")}</h3>
        <ol>
          {s.history.map((h) => (
            <li key={h.revision}>
              <div className="subBar">
                <span>
                  {h.source === "payer_cancel"
                    ? t("Résilié par le payeur", "Cancelled by payer")
                    : labels(t)[h.status]}
                </span>
                <small>{instant(h.at, t)}</small>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </Card>
  );
}
export function SubscriptionCenter({
  initial,
  scope,
  t,
  go,
}: {
  scope: Scope;
  t: T;
  go: Go;
  initial?: string;
}) {
  const client = useQueryClient();
  const [filters, filter] = useState<Filter>(
      initial ? { reference: initial } : {},
    ),
    [stack, move] = useState<string[]>([]),
    [chosen, select] = useState(""),
    [task, open] = useState<Task>(),
    [message, say] = useState("");
  const file = useRef<HTMLElement>(null);
  const after = stack.at(-1);
  const q = useQuery({
    queryKey: ["subscriptions", scope, "list", filters, after],
    queryFn: () => list(scope, filters, after),
    retry: false,
    gcTime: 0,
    refetchInterval: task ? false : 30000,
  });
  const panel = q.data,
    rows = panel?.data ?? [],
    row = rows.find((s) => s.id === chosen) ?? rows[0];
  const enabled = !!panel && panel.available && panel.enabled && !panel.paused;
  function refresh() {
    void client.invalidateQueries({ queryKey: ["subscriptions", scope] });
  }
  function narrow(next: Filter) {
    filter(next);
    select("");
    move([]);
    say("");
  }
  function close(result?: string, id?: string) {
    if (id && task?.kind === "create") {
      narrow({});
      select(id);
    }
    open(undefined);
    say(result ?? "");
    refresh();
    if (result)
      void client.invalidateQueries({ queryKey: ["credentials", scope] });
  }
  const filtered = filters.status || filters.reference;
  return (
    <div className="subCenter p-stack">
      <div className="subBar">
        <div className="subLine">
          <h2>{t("Abonnements réels", "Live subscriptions")}</h2>
          <Badge tone={enabled ? "success" : "neutral"}>
            {enabled ? t("Activés", "Enabled") : t("Désactivés", "Disabled")}
          </Badge>
        </div>
        <div className="subLine">
          <Button
            size="sm"
            variant="outline"
            aria-label={t(
              "Actualiser les abonnements",
              "Refresh subscriptions",
            )}
            disabled={q.isFetching}
            onClick={refresh}
          >
            <RefreshCw />
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!panel?.mfa || (!panel.available && !panel.enabled)}
            onClick={() => panel && open({ kind: "settings", panel })}
          >
            <SlidersHorizontal />
            {t("Réglages", "Settings")}
          </Button>
          <Button
            size="sm"
            disabled={!enabled || !panel?.mfa || !panel.providers.length}
            onClick={() => panel && open({ kind: "create", panel })}
          >
            <Plus />
            {t("Nouvel abonnement", "New subscription")}
          </Button>
        </div>
      </div>
      {q.isError && <Alert>{reason(q.error.message, t)}</Alert>}
      {message && <Alert tone="success">{message}</Alert>}
      {panel && !panel.available ? (
        <Alert tone="info">
          {t(
            "L’opérateur doit autoriser ce marchand pour les abonnements réels.",
            "The operator must authorize this merchant for live subscriptions.",
          )}
        </Alert>
      ) : panel?.paused ? (
        <Alert>
          {t(
            "Les encaissements réels sont suspendus.",
            "Live collections are paused.",
          )}
        </Alert>
      ) : panel && !panel.mfa ? (
        <div>
          <Button
            variant="outline"
            onClick={() => go("settings", { section: "security" })}
          >
            {t(
              "Activer la double authentification",
              "Enable two-factor authentication",
            )}
          </Button>
        </div>
      ) : panel && !panel.providers.length ? (
        <div>
          <Button
            variant="outline"
            onClick={() => go("developers", { status: "vault" })}
          >
            {t(
              "Configurer un PSP et son webhook",
              "Configure a PSP and webhook",
            )}
          </Button>
        </div>
      ) : null}
      {q.isLoading ? (
        <Skeleton className="skeleton" />
      ) : (
        panel && (
          <div className="subGrid" data-empty={!row}>
            <Card className="subList">
              <form
                className="subTools"
                key={filters.reference ?? ""}
                onSubmit={(e) => {
                  e.preventDefault();
                  narrow({
                    ...filters,
                    reference:
                      String(
                        new FormData(e.currentTarget).get("reference"),
                      ).trim() || undefined,
                  });
                }}
              >
                <Input
                  type="search"
                  name="reference"
                  aria-label={t("Référence exacte", "Exact reference")}
                  placeholder={t("Référence exacte", "Exact reference")}
                  defaultValue={filters.reference}
                  maxLength={64}
                  minLength={3}
                />
                <Button
                  size="sm"
                  variant="outline"
                  type="submit"
                  aria-label={t("Rechercher", "Search")}
                >
                  <Search />
                </Button>
                <Select
                  aria-label={t("Filtrer par statut", "Filter by status")}
                  value={filters.status ?? ""}
                  onChange={(e) =>
                    narrow({
                      ...filters,
                      status: (e.target.value || undefined) as Filter["status"],
                    })
                  }
                >
                  <option value="">
                    {t("Tous les statuts", "All statuses")}
                  </option>
                  {Object.entries(labels(t)).map(([k, v]) => (
                    <option value={k} key={k}>
                      {v}
                    </option>
                  ))}
                </Select>
                {filtered && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => narrow({})}
                  >
                    {t("Effacer", "Reset")}
                  </Button>
                )}
              </form>
              {!row ? (
                <div className="subEmpty">
                  <span>
                    <CalendarClock />
                  </span>
                  <h3>
                    {filtered
                      ? t("Aucun résultat", "No results")
                      : t("Aucun abonnement", "No subscriptions yet")}
                  </h3>
                  <p>
                    {filtered
                      ? t(
                          "Essayez une autre référence ou modifiez les filtres.",
                          "Try another reference or change the filters.",
                        )
                      : !enabled
                        ? t(
                            "Activez les abonnements dans les réglages pour créer votre premier lien.",
                            "Enable subscriptions in settings to create your first link.",
                          )
                        : t(
                            "Créez un lien privé avec un montant fixe et une fréquence. Le premier paiement démarre après accord du payeur.",
                            "Create a private link with a fixed amount and frequency. The payer approves the first payment.",
                          )}
                  </p>
                </div>
              ) : (
                rows.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="subRow"
                    aria-pressed={s.id === row.id}
                    onClick={() => {
                      select(s.id);
                      if (
                        file.current &&
                        file.current.getBoundingClientRect().top >=
                          window.innerHeight
                      ) {
                        file.current.focus({ preventScroll: true });
                        file.current.scrollIntoView({ block: "start" });
                      }
                    }}
                  >
                    <PaymentLogo name={s.provider} />
                    <span>
                      <b>{s.reference}</b>
                      <small>
                        {processorName(s.provider)} ·{" "}
                        {s.cycles === 1
                          ? t("Paiement unique", "One-time payment")
                          : periods(t)[s.cadence]}
                      </small>
                    </span>
                    <span>
                      <strong>{money(s, t)}</strong>
                      <small>
                        {s.nextDue
                          ? instant(s.nextDue, t)
                          : s.paid +
                            t(s.paid > 1 ? " validés" : " validé", " verified")}
                      </small>
                    </span>
                    <Status s={s.status} t={t} />
                    <ChevronRight />
                  </button>
                ))
              )}
              <Pages
                t={t}
                stack={stack}
                next={panel.nextCursor}
                move={(s) => {
                  move(s);
                  select("");
                }}
              />
            </Card>
            {row && (
              <section
                ref={file}
                aria-label={t(
                  "Abonnement sélectionné",
                  "Selected subscription",
                )}
                tabIndex={-1}
                style={{ minWidth: 0, scrollMarginTop: 80 }}
              >
                <RecordView
                  {...{ row, scope, t, enabled, open }}
                  mfa={panel.mfa}
                  watch={!task}
                />
              </section>
            )}
          </div>
        )
      )}
      {task && <SubscriptionDialog {...{ task, scope, t, close }} />}
    </div>
  );
}

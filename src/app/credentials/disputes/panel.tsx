import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  PaymentLogo,
  Select,
  Skeleton,
} from "@payrako/ui";
import {
  ShieldCheck,
  SlidersHorizontal,
  Scale,
  Clock3,
  Inbox,
  ScanSearch,
  Search,
  ChevronRight,
} from "lucide-react";
import type { Go } from "../../navigation";
import type { Scope } from "../../access/model";
import type { T } from "../../lib";
import { processorName } from "../../processors";
import { Pages } from "../pages";
import {
  actionNeeded,
  labels,
  instant,
  money,
  search,
  reason,
  type Filter,
  type Task,
} from "./model";
import { CaseFile, Status } from "./case";
import { DisputeDialog } from "./dialog";
import "./style.css";

export function DisputeCenter({
  scope,
  t,
  go,
}: {
  scope: Scope;
  t: T;
  go: Go;
}) {
  const client = useQueryClient(),
    [filters, filter] = useState<Filter>({}),
    [stack, move] = useState<string[]>([]),
    [chosen, select] = useState(""),
    [task, open] = useState<Task>(),
    [notice, say] = useState(""),
    focus = useRef<HTMLDivElement>(null);
  const after = stack.at(-1);
  const q = useQuery({
    queryKey: ["disputes", scope, "queue", filters, after],
    queryFn: () => search(scope, filters, after),
    retry: false,
    gcTime: 0,
    refetchInterval: task ? false : 20000,
  });
  const view = q.data;
  const row = view?.data.find((d) => d.id === chosen) ?? view?.data[0];
  const active = !!view && view.enabled && view.available && !view.paused;
  function close(result?: string) {
    open(undefined);
    say(result ?? "");
    void client.invalidateQueries({ queryKey: ["disputes", scope] });
    if (result) {
      void client.invalidateQueries({ queryKey: ["credentials", scope] });
      void client.invalidateQueries({ queryKey: ["refunds", scope] });
    }
  }
  function narrow(next: Filter) {
    move([]);
    select("");
    filter(next);
    say("");
  }
  const filtered = filters.query || filters.status || filters.provider;
  const stats = [
    [Inbox, t("À traiter", "Needs response"), view?.open],
    [
      Clock3,
      t("À échéance ou sous 48 h", "Overdue or due in 48h"),
      view?.urgent,
    ],
    [Scale, t("En vérification", "In review"), view?.checking],
    [ScanSearch, t("À rapprocher", "Unmatched"), view?.unmatched],
  ] as const;
  return (
    <div className="dpCenter p-stack">
      <div className="dpPair">
        <div className="dpInline">
          <h2>
            {t("Litiges et rétrofacturations", "Disputes and chargebacks")}
          </h2>
          <Badge tone={active ? "success" : "neutral"}>
            {active
              ? t("Réponses actives", "Responses on")
              : t("Lecture seule", "Read only")}
          </Badge>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={
            !view?.mfa || q.isFetching || (!view.enabled && !view.available)
          }
          onClick={() => view && open({ kind: "settings", view })}
        >
          <SlidersHorizontal />
          {t("Réglages", "Settings")}
        </Button>
      </div>
      {view && !view.available && (
        <Alert tone="info">
          {t(
            "L’opérateur doit autoriser ce marchand avant l’envoi d’une réponse réelle.",
            "The operator must approve this merchant before live responses can be sent.",
          )}
        </Alert>
      )}
      {view?.paused && (
        <Alert>
          {t(
            "Les opérations réelles sont suspendues.",
            "Live operations are paused.",
          )}
        </Alert>
      )}
      {view && !view.mfa && (
        <Button
          variant="outline"
          onClick={() => go("settings", { section: "security" })}
        >
          <ShieldCheck />
          {t(
            "Activer la double authentification",
            "Enable two-factor authentication",
          )}
        </Button>
      )}
      {notice && (
        <div role="status">
          <Alert tone="info">{notice}</Alert>
        </div>
      )}
      <Card className="dpStats">
        {stats.map(([Icon, text, count]) => (
          <div key={text}>
            <span>
              <Icon />
              {text}
            </span>
            <b>{count ?? "–"}</b>
          </div>
        ))}
      </Card>
      {view && view.unmatched > 0 && (
        <Alert>
          {t(
            "Des notifications restent à rattacher à un paiement. Vérifiez les dossiers et les délais dans les consoles PSP.",
            "Some notifications are waiting for a payment match. Check cases and deadlines in your processor dashboards.",
          )}
        </Alert>
      )}
      <div className="dpLayout">
        <Card className="dpList p-stack">
          <div className="dpPair">
            <h3>{t("Dossiers", "Cases")}</h3>
            {filtered && (
              <Button size="sm" variant="outline" onClick={() => narrow({})}>
                {t("Effacer les filtres", "Clear filters")}
              </Button>
            )}
          </div>
          <form
            className="dpFields"
            key={filters.query}
            onSubmit={(e) => {
              e.preventDefault();
              narrow({
                ...filters,
                query: String(new FormData(e.currentTarget).get("term")).trim(),
              });
            }}
          >
            <div className="dpFind">
              <Input
                name="term"
                maxLength={64}
                defaultValue={filters.query}
                placeholder={t(
                  "Commande, paiement ou litige",
                  "Order, payment or dispute",
                )}
                aria-label={t("Rechercher un dossier", "Search cases")}
              />
              <Button
                type="submit"
                variant="outline"
                aria-label={t("Rechercher", "Search")}
              >
                <Search />
              </Button>
            </div>
            <Select
              aria-label={t("Prestataire", "Processor")}
              value={filters.provider ?? ""}
              onChange={(e) =>
                narrow({
                  ...filters,
                  provider: (e.target.value || undefined) as Filter["provider"],
                })
              }
            >
              <option value="">{t("Tous les PSP", "All processors")}</option>
              <option value="stripe">Stripe</option>
              <option value="adyen">Adyen</option>
            </Select>
            <Select
              aria-label={t("État du litige", "Dispute status")}
              value={filters.status ?? ""}
              onChange={(e) =>
                narrow({
                  ...filters,
                  status: (e.target.value || undefined) as Filter["status"],
                })
              }
            >
              <option value="">{t("Tous les états", "All statuses")}</option>
              {Object.entries(labels(t)).map(([key, text]) => (
                <option key={key} value={key}>
                  {text}
                </option>
              ))}
            </Select>
          </form>
          {q.isError ? (
            <Alert>
              {reason(q.error, t)}{" "}
              <Button size="sm" onClick={() => void q.refetch()}>
                {t("Réessayer", "Retry")}
              </Button>
            </Alert>
          ) : !view ? (
            <Skeleton className="skeleton" />
          ) : !row ? (
            <div className="dpEmpty">
              <Scale />
              <b>
                {filtered
                  ? t("Aucun résultat", "No matches")
                  : t("Aucun litige pour le moment", "No disputes yet")}
              </b>
              <p>
                {filtered
                  ? t(
                      "Essayez un autre statut ou élargissez la recherche.",
                      "Try another status or broaden your search.",
                    )
                  : t(
                      "Les litiges Stripe et Adyen s’afficheront ici après vérification.",
                      "Stripe and Adyen disputes appear here after verification.",
                    )}
              </p>
            </div>
          ) : (
            <div className="dpRows">
              {view.data.map((r) => (
                <button
                  type="button"
                  key={r.id}
                  aria-pressed={row.id === r.id}
                  onClick={() => {
                    select(r.id);
                    say("");
                    focus.current?.focus({ preventScroll: true });
                    focus.current?.scrollIntoView({ block: "nearest" });
                  }}
                >
                  <PaymentLogo name={r.provider} />
                  <span>
                    <b>{r.orderId}</b>
                    <small>
                      {processorName(r.provider)} ·{" "}
                      {actionNeeded(r) && r.dueAt
                        ? t("Échéance ", "Due ") + instant(r.dueAt, t)
                        : instant(r.updatedAt, t)}
                    </small>
                  </span>
                  <span>
                    <b>{money(r, t)}</b>
                    <Status t={t} r={r} />
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </div>
          )}
          <Pages
            t={t}
            stack={stack}
            next={view?.nextCursor ?? null}
            move={(s) => {
              move(s);
              select("");
            }}
          />
        </Card>
        <div
          ref={focus}
          tabIndex={-1}
          className="dpSide"
          role="region"
          aria-label={t("Détail du litige", "Dispute details")}
        >
          {row && !q.isError ? (
            <CaseFile
              key={row.id}
              {...{ scope, t, row }}
              active={active && !!view?.mfa && !q.isFetching}
              paused={!!task}
              respond={(row) => open({ kind: "respond", row })}
            />
          ) : (
            <Card className="p-stack">
              <h3>{t("Suivi des délais", "Tracking deadlines")}</h3>
              <p>
                {t(
                  "Seules les dates vérifiées comptent dans le délai de 48 h. Vérifiez aussi la date limite chez votre prestataire, surtout chez Adyen.",
                  "The 48-hour count only includes verified deadlines. Check the deadline with your provider too, especially with Adyen.",
                )}
              </p>
            </Card>
          )}
        </div>
      </div>
      {task && <DisputeDialog {...{ scope, t, task, close }} />}
    </div>
  );
}

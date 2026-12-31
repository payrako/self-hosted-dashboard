import { Badge, Button, Card, PaymentLogo, Select } from "@payrako/ui";
import {
  AlarmClock,
  ArrowUpRight,
  ChevronRight,
  CircleCheck,
  Inbox,
  Landmark,
  Mail,
  TriangleAlert,
  WifiOff,
} from "lucide-react";
import type { T } from "../../lib";
import { stamp } from "../routing/model";
import { money } from "../settlements/model";
import { Lookup, Pages } from "../settlements/parts";
import {
  filters,
  kinds,
  names,
  states,
  type Filter,
  type View,
  type Ticket,
} from "./model";

type Props = {
  view: View;
  filter: Filter;
  t: T;
  change: (q: Partial<Filter>) => void;
  open: (id: string) => void;
};
const metrics = [
  ["active", Inbox],
  ["critical", TriangleAlert],
  ["deferred", AlarmClock],
  ["unread", Mail],
] as const;
export function CaseStatus({ item, t }: { item: Ticket; t: T }) {
  const urgent = item.severity === "critical";
  if (item.state !== "open")
    return (
      <Badge
        tone={
          item.state === "resolved"
            ? "success"
            : item.state === "deferred"
              ? "info"
              : "neutral"
        }
      >
        {states(t)[item.state]}
      </Badge>
    );
  return (
    <Badge tone={urgent ? "danger" : "warning"}>
      {item.escalated
        ? t("Échéance dépassée", "Overdue")
        : urgent
          ? t("Critique", "Critical")
          : t("À examiner", "Needs review")}
    </Badge>
  );
}
export function Identity({ item, t }: { item: Ticket; t: T }) {
  return (
    <div className="caseName">
      {item.evidence.provider ? (
        <PaymentLogo name={item.evidence.provider} />
      ) : (
        <span className="caseIcon">
          <Landmark size={17} />
        </span>
      )}
      <div className="accessInfo">
        <b>
          {item.unread && (
            <i
              className="caseDot"
              aria-label={t("Non lu", "Unread")}
              role="img"
            />
          )}
          {item.evidence.reference}
        </b>
        <small>
          {kinds(t)[item.kind]} · {stamp(item.changedAt, t)}
        </small>
      </div>
    </div>
  );
}
function CaseRow({ item, t, open }: { item: Ticket; t: T; open: () => void }) {
  const e = item.evidence;
  const labels = names(t);
  const value = e.variance || e.feeDelta;
  return (
    <button type="button" className="caseRow" onClick={open}>
      <Identity {...{ item, t }} />
      <div className="accessInfo">
        <b>
          {labels[e.issues[0]]}
          {e.issues.length > 1 && " +" + (e.issues.length - 1)}
        </b>
        <small>{item.owner ?? t("Non attribué", "Unassigned")}</small>
      </div>
      <div className="accessInfo">
        <b>{e.currency ? money(value || e.amount, e.currency, t) : "—"}</b>
        {e.currency && (
          <small>
            {e.variance
              ? t("Écart bancaire", "Bank variance")
              : e.feeDelta
                ? t("Écart de frais", "Fee variance")
                : t("Montant", "Amount")}
          </small>
        )}
      </div>
      <div className="row">
        <CaseStatus {...{ item, t }} />
        {item.failed && (
          <WifiOff
            size={15}
            aria-label={t("Alerte en échec", "Failed alert")}
          />
        )}
      </div>
      <ChevronRight size={17} />
    </button>
  );
}
export function CaseInbox({ view, t, filter, change, open }: Props) {
  const labels = filters(t);
  return (
    <>
      <div className="syncMetrics caseMetrics">
        {metrics.map(([key, Icon]) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter.filter === key}
            onClick={() =>
              change({ filter: key, search: undefined, kind: undefined })
            }
          >
            <span>
              <Icon size={18} />
              {labels[key]}
            </span>
            <strong>{view.counts[key]}</strong>
          </button>
        ))}
      </div>
      {view.counts.failed > 0 && (
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            change({ filter: "failed", kind: undefined, search: undefined })
          }
        >
          <WifiOff />
          {labels.failed} · {view.counts.failed}
          <ArrowUpRight />
        </Button>
      )}
      <Card className="caseInbox">
        <div className="title">
          <h3>{t("Dossiers de rapprochement", "Reconciliation cases")}</h3>
          <div className="row caseFilters">
            <Select
              aria-label={t("État des dossiers", "Case status")}
              name="caseFilter"
              value={filter.filter}
              onChange={(e) =>
                change({ filter: e.target.value as Filter["filter"] })
              }
            >
              {Object.entries(labels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            <Select
              aria-label={t("Type d’écart", "Discrepancy type")}
              name="caseType"
              value={filter.kind ?? ""}
              onChange={(e) =>
                change({
                  kind: (e.target.value || undefined) as Filter["kind"],
                })
              }
            >
              <option value="">{t("Tous les types", "All types")}</option>
              {Object.entries(kinds(t)).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            <Lookup
              t={t}
              label={t("Référence exacte", "Exact reference")}
              term={filter.search}
              apply={(search) => change({ search })}
            />
          </div>
        </div>
        {view.cases.length === 0 ? (
          <div className="caseEmpty">
            <CircleCheck size={30} />
            <b>
              {!view.lastScan
                ? t("Premier contrôle en attente", "Waiting for first check")
                : t("Aucun dossier dans cette vue", "No cases in this view")}
            </b>
            <small>
              {t(
                "Les contrôles continuent même quand vous fermez la console.",
                "Checks continue even when you close the dashboard.",
              )}
            </small>
            {(filter.filter !== "all" ||
              filter.kind ||
              filter.search ||
              filter.page > 0) && (
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  change({ filter: "all", kind: undefined, search: undefined })
                }
              >
                {t("Voir tous les dossiers", "See all cases")}
              </Button>
            )}
          </div>
        ) : (
          <>
            <div aria-hidden className="caseColumns">
              <span>{t("Référence", "Reference")}</span>
              <span>{t("Écart et responsable", "Issue and owner")}</span>
              <span>{t("Écart ou montant", "Variance or amount")}</span>
              <span>{t("Priorité ou état", "Priority or status")}</span>
            </div>
            {view.cases.map((item) => (
              <CaseRow
                key={item.id}
                item={item}
                t={t}
                open={() => open(item.id)}
              />
            ))}
          </>
        )}
        <Pages
          t={t}
          page={filter.page}
          more={view.more}
          go={(page) => change({ page })}
        />
      </Card>
    </>
  );
}

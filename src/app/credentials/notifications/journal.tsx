import { Badge, Button, Card, Select } from "@payrako/ui";
import { DeliveryBadge, DeliveryCounts, DeliveryHistory } from "./delivery";
import { ProviderIcon } from "./provider";
import { ArrowUpRight, CheckCheck } from "lucide-react";
import type { T } from "../../lib";
import type { Go } from "../../navigation";
import { stamp } from "../routing/model";
import { Pages } from "../settlements/parts";
import { events } from "../discrepancies/model";
import {
  actions,
  providers,
  type Job,
  type Filter,
  type Task,
  type View,
} from "./model";

type Props = {
  t: T;
  go: Go;
  edit: (task: Task) => void;
  disabled: boolean;
  view: View;
  filter: Filter;
  change: (filter: Filter, page: number) => void;
  page: number;
};
function Entry({
  job: j,
  t,
  go,
  edit,
  disabled,
}: Pick<Props, "t" | "go" | "edit" | "disabled"> & { job: Job }) {
  const status = {
    queued: t("En file", "Queued"),
    sending: t("En cours", "Sending"),
    accepted: t("Accepté", "Accepted"),
    failed: t("Échec", "Failed"),
    uncertain: t("À vérifier", "Uncertain"),
    cancelled: t("Annulé", "Cancelled"),
  };
  const messages = {
    credentials: t(
      "Vérifiez les droits de la clé.",
      "Check the key permissions.",
    ),
    rejected: t(
      "Vérifiez l’expéditeur et le destinataire.",
      "Check the sender and recipient.",
    ),
    throttled: t(
      "Limite du fournisseur atteinte.",
      "Provider rate limit reached.",
    ),
    unavailable: t("Coffre indisponible.", "Vault unavailable."),
    provider: t("Fournisseur indisponible.", "Provider unavailable."),
    unknown: t("Réponse incertaine.", "Uncertain response."),
    expired: t("Délai d’envoi dépassé.", "Message expired."),
    limit: t("Plafond du canal atteint.", "Channel limit reached."),
  };
  const needs =
    j.reviewable ?? (j.state === "failed" || j.state === "uncertain");
  const names = events(t);
  const title =
    j.purpose === "verification"
      ? t("Vérification", "Verification")
      : j.purpose === "test"
        ? t("Test du canal", "Channel test")
        : (names[j.event as keyof typeof names] ?? t("Alerte", "Alert"));
  return (
    <section className="noticeEvent">
      <div className="accessInfo">
        <b>{title}</b>
        <small>{stamp(j.createdAt, t)}</small>
      </div>
      <div className="noticeIdentity">
        <ProviderIcon provider={j.provider} />
        <div className="accessInfo">
          <b>
            {providers[j.provider]} · {j.medium === "sms" ? "SMS" : "E-mail"}
          </b>
          <small>
            {j.recipient ?? t("Ancien destinataire", "Previous recipient")}
          </small>
        </div>
      </div>
      <div className="accessInfo">
        {j.delivery ? (
          <DeliveryBadge job={j} t={t} />
        ) : (
          <div className="row">
            <Badge
              tone={
                j.state === "failed"
                  ? "danger"
                  : j.state === "uncertain"
                    ? "warning"
                    : "neutral"
              }
            >
              {status[j.state]}
            </Badge>
            <small>
              {j.state === "accepted"
                ? t("Sans suivi", "Not tracked")
                : t("Tentatives", "Attempts") + " · " + j.tries}
            </small>
          </div>
        )}
        {j.state === "uncertain" ? (
          <small>
            {t(
              "Contrôlez le journal du fournisseur avant tout nouvel envoi.",
              "Check the provider log before sending again.",
            )}
          </small>
        ) : (
          j.failure &&
          j.state !== "cancelled" && <small>{messages[j.failure]}</small>
        )}
        {j.dueAt && j.state === "queued" && j.tries > 0 && (
          <small>
            {t("Reprise", "Retry")} · {stamp(j.dueAt, t)}
          </small>
        )}
      </div>
      <div className="row noticeEnd">
        {j.caseId && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              go("reviews", {
                status: "cases",
                section: "case",
                search: j.caseId!,
              })
            }
          >
            {t("Dossier", "Case")}
            <ArrowUpRight />
          </Button>
        )}
        {j.retryable && (
          <Button
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => edit({ action: "retry", job: j })}
          >
            {actions(t).retry}
          </Button>
        )}
        {needs &&
          (j.acknowledged ? (
            <small className="row">
              <CheckCheck size={15} />
              {t("Traité", "Reviewed")}
            </small>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              disabled={disabled}
              onClick={() => edit({ action: "dismiss", job: j })}
            >
              {actions(t).dismiss}
            </Button>
          ))}
      </div>
      <DeliveryHistory job={j} t={t} />
    </section>
  );
}
export function Journal({ view, filter, change, page, ...props }: Props) {
  const { t } = props;
  return (
    <Card className="noticeJournal">
      <div className="title">
        <div className="accessInfo">
          <h3>{t("Journal des envois", "Delivery log")}</h3>
          <small>
            {t(
              "Sur 90 jours, « Accepté » indique la prise en charge par le fournisseur. « Livré » confirme la livraison.",
              "Tracked messages over 90 days. “Accepted” means the provider accepted the request. “Delivered” confirms delivery.",
            )}
          </small>
        </div>
        <Select
          aria-label={t("Filtrer les envois", "Filter deliveries")}
          name="noticeFilter"
          value={filter}
          onChange={(e) => change(e.target.value as Filter, 0)}
        >
          <option value="all">{t("Tous les envois", "All messages")}</option>
          <option value="email">E-mail</option>
          <option value="sms">SMS</option>
          <option value="delivered">{t("Livrés", "Delivered")}</option>
          <option value="waiting">
            {t("Livraison en attente", "Delivery pending")}
          </option>
          <option value="undelivered">
            {t("Incidents de livraison", "Delivery issues")}
          </option>
          <option value="issues">
            {t("À examiner", "Needs review")} · {view.issues}
          </option>
        </Select>
      </div>
      <DeliveryCounts view={view} t={t} filter={filter} change={change} />
      {view.jobs.map((job) => (
        <Entry key={job.id} {...props} job={job} />
      ))}
      {!view.jobs.length && (
        <div className="noticeBlank">
          <b>{t("Aucun envoi dans cette vue", "No messages in this view")}</b>
          <small>
            {t(
              "Les demandes de code, tests et alertes apparaissent ici pendant 90 jours.",
              "Codes, tests and alerts appear here for 90 days.",
            )}
          </small>
        </div>
      )}
      <Pages
        t={t}
        page={page}
        more={view.more}
        go={(value) => change(filter, value)}
      />
    </Card>
  );
}

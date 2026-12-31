import { Badge } from "@payrako/ui";
import { CheckCheck, Clock3, ListFilter, TriangleAlert } from "lucide-react";
import type { T } from "../../lib";
import { stamp } from "../routing/model";
import type { Filter, Job, View } from "./model";

type State = NonNullable<Job["delivery"]>;
function names(t: T) {
  return {
    waiting: t("En attente", "Pending"),
    sent: t("Envoyé", "Sent"),
    delayed: t("Retardé", "Delayed"),
    delivered: t("Livré", "Delivered"),
    bounced: t("Rebond définitif", "Bounced"),
    failed: t("Non livré", "Undelivered"),
    blocked: t("Bloqué", "Blocked"),
    complained: t("Signalé comme spam", "Spam complaint"),
    conflict: t("Retours contradictoires", "Conflicting reports"),
    stopped: t("Suivi arrêté", "Tracking stopped"),
    unconfirmed: t("Sans confirmation", "Unconfirmed"),
  } satisfies Record<State, string>;
}
export function DeliveryBadge({ job: j, t }: { job: Job; t: T }) {
  const state = j.delivery;
  if (!state) return null;
  const tone =
    state === "delivered"
      ? "success"
      : state === "delayed" || state === "unconfirmed" || state === "conflict"
        ? "warning"
        : j.reviewable
          ? "danger"
          : "neutral";
  return (
    <>
      <div className="row">
        <Badge tone={tone}>{names(t)[state]}</Badge>
      </div>
      <small>
        {j.reportedAt
          ? stamp(j.reportedAt, t)
          : state === "unconfirmed"
            ? t("Aucun retour final en 24 h", "No final report in 24h")
            : t("Accepté par le fournisseur", "Accepted by provider")}
      </small>
    </>
  );
}
function explanation(t: T, state: State) {
  switch (state) {
    case "conflict":
      return t(
        "Les statuts reçus se contredisent. Vérifiez la livraison chez le fournisseur avant tout nouvel envoi.",
        "Delivery updates conflict. Check with the provider before sending again.",
      );
    case "unconfirmed":
      return t(
        "Aucune confirmation définitive après 24 h. Le fournisseur peut encore répondre.",
        "No final status after 24 hours. A provider update may still arrive.",
      );
    case "delivered":
      return t(
        "Le fournisseur confirme la livraison. La lecture du message reste inconnue.",
        "The provider confirmed delivery. We don’t know if the message was read.",
      );
    case "waiting":
    case "sent":
    case "delayed":
      return t(
        "Le fournisseur a accepté le message. La livraison reste à confirmer.",
        "The provider accepted the message. Delivery is still unconfirmed.",
      );
    case "stopped":
      return t(
        "Le suivi a pris fin avant la confirmation de livraison.",
        "Tracking ended before delivery was confirmed.",
      );
    default:
      return t(
        "Consultez le journal du fournisseur. Payrako ne renverra pas ce message automatiquement.",
        "Review the provider’s log. Payrako will not resend this message automatically.",
      );
  }
}
export function DeliveryHistory({ job: j, t }: { job: Job; t: T }) {
  if (!j.delivery) return null;
  const labels = names(t);
  const clock = new Intl.DateTimeFormat(t("fr-FR", "en-US"), {
    dateStyle: "medium",
    timeStyle: "medium",
  });
  return (
    <details className="noticeTimeline">
      <summary>{t("Historique de livraison", "Delivery history")}</summary>
      <div className="noticeFacts">
        <ol>
          {j.acceptedAt && (
            <li>
              <b>{t("Accepté", "Accepted")}</b>
              <time dateTime={j.acceptedAt}>
                {clock.format(new Date(j.acceptedAt))}
              </time>
            </li>
          )}
          {j.timeline.map((event) => (
            <li key={event.status}>
              <b>{labels[event.status]}</b>
              <time dateTime={event.at}>
                {clock.format(new Date(event.at))}
              </time>
            </li>
          ))}
        </ol>
        <small>
          {explanation(t, j.delivery)}{" "}
          {t(
            "Les heures indiquent quand Payrako a reçu chaque confirmation.",
            "Times show when Payrako received each confirmation.",
          )}
        </small>
      </div>
    </details>
  );
}
export function DeliveryCounts({
  t,
  view,
  change,
  filter,
}: {
  t: T;
  view: View;
  filter: Filter;
  change: (filter: Filter, page: number) => void;
}) {
  const { counts } = view;
  if (
    !counts ||
    (!view.channels.some((c) => c.tracking) &&
      !Object.values(counts).some(Boolean))
  )
    return null;
  const entries = [
    [
      "delivered",
      CheckCheck,
      t(counts.delivered > 1 ? "livrés" : "livré", "delivered"),
    ],
    ["waiting", Clock3, t("en attente", "pending")],
    [
      "undelivered",
      TriangleAlert,
      t(
        counts.undelivered > 1 ? "incidents" : "incident",
        counts.undelivered === 1 ? "issue" : "issues",
      ),
    ],
  ] as const;
  return (
    <div
      role="group"
      aria-label={t(
        "Livraison des messages suivis sur 90 jours",
        "Tracked messages over 90 days",
      )}
      className="noticeCounts"
    >
      {entries.map(([key, Icon, label]) => (
        <button
          key={key}
          type="button"
          data-metric={key}
          aria-pressed={filter === key}
          onClick={() => change(filter === key ? "all" : key, 0)}
        >
          <Icon size={18} />
          <b>{counts[key]}</b>
          <span>{label}</span>
          {filter === key && <ListFilter size={14} />}
        </button>
      ))}
    </div>
  );
}

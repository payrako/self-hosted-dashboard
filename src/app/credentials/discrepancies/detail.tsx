import { Alert, Badge, Button, Card } from "@payrako/ui";
import { ArrowUpRight, Check, History, UserRound } from "lucide-react";
import type { T } from "../../lib";
import type { Go } from "../../navigation";
import { stamp } from "../routing/model";
import { money } from "../settlements/model";
import { Pages } from "../settlements/parts";
import { problem } from "../sources/model";
import { labels, receiptReasons } from "../monitor/model";
import {
  actions,
  events,
  names,
  evidenceLink,
  type Decision,
  type Detail,
  type Ticket,
  type Task,
} from "./model";
import { CaseStatus, Identity } from "./inbox";
type Props = {
  data: Detail;
  t: T;
  go: Go;
  person: string;
  edit: (task: Task) => void;
  disabled: boolean;
  seen: (item: Ticket) => void;
  page: number;
  change: (page: number) => void;
};
function CaseActions({
  item,
  t,
  person,
  disabled,
  edit,
}: { item: Ticket } & Pick<Props, "t" | "disabled" | "edit" | "person">) {
  const mine = !item.assignee || item.assignee === person;
  const choices: Decision[] = [];
  if (item.state === "open" || item.state === "deferred") {
    if (!item.assignee) choices.push("claim");
    if (mine && item.state === "deferred") choices.push("reopen");
    choices.push("note");
    if (mine && item.state === "open" && !item.escalated) choices.push("defer");
    if (mine) choices.push("accept");
    if (item.assignee) choices.push("release");
  }
  if (item.state === "accepted") choices.push("reopen");
  if (!choices.length) return null;
  return (
    <div className="row caseActions">
      {choices.map((a) => (
        <Button
          key={a}
          size="sm"
          disabled={disabled}
          variant={a === "claim" || a === "reopen" ? "primary" : "outline"}
          onClick={() => edit({ action: a, item })}
        >
          {actions(t)[a]}
        </Button>
      ))}
    </div>
  );
}
export function CaseDetail({
  data,
  t,
  go,
  person,
  edit,
  disabled,
  seen,
  page,
  change,
}: Props) {
  const { item } = data,
    e = item.evidence,
    issues = names(t);
  const deliveries = {
    queued: t("En attente", "Queued"),
    sending: t("Envoi", "Sending"),
    delivered: t("Livrée", "Delivered"),
    cancelled: t("Annulée", "Cancelled"),
    dead: t("Échec", "Failed"),
  };
  const guide = {
    payout: t(
      "Contrôlez le détail du versement, le crédit associé et le tarif applicable.",
      "Check the payout, the linked credit and the applicable fee schedule.",
    ),
    credit: t(
      "Vérifiez le relevé bancaire et le versement d’origine avant toute association.",
      "Verify the bank statement and the original payout before linking.",
    ),
    source: e.reason
      ? problem(e.reason, t)
      : t(
          "Vérifiez la connexion à la source.",
          "Check the connection to the source.",
        ),
    refund: t(
      "Comparez la réponse du PSP, les références du remboursement et le relevé avant toute nouvelle tentative.",
      "Compare the provider’s response, refund references and statement before trying again.",
    ),
    payment: e.issues.includes("unallocated")
      ? t(
          "Recherchez la référence du paiement sur le relevé du PSP.",
          "Look for the payment reference on the provider statement.",
        )
      : t(
          "Vérifiez le statut auprès du PSP avant de relancer le paiement.",
          "Check with the provider before attempting another payment.",
        ),
    receipt: t(
      "Comparez la notification du PSP et le paiement avant de terminer la revue.",
      "Compare the provider receipt with the payment before reviewing.",
    ),
    delivery: t(
      "Vérifiez le serveur de destination avant de renvoyer la notification.",
      "Check the receiving server before resending the notification.",
    ),
  };
  const to = {
    payout: t("Voir le versement", "View payout"),
    credit: t("Voir les crédits", "View credits"),
    source: t("Voir les sources", "View sources"),
    refund: t("Voir le rapprochement", "View reconciliation"),
    payment: t("Voir les paiements", "View payments"),
    receipt: t("Voir les notifications PSP", "View receipts"),
    delivery: t("Voir les envois", "View deliveries"),
  };
  const controls = { t, edit, person, disabled, item };
  return (
    <div className="caseLayout">
      <div className="p-stack">
        <Card className="p-stack">
          <div className="title">
            <Identity item={item} t={t} />
            <CaseStatus item={item} t={t} />
          </div>
          <div className="row">
            {e.issues.map((issue) => (
              <Badge key={issue} tone="neutral">
                {issues[issue]}
              </Badge>
            ))}
          </div>
          {e.currency && (
            <dl className="caseFigures">
              <div>
                <dt>{t("Montant", "Amount")}</dt>
                <dd>{money(e.amount, e.currency, t)}</dd>
              </div>
              {item.kind === "payout" && (
                <>
                  <div>
                    <dt>{t("Écart bancaire", "Bank variance")}</dt>
                    <dd>{money(e.variance, e.currency, t)}</dd>
                  </div>
                  <div>
                    <dt>{t("Écart de frais", "Fee variance")}</dt>
                    <dd>{money(e.feeDelta, e.currency, t)}</dd>
                  </div>
                </>
              )}
            </dl>
          )}
          <div className="accessInfo">
            <b className="row">
              <UserRound size={16} />
              {item.owner ?? t("Non attribué", "Unassigned")}
            </b>
            <small>
              {t("Ouvert le", "Opened")} {stamp(item.openedAt, t)} ·{" "}
              {t("Version", "Version")} {item.version}
            </small>
            {data.deadline && (
              <small>
                {t("Échéance de traitement", "Review deadline")} ·{" "}
                {stamp(data.deadline, t)}
              </small>
            )}
            {item.wakeAt && (
              <small>
                {t("Reprise prévue", "Scheduled return")} ·{" "}
                {stamp(item.wakeAt, t)}
              </small>
            )}
            <small>
              {t("Dossier", "Case")} · {item.id}
            </small>
          </div>
          {item.state === "resolved" ? (
            <Alert tone="success">
              {t(
                "Les derniers contrôles ne relèvent plus cet écart. Le détail ci-dessus conserve le dernier constat.",
                "The latest checks cleared this discrepancy. The last observation is retained above.",
              )}
            </Alert>
          ) : (
            <>
              <p>{guide[item.kind]}</p>
              {e.reason && item.kind !== "source" && item.kind !== "refund" && (
                <small>
                  {t("Motif", "Reason")} ·{" "}
                  {labels(t)[e.reason] ??
                    receiptReasons(t)[e.reason] ??
                    e.reason}
                </small>
              )}
              <div className="row">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => evidenceLink(item, go)}
                >
                  {to[item.kind]}
                  <ArrowUpRight />
                </Button>
                {item.unread && (
                  <Button
                    disabled={disabled}
                    variant="ghost"
                    size="sm"
                    onClick={() => seen(item)}
                  >
                    <Check />
                    {t("Marquer comme lu", "Mark as read")}
                  </Button>
                )}
              </div>
            </>
          )}
          <CaseActions {...controls} />
        </Card>
      </div>
      <Card className="caseHistory">
        <h3 className="row">
          <History size={17} />
          {t("Historique du dossier", "Case timeline")}
        </h3>
        {data.events.map((row) => (
          <article className="caseEvent" key={row.id}>
            <div className="accessInfo">
              <b>{events(t)[row.action]}</b>
              <small>
                {stamp(row.created, t)} ·{" "}
                {row.actor ?? t("Automatique", "Automatic")}
              </small>
            </div>
            {row.note && <p>{row.note}</p>}
            {!row.actor && row.action !== "resolved" && (
              <small>{row.issues.map((i) => issues[i]).join(" · ")}</small>
            )}
            {row.delivery && (
              <div className="row">
                <Badge
                  tone={
                    row.delivery === "dead"
                      ? "danger"
                      : row.delivery === "delivered"
                        ? "success"
                        : "neutral"
                  }
                >
                  Webhook · {deliveries[row.delivery]}
                </Badge>
                <small>
                  {t("Tentatives", "Attempts")} · {row.tries}
                  {row.responseCode ? " · HTTP " + row.responseCode : ""}
                </small>
                {row.delivery === "dead" && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={disabled}
                    onClick={() => edit({ action: "retry", event: row })}
                  >
                    {actions(t).retry}
                  </Button>
                )}
              </div>
            )}
          </article>
        ))}
        <Pages t={t} page={page} more={data.more} go={change} />
      </Card>
    </div>
  );
}

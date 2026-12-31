import type { ReactNode } from "react";
import {
  Badge,
  Button,
  Card,
  CopyButton,
  IconButton,
  Input,
  PaymentLogo,
  Select,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@payrako/ui";
import { ChevronRight, ChevronLeft, Inbox, Search, Filter } from "lucide-react";
import type { T } from "../../lib";
import { processorName } from "../../processors";
import { formatHosted } from "../live/model";
import { stamp } from "../routing/model";
import {
  labels,
  receiptReasons,
  type Filter as Query,
  type Section,
  type View,
  type Task,
} from "./model";

type Entry = {
  id: string;
  provider: string | null;
  orderId: string | null;
  createdAt: string;
};
type Props = {
  t: T;
  loading: boolean;
  view: View;
  filter: Query;
  set: (q: Query) => void;
  busy: boolean;
  connect: (provider: string) => void;
  edit: (task: Task) => void;
  review: (id: string) => void;
  check: (payment: View["payments"][number]) => void;
};
function formatMoney(value: number, currency: string, t: T) {
  if (currency === "XOF")
    return new Intl.NumberFormat(t("fr-FR", "en-US"), {
      style: "currency",
      currency: "XOF",
      currencyDisplay: "code",
    }).format(value);
  if (currency === "USD" || currency === "EUR")
    return formatHosted(value, currency, t);
  return value + " " + currency + " " + t("(unités mineures)", "(minor units)");
}
function difference(r: View["receipts"][number], t: T) {
  if (!r.discrepancy) return null;
  const reasons = receiptReasons(t);
  const compare =
    (r.discrepancy === "amount" || r.discrepancy === "currency") &&
    r.expectedCurrency &&
    r.reportedCurrency &&
    r.expectedAmount !== null;
  return (
    <>
      <strong>{reasons[r.discrepancy]}</strong>
      {compare && (
        <small>
          {t("Attendu", "Expected")} ·{" "}
          {formatMoney(r.expectedAmount!, r.expectedCurrency!, t)} ·{" "}
          {t("Reçu", "Received")} ·{" "}
          {formatMoney(r.reportedAmount, r.reportedCurrency!, t)}
        </small>
      )}
    </>
  );
}
function line(
  t: T,
  e: Entry,
  state: string,
  information: ReactNode,
  action?: ReactNode,
  detail?: ReactNode,
) {
  const tone = ["confirmed", "delivered"].includes(state)
    ? "success"
    : [
          "dead",
          "declined",
          "rejected",
          "conflict",
          "unmatched",
          "missing",
        ].includes(state)
      ? "danger"
      : ["unchanged", "cancelled", "superseded"].includes(state)
        ? "neutral"
        : "warning";
  const status =
    e.provider === "adyen" && state === "confirmed" ? "confirmedAdyen" : state;
  return (
    <article key={e.id} className="syncRow">
      <div className="title">
        <div className="syncName">
          {e.provider && <PaymentLogo name={e.provider} />}
          <div className="accessInfo">
            <b>
              {e.orderId ??
                (e.provider
                  ? t("Sans commande", "No order")
                  : t("Test de livraison", "Delivery test"))}
            </b>
            <small>
              {e.provider ? processorName(e.provider) + " · " : ""}
              {stamp(e.createdAt, t)}
            </small>
          </div>
        </div>
        <Badge tone={tone}>{labels(t)[status] ?? state}</Badge>
      </div>
      <div className="title">
        <div className="syncMeta">{information}</div>
        {action}
      </div>
      <details className="syncDetails">
        <summary>{t("Détails", "Details")}</summary>
        {detail}
        <div className="liveReference">
          <code>{e.id}</code>
          <CopyButton
            value={e.id}
            label={t("Copier l’identifiant", "Copy ID")}
            copied={t("Copié", "Copied")}
            failed={t("Erreur", "Failed")}
          />
        </div>
      </details>
    </article>
  );
}
function rows({ view, t, busy, check, edit, review, connect, filter }: Props) {
  const l = labels(t);
  const reason = (code: string | null) =>
    code ? " · " + (l[code] ?? t("Contrôle nécessaire", "Review needed")) : "";
  switch (filter.section) {
    case "payments":
      return view.payments.map((p) => {
        const rebind = p.state === "missing" || p.state === "disconnected";
        const waiting = p.checkAfter && Date.parse(p.checkAfter) > Date.now();
        const note =
          p.state === "closed"
            ? t("Suivi terminé", "Tracking complete")
            : p.state === "disconnected"
              ? t("Compte à reconnecter", "Reconnect account")
              : p.state === "missing"
                ? l.missing
                : p.state === "checking"
                  ? l.checking
                  : p.state === "expired"
                    ? t("Suivi automatique terminé", "Automatic checks ended")
                    : waiting && p.checkAfter
                      ? t("Prochain contrôle ", "Next check ") +
                        stamp(p.checkAfter, t)
                      : t("Contrôle planifié", "Check scheduled");
        const amount = formatMoney(p.amount, p.currency, t);
        return line(
          t,
          p,
          p.status,
          <>
            <strong>{amount}</strong>
            <small>{note}</small>
          </>,
          p.state !== "closed" &&
            (rebind ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => connect(p.provider)}
              >
                {t("Ouvrir le compte", "Open account")}
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                disabled={
                  busy || !!waiting || view.paused || p.state === "checking"
                }
                onClick={() => check(p)}
              >
                {t("Contrôler", "Check")}
              </Button>
            )),
          <p>
            {t("Échecs consécutifs", "Consecutive failures")} · {p.failures}
            {reason(p.reason)}
            {p.notifiedAt &&
              " · " +
                t("Notification du ", "Notification on ") +
                stamp(p.notifiedAt, t)}
          </p>,
        );
      });
    case "receipts":
      return view.receipts.map((r) => {
        const issue = ["missing", "conflict", "unmatched"].includes(r.outcome);
        return line(
          t,
          r,
          r.outcome,
          <>
            {difference(r, t)}
            <small>
              {t("Doublons", "Duplicates")} · {r.duplicates}
              {r.reviewedAt &&
                " · " + t("Examiné le ", "Reviewed ") + stamp(r.reviewedAt, t)}
            </small>
          </>,
          issue && !r.reviewedAt && (
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => review(r.id)}
            >
              {t("Marquer comme examiné", "Mark reviewed")}
            </Button>
          ),
          <p>
            {t("Dernière réception", "Last received")} · {stamp(r.lastSeen, t)}
          </p>,
        );
      });
    case "checks":
      return view.checks.map((c) =>
        line(
          t,
          c,
          c.outcome,
          <small>
            {l[c.source]}
            {reason(c.reason)}
          </small>,
        ),
      );
    case "deliveries":
      return view.deliveries.map((d) =>
        line(
          t,
          d,
          d.state,
          <>
            <code>{d.event}</code>
            <small>
              {t("Tentatives", "Attempts")} · {d.tries}
              {d.responseCode ? " · HTTP " + d.responseCode : ""}
              {reason(d.reason)}
            </small>
            {d.dueAt && d.state === "queued" && (
              <small>
                {t("Prochain envoi", "Next delivery")} · {stamp(d.dueAt, t)}
              </small>
            )}
          </>,
          d.state === "dead" &&
            d.event !== "webhook.test" &&
            view.destination.verifiedAt &&
            view.destination.version === d.version && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy || view.paused}
                onClick={() =>
                  edit({
                    action: "replay",
                    id: d.id,
                    version: d.version,
                    host: view.destination.host,
                    event: d.event,
                    orderId: d.orderId,
                  })
                }
              >
                {t("Rejouer", "Replay")}
              </Button>
            ),
          <p>
            {t("Destination", "Destination")} v{d.version} ·{" "}
            {t("Réémissions", "Replays")} · {d.replays}
          </p>,
        ),
      );
  }
}
export function Journal(props: Props) {
  const { t, filter, view, set } = props;
  const sections: Record<Section, string> = {
    payments: t("Paiements", "Payments"),
    receipts: t("Réceptions", "Receipts"),
    checks: t("Contrôles", "Checks"),
    deliveries: t("Envois", "Deliveries"),
  };
  const shortcuts = {
    payments: t("En cours", "Open"),
    receipts: t("À examiner", "To review"),
    checks: t("Non conclusifs", "Inconclusive"),
    deliveries: t("En échec", "Failed"),
  };
  const { section, page } = filter;
  const update = (changes: Partial<Query>) =>
    set({ ...filter, page: 0, ...changes });
  const list = rows(props);
  return (
    <Card className="p-stack syncJournal">
      <Tabs
        value={section}
        onValueChange={(value) =>
          update({ section: value as Section, open: false, queued: false })
        }
      >
        <TabsList
          variant="line"
          aria-label={t("Journal de rapprochement", "Reconciliation log")}
        >
          {Object.entries(sections).map(([id, title]) => (
            <TabsTrigger key={id} value={id}>
              {title}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={section} className="p-stack">
          <div className="syncFilters">
            <form
              className="syncSearch"
              key={filter.orderId ?? ""}
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                update({
                  orderId: String(data.get("orderId")).trim() || undefined,
                });
              }}
            >
              <Input
                type="search"
                aria-label={t("Référence de commande", "Order reference")}
                placeholder={t("Référence exacte", "Exact order ID")}
                name="orderId"
                maxLength={64}
                defaultValue={filter.orderId}
                onChange={(e) => {
                  if (!e.target.value && filter.orderId)
                    update({ orderId: undefined });
                }}
              />
              <IconButton type="submit" label={t("Rechercher", "Search")}>
                <Search />
              </IconButton>
            </form>
            <Select
              aria-label={t("Prestataire", "Provider")}
              value={filter.provider ?? ""}
              onChange={(event) =>
                update({ provider: event.target.value || undefined })
              }
            >
              <option value="">{t("Tous les PSP", "All providers")}</option>
              {view.bindings.map(({ provider }) => (
                <option key={provider} value={provider}>
                  {processorName(provider)}
                </option>
              ))}
            </Select>
            <Button
              variant={filter.open || filter.queued ? "primary" : "outline"}
              aria-pressed={filter.open || !!filter.queued}
              size="sm"
              onClick={() =>
                update({
                  open: filter.queued ? false : !filter.open,
                  queued: false,
                })
              }
            >
              <Filter />
              {filter.queued
                ? t("En cours", "In progress")
                : shortcuts[section]}
            </Button>
          </div>
          {section === "receipts" && (
            <p>
              {t(
                "L’examen d’un écart ne modifie pas le statut du paiement.",
                "Reviewing a discrepancy doesn’t change payment status.",
              )}
            </p>
          )}
          {props.loading ? (
            <div className="syncEmpty" role="status">
              {t("Chargement…", "Loading…")}
            </div>
          ) : list.length ? (
            <div>{list}</div>
          ) : (
            <div className="syncEmpty">
              <Inbox size={26} />
              <h3>{t("Aucun résultat", "No results")}</h3>
              <p>
                {filter.orderId ||
                filter.open ||
                filter.queued ||
                filter.provider ||
                page
                  ? t(
                      "Modifiez les filtres ou revenez à la première page.",
                      "Change the filters or return to the first page.",
                    )
                  : {
                      payments: t(
                        "Les paiements réels de ce marchand s’afficheront ici.",
                        "Live payments for this merchant will appear here.",
                      ),
                      receipts: t(
                        "Les notifications authentifiées des PSP apparaîtront ici.",
                        "Authenticated provider notifications will appear here.",
                      ),
                      checks: t(
                        "Les vérifications de statut auprès du PSP d’origine s’afficheront ici.",
                        "Status checks with the original provider will appear here.",
                      ),
                      deliveries: t(
                        "Ajoutez une destination et envoyez un test signé.",
                        "Add a destination and send a signed test.",
                      ),
                    }[section]}
              </p>
              {(filter.orderId ||
                filter.open ||
                filter.queued ||
                filter.provider ||
                page > 0) && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    update({
                      open: false,
                      queued: false,
                      orderId: undefined,
                      provider: undefined,
                    })
                  }
                >
                  {t("Réinitialiser", "Reset")}
                </Button>
              )}
            </div>
          )}
          {!props.loading && (!!page || view.more) && (
            <div className="title">
              <small>Page {page + 1}</small>
              <div className="row">
                <IconButton
                  variant="outline"
                  label={t("Page précédente", "Previous page")}
                  disabled={!page}
                  onClick={() => update({ page: page - 1 })}
                >
                  <ChevronLeft />
                </IconButton>
                <IconButton
                  variant="outline"
                  label={t("Page suivante", "Next page")}
                  disabled={!view.more}
                  onClick={() => update({ page: page + 1 })}
                >
                  <ChevronRight />
                </IconButton>
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </Card>
  );
}

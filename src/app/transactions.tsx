import { useState, useEffect } from "react";
import { methodName } from "./jeko/types";
import type { Go } from "./navigation";
import { liveTab, providers } from "./credentials/live/model";
import { useOperations, validSearch, statusTone } from "./reporting";
import { useProduction, usePermissions } from "./access/context";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import {
  ArrowRight,
  Search,
  EllipsisVertical,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  RotateCw,
  ArrowLeftRight,
} from "lucide-react";
import {
  PaymentLogo,
  Button,
  Input,
  Select,
  Field,
  Alert,
  DetailPanel,
  TransactionBreakdown,
  PaymentTimeline,
  DataTable,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
  TableHead,
  ProcessorIdentity,
  TransactionStatus,
  CopyButton,
  Skeleton,
  ErrorState,
  EmptyState,
} from "@payrako/ui";
import { localized, date, money, request, type T, type Detail } from "./lib";
type Common = { t: T; en: boolean };
export function Transactions({
  en,
  t,
  pick,
  showAll,
}: Common & { pick: (id: string) => void; showAll: () => void }) {
  const [search, find] = useState("");
  const [term, filter] = useState("");
  const [days, period] = useState("30");
  useEffect(() => {
    const timer = setTimeout(() => filter(search.trim()), 220);
    return () => clearTimeout(timer);
  }, [search]);
  const live = useProduction(),
    valid = validSearch(term, live);
  const query = new URLSearchParams({ limit: "6" });
  if (days) query.set("days", days);
  if (term) query.set("search", term);
  const { data, isError, refetch } = useOperations(query, valid);
  return (
    <section className="historyCard">
      <div className="historyTitle">
        <div>
          <h2>{t("Historique des transactions", "Transaction history")}</h2>
          <small>{t("Dernières opérations", "Latest operations")} · UTC</small>
        </div>
        <div className="historySearch">
          <Search />
          <Input
            type="search"
            value={search}
            onChange={(e) => find(e.target.value)}
            aria-label={t("Rechercher par identifiant", "Search by ID")}
            placeholder={
              live
                ? t("ID ou référence", "ID or reference")
                : t("Identifiant", "Search by ID")
            }
          />
          <Select
            aria-label={t("Période du tableau", "Table period")}
            value={days}
            onChange={(e) => period(e.target.value)}
          >
            <option value="">{t("Tout", "All time")}</option>
            {["1", "7", "30", "90"].map((d) => (
              <option key={d} value={d}>
                {d +
                  t(
                    d === "1" ? " jour" : " jours",
                    d === "1" ? " day" : " days",
                  )}
              </option>
            ))}
          </Select>
        </div>
      </div>
      {!valid ? (
        <Alert>
          {t(
            "Utilisez les premiers caractères de l’identifiant.",
            "Use the first characters of an operation ID.",
          )}
        </Alert>
      ) : isError ? (
        <ErrorState
          message={t(
            "Impossible de charger l’historique.",
            "Couldn’t load transaction history.",
          )}
          retry={refetch}
          label={t("Réessayer", "Retry")}
        />
      ) : !data ? (
        <Skeleton className="skeleton" />
      ) : !data.items.length ? (
        <EmptyState
          title={t("Aucune opération", "No operations")}
          description={t(
            "Essayez un autre identifiant ou une autre période.",
            "Try a different ID or date range.",
          )}
        />
      ) : (
        <DataTable>
          <TableHeader>
            <TableRow>
              {[
                t("Transaction", "Transaction"),
                t("Date", "Date"),
                t("Montant", "Amount"),
                t("Devise", "Currency"),
                t("Processeur", "Processor"),
                t("Statut", "Status"),
                "Action",
              ].map((h, i) => (
                <TableHead key={i} className={i === 2 ? "num" : ""}>
                  {h}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.items.map((o) => {
              const Icon =
                o.kind === "recurring"
                  ? RotateCw
                  : o.kind === "transfer"
                    ? ArrowLeftRight
                    : ["refund", "payout"].includes(o.kind)
                      ? ArrowUpRight
                      : ArrowDownLeft;
              return (
                <TableRow key={o.id} onClick={() => pick(o.id)}>
                  <TableCell>
                    <button className="rowBtn" aria-description={o.id}>
                      <span className={"opSymbol " + o.kind}>
                        <Icon />
                      </span>
                      <span>
                        {localized(o.kind, t)}
                        <small>
                          {o.id.slice(0, 8)}…{o.id.slice(-4)}
                        </small>
                      </span>
                    </button>
                  </TableCell>
                  <TableCell>{date(o.createdAt, en)}</TableCell>
                  <TableCell className="num">
                    {money(o.amount, o.currency, en)}
                  </TableCell>
                  <TableCell>{o.currency}</TableCell>
                  <TableCell>
                    <ProcessorIdentity name={o.provider} />
                  </TableCell>
                  <TableCell>
                    <TransactionStatus
                      label={localized(o.state, t)}
                      state={statusTone(o.state)}
                    />
                  </TableCell>
                  <TableCell>
                    <button
                      className="more"
                      aria-label={t("Inspecter ", "Inspect ") + o.id}
                    >
                      <EllipsisVertical />
                    </button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </DataTable>
      )}
      <Button variant="ghost" className="link allHistory" onClick={showAll}>
        {t("Tout voir", "View all")}
        <ArrowRight />
      </Button>
    </section>
  );
}

type Action = Detail["actions"][number];
export function Inspector({
  id,
  t,
  en,
  checkout,
  close,
  busy,
  error,
  followUp,
  onSuccess,
  go,
}: Common & {
  id: string;
  checkout: string;
  close: () => void;
  busy: boolean;
  error: string;
  followUp: (o: Detail, kind: Action["kind"], n: number) => void;
  onSuccess: () => void;
  go: Go;
}) {
  const { approve } = usePermissions();
  const client = useQueryClient();
  const approval = useMutation({
    mutationFn: () => request("operations/" + id + "/approve", {}),
    onSuccess: () => client.invalidateQueries(),
  });
  const live = useProduction();
  const ledger = useOperations(new URLSearchParams({ id, limit: "1" }), live);
  const sandbox = useQuery({
    enabled: !live,
    queryKey: ["detail", id],
    queryFn: () => request<Detail>("operations/" + id),
    refetchInterval: 2400,
  });
  const { isError, refetch } = live ? ledger : sandbox;
  const o = live
    ? ledger.data?.items.find((row) => row.id === id && "orderId" in row)
    : sandbox.data;
  const provider =
    o && "orderId" in o ? providers.find((p) => p === o.provider) : undefined;
  useEffect(() => {
    if (!live && o?.state === "succeeded") onSuccess();
  }, [o?.state, live]);
  return (
    <DetailPanel
      title={t("Détail de l’opération", "Operation details")}
      close={close}
      busy={busy}
      closeLabel={t("Fermer", "Close")}
      className="drawer"
    >
      {isError || (live && ledger.data && !o) ? (
        <ErrorState
          message={t(
            "Impossible de charger les détails de l’opération.",
            "Couldn’t load operation details.",
          )}
          retry={refetch}
          label={t("Réessayer", "Retry")}
        />
      ) : !o ? (
        <Skeleton className="skeleton" />
      ) : (
        <article className="p-stack">
          <div className="title">
            <h2>
              {localized(o.kind, t)} · {money(o.amount, o.currency, en)}
            </h2>
            <TransactionStatus
              state={statusTone(o.state)}
              label={localized(o.state, t)}
            />
          </div>
          <CopyButton
            value={id}
            label={t("Copier l’identifiant ", "Copy ID ") + id}
            copied={t("Copié", "Copied")}
            failed={t("Copie impossible", "Copy failed")}
            className="code"
          >
            {id}
          </CopyButton>
          {o.state === "unknown" && (
            <Alert tone="warning">
              {t(
                "Résultat incertain. Ne relancez pas ce paiement pendant le rapprochement.",
                "Payment outcome unknown. Don’t retry while reconciliation is in progress.",
              )}
            </Alert>
          )}
          {"orderId" in o ? (
            <>
              <TransactionBreakdown
                items={[
                  [t("Environnement", "Environment"), "Production"],
                  [t("Création", "Created"), date(o.createdAt, en) + " UTC"],
                  [t("Mise à jour", "Updated"), date(o.updatedAt, en) + " UTC"],
                  [t("Référence de commande", "Order reference"), o.orderId],
                  [
                    "PSP",
                    <ProcessorIdentity key={o.provider} name={o.provider} />,
                  ],
                  [
                    t("Moyen de paiement", "Payment method"),
                    o.provider === "jeko"
                      ? methodName(o.method)
                      : localized(o.method, t),
                  ],
                ]}
              />
              <div className="row">
                {o.parent && (
                  <Button
                    variant="outline"
                    onClick={() => go("payments", { search: o.parent! })}
                  >
                    {t("Paiement d’origine", "Original payment")}
                  </Button>
                )}
                {provider && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      go("developers", { status: liveTab(provider) })
                    }
                  >
                    {t("Compte PSP", "PSP account")}
                  </Button>
                )}
                <Button
                  variant="secondary"
                  onClick={() => go("reviews", { search: o.orderId })}
                >
                  {t("Rapprochement", "Reconciliation")}
                </Button>
                {provider &&
                  provider !== "jeko" &&
                  ["succeeded", "authorized"].includes(o.state) &&
                  o.kind !== "refund" && (
                    <Button
                      onClick={() => go("developers", { status: "refunds" })}
                    >
                      {t("Gérer les remboursements", "Manage refunds")}
                    </Button>
                  )}
              </div>
            </>
          ) : (
            "actions" in o && (
              <>
                {o.state === "approval" && (
                  <Alert tone="info">
                    {approve ? (
                      <Button
                        loading={approval.isPending}
                        onClick={() => approval.mutate()}
                      >
                        {t("Approuver le décaissement", "Approve payout")}
                      </Button>
                    ) : (
                      t(
                        "Une autre personne doit approuver ce décaissement.",
                        "Another person must approve this payout.",
                      )
                    )}
                    {approval.isError &&
                      t("Approbation refusée.", "Approval denied.")}
                  </Alert>
                )}
                {o.nextAction?.type === "ussd" && (
                  <Alert tone="info">
                    <PaymentLogo name={o.nextAction.paymentMethod} />{" "}
                    {t("Confirmation sur le téléphone", "Confirm on the phone")}{" "}
                    · {o.nextAction.paymentMethod.toUpperCase()}.{" "}
                    {t(
                      "La confirmation USSD est simulée automatiquement. Aucun code n’est nécessaire.",
                      "USSD confirmation is simulated automatically. No code is needed.",
                    )}
                  </Alert>
                )}
                {o.nextAction?.type === "redirect" && (
                  <a
                    className="checkoutLink"
                    href={o.nextAction.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <PaymentLogo name={o.nextAction.paymentMethod} />{" "}
                    {t("Continuer avec ", "Continue with ")}
                    {o.nextAction.paymentMethod.toUpperCase()} ·{" "}
                    {t("Test", "Test")}
                    <ArrowUpRight />
                  </a>
                )}
                {o.link && (
                  <a
                    className="checkoutLink"
                    href={checkout + "/?token=" + encodeURIComponent(o.link)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t("Ouvrir le paiement", "Open checkout")}
                    <ArrowUpRight />
                  </a>
                )}
                <TransactionBreakdown
                  items={[
                    [t("Environnement", "Environment"), "Sandbox"],
                    [t("Création", "Created"), date(o.createdAt, en) + " UTC"],
                    [
                      t("Règle", "Rule"),
                      "v" + o.version + " · " + localized(o.routing.reason, t),
                    ],
                    [
                      t("Ordre de routage", "Routing order"),
                      o.routing.order.join(" → "),
                    ],
                  ]}
                />
                {o.split && (
                  <p>
                    {t("Répartition", "Split")} ·{" "}
                    {o.split.map((n) => money(n, o.currency, en)).join(" / ")}
                  </p>
                )}
                <h3>{t("Tentatives", "Attempts")}</h3>
                {o.attempts.length ? (
                  o.attempts.map((a) => (
                    <div key={a.id}>
                      <div className="title">
                        <ProcessorIdentity name={a.provider} />
                        <TransactionStatus
                          state={a.status}
                          label={localized(a.status, t)}
                        />
                      </div>
                      <small>
                        {t("Réf. interne", "Internal ID")} · {a.id}
                      </small>
                    </div>
                  ))
                ) : (
                  <p>
                    {t(
                      "Aucun envoi au processeur.",
                      "No processor submission.",
                    )}
                  </p>
                )}
                <details>
                  <summary>
                    {t("Données complémentaires", "Additional data")}
                  </summary>
                  <TransactionBreakdown
                    items={[
                      [t("Parent", "Parent"), o.parent],
                      [t("Révision", "Revision"), o.revision],
                    ]}
                  />
                  <small>
                    {t(
                      "Les frais, le moyen de paiement, la référence externe et les métadonnées ne sont pas disponibles.",
                      "Fees, payment method, external reference and metadata are unavailable.",
                    )}
                  </small>
                </details>
                <h3>{t("Chronologie et webhooks", "Timeline and webhooks")}</h3>
                <div className="timeline">
                  <PaymentTimeline>
                    {o.events.map((e) => (
                      <li key={e.payload.id}>
                        <b>{localized(e.payload.state, t)}</b>
                        <small>
                          {date(e.created_at, en, true)} UTC ·{" "}
                          {localized(e.status, t)}
                        </small>
                      </li>
                    ))}
                  </PaymentTimeline>
                </div>
                {o.reviews.map((r) => (
                  <Alert key={r.reason} tone="warning">
                    {localized(r.reason, t)}
                  </Alert>
                ))}
                {error && <Alert>{error}</Alert>}
                {o.actions?.length > 0 && (
                  <ActionForm
                    key={o.actions[0].remaining}
                    {...{ en, t, busy }}
                    actions={o.actions}
                    currency={o.currency}
                    submit={(kind, n) => followUp(o, kind, n)}
                  />
                )}
              </>
            )
          )}
        </article>
      )}
    </DetailPanel>
  );
}
function ActionForm({
  t,
  en,
  actions,
  currency,
  busy,
  submit,
}: Common & {
  actions: Action[];
  currency: string;
  busy: boolean;
  submit: (kind: Action["kind"], n: number) => void;
}) {
  const [choice, set] = useState(actions[0].kind);
  const { kind, remaining } =
    actions.find((x) => x.kind === choice) ?? actions[0];
  const [value, edit] = useState(String(remaining));
  const verb = {
    capture: t("Capturer", "Capture"),
    refund: t("Rembourser", "Refund"),
    cancel: t("Annuler le solde", "Cancel remainder"),
  }[kind];
  const amount = kind === "cancel" ? remaining : Number(value);
  return (
    <form
      className="p-stack follow"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) submit(kind, amount);
      }}
    >
      <h3>
        {t("Disponible", "Available")} · {money(remaining, currency, en)}
      </h3>
      {actions.length > 1 && (
        <Field label="Action">
          <Select
            value={kind}
            onChange={(e) => set(e.target.value as Action["kind"])}
          >
            {actions.map((a) => (
              <option key={a.kind} value={a.kind}>
                {localized(a.kind, t)}
              </option>
            ))}
          </Select>
        </Field>
      )}
      {kind !== "cancel" && (
        <Field label={t("Montant en unités mineures", "Amount in minor units")}>
          <Input
            required
            type="number"
            name="amount"
            min="1"
            max={remaining}
            value={value}
            onChange={(e) => edit(e.target.value)}
          />
        </Field>
      )}
      <small>
        {t(
          "Confirmer cette action simulée sur le PSP d’origine.",
          "Confirm this simulated action on the original PSP.",
        )}
      </small>
      <Button
        type="submit"

        variant={kind === "cancel" ? "danger" : "primary"}
        loading={busy}
        disabled={
          amount <= 0 || amount > remaining || !Number.isSafeInteger(amount)
        }
      >
        {verb} {Number.isSafeInteger(amount) && money(amount, currency, en)}
      </Button>
    </form>
  );
}

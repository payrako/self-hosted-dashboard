import {
  Badge,
  Button,
  Card,
  PaymentLogo,
  ProcessorIdentity,
  Select,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@payrako/ui";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  CirclePlus,
  Files,
  Landmark,
  ReceiptText,
  Scale,
} from "lucide-react";
import type { T } from "../../lib";
import { processorName } from "../../processors";
import { stamp } from "../routing/model";
import {
  type Controls,
  type Filter,
  type View,
  bankActions,
  day,
  issueNames,
  money,
  sources,
  tariff,
} from "./model";
import { ReturnRows } from "./returns";
import { Lookup, Pages, Status, Unit } from "./parts";

type Props = Controls & {
  view: View;
  filter: Filter;
  change: (patch: Partial<Filter>) => void;
  open: (id: string) => void;
  connect: () => void;
};
function Summary({
  t,
  filter,
  view,
  change,
}: Pick<Props, "t" | "filter" | "view" | "change">) {
  const { count, paired, gross, fees, adjustments, declared, received } =
    view.totals;
  const format = (n: number) => money(n, filter.currency, t);
  const gap = received - declared;
  const returns = filter.section === "refunds";
  return (
    <Card className="bankSummary">
      <div className="title">
        <h3>
          {returns
            ? t("Avoirs et remboursements", "Credit notes and refunds")
            : t("Bilan des versements", "Payout summary")}
        </h3>
        <div className="row bankScope">
          <Select
            aria-label={
              returns
                ? t("Mois de création (UTC)", "Creation month (UTC)")
                : t("Mois des versements", "Payout month")
            }
            value={filter.month.slice(5)}
            onChange={(e) =>
              change({ month: filter.month.slice(0, 5) + e.target.value })
            }
          >
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i} value={String(i + 1).padStart(2, "0")}>
                {new Intl.DateTimeFormat(t("fr-FR", "en-US"), {
                  month: "long",
                }).format(new Date(2020, i, 1))}
              </option>
            ))}
          </Select>
          <Select
            aria-label={
              returns
                ? t("Année de création (UTC)", "Creation year (UTC)")
                : t("Année des versements", "Payout year")
            }
            value={filter.month.slice(0, 4)}
            onChange={(e) =>
              change({ month: e.target.value + filter.month.slice(4) })
            }
          >
            {Array.from({ length: 100 }, (_, i) => (
              <option key={i}>{2099 - i}</option>
            ))}
          </Select>
          <Unit
            t={t}
            value={filter.currency}
            select={(currency) => change({ currency })}
          />
        </div>
      </div>
      {returns ? (
        <small>
          {t(
            "Le relevé du prestataire détaille les remboursements. Le relevé bancaire indique le montant net de chaque versement.",
            "The provider statement lists individual refunds. The bank statement shows the net amount of each payout.",
          )}
        </small>
      ) : (
        <>
          <div className="bankFigures">
            <div className="bankTotal">
              <span>
                <Landmark />
                {t("Crédits associés", "Linked bank credits")}
              </span>
              <strong>{format(received)}</strong>
              <progress
                aria-label={t("Versements associés", "Linked payouts")}
                value={paired}
                max={count || 1}
              />
              <small>
                {paired} / {count}{" "}
                {count === 1
                  ? t("versement associé", "payout linked")
                  : t("versements associés", "payouts linked")}
              </small>
            </div>
            <dl>
              {(
                [
                  [t("Brut encaissé", "Gross payments"), gross, ArrowDownLeft],
                  [t("Commissions", "Fees"), fees, ReceiptText],
                  [t("Ajustements", "Adjustments"), adjustments, Scale],
                  [t("Net déclaré", "Declared net"), declared, ArrowUpRight],
                ] as const
              ).map(([label, amount, Icon]) => (
                <div key={label}>
                  <dt>
                    <Icon />
                    {label}
                  </dt>
                  <dd>{format(amount)}</dd>
                </div>
              ))}
            </dl>
          </div>
          {!!count && (
            <div className="title bankGap">
              <small>
                {t(
                  "Crédits associés moins net déclaré, versements en attente inclus",
                  "Linked credits less declared net, including pending payouts",
                )}
              </small>
              <Badge tone={gap ? "warning" : "success"}>
                {gap > 0 ? "+" : ""}
                {format(gap)}
              </Badge>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
function Rows({ view, t, filter, edit, disabled, open }: Props) {
  const { section } = filter;
  const amount = (n: number) => money(n, filter.currency, t);
  const labels = issueNames(t);
  if (section === "refunds")
    return <ReturnRows rows={view.refunds ?? []} t={t} open={open} />;
  if (section === "payouts")
    return view.payouts.map((p) => (
      <button
        type="button"
        className="bankRow bankPayout"
        key={p.id}
        onClick={() => open(p.id)}
      >
        <PaymentLogo name={p.provider} />
        <span>
          <b>{p.payout}</b>
          <small>
            {processorName(p.provider)} · {day(p.date, t)}
          </small>
        </span>
        <span>
          <small>{t("Commission", "Fee")}</small>
          {amount(p.fees)}
        </span>
        <span>
          <small>{t("Net déclaré", "Declared net")}</small>
          <b>{amount(p.declared)}</b>
        </span>
        <span>
          <small>{t("En banque", "At bank")}</small>
          {p.credit ? money(p.credit.amount, p.credit.currency, t) : "—"}
        </span>
        <span>
          <Status t={t} status={p.status} />
          {p.issues.length > 0 && (
            <small>
              {labels[p.issues[0]]}
              {p.issues.length > 1 ? " +" + (p.issues.length - 1) : ""}
            </small>
          )}
        </span>
        <ChevronRight size={18} />
      </button>
    ));
  if (section === "bank")
    return view.credits.map((c) => (
      <div key={c.id} className="bankRow">
        <Landmark size={18} />
        <div>
          <b>{c.entry}</b>
          <small>
            {day(c.date, t)} ·{" "}
            {c.reference || t("Sans référence", "No reference")}
          </small>
        </div>
        <b>{amount(c.amount)}</b>
        {c.changed ? (
          <Badge tone="warning">{labels.source_changed}</Badge>
        ) : c.payout ? (
          <Badge tone="info">{c.payout}</Badge>
        ) : (
          <Badge tone={c.ambiguous ? "warning" : "neutral"}>
            {c.ambiguous ? t("Ambigu", "Ambiguous") : t("Libre", "Unlinked")}
          </Badge>
        )}
      </div>
    ));
  if (section === "payments")
    return view.payments.map((p) => (
      <div key={p.id} className="bankRow">
        <PaymentLogo name={p.provider} />
        <div>
          <b>{p.orderId}</b>
          <small>{p.id}</small>
          <small>
            {processorName(p.provider)} · {p.store} · {stamp(p.created, t)}
          </small>
        </div>
        <b>{amount(p.amount)}</b>
      </div>
    ));
  if (section === "rates")
    return view.rates.map((r) => (
      <div key={r.id} className="bankRow">
        <ProcessorIdentity name={r.provider} />
        <div>
          <b>{r.store}</b>
          <small>
            {t("À partir du", "From")} {day(r.effective, t)} · {r.currency}
          </small>
        </div>
        <b>{tariff(r, t)}</b>
        <Button
          size="sm"
          variant="outline"
          disabled={disabled}
          onClick={() =>
            edit({
              action: "retire",
              kind: "rate",
              id: r.id,
              label: r.store + " · " + tariff(r, t) + " · " + r.effective,
            })
          }
        >
          {t("Retirer", "Withdraw")}
        </Button>
      </div>
    ));
  if (section === "imports")
    return view.imports.map((r) => (
      <div key={r.id} className="bankRow">
        {r.provider ? (
          <PaymentLogo name={r.provider} />
        ) : (
          <Landmark size={18} />
        )}
        <div>
          <b>
            {sources(t)[r.source as keyof ReturnType<typeof sources>] ??
              r.source}
          </b>
          <small>
            {r.provider && processorName(r.provider) + " · "}
            {stamp(r.created, t)} · {r.count}{" "}
            {r.count === 1 ? t("ligne", "row") : t("lignes", "rows")}
          </small>
          <small>{r.id}</small>
        </div>
        {r.retired ? (
          <Badge>
            {t("Retiré", "Withdrawn")} · {stamp(r.retired, t)}
          </Badge>
        ) : (
          <Button
            size="sm"
            variant="outline"
            disabled={disabled}
            onClick={() =>
              edit({
                action: "retire",
                kind: "import",
                id: r.id,
                label: r.id + " · " + stamp(r.created, t),
              })
            }
          >
            {t("Retirer", "Withdraw")}
          </Button>
        )}
      </div>
    ));
  const actions = bankActions(t);
  return view.audit.map((r) => (
    <div key={r.id} className="bankRow">
      <Files size={18} />
      <div>
        <b>
          {actions[r.action] ?? r.action} · {stamp(r.created, t)}
        </b>
        {r.reason && <p>{r.reason}</p>}
        <small>
          {t("Auteur", "Actor")} · {r.actor}
        </small>
        <small>
          {t("Objet", "Target")} · {r.target}
          {r.related && " · " + r.related}
        </small>
      </div>
    </div>
  ));
}

export function Ledger(props: Props) {
  const { view, filter, t, change, disabled, edit, connect } = props;
  const { section, search, page, provider } = filter;
  const financial = ["payouts", "bank", "payments", "refunds"].includes(
    section,
  );
  const sections = {
    payouts: t("Versements", "Payouts"),
    bank: t("Crédits", "Bank credits"),
    refunds: t("Remboursements", "Refunds"),
    payments: t("Non affectés", "Unallocated"),
    rates: t("Tarifs", "Rates"),
    imports: t("Imports", "Imports"),
    audit: t("Journal", "Audit log"),
  };
  const hints = {
    refunds: t(
      "Recherchez un numéro de facture, d’avoir ou de commande, ou la référence du remboursement.",
      "Enter an invoice, credit note or order number, or a refund reference.",
    ),
    payouts: t(
      "Recherche exacte par versement, virement, crédit ou commande.",
      "Exact match on payout, transfer, credit or order.",
    ),
    bank: t(
      "Crédits du mois de comptabilisation. Un crédit libre peut être associé depuis le versement.",
      "Credits by booking month. Link a free credit from the payout.",
    ),
    payments: t(
      "Paiements confirmés sans ligne de versement, par mois de création UTC.",
      "Confirmed payments without payout lines, by creation month in UTC.",
    ),
    rates: t(
      "Tarif par paiement, compte et devise, applicable à la date du versement.",
      "Fee per payment, account and currency on the payout date.",
    ),
    imports: t(
      "Les relevés retirés restent visibles et sont exclus du rapprochement.",
      "Withdrawn statements are still visible and excluded from reconciliation.",
    ),
    audit: t(
      "Actions du marchand, toutes périodes et devises confondues.",
      "Merchant actions across all periods and currencies.",
    ),
  };
  const empty = !view[section === "bank" ? "credits" : section]?.length;
  const refundFilters = Boolean(provider || search);
  const noSetup =
    section === "payouts" &&
    !view.totals.count &&
    !provider &&
    !search &&
    !page;
  return (
    <>
      {financial && <Summary {...{ t, view, filter, change }} />}
      <Card className="bankLedger">
        <Tabs
          value={section}
          onValueChange={(key) =>
            change({
              section: key as Filter["section"],
              provider: undefined,
              search: undefined,
            })
          }
        >
          <TabsList
            variant="line"
            aria-label={t("Rapprochement bancaire", "Bank reconciliation")}
          >
            {Object.entries(sections).map(([key, label]) => (
              <TabsTrigger key={key} value={key}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value={section} className="p-stack">
            {financial && (
              <div className="bankTools">
                <Lookup
                  t={t}
                  label={t("Référence exacte", "Exact reference")}
                  clearLabel={t("Effacer la référence", "Clear reference")}
                  term={search}
                  apply={(s) => change({ search: s })}
                />
                {(section === "payouts" || section === "refunds") && (
                  <Select
                    aria-label={t("Filtrer par PSP", "Filter by PSP")}
                    value={provider ?? ""}
                    onChange={(e) =>
                      change({ provider: e.target.value || undefined })
                    }
                  >
                    <option value="">
                      {t("Tous les PSP", "All providers")}
                    </option>
                    {Array.from(
                      new Set(view.accounts.map((a) => a.provider)),
                    ).map((p) => (
                      <option key={p} value={p}>
                        {processorName(p)}
                      </option>
                    ))}
                  </Select>
                )}
              </div>
            )}
            <div className="title">
              <small>{hints[section]}</small>
              {section === "rates" &&
                (view.accounts.length ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={disabled}
                    onClick={() => edit({ action: "rate" })}
                  >
                    <CirclePlus />
                    {t("Ajouter un tarif", "Add rate")}
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={connect}>
                    {t("Connecter un PSP", "Connect provider")}
                  </Button>
                ))}
            </div>
            {empty ? (
              <div className="bankEmpty">
                <Files />
                <b>
                  {section === "refunds"
                    ? refundFilters
                      ? t(
                          "Aucun résultat avec ces filtres.",
                          "No results match these filters.",
                        )
                      : t(
                          "Aucun avoir ni remboursement pour ce mois dans cette devise.",
                          "No credit notes or refunds for this month and currency.",
                        )
                    : noSetup
                      ? t(
                          "Aucun versement sur cette période",
                          "No payouts in this period",
                        )
                      : t("Aucun résultat", "No results")}
                </b>
                {section === "refunds" && (
                  <small>
                    {refundFilters
                      ? t(
                          "Vérifiez la référence exacte et le prestataire sélectionné.",
                          "Check the exact reference and selected provider.",
                        )
                      : t(
                          "Choisissez un autre mois ou une autre devise.",
                          "Choose another month or currency.",
                        )}
                  </small>
                )}
                {noSetup && (
                  <small>
                    {t(
                      "Importez les relevés du prestataire et de la banque, puis vérifiez les commissions dans Tarifs.",
                      "Import the provider and bank statements, then check your fees under Rates.",
                    )}
                  </small>
                )}
              </div>
            ) : (
              <div>
                <Rows {...props} />
              </div>
            )}
            <Pages
              {...{ t, page, more: view.more }}
              go={(page) => change({ page })}
            />
          </TabsContent>
        </Tabs>
      </Card>
    </>
  );
}

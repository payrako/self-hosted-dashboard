import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Field, Input, Select, Switch } from "@payrako/ui";
import { Plus, Trash2 } from "lucide-react";
import type { T } from "../../lib";
import type { Scope } from "../../access/model";
import { useAccount } from "../../access/context";
import { money } from "../subscriptions/model";
import { call, message, type Plan, type Panel, type Basket } from "./model";

type Props = { plan: Plan; panel: Panel; scope: Scope; t: T };
type Row = Basket["lines"][number];
export function BasketEditor(props: Props) {
  const { t, panel } = props;
  const [active, toggle] = useState(false);
  const { countryOptions } = useAccount()!;
  const [country, select] = useState("");
  const candidates = countryOptions.filter((c) =>
    panel.taxRules?.some((r) => r.enabled && r.country === c.code),
  );
  return (
    <>
      <Switch
        name="itemize"
        label={t(
          "Plusieurs lignes et taxes par pays",
          "Itemized pricing and country taxes",
        )}
        checked={active}
        onCheckedChange={toggle}
      />
      {active &&
        (!candidates.length ? (
          <Alert tone="warning">
            {t(
              "Dans Taxes, ajoutez une règle active pour pouvoir créer la facture.",
              "Add an active rule under Taxes to create the invoice.",
            )}
          </Alert>
        ) : (
          <>
            <Field label={t("Pays de taxation", "Tax country")}>
              <Select
                required
                name="country"
                value={country}
                onChange={(e) => select(e.target.value)}
              >
                <option value="" disabled>
                  {t("Choisir le pays", "Select country")}
                </option>
                {candidates.map((o) => (
                  <option key={o.code} value={o.code}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </Field>
            {country && <Composer {...props} country={country} key={country} />}
          </>
        ))}
    </>
  );
}
function Composer({
  t,
  plan,
  panel,
  scope,
  country,
}: Props & { country: string }) {
  const rules = panel.taxRules.filter(
    (r) => r.enabled && r.country === country,
  );
  const plans = panel.plans.filter(
    (p) =>
      !p.archived &&
      p.currency === plan.currency &&
      p.cadence === plan.cadence &&
      p.trialDays === plan.trialDays,
  );
  const blank = (p: Plan): Row => ({
    planId: p.id,
    version: rules[0].version,
    category: rules[0].category,
    quantity: 1,
    pricing: "inclusive",
  });
  const [lines, set] = useState([blank(plan)]);
  const basket = { country, lines };
  const change = (i: number, v: Partial<Row>) =>
    set(lines.map((l, j) => (i === j ? { ...l, ...v } : l)));
  const q = useQuery({
    queryKey: ["billing", scope, "preview", basket],
    queryFn: async () => {
      const r = await call(scope, { action: "preview", basket });
      if (!("country" in r)) throw Error("invalid_request");
      return r;
    },
    enabled: lines.every(
      (l) =>
        Number.isInteger(l.quantity) && l.quantity > 0 && l.quantity <= 10000,
    ),
    gcTime: 0,
    staleTime: 30000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const amount = (amount: number) =>
    money({ amount, currency: plan.currency }, t);
  return (
    <section className="p-stack fiscalEditor">
      <small>
        {t(
          "Cette règle remplace la taxe du tarif. Pour un prix HT, la taxe s’ajoute au montant affiché. Les lignes et les taux resteront fixes pendant le contrat.",
          "This rule replaces the plan’s tax. Tax is added to prices that exclude it. Line items and rates stay fixed for this contract.",
        )}
      </small>
      {lines.map((l, i) => (
        <div className="billPrice" key={i}>
          <div className="subBar">
            <strong>
              {t("Ligne ", "Line ")}
              {i + 1}
            </strong>
            {i > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={t("Retirer la ligne ", "Remove line ") + (i + 1)}
                onClick={() => set(lines.filter((_, j) => i !== j))}
              >
                <Trash2 />
              </Button>
            )}
          </div>
          <Field label={t("Tarif", "Price")}>
            <Select
              name={"linePlan" + i}
              disabled={i === 0}
              value={l.planId}
              onChange={(e) => change(i, { planId: e.target.value })}
            >
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.product} · {p.name} · {money(p, t)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="accessGrid">
            <Field label={t("Quantité", "Quantity")}>
              <Input
                name={"quantity" + i}
                type="number"
                min={1}
                max={10000}
                required
                value={l.quantity || ""}
                onChange={(e) =>
                  change(i, { quantity: Number(e.target.value) })
                }
              />
            </Field>
            <Field label={t("Prix saisi", "Price basis")}>
              <Select
                name={"pricing" + i}
                value={l.pricing}
                onChange={(e) =>
                  change(i, { pricing: e.target.value as Row["pricing"] })
                }
              >
                <option value="inclusive">{t("TTC", "Tax included")}</option>
                <option value="exclusive">{t("HT", "Tax excluded")}</option>
              </Select>
            </Field>
          </div>
          <Field label={t("Règle fiscale", "Tax rule")}>
            <Select
              name={"category" + i}
              value={l.category}
              onChange={(e) => {
                const r = rules.find((r) => r.category === e.target.value)!;
                change(i, { category: r.category, version: r.version });
              }}
            >
              {rules.map((r) => (
                <option key={r.id} value={r.category}>
                  {r.category} · {r.label} ·{" "}
                  {(r.taxBps / 100).toLocaleString(t("fr", "en"))} %
                </option>
              ))}
            </Select>
          </Field>
          {q.data && (
            <div className="subBar">
              <small>
                {t("Taxe", "Tax")} · {amount(q.data.lines[i].tax)}
              </small>
              <b>{amount(q.data.lines[i].total)}</b>
            </div>
          )}
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        disabled={lines.length >= 20}
        onClick={() =>
          set([
            ...lines,
            blank(
              plans.find((p) => !lines.some((l) => l.planId === p.id)) ?? plan,
            ),
          ])
        }
      >
        <Plus />
        {t("Ajouter une ligne", "Add line")}
      </Button>
      {q.isError ? (
        <Alert>{message(q.error.message, t)}</Alert>
      ) : q.data ? (
        <div className="billAmount" aria-live="polite">
          <small>
            {t("Total HT", "Net total")} · {amount(q.data.net)}　
            {t("Taxes", "Tax")} · {amount(q.data.tax)}
          </small>
          <div className="subBar">
            <b>{t("Total TTC", "Gross total")}</b>
            <strong>{amount(q.data.total)}</strong>
          </div>
          <input type="hidden" name="basket" value={JSON.stringify(basket)} />
          {q.data.lines.some((l) => l.rule?.treatment === "reverse_charge") && (
            <small>
              {t(
                "Identifiant fiscal du client requis.",
                "Customer tax ID required.",
              )}
            </small>
          )}
        </div>
      ) : (
        <small role="status">
          {t("Vérification des lignes…", "Checking items…")}
        </small>
      )}
    </section>
  );
}

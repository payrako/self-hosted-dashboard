import { useState } from "react";
import { Badge, Button, Card, Field, Input, Select, Switch } from "@payrako/ui";
import { Globe2, Pencil, Plus } from "lucide-react";
import { useAccount } from "../../access/context";
import type { T } from "../../lib";
import type { Panel, Rule, Task } from "./model";

const labels = (t: T) => ({
  taxable: t("Taxable", "Taxable"),
  reverse_charge: t("Autoliquidation", "Reverse charge"),
  exempt: t("Exonération", "Exempt"),
});

export function Taxes({
  panel,
  t,
  enabled,
  open,
}: {
  panel: Panel;
  t: T;
  enabled: boolean;
  open: (task: Task) => void;
}) {
  const { countryOptions } = useAccount()!;
  const [country, select] = useState("");
  const all = panel.taxRules ?? [];
  const countries = countryOptions.filter((o) =>
    all.some((r) => r.country === o.code),
  );
  return (
    <div className="p-stack">
      <div className="subBar">
        <Select
          aria-label={t("Filtrer les pays", "Filter countries")}
          className="taxCountry"
          value={country}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">{t("Tous les pays", "All countries")}</option>
          {countries.map((o) => (
            <option value={o.code} key={o.code}>
              {o.label}
            </option>
          ))}
        </Select>
        <Button disabled={!enabled} onClick={() => open({ kind: "tax" })}>
          <Plus />
          {t("Ajouter une règle", "Add tax rule")}
        </Button>
      </div>
      {!all.length ? (
        <Card className="subEmpty">
          <span className="accessSymbol">
            <Globe2 />
          </span>
          <h3>{t("Quel pays facturez-vous ?", "Where do you charge tax?")}</h3>
          <p>
            {t(
              "Définissez un taux par pays et par catégorie pour créer vos factures détaillées.",
              "Set rates by country and category to create itemized invoices.",
            )}
          </p>
        </Card>
      ) : (
        <>
          <small>
            {t(
              "Vérifiez les taux avant publication. Chaque version s’applique aux nouveaux contrats.",
              "Verify rates before publishing. Each revision applies to new agreements.",
            )}
          </small>
          {countries
            .filter((o) => !country || o.code === country)
            .map((o) => (
              <Card className="billProduct taxGroup" key={o.code}>
                <div className="subLine">
                  <span className="accessSymbol">{o.code}</span>
                  <h3>{o.label}</h3>
                </div>
                {all
                  .filter((r) => r.country === o.code)
                  .map((r) => (
                    <div className="taxRow" key={r.id}>
                      <div>
                        <strong>{r.label}</strong>
                        <small>
                          {r.category} · v{r.version}
                        </small>
                      </div>
                      <div>
                        {labels(t)[r.treatment]}
                        <small>{r.basis}</small>
                      </div>
                      <b>{(r.taxBps / 100).toLocaleString(t("fr", "en"))} %</b>
                      <Badge tone={r.enabled ? "success" : "neutral"}>
                        {r.enabled
                          ? t("Active", "Active")
                          : t("Inactive", "Inactive")}
                      </Badge>
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={
                          t("Modifier ", "Edit ") + r.country + " " + r.category
                        }
                        disabled={!enabled}
                        onClick={() => open({ kind: "tax", rule: r })}
                      >
                        <Pencil />
                        {t("Modifier", "Edit")}
                      </Button>
                    </div>
                  ))}
              </Card>
            ))}
        </>
      )}
    </div>
  );
}

export function TaxFields({ t, rule }: { t: T; rule?: Rule }) {
  const { countryOptions } = useAccount()!;
  const [treatment, set] = useState<Rule["treatment"]>(
    rule?.treatment ?? "taxable",
  );
  return (
    <>
      <div className="accessGrid">
        <Field label={t("Pays de taxation", "Tax country")}>
          <Select
            name="country"
            required
            disabled={!!rule}
            defaultValue={rule?.country ?? ""}
          >
            <option value="" disabled>
              {t("Choisir le pays", "Select country")}
            </option>
            {countryOptions.map((o) => (
              <option key={o.code} value={o.code}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("Code de catégorie", "Category code")}>
          <Input
            name="category"
            required
            readOnly={!!rule}
            maxLength={32}
            pattern="[a-z][a-z0-9_\-]{0,31}"
            defaultValue={rule?.category}
            placeholder="standard"
          />
        </Field>
      </div>
      <Field label={t("Nom de la taxe", "Tax name")}>
        <Input
          name="label"
          required
          maxLength={32}
          placeholder={t("TVA", "VAT")}
          defaultValue={rule?.label}
        />
      </Field>
      <div className="accessGrid">
        <Field label={t("Régime fiscal", "Tax treatment")}>
          <Select
            name="treatment"
            value={treatment}
            onChange={(e) => set(e.target.value as Rule["treatment"])}
          >
            {Object.entries(labels(t)).map(([id, label]) => (
              <option value={id} key={id}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("Taux (%)", "Rate (%)")}>
          <Input
            key={treatment}
            name="tax"
            required
            inputMode="decimal"
            maxLength={6}
            readOnly={treatment !== "taxable"}
            defaultValue={
              treatment !== "taxable" ? "0" : rule ? rule.taxBps / 100 : ""
            }
          />
        </Field>
      </div>
      <Field label={t("Mention sur la facture", "Invoice statement")}>
        <Input
          name="basis"
          defaultValue={rule?.basis}
          required={treatment !== "taxable"}
          maxLength={100}
          placeholder={t(
            "Référence légale ou motif d’exonération",
            "Legal reference or exemption reason",
          )}
        />
      </Field>
      {treatment === "reverse_charge" && (
        <small>
          {t(
            "L’identifiant fiscal du client sera obligatoire.",
            "A customer tax ID will be required.",
          )}
        </small>
      )}
      <Switch
        name="enabled"
        label={t(
          "Disponible pour les nouveaux contrats",
          "Available for new agreements",
        )}
        defaultChecked={rule?.enabled ?? true}
      />
    </>
  );
}

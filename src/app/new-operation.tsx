import { DirectFields, useDirectPayment } from "./direct-payment";
import { useState } from "react";
import { Button, Select, Input, Field, Alert } from "@payrako/ui";
import { FlaskConical } from "lucide-react";
import { localized, money, currencies, type T } from "./lib";
import { useAccount } from "./access/context";
export default function NewOperation({
  t,
  en,
  initial,
  busy,
  error,
  create,
}: {
  t: T;
  en: boolean;
  initial: string;
  busy: boolean;
  error: string;
  create: (body: Record<string, unknown>) => void;
}) {
  const direct = useDirectPayment();
  const account = useAccount();
  const [kind, set] = useState(initial),
    [amount, change] = useState("4900"),
    [currency, unit] = useState<string>(account?.merchant?.currency ?? "EUR");
  const isDirect = kind === "payment" && !!direct.provider;
  const valid =
    (!isDirect || direct.valid) &&
    /^[0-9]+$/.test(amount) &&
    Number.isSafeInteger(Number(amount)) &&
    Number(amount) > 0 &&
    Number(amount) <= 999999999999;
  const other: Record<string, Record<string, unknown>> = {
    split: { beneficiaries: ["sim_a", "sim_b", "sim_c"] },
    payout: { to: "sim_b" },
    transfer: { from: "sim_a", to: "sim_b" },
    recurring: { mandate: "sim_demo" },
  };
  return (
    <form
      className="p-stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (busy || !valid) return;
        create({
          ...Object.fromEntries(new FormData(e.currentTarget)),
          ...other[kind],
          ...(isDirect ? direct.command : {}),
          kind,
          amount: Number(amount),
          currency,
        });
      }}
    >
      <Alert tone="info">
        <FlaskConical />
        {t(
          "Simulation uniquement. Aucun débit réel.",
          "Simulation only. No real charge.",
        )}
      </Alert>
      <Field label="Type">
        <Select
          value={kind}
          onChange={(e) => {
            set(e.target.value);
            direct.choose("");
          }}
        >
          {["payment", "split", "transfer", "payout", "recurring"].map((k) => (
            <option key={k} value={k}>
              {localized(k, t)}
            </option>
          ))}
        </Select>
      </Field>
      {kind === "payment" && (
        <DirectFields t={t} selection={direct} onCurrency={unit} />
      )}
      <div className="moneyFields">
        <Field
          label={t("Montant en unités mineures", "Amount in minor units")}
          error={
            valid
              ? undefined
              : t(
                  "Saisissez un nombre entier supérieur à zéro.",
                  "Enter a whole number greater than zero.",
                )
          }
        >
          <Input
            type="number"
            name="amount"
            min={1}
            max={999999999999}
            value={amount}
            onChange={(e) => change(e.target.value)}
            required
            aria-invalid={!valid}
          />
        </Field>
        <Field label={t("Devise", "Currency")}>
          <Select value={currency} onChange={(e) => unit(e.target.value)}>
            {(direct.selected?.currencies ?? currencies).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
      </div>
      {kind === "payment" && !isDirect && (
        <Field label="Capture">
          <Select name="capture">
            <option value="auto">{t("Automatique", "Automatic")}</option>
            <option value="manual">
              {t("Manuelle après autorisation", "Manual after authorization")}
            </option>
          </Select>
        </Field>
      )}
      {!isDirect && (
        <Field label={t("Scénario", "Scenario")}>
          <Select key={kind} name="scenario">
            {kind === "payment" && (
              <option value="action">
                {t("Confirmation du client", "Customer action")}
              </option>
            )}
            <option value="normal">{t("Succès", "Success")}</option>
            <option value="timeout">
              {t("Réponse perdue", "Lost response")}
            </option>
            <option value="decline">{t("Refus", "Decline")}</option>
            <option value="unavailable">
              {t("Premier PSP indisponible", "First PSP unavailable")}
            </option>
          </Select>
        </Field>
      )}
      {kind === "payout" && (
        <small>
          {t(
            "Une autre personne devra approuver cette demande via l’API.",
            "Another person will need to approve this request through the API.",
          )}
        </small>
      )}
      {other[kind] && (
        <small>
          {t("Références de test", "Test references")} ·{" "}
          {Object.values(other[kind]).flat().join(" → ")}
        </small>
      )}
      {error && <Alert>{error}</Alert>}
      <Button type="submit" loading={busy} disabled={!valid}>
        {t("Lancer la simulation", "Run simulation")}{" "}
        {valid && " · " + money(amount, currency, en)}
      </Button>
    </form>
  );
}

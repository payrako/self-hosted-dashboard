import { OperatorSelect } from "./operator-select";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Select, Input, Field } from "@payrako/ui";
import { request, type T } from "./lib";
import { processorName } from "./processors";

type DirectSpec = {
  methods: string[];
  currencies: string[];
  phonePattern: string;
};
type Accounts = { enabled: string[]; direct?: Record<string, DirectSpec> };

export function useDirectPayment() {
  const { data } = useQuery({
    queryKey: ["accounts"],
    queryFn: () => request<Accounts>("accounts"),
  });
  const [provider, setProvider] = useState("");
  const [method, setMethod] = useState("");
  const [phone, setPhone] = useState("");
  const choices = Object.entries(data?.direct ?? {}).filter(([id]) =>
    data?.enabled.includes(id),
  );
  const selected = choices.find(([id]) => provider === id)?.[1];
  const valid =
    !!selected &&
    selected.methods.includes(method) &&
    new RegExp(selected.phonePattern).test(phone);
  function choose(id: string) {
    setProvider(id);
    setPhone("");
    const spec = choices.find(([name]) => name === id)?.[1];
    setMethod(spec?.methods[0] ?? "");
    return spec?.currencies[0];
  }
  return {
    provider,
    selected,
    choices,
    method,
    setMethod,
    phone,
    setPhone,
    choose,
    valid: !provider || valid,
    command: provider
      ? {
          boundTo: provider,
          direct: { paymentMethod: method, payerPhone: phone },
        }
      : {},
  };
}
export function DirectFields({
  selection: d,
  t,
  onCurrency,
}: {
  selection: ReturnType<typeof useDirectPayment>;
  t: T;
  onCurrency: (currency: string) => void;
}) {
  if (!d.choices.length && !d.provider) return null;
  return (
    <>
      <Field label={t("Parcours de paiement", "Payment flow")}>
        <Select
          value={d.provider}
          onChange={(e) => {
            const currency = d.choose(e.target.value);
            if (currency) onCurrency(currency);
          }}
        >
          <option value="">
            {t("Routage automatique", "Automatic routing")}
          </option>
          {d.choices.map(([id]) => (
            <option key={id} value={id}>
              {processorName(id)} · {t("Paiement direct", "Direct payment")}
            </option>
          ))}
        </Select>
      </Field>
      {d.provider &&
        (d.selected ? (
          <div className="directFields">
            <Field label={t("Opérateur", "Operator")}>
              <OperatorSelect
                t={t}
                methods={d.selected.methods}
                value={d.method}
                onChange={d.setMethod}
              />
            </Field>
            <Field
              label={t("Numéro de test", "Test phone")}
              error={
                d.phone && !d.valid
                  ? t("Format de numéro invalide.", "Invalid phone format.")
                  : undefined
              }
            >
              <Input
                type="tel"
                autoComplete="off"
                required
                value={d.phone}
                maxLength={18}
                onChange={(e) => d.setPhone(e.target.value.replace(/\s/g, ""))}
                aria-invalid={!!d.phone && !d.valid}
                placeholder={
                  d.provider === "jeko" ? "+2250700000000" : undefined
                }
              />
            </Field>
            <small>
              {t(
                "Simulation locale. Saisissez un numéro fictif.",
                "Local simulation. Use a fictitious number.",
              )}
            </small>
          </div>
        ) : (
          <small role="alert">
            {t("Connecteur indisponible.", "Processor unavailable.")}
          </small>
        ))}
    </>
  );
}

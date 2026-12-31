import { useState } from "react";
import { PaymentMethodSelector } from "@payrako/ui";
import { methodName } from "./jeko/types";
import type { T } from "./lib";

type Props = { t: T; methods: readonly string[] } & (
  | { name?: never; value: string; onChange: (method: string) => void }
  | { name: "method"; value?: never; onChange?: never }
);

export function OperatorSelect({ t, methods, name, value, onChange }: Props) {
  const [selected, setSelected] = useState("");
  return (
    <PaymentMethodSelector
      name={name}
      required
      label={t("Opérateur", "Operator")}
      options={[
        {
          value: "",
          label: t("Choisir un opérateur", "Select an operator"),
          disabled: true,
        },
        ...methods.map((m) => ({ value: m, label: methodName(m) })),
      ]}
      value={value ?? selected}
      onChange={onChange ?? setSelected}
    />
  );
}

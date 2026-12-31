import { useState } from "react";
import {
  Button,
  CheckoutSheet,
  PaymentChoices,
  SegmentedControl,
  formatAmount,
} from "@payrako/ui";
import { ArrowRight, Eye } from "lucide-react";
import type { T } from "../../lib";
import type { Profile } from "./model";
export function Preview({ profile, t }: { profile: Profile; t: T }) {
  const [choice, setChoice] = useState(""),
    [rail, setRail] = useState("XOF");
  const tr: T = (fr, en) => (profile.locale === "fr" ? fr : en);
  const direct = profile.methods.filter((m) => m !== "hosted");
  const hosted = profile.methods.includes("hosted");
  const useHosted = hosted && (rail === "EUR" || !direct.length);
  const methods: string[] = useHosted ? ["hosted"] : direct;
  const amount = formatAmount(
    useHosted ? 500 : 800,
    useHosted ? "EUR" : "XOF",
    tr("fr-FR", "en-GB"),
  );
  const active = methods.includes(choice) ? choice : methods[0];
  return (
    <aside className="shopPreview p-stack">
      <div className="title">
        <h2>
          <Eye />
          {t("Aperçu", "Preview")}
        </h2>
        <SegmentedControl
          label={t("Devise de l’aperçu", "Preview currency")}
          value={useHosted ? "EUR" : "XOF"}
          onChange={setRail}
          options={[
            { value: "XOF", label: "XOF", disabled: !direct.length },
            { value: "EUR", label: "EUR / USD", disabled: !hosted },
          ]}
        />
      </div>
      <div lang={profile.locale}>
        <CheckoutSheet
          brand={profile}
          amount={amount}
          reference="CMD-1042"
          expiry={profile.minutes + " min"}
          label={tr("Total à payer", "Amount due")}
        >
          <div className="p-stack">
            <h3>{tr("Finaliser le paiement", "Complete payment")}</h3>
            <PaymentChoices
              methods={methods}
              selected={active}
              legend={tr("Moyen de paiement", "Payment method")}
              onSelect={setChoice}
              hosted={tr("Paiement en ligne", "Online payment")}
            />
            {!useHosted ? (
              <div className="shopSample">
                <span>{tr("Numéro Mobile Money", "Mobile Money number")}</span>
                <div>+225　│　07 00 00 00 00</div>
              </div>
            ) : (
              <p>
                {tr(
                  "Vous saisirez vos informations de paiement sur le site du prestataire.",
                  "You’ll enter your payment details on the provider’s website.",
                )}
              </p>
            )}
            <Button
              aria-disabled="true"
              tabIndex={-1}
              className="shopInert"
              size="lg"
            >
              {tr("Payer ", "Pay ") + amount}
              <ArrowRight />
            </Button>
          </div>
        </CheckoutSheet>
      </div>
      <small>
        {t(
          "Aperçu avec des données fictives. Aucun paiement ne sera envoyé.",
          "Preview with sample data. No payment will be sent.",
        )}
      </small>
    </aside>
  );
}

import {
  Badge,
  Button,
  Card,
  CodeBlock,
  formatAmount,
  formatInstant,
} from "@payrako/ui";
import { History, Terminal } from "lucide-react";
import type { T } from "../../lib";
import type { Settings } from "./model";
export function HistoryList({
  rows,
  t,
  cancel,
}: {
  rows: Settings["recent"];
  t: T;
  cancel?: (id: string) => void;
}) {
  const labels = {
    open: t("Ouvert", "Open"),
    submitted: t("Envoyé", "Submitted"),
    cancelled: t("Annulé", "Cancelled"),
    expired: t("Expiré", "Expired"),
    confirmed: t("Confirmé", "Confirmed"),
    authorized: t("Autorisé", "Authorized"),
    checking: t("Vérification", "Checking"),
    pending: t("En attente", "Pending"),
    unknown: t("À vérifier", "Unknown"),
    unavailable: t("Indisponible", "Unavailable"),
    declined: t("Refusé", "Declined"),
    rejected: t("Rejeté", "Rejected"),
  };
  const locale = t("fr-FR", "en-GB");
  return (
    <>
      <Card className="p-stack">
        <h2>
          <History />
          {t("Dernières sessions", "Latest sessions")}
        </h2>
        {rows.length === 0 ? (
          <p>
            {t(
              "Les huit derniers liens de paiement créés par votre serveur s’afficheront ici.",
              "Your eight most recent server-generated payment links will appear here.",
            )}
          </p>
        ) : (
          rows.map((item) => (
            <div key={item.id} className="shopHistory">
              <div>
                <b>{item.reference}</b>
                <small>
                  {formatInstant(item.createdAt, locale)} · v{item.version}
                </small>
              </div>
              <b>{formatAmount(item.amount, item.currency, locale)}</b>
              <Badge
                tone={
                  item.paymentStatus === "confirmed"
                    ? "success"
                    : item.status === "open"
                      ? "info"
                      : "neutral"
                }
              >
                {labels[item.paymentStatus ?? item.status]}
              </Badge>
              {item.status === "open" && cancel && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => cancel(item.id)}
                >
                  {t("Annuler le lien", "Cancel link")}
                </Button>
              )}
            </div>
          ))
        )}
      </Card>
      <Card className="p-stack">
        <h2>
          <Terminal />
          {t("Créer un lien côté serveur", "Create a link on your server")}
        </h2>
        <p>
          {t(
            "Utilisez le SDK Node et une clé de production avec le droit Encaissements. Envoyez uniquement le lien au payeur.",
            "Use the Node SDK and a live key with collection permissions. Share only the link with the payer.",
          )}
        </p>
        <CodeBlock>{`const session = await payrako.checkout.create({
  reference: order.reference, amount: order.amount, currency: order.currency
}, { idempotencyKey: order.key })`}</CodeBlock>
        <a href="/merchant.json" download="payrako-merchant.json">
          {t("Télécharger le contrat OpenAPI", "Download the OpenAPI contract")}
        </a>
      </Card>
    </>
  );
}

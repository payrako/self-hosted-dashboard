import {
  Badge,
  Button,
  Card,
  CopyButton,
  ProcessorIdentity,
} from "@payrako/ui";
import {
  ArrowUpRight,
  Send,
  Webhook,
  ShieldCheck,
  ChevronDown,
} from "lucide-react";
import type { T } from "../../lib";
import { processorName } from "../../processors";
import { stamp } from "../routing/model";
import type { View, Task } from "./model";

type Props = {
  t: T;
  view: View;
  edit: (task: Task) => void;
  test: () => void;
  connect: (id: string) => void;
  busy: boolean;
  testing: boolean;
};
export function Connections({
  view,
  t,
  edit,
  test,
  busy,
  testing,
  connect,
}: Props) {
  const { host, verifiedAt, version } = view.destination;
  return (
    <aside className="p-stack">
      <Card className="p-stack syncConnections">
        <h2>
          <Webhook />
          {t("Webhooks reçus", "Incoming webhooks")}
        </h2>
        {view.bindings.map(({ provider, webhook, path, connected }) => (
          <details className="syncEndpoint" key={provider}>
            <summary>
              <ProcessorIdentity name={provider} />
              <Badge
                tone={webhook ? "success" : connected ? "warning" : "neutral"}
              >
                {webhook
                  ? t("Clé en place", "Key saved")
                  : connected
                    ? t("Clé requise", "Key needed")
                    : t("Non connecté", "Offline")}
              </Badge>
              <ChevronDown size={15} />
            </summary>
            <div className="p-stack">
              <small>
                {t(
                  "Ajoutez ce chemin à l’origine HTTPS publique de Payrako dans votre espace PSP.",
                  "Append this path to Payrako’s public HTTPS origin in the provider dashboard.",
                )}
              </small>
              <div className="liveReference">
                <code>{path}</code>
                <CopyButton
                  value={path}
                  label={
                    t("Copier le chemin", "Copy path") +
                    " " +
                    processorName(provider)
                  }
                  copied={t("Copié", "Copied")}
                  failed={t("Erreur", "Failed")}
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => connect(provider)}
              >
                {t("Configurer", "Configure")} {processorName(provider)}
                <ArrowUpRight />
              </Button>
            </div>
          </details>
        ))}
      </Card>
      <Card className="p-stack syncConnections">
        <h2>
          <Send />
          {t("Vers votre serveur", "To your server")}
        </h2>
        {host ? (
          <>
            <div className="accessInfo">
              <div className="row">
                <b>{host}</b>
                <Badge tone={verifiedAt ? "success" : "warning"}>
                  {verifiedAt
                    ? t("Actif", "Active")
                    : t("À tester", "Test required")}
                </Badge>
              </div>
              <small>
                v{version}{" "}
                {verifiedAt
                  ? "· " + t("Vérifié le ", "Verified ") + stamp(verifiedAt, t)
                  : null}
              </small>
            </div>
            <details className="syncGuide" open={!verifiedAt}>
              <summary>
                <ShieldCheck size={16} />
                {t("Validation du test", "Test verification")}
              </summary>
              <p>
                {t(
                  "Vérifiez le corps brut avec verifySubscriptionWebhook du SDK Node (0.6 ou version ultérieure). Pour webhook.test, répondez avec un statut 2xx et copiez webhook-id dans l’en-tête Payrako-Ack.",
                  "Verify the raw body with verifySubscriptionWebhook from the Node SDK (0.6 or later). For webhook.test, return a 2xx status and copy webhook-id into the Payrako-Ack header.",
                )}
              </p>
            </details>
            <Button
              variant={verifiedAt ? "outline" : "primary"}
              disabled={busy || view.paused}
              loading={testing}
              onClick={test}
            >
              {t("Envoyer un test", "Send test")}
            </Button>
            <div className="title">
              <Button
                size="sm"
                variant="ghost"
                disabled={busy || view.paused}
                onClick={() => edit({ version, host, action: "destination" })}
              >
                {t("Remplacer", "Replace")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => edit({ version, host, action: "disconnect" })}
              >
                {t("Retirer", "Remove")}
              </Button>
            </div>
          </>
        ) : (
          <>
            <p>
              {t(
                "Recevez une notification signée à chaque changement de statut d’un paiement réel.",
                "Receive a signed notification whenever a live payment changes status.",
              )}
            </p>
            <Button
              variant="outline"
              disabled={busy || view.paused}
              onClick={() => edit({ version, host, action: "destination" })}
            >
              {t("Ajouter une destination", "Add destination")}
            </Button>
          </>
        )}
      </Card>
    </aside>
  );
}

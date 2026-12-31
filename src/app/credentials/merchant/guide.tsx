import { useState } from "react";
import {
  Card,
  CodeBlock,
  Button,
  Badge,
  CopyButton,
  Field,
  Select,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@payrako/ui";
import {
  BookOpen,
  ShieldCheck,
  Terminal,
  ArrowRight,
  Activity,
} from "lucide-react";
import type { Go } from "../../navigation";
import type { T } from "../../lib";
import type { Access } from "./api";

import { LimitDialog } from "./limits";
type Props = { t: T; go: Go; data: Access; done: () => void };
export function Limits({ t, go, data, done }: Props) {
  const [editing, edit] = useState<Access | null>(null);
  const {
    enabled,
    paused,
    mfa,
    usedToday,
    dailyLimit,
    requestsPerMinute,
    directMax,
    hostedMax,
  } = data;
  const ready = enabled && !paused && data.accepting;
  const number = new Intl.NumberFormat(t("fr-FR", "en-US"));
  return (
    <Card className="p-stack merchantLimits">
      <div className="title">
        <h2>
          <Activity />
          {t("Accès serveur", "Server access")}
        </h2>
        <div className="row">
          <Badge tone={ready ? "success" : "neutral"}>
            {paused || (enabled && !data.accepting)
              ? t("Suspendu", "Paused")
              : enabled
                ? t("Autorisé", "Enabled")
                : t("Désactivé", "Disabled")}
          </Badge>
          {enabled && mfa && !paused && (
            <Button variant="secondary" size="sm" onClick={() => edit(data)}>
              {t("Gérer les limites", "Manage limits")}
            </Button>
          )}
        </div>
      </div>
      {editing && (
        <LimitDialog
          data={editing}
          t={t}
          close={() => edit(null)}
          done={() => {
            edit(null);
            done();
          }}
        />
      )}
      {enabled && !paused && !data.accepting && (
        <p>
          {t(
            "Les nouvelles demandes sont suspendues. Vous pouvez toujours consulter les paiements.",
            "New requests are paused. You can still view payments.",
          )}
        </p>
      )}
      {!enabled ? (
        <p>
          {t(
            "L’opérateur doit autoriser ce marchand avant l’utilisation de clés réelles. Les exemples restent consultables.",
            "The operator must enable this merchant before live keys can be used. Examples are still available.",
          )}
        </p>
      ) : !mfa && !paused ? (
        <div className="title">
          <p>
            {t(
              "Activez la double authentification pour gérer les clés réelles.",
              "Enable two-factor authentication to manage live keys.",
            )}
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => go("settings", { section: "security" })}
          >
            <ShieldCheck />
            {t("Sécurité du compte", "Account security")}
          </Button>
        </div>
      ) : null}
      <div className="merchantQuota">
        <div className="title">
          <span>{t("Demandes du jour", "Requests today")}</span>
          <b>
            {number.format(usedToday)} / {number.format(dailyLimit)}
          </b>
        </div>
        <progress
          value={Math.min(usedToday, dailyLimit)}
          max={dailyLimit}
          aria-label={t("Quota journalier", "Daily quota")}
        />
        <small>
          {t(
            "Toutes clés confondues · réinitialisation à minuit UTC",
            "Across all keys · resets at midnight UTC",
          )}
        </small>
      </div>
      <dl className="credentialDates">
        <div>
          <dt>{t("Débit API", "API rate")}</dt>
          <dd>{requestsPerMinute} / min</dd>
        </div>
        <div>
          <dt>{t("Paiement direct", "Direct payment")}</dt>
          <dd>{number.format(directMax)} XOF</dd>
        </div>
        <div>
          <dt>{t("Lien de paiement", "Payment link")}</dt>
          <dd>{number.format(hostedMax / 100)} EUR / USD</dd>
        </div>
      </dl>
    </Card>
  );
}
const resource = "/v1/merchant/payments";
function examples(op: string) {
  const read = op === "list" || op === "get";
  const single = op === "get";
  const request =
    op === "direct"
      ? {
          reference: "ORDER-123",
          amount: 100,
          currency: "XOF",
          paymentMethod: "wave",
          customer: { phone: "<PHONE>" },
        }
      : {
          reference: "ORDER-123",
          amount: 100,
          currency: "EUR",
          paymentMethod: "hosted",
        };
  const path = single
    ? resource + "/$PAYMENT_ID"
    : resource + (read ? "?limit=10" : "");
  const curl = [
    `curl "$PAYRAKO_API_URL${path}"`,
    '  -H "Authorization: Bearer $PAYRAKO_SECRET_KEY"',
    ...(read
      ? []
      : [
          '  -H "Content-Type: application/json"',
          '  -H "Idempotency-Key: order-123-v1"',
          `  -d '${JSON.stringify(request, null, 2)}'`,
        ]),
  ].join(" \\\n");
  const method = single
    ? "get(process.env.PAYMENT_ID)"
    : read
      ? "list({ limit: 10 })"
      : `create(${JSON.stringify(request, null, 2)}, {
  idempotencyKey: "order-123-v1"
})`;
  const node = `import { Payrako } from "@payrako/node";

const payrako = new Payrako({
  apiKey: process.env.PAYRAKO_SECRET_KEY,
  baseUrl: process.env.PAYRAKO_API_URL
});

const result = await payrako.payments.${method};`;
  return { curl, node, read, single };
}
export function Guide({ t, go }: { t: T; go: Go }) {
  const [op, choose] = useState("list");
  const { curl, node, read, single } = examples(op);
  return (
    <div className="p-stack">
      <Card className="p-stack">
        <div className="title">
          <h2>
            <Terminal />
            {t("Intégration", "Integration")}
          </h2>
          <a className="credentialsDoc" href="/merchant.json" download>
            <BookOpen size={16} />
            OpenAPI 3.1
          </a>
        </div>
        <p>
          {t(
            "Sur votre serveur, définissez PAYRAKO_API_URL avec l’origine HTTPS de l’API et stockez la clé dans PAYRAKO_SECRET_KEY.",
            "On your server, set PAYRAKO_API_URL to the HTTPS API origin and store the key in PAYRAKO_SECRET_KEY.",
          )}
        </p>
        <Field label={t("Opération", "Operation")}>
          <Select value={op} onChange={(e) => choose(e.currentTarget.value)}>
            <option value="list">
              {t("Lister les paiements", "List payments")}
            </option>
            <option value="get">
              {t("Consulter un paiement", "Retrieve payment")}
            </option>
            <option value="direct">
              {t("Encaisser avec Jèko · XOF", "Collect with Jèko · XOF")}
            </option>
            <option value="hosted">
              {t("Créer un lien · EUR ou USD", "Create link · EUR or USD")}
            </option>
          </Select>
        </Field>
        <div className="row">
          <Badge tone={read ? "success" : "warning"} dot={false}>
            {read ? "GET" : "POST"}
          </Badge>
          <code>
            {resource}
            {single ? "/{id}" : ""}
          </code>
        </div>
        <Tabs defaultValue="node">
          <TabsList variant="line" aria-label={t("Langage", "Language")}>
            <TabsTrigger value="node">Node.js</TabsTrigger>
            <TabsTrigger value="curl">cURL</TabsTrigger>
          </TabsList>
          {Object.entries({ node, curl }).map(([name, code]) => (
            <TabsContent value={name} key={name}>
              <div className="p-stack">
                <CodeBlock>{code}</CodeBlock>
                <CopyButton
                  value={code}
                  label={t("Copier l’exemple", "Copy example")}
                  copied={t("Copié", "Copied")}
                  failed={t("Erreur", "Failed")}
                >
                  {t("Copier l’exemple", "Copy example")}
                </CopyButton>
              </div>
            </TabsContent>
          ))}
        </Tabs>
        {read ? (
          <p>
            {t(
              "La lecture couvre uniquement les paiements créés par cette API.",
              "Only payments created with this API are included.",
            )}
          </p>
        ) : (
          <>
            <p>
              {op === "direct"
                ? t(
                    "Renseignez un numéro ivoirien au format +225. Le montant est en francs CFA.",
                    "Use a +225 phone number. The amount is in XOF.",
                  )
                : t(
                    "Publiez d’abord une règle Stripe ou Adyen. Le montant est en centimes.",
                    "First publish a Stripe or Adyen policy. Use integer cents.",
                  )}
            </p>
            <p>
              {t(
                "Avec une clé autorisée, cet exemple peut déclencher un paiement réel. Utilisez une référence et une clé d’idempotence uniques par commande. Réutilisez-les pour toute nouvelle tentative sur cette commande.",
                "With an authorized key, this example can start a live payment. Use a unique reference and idempotency key for each order. Reuse both when retrying that order.",
              )}
            </p>
          </>
        )}
      </Card>
      <Button
        variant="secondary"
        onClick={() => go("reviews", { status: "live" })}
      >
        {t("Suivre les paiements", "Monitor payments")}
        <ArrowRight />
      </Button>
    </div>
  );
}

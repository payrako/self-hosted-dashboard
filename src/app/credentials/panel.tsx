import { useEffect, useState, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  PaymentLogo,
  Alert,
  Badge,
  Button,
  Card,
  CodeBlock,
  CopyButton,
  EmptyState,
  IconButton,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@payrako/ui";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  History,
  KeyRound,
  LockKeyhole,
  Plus,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Trash2,
  Vault,
} from "lucide-react";
import { date, type T } from "../lib";
import { processorName } from "../processors";
import type { Go } from "../navigation";
import { useAccount, usePermissions } from "../access/context";
import { BankEntry } from "./settlements/panel";
import { MonitorEntry } from "./monitor/entry";
import { RoutingEntry } from "./routing/panel";
import { LivePanel, LiveEntry } from "./live/panel";
import { activeProvider, liveEvents } from "./live/model";
import { BillingCenter } from "./billing/panel";
import { SubscriptionCenter } from "./subscriptions/panel";
import { DisputeCenter } from "./disputes/panel";
import { RefundCenter } from "./refunds/panel";
import { CheckoutPanel } from "./checkout/panel";
import { Guide, Limits } from "./merchant/guide";
import { snapshot } from "./merchant/api";
import { CredentialDialog } from "./dialog";
import {
  actionNames,
  credentials,
  explain,
  permissionNames,
  type Inventory,
  type Key,
  type Task,
} from "./model";

type Props = { t: T; go: Go };
type Content = { data: Inventory; t: T; open: (task: Task) => void };
const timestamp = (at: string, t: T) => date(at, t("fr", "en") === "en", true);
type ListProps = Omit<Content, "data"> & {
  data: { keys: Key[]; paused: boolean };
  live?: boolean;
  disabled?: boolean;
};
function KeyLine({ item, t, open, data, disabled }: ListProps & { item: Key }) {
  const states = {
    active: t("Active", "Active"),
    retiring: t("En transition", "Retiring"),
    replaced: t("Remplacée", "Replaced"),
    expired: t("Expirée", "Expired"),
    revoked: t("Révoquée", "Revoked"),
  };
  const labels = permissionNames(t);
  const active = item.state === "active",
    retiring = item.state === "retiring";
  const cutoff = item.revokedAt ?? item.retireAt ?? item.expiresAt;
  const timeLabel = active
    ? t("Expire le", "Expires")
    : retiring
      ? t("Fin de transition", "Retires")
      : states[item.state];
  return (
    <div className="credentialKey">
      <div className="title">
        <div className="row">
          <h3>{item.name}</h3>
          <Badge tone={active ? "success" : retiring ? "warning" : "neutral"}>
            {states[item.state]}
          </Badge>
        </div>
        <div className="row">
          {active && !data.paused && !disabled && (
            <>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => open({ action: "edit", item })}
                aria-label={t("Modifier ", "Edit ") + item.name}
              >
                {t("Modifier", "Edit")}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => open({ action: "rotate", item })}
                aria-label={t("Renouveler ", "Rotate ") + item.name}
              >
                <RefreshCw />
                {t("Renouveler", "Rotate")}
              </Button>
            </>
          )}
          {(active || retiring) && (
            <Button
              className="accessDanger"
              variant="ghost"
              size="sm"
              aria-label={t("Révoquer ", "Revoke ") + item.name}
              onClick={() => open({ action: "revoke", item })}
            >
              {t("Révoquer", "Revoke")}
            </Button>
          )}
        </div>
      </div>
      <code>{item.prefix}••••••••</code>
      <div className="row">
        {item.scopes.map((s) => (
          <Badge key={s} dot={false}>
            {labels[s]}
          </Badge>
        ))}
      </div>
      <dl className="credentialDates">
        <div>
          <dt>{t("Créée par", "Created by")}</dt>
          <dd title={timestamp(item.createdAt, t)}>{item.creator}</dd>
        </div>
        <div>
          <dt>{t("Dernier usage", "Last used")}</dt>
          <dd>
            {item.lastUsedAt
              ? timestamp(item.lastUsedAt, t)
              : t("Jamais", "Never")}
          </dd>
        </div>
        <div>
          <dt>{timeLabel}</dt>
          <dd>{timestamp(cutoff, t)}</dd>
        </div>
      </dl>
    </div>
  );
}
function KeyList(props: ListProps) {
  const { data, t, open } = props;
  const active = data.keys.filter((k) =>
    ["active", "retiring"].includes(k.state),
  );
  const past = data.keys.filter((k) => !active.includes(k));
  return (
    <div className="p-stack">
      <Card className="p-stack">
        <div className="title">
          <h2>
            <KeyRound />
            {props.live
              ? t("Clés réelles", "Live keys")
              : t("Clés API", "API keys")}
            <Badge dot={false}>{active.length}</Badge>
          </h2>
          <Button
            onClick={() => open({ action: "issue" })}
            disabled={data.paused || props.disabled}
          >
            <Plus />
            {props.live
              ? t("Créer une clé réelle", "Create live key")
              : t("Créer une clé", "Create key")}
          </Button>
        </div>
        {active.length === 0 ? (
          <div className="credentialEmpty">
            <span className="keyArt">
              <KeyRound aria-hidden="true" size={30} />
            </span>
            <h3>{t("Connectez votre serveur", "Connect your server")}</h3>
            <p>
              {t(
                "Créez une clé API pour connecter votre application au compte de ce marchand.",
                "Create an API key to connect your application to this merchant account.",
              )}
            </p>
          </div>
        ) : (
          active.map((item) => <KeyLine key={item.id} item={item} {...props} />)
        )}
      </Card>
      {!!past.length && (
        <Card>
          <details className="pastKeys">
            <summary>
              <History size={17} />
              {t("Anciennes clés", "Previous keys")} · {past.length}
              <ChevronDown size={16} />
            </summary>
            {past.map((item) => (
              <KeyLine key={item.id} item={item} {...props} />
            ))}
          </details>
        </Card>
      )}
    </div>
  );
}
function Keys(props: Content) {
  const origin = useAccount()?.publicApiOrigin ?? "http://127.0.0.1:4600";
  const command = `curl ${origin}/v1/operations \\\n  -H "Authorization: Bearer $PAYRAKO_API_KEY"`;

  const { t } = props;
  return (
    <div className="credentialsLayout">
      <KeyList {...props} />
      <div className="p-stack">
        <Card className="p-stack">
          <h2>
            <Terminal />
            {t("Tester l’API", "Test the API")}
          </h2>
          <p>
            {t(
              "Sur votre serveur, placez la clé dans la variable d’environnement",
              "On your server, store your key in",
            )}{" "}
            <code>PAYRAKO_API_KEY</code>
            {t(
              ", puis listez les opérations du marchand.",
              ", then list the merchant’s operations.",
            )}
          </p>
          <CodeBlock>{command}</CodeBlock>
          <div className="title">
            <CopyButton
              value={command}
              label={t("Copier la commande", "Copy command")}
              copied={t("Copiée", "Copied")}
              failed={t("Copie impossible", "Copy failed")}
            >
              {t("Copier", "Copy")}
            </CopyButton>
            <a className="credentialsDoc" href="/openapi.json" download>
              <BookOpen size={16} /> OpenAPI 3.1
            </a>
          </div>
        </Card>
        <div className="credentialHint">
          <ShieldCheck aria-hidden="true" size={18} />
          <p>
            {t(
              "Une clé donne accès à un seul marchand. Sa valeur est affichée uniquement lors de sa création.",
              "Each key belongs to one merchant. Its value is shown only at creation.",
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
function Providers({ data, t, open, go }: Content & { go: Go }) {
  const profiles = [...data.profiles].sort((a, b) =>
    a.mode.localeCompare(b.mode),
  );
  const orphaned = data.credentials.filter(
    (c) => !profiles.some((p) => p.id === c.provider),
  );
  return (
    <Card className="p-stack">
      <div className="title">
        <h2>
          <Vault />
          {t("Identifiants de test", "Test credentials")}
        </h2>
        <Button variant="secondary" onClick={() => go("processors")}>
          {t("Voir les connecteurs", "View connectors")}
          <ArrowRight />
        </Button>
      </div>
      <p>
        {t(
          "Les identifiants sont chiffrés dans le coffre. La vérification locale ne déclenche aucun paiement.",
          "Credentials are encrypted in the vault. The local check won’t trigger a payment.",
        )}
      </p>
      {!data.available && (
        <Alert tone="warning">
          {t(
            "Coffre verrouillé. Configurez la clé du coffre sur l’API et le worker.",
            "Vault locked. Configure the vault key on both the API and the worker.",
          )}
        </Alert>
      )}
      {profiles.map((profile) => {
        const entry = data.credentials.find((c) => c.provider === profile.id);
        const configured = !!entry && !entry.revokedAt;
        const name = processorName(profile.id);
        const change = (action: "store" | "forget" | "check") =>
          open({ action, profile, entry });
        const canWrite = !data.paused && data.available;
        return (
          <div className="providerRow" key={profile.id}>
            <PaymentLogo name={profile.id} variant="full" />
            <div className="accessInfo">
              <div className="row">
                <h3>{name}</h3>
                <Badge tone={configured ? "success" : "neutral"}>
                  {configured
                    ? t("Enregistré", "Stored")
                    : entry
                      ? t("Supprimé", "Removed")
                      : t("À configurer", "Not set up")}
                </Badge>
              </div>
              <small>
                {profile.mode === "emulator"
                  ? t(
                      "Simulateur local · Paiement direct",
                      "Local emulator · Direct payment",
                    )
                  : t(
                      "Adaptateur hébergé · Identifiants de test uniquement",
                      "Hosted adapter · Test credentials only",
                    )}
              </small>
              {configured && (
                <small>
                  v{entry.version} · {timestamp(entry.changedAt, t)}{" "}
                  {entry.checkedAt &&
                    " · " +
                      t("Vérifié le ", "Checked ") +
                      timestamp(entry.checkedAt, t)}
                </small>
              )}
              {configured && entry.usedAt && (
                <small>
                  {t("Dernier usage", "Last used")} ·{" "}
                  {timestamp(entry.usedAt, t)}
                </small>
              )}
            </div>
            <div className="row">
              {configured && (
                <Button
                  variant="ghost"
                  disabled={!canWrite}
                  onClick={() => change("check")}
                  aria-label={t("Vérifier ", "Check ") + name}
                >
                  <ShieldCheck />
                  {t("Vérifier", "Check")}
                </Button>
              )}
              <Button
                variant="secondary"
                onClick={() => change("store")}
                disabled={!canWrite}
                aria-label={
                  (configured
                    ? t("Remplacer ", "Replace ")
                    : t("Configurer ", "Configure ")) + name
                }
              >
                {configured
                  ? t("Remplacer", "Replace")
                  : t("Configurer", "Configure")}
              </Button>
              {configured && (
                <IconButton
                  className="accessDanger"
                  label={t("Supprimer ", "Remove ") + name}
                  onClick={() => change("forget")}
                >
                  <Trash2 />
                </IconButton>
              )}
            </div>
          </div>
        );
      })}
      {orphaned
        .filter((c) => !c.revokedAt)
        .map((entry) => (
          <div className="accessRow" key={entry.provider}>
            <strong>{processorName(entry.provider)}</strong>
            <small>{t("Connecteur désactivé", "Connector disabled")}</small>
            <Button
              variant="outline"
              onClick={() =>
                open({
                  action: "forget",
                  entry,
                  profile: { id: entry.provider, fields: [], mode: "emulator" },
                })
              }
            >
              {t("Supprimer", "Remove")}
            </Button>
          </div>
        ))}
      <div className="credentialHint">
        <LockKeyhole size={17} />
        <p>
          {t(
            "L’enregistrement ne modifie pas le routage. Stripe et Adyen restent hors du routage simulé. Ici, Jèko utilise l’émulateur local.",
            "Saving credentials leaves routing unchanged. Stripe and Adyen remain outside simulated routing. In this section, Jèko uses the local emulator.",
          )}
        </p>
      </div>
    </Card>
  );
}
function Journal({
  data,
  t,
}: {
  data: { keys: Key[]; events: Inventory["events"] };
  t: T;
}) {
  const names: Record<string, string> = {
    ...actionNames(t),
    ...liveEvents(t),
    "live.subscription.settings": t(
      "Réglages des abonnements",
      "Subscription settings",
    ),
    "live.subscription.link": t("Lien privé consulté", "Private link viewed"),
    "live.billing.unsubscribe": t(
      "Relances arrêtées par le client",
      "Reminders disabled by payer",
    ),
    "live.billing.settings": t(
      "Profil de facturation modifié",
      "Billing profile updated",
    ),
    "live.billing.credit": t("Avoir émis", "Credit note issued"),
    "live.billing.credit_pdf": t("Avoir consulté", "Credit note accessed"),
    "live.billing.refundCredit": t(
      "Remboursement d’avoir demandé",
      "Credit note refund requested",
    ),
    "live.billing.tax": t("Règle fiscale publiée", "Tax rule published"),
    "live.billing.plan": t("Tarif publié", "Price published"),
    "live.billing.product": t("Produit ajouté", "Product created"),
    "live.billing.quote": t(
      "Changement de tarif proposé",
      "Price change proposed",
    ),
    "live.billing.archive": t("Élément archivé", "Item archived"),
    "live.billing.pdf": t("Facture consultée", "Invoice accessed"),
    "live.billing.enroll": t(
      "Contrat de facturation créé",
      "Billing agreement created",
    ),
    "live.subscription.trial": t("Essai commencé", "Trial started"),
    "live.subscription.plan_changed": t(
      "Nouveau tarif accepté",
      "New price accepted",
    ),
    "live.subscription.created": t("Abonnement créé", "Subscription created"),
    "live.subscription.pause": t("Abonnement en pause", "Subscription paused"),
    "live.subscription.resume": t("Abonnement repris", "Subscription resumed"),
    "live.subscription.cancel": t(
      "Abonnement résilié",
      "Subscription cancelled",
    ),
    "live.subscription.payer_cancel": t(
      "Résiliation par le payeur",
      "Cancelled by payer",
    ),
    "live.subscription.paid": t("Échéance confirmée", "Payment verified"),
    "live.subscription.mandate_verified": t(
      "Autorisation vérifiée",
      "Authorization verified",
    ),
    "live.subscription.failed": t("Échéance refusée", "Payment declined"),
    "live.subscription.suspended": t(
      "Abonnement suspendu",
      "Subscription suspended",
    ),
    "live.subscription.renewal": t(
      "Renouvellement demandé",
      "Renewal requested",
    ),
    "live.subscription.review": t(
      "Échéance à vérifier",
      "Payment needs review",
    ),
    "live.subscription.due": t("Échéance à valider", "Payment due"),
    "live.subscription.expired": t("Lien expiré", "Expired link"),
    "live.subscription.enrollment": t(
      "Autorisation demandée",
      "Authorization requested",
    ),
    "live.subscription.approval": t("Échéance autorisée", "Approved by payer"),
    "live.dispute.settings": t("Réglages des litiges", "Dispute settings"),
    "live.dispute.webhook": t("Notification de litige", "Dispute notification"),
    "live.dispute.lookup": t("Litige vérifié", "Dispute verified"),
    "live.dispute.accept": t("Acceptation demandée", "Acceptance requested"),
    "live.dispute.defend": t("Défense demandée", "Defense requested"),
    "live.dispute.sent": t("Réponse transmise", "Response sent"),
    "live.dispute.failed": t("Réponse refusée", "Response rejected"),
    "live.refund.settings": t(
      "Réglages de remboursement modifiés",
      "Refund settings updated",
    ),
    "live.refund.unknown": t("Remboursement réservé", "Refund reserved"),
    "live.refund.pending": t("Remboursement en attente", "Refund pending"),
    "live.refund.succeeded": t("Remboursement confirmé", "Refund confirmed"),
    "live.refund.accepted": t("Remboursement accepté", "Refund accepted"),
    "live.refund.reversed": t("Retour de fonds", "Refund reversed"),
    "live.refund.failed": t("Échec du remboursement", "Refund failed"),
    "live.checkout.publish": t(
      "Thème du checkout enregistré",
      "Checkout theme saved",
    ),
    "live.checkout.cancel": t(
      "Lien de paiement annulé",
      "Checkout link cancelled",
    ),
    limits: t("Limites de l’API modifiées", "API limits updated"),
  };
  return (
    <Card className="p-stack">
      <h2>
        <History />
        {t("Historique des accès techniques", "Integration history")}
      </h2>
      {!data.events.length && (
        <EmptyState
          title={t("Aucune modification", "No changes yet")}
          description={t(
            "Les 50 dernières modifications des clés API et du coffre s’afficheront ici.",
            "The last 50 changes to API keys and the vault will appear here.",
          )}
        />
      )}
      {data.events.map((e, index) => {
        const key = data.keys.find((k) => k.id === e.subject);
        return (
          <div className="accessRow" key={index}>
            <span className="accessSymbol">
              {key ? <KeyRound /> : <Vault />}
            </span>
            <div className="accessInfo">
              <b>{names[e.action.replace(/^live\.key\./, "")] ?? e.action}</b>
              <small>
                {key
                  ? key.name + " · " + key.prefix
                  : e.action === "live.key.limits" ||
                      e.action === "live.checkout.publish" ||
                      e.action === "live.subscription.settings" ||
                      e.action === "live.dispute.settings" ||
                      e.action === "live.refund.settings"
                    ? t("Version ", "Version ") + e.subject
                    : e.action.startsWith("live.") && e.subject.includes("/")
                      ? processorName(e.subject.split("/")[0]) +
                        " · " +
                        e.subject.split("/")[1].slice(0, 8)
                      : processorName(e.subject)}{" "}
                · {e.actor ?? t("Système", "System")}
              </small>
            </div>
            <small>{timestamp(e.at, t)}</small>
          </div>
        );
      })}
    </Card>
  );
}
export function Integrations({ t, go, tab }: Props & { tab?: string }) {
  const account = useAccount()!;
  const { manage } = usePermissions();
  const merchant = account.merchant!;
  const scope = { person: account.data.me.person, merchant: merchant.id };
  const client = useQueryClient();
  const [task, setTask] = useState<Task | null>(null);
  const [focusAgreement, focus] = useState("");
  const [notice, say] = useState("");
  const close = useCallback(() => setTask(null), []);
  useEffect(() => {
    if (!notice) return;
    const handle = window.setTimeout(() => say(""), 5000);
    return () => window.clearTimeout(handle);
  }, [notice]);
  const production = merchant.selection.environment === "production";
  const live = production;
  const access = useQuery({
    queryKey: ["live-keys", scope],
    queryFn: () => snapshot(scope),
    enabled: manage && live,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: true,
  });
  const provider = production ? activeProvider(tab) : undefined;
  const inventory = useQuery({
    queryKey: ["credentials", scope],
    queryFn: () => credentials(scope),
    enabled: manage && !production,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: true,
  });
  if (!manage)
    return (
      <Card className="accessArea p-stack">
        <h2>
          <LockKeyhole />
          {t("Accès restreint", "Access restricted")}
        </h2>
        <p>
          {t(
            "Seuls les propriétaires et administrateurs peuvent gérer les clés et le coffre de ce marchand.",
            "Only owners and administrators can manage this merchant’s keys and vault.",
          )}
        </p>
        <Button variant="secondary" onClick={() => go("settings")}>
          {t("Mes accès", "My access")}
        </Button>
      </Card>
    );
  if (provider)
    return (
      <LivePanel
        key={scope.person + scope.merchant + provider}
        provider={provider}
        t={t}
        go={go}
        scope={scope}
      />
    );
  const query = production ? access : inventory;
  if (query.isError)
    return (
      <Alert>
        {explain(query.error.message, t)}{" "}
        <Button variant="secondary" onClick={() => void query.refetch()}>
          {t("Réessayer", "Retry")}
        </Button>
      </Alert>
    );
  if (!query.data) return <Skeleton className="skeleton" />;
  const data = query.data;
  const props = {
    t,
    open: (next: Task) => {
      say("");
      setTask(next);
    },
  };
  const tabs = {
    ...(production
      ? {
          merchant: t("API réelle", "Live API"),
          checkout: "Checkout",
          billing: t("Facturation", "Billing"),
          subscriptions: t("Abonnements", "Subscriptions"),
          disputes: t("Litiges", "Disputes"),
          refunds: t("Remboursements", "Refunds"),
        }
      : { keys: t("Clés API", "API keys") }),
    vault: t("Coffre PSP", "PSP vault"),
    audit: t("Journal", "History"),
  };
  const selected =
    tab && Object.hasOwn(tabs, tab) ? tab : production ? "merchant" : "keys";
  return (
    <div className="p-stack accessArea credentialsArea">
      <div className="title credentialHeader">
        <div className="accessInfo">
          <h2>{merchant.name}</h2>
          <div className="row">
            <code title={merchant.id}>{merchant.id}</code>
            <CopyButton
              value={merchant.id}
              label={t("Copier l’identifiant", "Copy merchant ID")}
              copied={t("Copié", "Copied")}
              failed={t("Erreur", "Failed")}
            />
          </div>
        </div>
        <IconButton
          variant="outline"
          label={t("Actualiser les accès", "Refresh access")}
          loading={query.isFetching}
          onClick={() => {
            void query.refetch();
            if (tab === "billing")
              void client.invalidateQueries({ queryKey: ["billing", scope] });
            if (tab === "subscriptions")
              void client.invalidateQueries({
                queryKey: ["subscriptions", scope],
              });
            if (tab === "disputes")
              void client.invalidateQueries({ queryKey: ["disputes", scope] });
            if (tab === "refunds")
              void client.invalidateQueries({ queryKey: ["refunds", scope] });
            if (tab === "checkout")
              void client.invalidateQueries({ queryKey: ["checkout", scope] });
          }}
        >
          <RefreshCw />
        </IconButton>
      </div>
      {data.paused && (
        <Alert tone="warning">
          {t(
            "Marchand suspendu. Vous pouvez révoquer une clé ou supprimer des identifiants.",
            "Merchant paused. You can revoke keys or remove credentials.",
          )}
        </Alert>
      )}
      <Tabs
        value={selected}
        onValueChange={(value) => {
          say("");
          close();
          go("developers", { status: value });
        }}
      >
        <TabsList
          variant="line"
          aria-label={t("Accès techniques", "Integration access")}
        >
          {Object.entries(tabs).map(([value, label]) => (
            <TabsTrigger value={value} key={value}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        {notice && (
          <div className="credentialNotice">
            <Alert tone="success">{notice}</Alert>
          </div>
        )}
        <TabsContent value="keys">
          {inventory.data && <Keys {...props} data={inventory.data} />}
        </TabsContent>
        <TabsContent value="merchant">
          {access.isError ? (
            <Alert>
              {explain(access.error.message, t)}{" "}
              <Button variant="secondary" onClick={() => void access.refetch()}>
                {t("Réessayer", "Retry")}
              </Button>
            </Alert>
          ) : !access.data ? (
            <Skeleton className="skeleton" />
          ) : (
            <div className="credentialsLayout">
              <div className="p-stack">
                <Limits
                  t={t}
                  data={access.data}
                  go={go}
                  done={() => {
                    say(t("Limites enregistrées", "Limits saved"));
                    void access.refetch();
                  }}
                />
                <KeyList
                  t={t}
                  data={access.data}
                  open={props.open}
                  live
                  disabled={!access.data.enabled || !access.data.mfa}
                />
                {access.data.events.length > 0 && (
                  <Journal t={t} data={access.data} />
                )}
              </div>
              <Guide t={t} go={go} />
            </div>
          )}
        </TabsContent>
        <TabsContent value="billing">
          <BillingCenter
            manage={(ref) => {
              focus(ref);
              go("developers", { status: "subscriptions" });
            }}
            {...{ scope, t, go }}
            key={scope.person + scope.merchant}
          />
        </TabsContent>
        <TabsContent value="subscriptions">
          <SubscriptionCenter
            initial={focusAgreement}
            {...{ scope, t, go }}
            key={scope.person + scope.merchant}
          />
        </TabsContent>
        <TabsContent value="disputes">
          <DisputeCenter
            {...{ scope, t, go }}
            key={scope.person + scope.merchant}
          />
        </TabsContent>
        <TabsContent value="refunds">
          <RefundCenter
            {...{ scope, t, go }}
            key={scope.person + scope.merchant}
          />
        </TabsContent>
        <TabsContent value="checkout">
          <CheckoutPanel
            scope={scope}
            t={t}
            go={go}
            key={scope.person + scope.merchant}
          />
        </TabsContent>
        <TabsContent value="vault">
          <div className="p-stack">
            {production && (
              <>
                <LiveEntry t={t} go={go} />
                <div className="row">
                  <RoutingEntry {...{ t, go }} />
                  <MonitorEntry {...{ t, go }} />
                  <BankEntry {...{ t, go }} />
                </div>
              </>
            )}
            {inventory.data && (
              <Providers {...props} data={inventory.data} go={go} />
            )}
          </div>
        </TabsContent>
        <TabsContent value="audit">
          <Journal t={t} data={data} />
        </TabsContent>
      </Tabs>
      {task && (
        <CredentialDialog
          {...{ t, task, close, live }}
          billing={access.data?.billingAvailable}
          subscriptions={access.data?.subscriptionsAvailable}
          disputes={access.data?.disputesAvailable}
          refunds={access.data?.refundsAvailable}
          done={() => {
            say(actionNames(t)[task.action]);
            if (live) {
              void access.refetch();
              return;
            }
            void inventory.refetch();
            void client.invalidateQueries({ queryKey: ["accounts"] });
          }}
        />
      )}
    </div>
  );
}

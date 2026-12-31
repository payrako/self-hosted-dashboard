import { useState, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  PaymentLogo,
  Card,
  Badge,
  Button,
  Alert,
  Skeleton,
  IconButton,
  CopyButton,
} from "@payrako/ui";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Plus,
  RefreshCw,
  Store,
  LockKeyhole,
  Webhook,
  ShieldCheck,
  Unplug,
  History,
  Smartphone,
  CreditCard,
} from "lucide-react";
import { type T, date } from "../../lib";
import type { Go } from "../../navigation";
import { useAccount } from "../../access/context";
import type { Scope } from "../../access/model";
import { processorName } from "../../processors";
import { methodName, xof, explanation } from "../../jeko/types";
import {
  liveMessage,
  liveTab,
  providers,
  formatHosted,
  type Provider,
  snapshot,
  execute,
  type View,
  type Task,
  type LiveItem,
} from "./model";
import { LiveDialog } from "./dialog";
import { MonitorEntry } from "../monitor/entry";
type Navigation = { t: T; go: Go };
export function LiveEntry({
  t,
  go,
  term = "",
  select,
}: Navigation & { term?: string; select?: (p: Provider) => void }) {
  const entries = providers.filter((p) => p.includes(term));
  if (!entries.length) return null;
  const subtitles = {
    jeko: t("Paiement direct · F CFA", "Direct payment · XOF"),
    stripe: "Checkout · EUR / USD",
    adyen: "Pay by Link · EUR / USD",
  };
  return (
    <div className="liveChoices">
      {entries.map((provider) => {
        const name = processorName(provider);
        return (
          <button
            key={provider}
            className="merchantEntry vaultEntry liveEntry"
            type="button"
            onClick={() =>
              select
                ? select(provider)
                : go("developers", { status: liveTab(provider) })
            }
          >
            <PaymentLogo name={provider} variant="full" />
            <span>
              <b>
                {name} · {t("Argent réel", "Real money")}
              </b>
              <small>{subtitles[provider]}</small>
            </span>
            <ArrowRight aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
const stamp = (iso: string, t: T) => date(iso, t("fr", "en") === "en", true);
function Reference({
  value,
  t,
  label,
}: {
  value: string;
  t: T;
  label: string;
}) {
  return (
    <div className="liveReference">
      <code>{value}</code>
      <CopyButton
        value={value}
        label={label}
        copied={t("Copié", "Copied")}
        failed={t("Erreur", "Failed")}
      />
    </div>
  );
}
function Receipt({
  item,
  provider,
  t,
  check,
  disabled,
}: {
  item: LiveItem;
  provider: Provider;
  t: T;
  check: () => void;
  disabled: boolean;
}) {
  const name = processorName(provider);
  const method = provider === "jeko" ? methodName(item.method) : name;
  const labels = {
    confirmed:
      provider === "adyen"
        ? t("Autorisé", "Authorised")
        : t("Confirmé", "Confirmed"),
    declined:
      provider === "jeko"
        ? t("Refusé", "Declined")
        : provider === "adyen"
          ? t("Lien expiré", "Expired link")
          : t("Expiré ou refusé", "Expired or declined"),
    unknown: t("À vérifier", "Needs review"),
    pending: t("En attente", "Pending"),
    rejected: t("Rejeté", "Rejected"),
  };
  const open = item.status === "pending" || item.status === "unknown";
  const due =
    item.checkAfter && new Date(item.checkAfter).getTime() > Date.now();
  const action = item.nextAction;
  return (
    <article className="liveReceipt">
      <div className="title">
        <div className="accessInfo">
          <h3>{item.orderId}</h3>
          <small>
            <PaymentLogo name={provider === "jeko" ? item.method : provider} />{" "}
            {method} · {stamp(item.createdAt, t)}
          </small>
        </div>
        <div className="liveSum">
          <b>
            {"currency" in item
              ? formatHosted(item.amount, item.currency, t)
              : xof(item.amount)}
          </b>
          <Badge
            tone={
              open
                ? "warning"
                : item.status === "confirmed"
                  ? "success"
                  : "danger"
            }
          >
            {labels[item.status]}
          </Badge>
        </div>
      </div>
      {item.reason && (
        <p>
          {item.reason === "dispatch"
            ? t(
                "Demande enregistrée. Si le résultat reste incertain, vérifiez la référence chez le prestataire avant de poursuivre.",
                "Request recorded. If the outcome is still unclear, check the reference with the provider before continuing.",
              )
            : provider === "jeko"
              ? explanation(item.reason, t)
              : liveMessage(item.reason, t, provider)}
        </p>
      )}
      {action?.type === "ussd" && (
        <div className="credentialHint">
          <Smartphone size={18} />
          <p>
            {t(
              "Le payeur doit valider la demande USSD sur son téléphone.",
              "The payer should approve the USSD prompt on their phone.",
            )}
          </p>
        </div>
      )}
      {open && !action && item.status === "pending" && provider !== "jeko" && (
        <p>
          {t(
            "Lien indisponible ou paiement en cours. Vérifiez la demande chez le prestataire avant d’en créer une autre.",
            "The link is unavailable or the payment is processing. Check the request with the provider before creating another one.",
          )}
        </p>
      )}
      {open && (
        <div className="row">
          {action?.type === "redirect" && !disabled && (
            <>
              <a
                href={action.url}
                target="_blank"
                rel="noopener noreferrer"
                className="credentialsDoc"
              >
                {t("Ouvrir", "Open")} {method}
                <ArrowUpRight size={16} />
              </a>
              <CopyButton
                value={action.url}
                label={t("Copier le lien de paiement", "Copy payment link")}
                copied={t("Copié", "Copied")}
                failed={t("Erreur", "Failed")}
              >
                {t("Copier le lien", "Copy link")}
              </CopyButton>
            </>
          )}
          <Button
            size="sm"
            variant="secondary"
            onClick={check}
            disabled={disabled || !!due}
          >
            <RefreshCw />
            {item.requestId
              ? t("Vérifier le statut", "Check status")
              : t("Retrouver la demande", "Find request")}
          </Button>
          {due && (
            <small>
              {t("Prochain contrôle à partir de ", "Next check from ")}
              {new Date(item.checkAfter!).toLocaleTimeString(
                t("fr-FR", "en-GB"),
              )}
            </small>
          )}
        </div>
      )}
      <details className="pastKeys">
        <summary>
          {t("Références", "References")}
          <ChevronDown size={15} />
        </summary>
        <small>{t("Référence " + name, name + " reference")}</small>
        <Reference
          value={item.reference}
          label={t("Copier la référence", "Copy reference")}
          t={t}
        />
        {item.requestId && (
          <>
            <small>{t("Demande " + name, name + " request")}</small>
            <Reference
              value={item.requestId}
              label={t("Copier l’identifiant de la demande", "Copy request ID")}
              t={t}
            />
          </>
        )}
      </details>
    </article>
  );
}

type Detail = { view: View; t: T; show: (task: Task) => void };
function StoreCard({ view, t, show }: Detail) {
  const { binding, paused } = view;
  const name = processorName(view.provider);
  return (
    <Card className="p-stack">
      <div className="title">
        <h2>
          <Store />
          {t("Compte marchand", "Merchant account")}
        </h2>
        <Badge tone={binding ? "success" : "neutral"}>
          {binding
            ? t("Connecté", "Connected")
            : t("À configurer", "Not configured")}
        </Badge>
      </div>
      {binding ? (
        <>
          <div className="liveStore">
            <PaymentLogo name={view.provider} variant="full" />
            <div className="accessInfo">
              <h3>{binding.store.name}</h3>
              <code>{binding.store.id}</code>
            </div>
          </div>
          <dl className="credentialDates">
            <div>
              <dt>{t("Coffre", "Vault")}</dt>
              <dd>
                {t("Version", "Version")} {binding.version}
              </dd>
            </div>
            <div>
              <dt>{t("Vérifié le", "Verified")}</dt>
              <dd>{stamp(binding.checkedAt ?? binding.changedAt, t)}</dd>
            </div>
            <div>
              <dt>{t("Dernier usage", "Last used")}</dt>
              <dd>
                {binding.usedAt ? stamp(binding.usedAt, t) : t("Aucun", "None")}
              </dd>
            </div>
          </dl>
          <div className="row">
            <Button
              variant="secondary"
              disabled={paused}
              onClick={() => show({ action: "verify" })}
            >
              <ShieldCheck />
              {t("Vérifier l’accès", "Check access")}
            </Button>
            <Button
              variant="outline"
              disabled={paused}
              onClick={() => show({ action: "discover" })}
            >
              {t("Remplacer les clés", "Replace keys")}
            </Button>
            <Button
              variant="ghost"
              className="accessDanger"
              onClick={() => show({ action: "remove" })}
            >
              <Unplug />
              {t("Déconnecter", "Disconnect")}
            </Button>
          </div>
        </>
      ) : (
        <div className="credentialEmpty">
          <span className="keyArt">
            <LockKeyhole size={25} />
          </span>
          <h3>
            {view.provider === "jeko"
              ? t("Reliez votre magasin Jèko", "Link your Jèko store")
              : t(
                  "Reliez votre compte " + name,
                  "Link your " + name + " account",
                )}
          </h3>
          <p>
            {t(
              "Vos clés sont chiffrées dans le coffre de ce marchand. La connexion seule ne déclenche aucun paiement.",
              "Your keys are encrypted in this merchant’s vault. Connecting alone never initiates a payment.",
            )}
          </p>
          <Button
            disabled={paused}
            onClick={() => show({ action: "discover" })}
          >
            {t("Connecter " + name, "Connect " + name)}
            <ArrowRight />
          </Button>
        </div>
      )}
    </Card>
  );
}
function Tracking({ view, t }: { view: View; t: T }) {
  return (
    <Card className="p-stack">
      <h2>
        <Webhook />
        {t("Suivi du paiement", "Payment tracking")}
      </h2>
      <div className="row">
        <Badge tone={view.binding?.webhook ? "success" : "neutral"}>
          {view.binding?.webhook
            ? t("Secret enregistré", "Secret stored")
            : t("Sans webhook", "No webhook")}
        </Badge>
      </div>
      <p>
        {t(
          "Pour recevoir les confirmations signées, ajoutez ce chemin à votre domaine HTTPS chez votre prestataire, puis renseignez le secret du webhook dans le coffre.",
          "To receive signed confirmations, add this path to your HTTPS domain with your provider and enter the webhook secret in the vault.",
        )}
      </p>
      {view.provider === "adyen" && (
        <p>
          {t(
            "Notification standard signée par HMAC",
            "HMAC-signed Standard webhook",
          )}{" "}
          · AUTHORISATION
        </p>
      )}
      {view.provider === "stripe" && (
        <p>
          {t("Événements Checkout signés", "Signed Checkout events")} ·
          checkout.session.*
        </p>
      )}
      <Reference
        value={view.webhookPath}
        label={t("Copier le chemin du webhook", "Copy webhook path")}
        t={t}
      />
      <p>
        {t(
          "Sans URL publique, Payrako vérifie les demandes identifiées pendant 24 h. Une redirection ne suffit pas à confirmer le paiement.",
          "Without a public URL, Payrako checks identified requests for 24 hours. A redirect alone doesn’t confirm payment.",
        )}
      </p>
    </Card>
  );
}
export function LivePanel({
  scope,
  t,
  go,
  provider,
}: Navigation & { scope: Scope; provider: Provider }) {
  const name = processorName(provider);
  const direct = provider === "jeko";
  const account = useAccount()!;
  const client = useQueryClient();
  const [modal, show] = useState<{ task: Task; view: View } | null>(null);
  const [error, fail] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, say] = useState("");
  const close = useCallback(() => show(null), []);
  const query = useQuery({
    queryKey: ["live", provider, scope],
    queryFn: () => snapshot(scope, provider),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: (q) =>
      q.state.data?.collections.some(
        (c) => c.status === "pending" || c.status === "unknown",
      )
        ? 10000
        : false,
  });
  function refresh() {
    void query.refetch();
    void client.invalidateQueries({ queryKey: ["credentials", scope] });
    void client.invalidateQueries({ queryKey: ["live", "overview", scope] });
    void client.invalidateQueries({ queryKey: ["live", "operations", scope] });
  }
  const view = query.data;
  function done(action: Task["action"]) {
    close();
    refresh();
    say(
      (
        {
          configure: t(
            "Compte enregistré dans le coffre.",
            "Account stored in the vault.",
          ),
          verify: !direct
            ? t(
                "Accès au compte vérifié auprès de " + name + ".",
                "Account access verified with " + name + ".",
              )
            : t(
                "Accès au magasin vérifié auprès de Jèko.",
                "Store access verified with Jèko.",
              ),
          remove: t(
            "Connexion supprimée du coffre.",
            "Connection removed from vault.",
          ),
          confirm: t(
            "Consultez le statut de la demande dans l’historique.",
            "Check request status in the history.",
          ),
          check: t("Statut actualisé.", "Status updated."),
        } as Record<string, string>
      )[action] ?? "",
    );
  }
  const open = (task: Task) => {
    say("");
    fail("");
    if (view) show({ task, view });
  };
  async function check(item: LiveItem) {
    if (!item.requestId) return open({ action: "check", item });
    setBusy(true);
    fail("");
    say("");
    try {
      await execute(scope, { action: "check", id: item.id }, provider);
      done("check");
    } catch (err) {
      fail(err instanceof Error ? err.message : "unavailable");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="p-stack accessArea credentialsArea livePanel">
      <div className="title">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => go("developers", { status: "vault" })}
        >
          <ArrowLeft />
          {t("Coffre PSP", "PSP vault")}
        </Button>
        <div className="row">
          <MonitorEntry {...{ t, go }} />
          <IconButton
            variant="outline"
            label={t("Actualiser " + name, "Refresh " + name)}
            loading={query.isFetching}
            onClick={refresh}
          >
            <RefreshCw />
          </IconButton>
        </div>
      </div>
      <div className="title">
        <div className="accessInfo">
          <h2>
            <PaymentLogo name={provider} />{" "}
            {t("Encaissements " + name, name + " collections")}
          </h2>
          <small>
            {account.merchant?.name} ·{" "}
            {direct
              ? t("Paiement direct · XOF", "Direct payments · XOF")
              : provider === "stripe"
                ? "Stripe Checkout"
                : "Adyen Pay by Link"}
          </small>
        </div>
        {view?.binding && !account.collectionsPending && (
          <Button
            disabled={view.paused || query.isError}
            onClick={() => open({ action: "prepare" })}
          >
            <Plus />
            {t("Nouvel encaissement", "New collection")}
          </Button>
        )}
      </div>
      {!account.collectionsPending && (
        <Alert tone="warning">
          {!direct
            ? t(
                "Argent réel. Chaque lien permet un paiement sur le compte " +
                  name +
                  " sélectionné. Transmettez-le uniquement au payeur.",
                "Real money. Each link accepts one payment on the selected " +
                  name +
                  " account. Share it only with the payer.",
              )
            : t(
                "Paiement réel. Une fois confirmée, la demande sera envoyée à Jèko. Si elle aboutit, le magasin sélectionné recevra les fonds.",
                "Live payment. Once confirmed, the request goes to Jèko. If it succeeds, the selected store will receive the funds.",
              )}
        </Alert>
      )}
      {notice && <Alert tone="success">{notice}</Alert>}
      {(error || query.error) && (
        <Alert>{liveMessage(error || query.error!.message, t, provider)}</Alert>
      )}
      {query.error?.message === "live_off" && (
        <Card className="p-stack">
          <h2>
            <LockKeyhole />
            {t("Activation locale", "Local activation")}
          </h2>
          <p>
            {t(
              "Pour autoriser les encaissements réels, lancez cette commande dans le dossier deploy avec les mêmes options de simulateur qu’au démarrage.",
              "To enable live collections, run this command in the deploy directory with your original simulator options.",
            )}
          </p>
          <code>sh local.sh enable-live</code>
        </Card>
      )}
      {query.isPending && <Skeleton className="skeleton" />}
      {view && !query.isError && (
        <div className="credentialsLayout">
          <div className="p-stack">
            <StoreCard t={t} show={open} view={view} />
            <Card className="p-stack">
              <div className="title">
                <h2>
                  <History />
                  {t("Encaissements récents", "Recent collections")}
                </h2>
                <Badge dot={false}>{view.collections.length}</Badge>
              </div>
              {!view.collections.length && (
                <p>
                  {t(
                    "Aucun encaissement réel pour ce marchand.",
                    "No live collections for this merchant.",
                  )}
                </p>
              )}
              {view.collections.map((item) => (
                <Receipt
                  key={item.id}
                  t={t}
                  item={item}
                  provider={provider}
                  disabled={busy || view.paused || !view.binding}
                  check={() => void check(item)}
                />
              ))}
            </Card>
          </div>
          <div className="p-stack">
            {"currencies" in view ? (
              <Card className="p-stack">
                <h2>
                  <CreditCard />
                  {t("Page de paiement", "Payment page")}
                </h2>
                <p>
                  {t(
                    "Le payeur saisit ses données de paiement sur la page de " +
                      name +
                      ". Le lien reste visible pendant 30 minutes au maximum.",
                    "The payer enters payment details on " +
                      name +
                      "’s page. Links are visible for up to 30 minutes.",
                  )}
                </p>
                <div className="row">
                  {view.currencies.map((c) => (
                    <Badge key={c} dot={false}>
                      {formatHosted(view.minAmount, c, t)} –{" "}
                      {formatHosted(view.maxAmount, c, t)}
                    </Badge>
                  ))}
                </div>
                {provider === "adyen" && (
                  <small>
                    {t(
                      "« Autorisé » indique que le payeur a terminé le parcours. Vérifiez la capture dans Adyen.",
                      "“Authorized” means the payer completed checkout. Check capture status in Adyen.",
                    )}
                  </small>
                )}
              </Card>
            ) : (
              <Card className="p-stack">
                <h2>
                  <Smartphone />
                  {t("Paiement direct", "Direct payment")}
                </h2>
                <div className="row">
                  {view.methods.map((m) => (
                    <Badge dot={false} key={m}>
                      <PaymentLogo name={m} />
                      {methodName(m)}
                    </Badge>
                  ))}
                </div>
                <p>
                  {t(
                    "Validation sur la page de l’opérateur ou par USSD. Plafond par demande",
                    "Approval on the operator page or by USSD. Limit per request",
                  )}{" "}
                  · <strong>{xof(view.maxAmount)}</strong>
                </p>
              </Card>
            )}
            <Tracking t={t} view={view} />
          </div>
        </div>
      )}
      {modal && (
        <LiveDialog
          scope={scope}
          provider={provider}
          initial={modal.task}
          view={modal.view}
          t={t}
          close={close}
          done={done}
        />
      )}
    </div>
  );
}

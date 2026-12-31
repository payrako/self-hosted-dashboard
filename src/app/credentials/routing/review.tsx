import { useState, type FormEvent } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Dialog,
  Field,
  Input,
  ProcessorIdentity,
  Select,
} from "@payrako/ui";
import { FlaskConical, Play, ShieldCheck } from "lucide-react";
import { Password, Code } from "../../access/forms";
import { useAccount } from "../../access/context";
import type { Scope } from "../../access/model";
import { processorName } from "../../processors";
import type { T } from "../../lib";
import { cents, formatHosted } from "../live/model";
import {
  errorText,
  execute,
  reasons,
  strategies,
  valid,
  type Policy,
  type Order,
  type Decision,
  type Review,
} from "./model";

type Props = { scope: Scope; t: T; policy: Policy };
export type Task = {
  action: "publish" | "prepare";
  version: number;
  policy: Policy;
};
function readOrder(form: FormData): Order {
  const currency = form.get("currency");
  const amount = cents(String(form.get("amount")));
  if (
    (currency !== "EUR" && currency !== "USD") ||
    amount < 50 ||
    amount > 10000000
  )
    throw Error("invalid_amount");
  return { amount, currency, orderId: String(form.get("orderId")).trim() };
}
function OrderFields({ t, example = false }: { t: T; example?: boolean }) {
  return (
    <>
      <Field label={t("Référence de commande", "Order reference")}>
        <Input
          name="orderId"
          autoComplete="off"
          required
          minLength={3}
          maxLength={64}
          pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{2,63}"
          placeholder="CMD-1048"
          defaultValue={example ? "DEMO-1048" : ""}
        />
      </Field>
      <div className="routePair">
        <Field label={t("Montant", "Amount")}>
          <Input
            name="amount"
            autoComplete="off"
            inputMode="decimal"
            placeholder={t("0,00", "0.00")}
            required
            maxLength={9}
            defaultValue={example ? t("2,50", "2.50") : ""}
          />
        </Field>
        <Field label={t("Devise", "Currency")}>
          <Select name="currency">
            <option>EUR</option>
            <option>USD</option>
          </Select>
        </Field>
      </div>
    </>
  );
}
export function RoutePlan({
  t,
  decision,
  accounts = false,
}: {
  t: T;
  decision: Decision;
  accounts?: boolean;
}) {
  const labels = reasons(t);
  return (
    <div className="routePlan">
      <b>{labels[decision.reason]}</b>
      <ol>
        {decision.candidates.map((c, i) => (
          <li key={c.provider}>
            <span className="routePosition">{i + 1}</span>
            <span className="accessInfo">
              <ProcessorIdentity name={c.provider} />
              {c.observations &&
                (decision.reason === "adaptive" ||
                  decision.reason === "calibration") && (
                  <small>
                    {c.observations.successes}/{c.observations.samples}{" "}
                    {t("contrôles réussis", "successful checks")}
                    {c.observations.latencyMs !== null &&
                      " · " + c.observations.latencyMs + " ms"}
                  </small>
                )}
              {accounts && (
                <code>
                  {c.storeId} · v{c.version}
                </code>
              )}
            </span>
            <small>
              {i ? t("Secours", "Backup") : t("Premier choix", "First choice")}
            </small>
          </li>
        ))}
      </ol>
      {decision.exclusions.map((e) => (
        <p key={e.provider}>
          {processorName(e.provider)} · {labels[e.reason]}
        </p>
      ))}
    </div>
  );
}
export function Preview({
  t,
  scope,
  policy,
  revision,
}: Props & { revision: string }) {
  const [output, set] = useState<{ decision: Decision; revision: string }>();
  const decision = output?.revision === revision ? output.decision : undefined;
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  async function preview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    wait(true);
    fail("");
    set(undefined);
    try {
      const order = readOrder(new FormData(event.currentTarget));
      const result = await execute(scope, { action: "preview", order, policy });
      if ("decision" in result) set({ decision: result.decision, revision });
    } catch (err) {
      fail(errorText(err, t));
    } finally {
      wait(false);
    }
  }
  return (
    <Card className="p-stack">
      <h2>
        <FlaskConical />
        {t("Simuler un parcours", "Simulate a route")}
      </h2>
      <p>
        {t(
          "Testez ces réglages sans contacter les prestataires ni créer de lien de paiement.",
          "Test these settings without contacting providers or creating a payment link.",
        )}
      </p>
      <form
        className="p-stack"
        onSubmit={preview}
        onChange={() => {
          set(undefined);
          fail("");
        }}
      >
        <fieldset className="p-stack routeFields" disabled={busy}>
          <OrderFields t={t} example />
        </fieldset>
        <Button
          type="submit"
          variant="outline"
          loading={busy}
          disabled={!valid(policy)}
        >
          <Play />
          {t("Simuler", "Simulate")}
        </Button>
      </form>
      <div aria-live="polite" className="routeOutput">
        {error && <Alert>{error}</Alert>}
        {decision && <RoutePlan {...{ t, decision }} />}
      </div>
    </Card>
  );
}
function Publication({
  policy,
  t,
  version,
}: Pick<Props, "policy" | "t"> & { version: number }) {
  return (
    <>
      <div className="liveReview">
        <b>
          {policy.enabled
            ? t("Activer le routage réel", "Enable live routing")
            : t("Désactiver le routage réel", "Disable live routing")}{" "}
          · v{version + 1}
        </b>
        <p>
          {strategies(t)[policy.strategy]} ·{" "}
          {policy.fallback
            ? t("Avec bascule", "Failover on")
            : t("Sans bascule", "Failover off")}
        </p>
        {policy.order.map((id, i) => (
          <div key={id} className="row">
            <span className="routePosition">{i + 1}</span>
            <ProcessorIdentity name={id} />
            {policy.weights && policy.weights[id] + " %"}
          </div>
        ))}
        {policy.overrides.map((o) => (
          <p key={o.currency}>
            {o.currency} · {processorName(o.first)}
          </p>
        ))}
      </div>
      <p>
        {t(
          "Les nouveaux liens suivront cette règle. Les liens existants resteront chez leur prestataire.",
          "New links will follow this rule. Existing links stay with their current provider.",
        )}
      </p>
    </>
  );
}
export function Approval({
  scope,
  t,
  task,
  close,
  done,
}: {
  scope: Scope;
  t: T;
  task: Task;
  close: () => void;
  done: (ticket?: string) => void;
}) {
  const account = useAccount()!;
  const [review, set] = useState<Review>();
  const [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const publication = task.action === "publish";
  const title = publication
    ? t("Publier la règle", "Publish policy")
    : review
      ? t("Vérifier le parcours", "Review route")
      : t("Nouveau lien routé", "New routed link");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (busy) return;
    fail("");
    wait(true);
    try {
      const data = new FormData(form);
      if (!publication && !review) {
        const result = await execute(scope, {
          action: "prepare",
          order: readOrder(data),
          version: task.version,
        });
        if (!("ticket" in result)) throw Error("unavailable");
        set(result);
        return;
      }
      const proof = {
        password: String(data.get("password")),
        factor: String(data.get("code") || "") || undefined,
      };
      if (review) {
        if (!data.has("consent")) return;
        await execute(scope, {
          action: "confirm",
          ticket: review.ticket,
          consent: true,
          ...proof,
        });
      } else
        await execute(scope, {
          action: "publish",
          version: task.version,
          policy: task.policy,
          ...proof,
        });
      form.reset();
      done(review?.ticket);
    } catch (err) {
      fail(errorText(err, t));
    } finally {
      wait(false);
    }
  }
  return (
    <Dialog
      key={title}
      title={title}
      close={close}
      closeLabel={t("Fermer", "Close")}
      busy={busy}
    >
      <form
        onSubmit={submit}
        method="post"
        autoComplete="off"
        className="p-stack credentialForm"
      >
        <div className="row">
          <Badge tone="warning">{t("Argent réel", "Real money")}</Badge>
          <b>{account.merchant?.name}</b>
        </div>
        {publication ? (
          <Publication t={t} policy={task.policy} version={task.version} />
        ) : review ? (
          <>
            <div className="liveReview">
              <strong>
                {formatHosted(review.order.amount, review.order.currency, t)}
              </strong>
              <code>
                {review.order.orderId} · v{review.version}
              </code>
            </div>
            <RoutePlan t={t} decision={review.decision} accounts />
            <p>
              {t(
                "Payrako vérifie les comptes dans cet ordre. Dès que la demande de création du lien est envoyée, la commande reste chez ce prestataire.",
                "Payrako checks accounts in this order. Once the link request is sent, the order stays with that provider.",
              )}
            </p>
            <label className="liveConsent">
              <input name="consent" required type="checkbox" />
              {t(
                "J’autorise la création d’un seul lien de paiement réel sur l’un de ces comptes.",
                "I authorize a single live payment link on one of these accounts.",
              )}
            </label>
          </>
        ) : (
          <>
            <p>
              {t(
                "Vous vérifierez les comptes et le montant avant la création du lien.",
                "Review the accounts and amount before creating the link.",
              )}
            </p>
            <OrderFields t={t} />
          </>
        )}
        {(publication || review) && (
          <div className="credentialProof">
            <strong>
              <ShieldCheck size={16} />
              {t("Confirmez votre identité", "Confirm your identity")}
            </strong>
            <Password t={t} />
            {account.data.me.mfa && <Code backup t={t} />}
          </div>
        )}
        {error && <Alert>{error}</Alert>}
        <Button loading={busy} type="submit">
          {publication
            ? t("Confirmer la publication", "Confirm publication")
            : review
              ? t("Créer le lien réel", "Create live link")
              : t("Vérifier le parcours", "Review route")}
        </Button>
      </form>
    </Dialog>
  );
}

import { useState, useReducer, type FormEvent } from "react";
import {
  Alert,
  Button,
  Dialog,
  Input,
  Field,
  Select,
  Switch,
  CopyButton,
  paymentBrand,
} from "@payrako/ui";
import { BasketEditor } from "./basket";
import { TaxFields } from "./taxes";
import { RefundConfirmation } from "./refund";
import { CreditFields, creditCommand } from "./credits";
import { ShieldCheck } from "lucide-react";
import { Code, Password } from "../../access/forms";
import type { Scope } from "../../access/model";
import type { T } from "../../lib";
import { processorName } from "../../processors";
import { cents } from "../live/model";
import { money, instant } from "../subscriptions/model";
import {
  call,
  cadence,
  message,
  alternatives,
  type Input as CommandInput,
  type Task,
  type Panel,
  type Command,
  type Profile,
} from "./model";
type Props = { t: T; panel: Panel; task: Task };
const field = (f: FormData, name: string) => String(f.get(name) ?? "").trim();
function profile(f: FormData): Profile {
  const channelId = field(f, "channel") || null;
  return {
    company: field(f, "company"),
    address: field(f, "address"),
    registration: field(f, "registration"),
    locale: field(f, "locale") === "fr" ? "fr" : "en",
    channelId,
    days: channelId ? field(f, "days").split(",").map(Number) : [],
  };
}
function command(task: Task, f: FormData): Command {
  const value = (key: string) => field(f, key),
    code = value("catalogCode"),
    name = value("name");
  switch (task.kind) {
    case "refundCredit": {
      const n = task.note;
      return {
        action: "refundCredit",
        input: {
          invoiceId: n.invoiceId,
          noteId: n.id,
          expectedAmount: n.total,
          currency: n.currency,
          retryOf: n.refunds?.at(-1)?.id,
        },
      };
    }
    case "credit":
      return { action: "credit", input: creditCommand(task.detail, f) };
    case "tax":
      return {
        action: "tax",
        input: {
          version: task.rule?.version ?? 0,
          country: task.rule?.country ?? value("country"),
          category: task.rule?.category ?? value("category"),
          label: value("label"),
          taxBps: cents(value("tax")),
          treatment: value("treatment") as CommandInput<"tax">["treatment"],
          enabled: f.has("enabled"),
          basis: value("basis") || undefined,
        },
      };
    case "product":
      return { action: "product", input: { code, name } };
    case "plan": {
      const currency = value("currency") as CommandInput<"plan">["currency"],
        amount =
          currency === "XOF" ? Number(value("amount")) : cents(value("amount"));
      if (
        !Number.isSafeInteger(amount) ||
        amount < (currency === "XOF" ? 1 : 50) ||
        amount > 10000000
      )
        throw Error("invalid_amount");
      return {
        action: "plan",
        input: {
          productId: task.product.id,
          name,
          code,
          currency,
          amount,
          cadence: value("cadence") as CommandInput<"plan">["cadence"],
          taxBps: cents(value("tax")),
          trialDays: Number(value("trialDays")),
        },
      };
    }
    case "enroll": {
      if (f.has("itemize") && !value("basket"))
        throw Error("tax_rule_unavailable");
      const email = value("email") || undefined,
        phone = value("phone") || undefined;
      return {
        action: "enroll",
        input: {
          reference: value("reference"),
          planId: task.plan.id,
          basket: value("basket") ? JSON.parse(value("basket")) : undefined,
          provider: value("provider") as CommandInput<"enroll">["provider"],
          method: (value("method") ||
            "hosted") as CommandInput<"enroll">["method"],
          cycles: Number(value("cycles")) || undefined,
          customer: {
            name,
            address: value("address"),
            taxId: value("taxId") || undefined,
            email,
            phone,
            notify: f.has("notify") ? true : undefined,
          },
        },
      };
    }
    case "quote":
      return {
        action: "quote",
        input: {
          subscriptionId: task.row.id,
          revision: task.row.revision,
          planId: value("plan"),
          mode: value("mode") === "prorate" ? "prorate" : "next_cycle",
        },
      };
    case "archive":
      return {
        action: "archive",
        input: {
          id: task.item.id,
          kind: "productId" in task.item ? "plan" : "product",
        },
      };
    default:
      throw Error("invalid_request");
  }
}
function Identity({ t, panel: p }: { t: T; panel: Panel }) {
  const v = p.profile,
    [channel, set] = useState(v?.channelId ?? "");
  return (
    <>
      <Switch
        label={t("Activer la facturation", "Enable billing")}
        name="enabled"
        defaultChecked={p.enabled}
        disabled={!p.enabled && (!p.available || p.paused)}
      />
      <Field label={t("Raison sociale", "Legal name")}>
        <Input
          name="company"
          defaultValue={v?.company}
          required
          maxLength={64}
        />
      </Field>
      <Field label={t("Adresse de facturation", "Billing address")}>
        <Input
          name="address"
          defaultValue={v?.address}
          required
          maxLength={140}
        />
      </Field>
      <div className="accessGrid">
        <Field
          label={t("Identifiant légal ou fiscal", "Registration or tax ID")}
        >
          <Input
            name="registration"
            defaultValue={v?.registration}
            required
            maxLength={60}
          />
        </Field>
        <Field label={t("Langue des factures", "Invoice language")}>
          <Select name="locale" defaultValue={v?.locale ?? t("fr", "en")}>
            <option value="fr">Français</option>
            <option value="en">English</option>
          </Select>
        </Field>
      </div>
      <Field label={t("Canal de relance", "Reminder channel")}>
        <Select
          name="channel"
          value={channel}
          onChange={(e) => set(e.target.value)}
        >
          <option value="">{t("Relances désactivées", "Reminders off")}</option>
          {p.channels.map((c) => (
            <option key={c.id} value={c.id}>
              {c.provider} · {c.medium} · {c.sender}
            </option>
          ))}
        </Select>
      </Field>
      {channel ? (
        <>
          <Field
            label={t(
              "Jours après échéance, de 1 à 30",
              "Days past due, from 1 to 30",
            )}
          >
            <Input
              name="days"
              required
              defaultValue={v?.days.length ? v.days.join(", ") : "1, 3, 7"}
              pattern="[0-9, ]+"
              maxLength={16}
            />
          </Field>
          <small>
            {t(
              "Jusqu’à quatre relances par facture, uniquement avec l’accord du client. Les relances et les alertes partagent le même plafond d’envoi.",
              "Send up to four reminders per invoice to customers who opted in. Reminders and alerts share the channel’s sending limit.",
            )}
          </small>
        </>
      ) : (
        <small>
          {t(
            "Pour activer les relances, vérifiez un canal e-mail ou SMS dans Alertes.",
            "To enable reminders, verify an email or SMS channel in Alerts.",
          )}
        </small>
      )}
    </>
  );
}
function Fields({
  task,
  panel,
  t,
  scope,
  refund,
  select,
  onEdit,
}: Props & {
  scope: Scope;
  onEdit: () => void;
  refund: boolean;
  select: (enabled: boolean) => void;
}) {
  const [once, change] = useState(false),
    [notify, toggle] = useState(false);
  if (task.kind === "tax") return <TaxFields t={t} rule={task.rule} />;
  if (task.kind === "credit")
    return (
      <CreditFields {...{ t, refund, select, onEdit, detail: task.detail }} />
    );
  if (task.kind === "refundCredit")
    return (
      <RefundConfirmation {...{ t, note: task.note, detail: task.detail }} />
    );
  if (task.kind === "settings") return <Identity t={t} panel={panel} />;
  if (task.kind === "archive")
    return (
      <strong>
        {task.item.name} · {task.item.code}
      </strong>
    );
  if (task.kind === "quote")
    return (
      <>
        <strong>
          {task.row.reference} · {task.plan.name} · {money(task.plan, t)}
        </strong>
        <Field label={t("Nouveau tarif", "New price")}>
          <Select name="plan" required>
            {alternatives(task.plan, panel.plans).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {money(p, t)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("Date d’effet", "Effective date")}>
          <Select name="mode">
            <option value="next_cycle">
              {t(
                "À la prochaine échéance, sans prorata",
                "Next renewal, no adjustment",
              )}
            </option>
            <option value="prorate">
              {t("Dès maintenant, avec prorata", "Immediately, prorated")}
            </option>
          </Select>
        </Field>
        <p>
          {t(
            "Le client a 15 minutes maximum pour accepter via son lien privé. Le prorata s’appliquera une seule fois, sur la prochaine facture.",
            "The customer has up to 15 minutes to accept via their private link. Proration applies once, on the next invoice.",
          )}
        </p>
      </>
    );
  if (task.kind === "enroll") {
    const plan = task.plan,
      wallet = plan.currency === "XOF",
      channel = panel.channels.find(
        (c) =>
          c.id === panel.profile?.channelId &&
          c.version === panel.channelVersion,
      );
    return (
      <>
        <strong>
          {plan.product} · {plan.name} · {money(plan, t)} ·{" "}
          {cadence(t)[plan.cadence]}
        </strong>
        {plan.trialDays > 0 && (
          <p>
            {plan.trialDays === 1
              ? t("1 jour gratuit.", "1 day free.")
              : t(
                  `${plan.trialDays} jours gratuits.`,
                  `${plan.trialDays} days free.`,
                )}{" "}
            {t(
              "Le client devra confirmer le premier paiement à la fin de l’essai.",
              "The customer must confirm the first payment when the trial ends.",
            )}
          </p>
        )}
        <BasketEditor {...{ plan, t, panel, scope }} />
        <Field label={t("Référence unique", "Unique reference")}>
          <Input
            name="reference"
            required
            maxLength={64}
            pattern="[A-Za-z0-9][A-Za-z0-9._\\-]{2,63}"
          />
        </Field>
        <div className="accessGrid">
          <Field label={t("Prestataire", "Processor")}>
            <Select name="provider" required>
              {panel.providers
                .filter((p) => (p === "jeko") === wallet)
                .map((p) => (
                  <option key={p} value={p}>
                    {processorName(p)}
                  </option>
                ))}
            </Select>
          </Field>
          {wallet && (
            <Field label={t("Moyen de paiement", "Payment method")}>
              <Select name="method">
                {["wave", "orange", "moov", "mtn", "djamo"].map((m) => (
                  <option key={m} value={m}>
                    {paymentBrand(m)?.label ?? m}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          {plan.cadence !== "once" && (
            <Field label={t("Nombre d’échéances", "Payments")}>
              <Input
                name="cycles"
                type="number"
                min={2}
                max={600}
                placeholder={t("Illimité", "Unlimited")}
              />
            </Field>
          )}
        </div>
        <Field label={t("Nom du client", "Customer name")}>
          <Input name="name" required maxLength={64} />
        </Field>
        <Field label={t("Adresse du client", "Customer address")}>
          <Input name="address" required maxLength={140} />
        </Field>
        <Field label={t("Identifiant fiscal facultatif", "Optional tax ID")}>
          <Input name="taxId" maxLength={60} />
        </Field>
        {channel && (
          <>
            <Switch
              label={t(
                "Le client accepte les relances",
                "The customer opted into reminders",
              )}
              name="notify"
              checked={notify}
              onCheckedChange={toggle}
            />
            {notify &&
              (channel.medium === "email" ? (
                <Field label={t("E-mail du client", "Customer email")}>
                  <Input name="email" type="email" required maxLength={254} />
                </Field>
              ) : (
                <Field
                  label={t("Téléphone international", "International number")}
                >
                  <Input
                    name="phone"
                    type="tel"
                    placeholder="+225…"
                    required
                    maxLength={16}
                  />
                </Field>
              ))}
          </>
        )}
      </>
    );
  }
  return (
    <>
      {task.kind === "plan" && <strong>{task.product.name}</strong>}
      <Field
        label={
          task.kind === "plan"
            ? t("Nom du tarif", "Price name")
            : t("Nom du produit", "Product name")
        }
      >
        <Input name="name" required maxLength={64} />
      </Field>
      <Field label={t("Code unique", "Unique code")}>
        <Input
          name="catalogCode"
          placeholder={task.kind === "plan" ? "pro-month" : "studio"}
          required
          maxLength={48}
          pattern="[A-Za-z0-9][A-Za-z0-9_\\-]{1,47}"
        />
      </Field>
      {task.kind === "plan" && (
        <>
          <Field label={t("Fréquence", "Frequency")}>
            <Select
              name="cadence"
              defaultValue="month"
              onChange={(e) => change(e.target.value === "once")}
            >
              {Object.entries(cadence(t)).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <div className="accessGrid">
            <Field label={t("Prix TTC", "Gross price")}>
              <Input
                name="amount"
                inputMode="decimal"
                required
                maxLength={11}
                placeholder="24,00"
              />
            </Field>
            <Field label={t("Devise", "Currency")}>
              <Select name="currency">
                <option>EUR</option>
                <option>USD</option>
                <option>XOF</option>
              </Select>
            </Field>
            <Field label={t("Taxe incluse (%)", "Included tax (%)")}>
              <Input
                name="tax"
                inputMode="decimal"
                required
                defaultValue="0"
                maxLength={6}
              />
            </Field>
            {!once && (
              <Field label={t("Jours d’essai", "Trial days")}>
                <Input
                  name="trialDays"
                  type="number"
                  min={0}
                  max={365}
                  required
                  defaultValue="0"
                />
              </Field>
            )}
          </div>
        </>
      )}
    </>
  );
}
export function BillingDialog({
  panel,
  task,
  t,
  scope,
  close,
}: Props & { scope: Scope; close: (saved: boolean) => void }) {
  const [refund, select] = useState(false);
  const [revision, onEdit] = useReducer((n: number) => n + 1, 0);
  const [key] = useState(() => crypto.randomUUID()),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [url, reveal] = useState(""),
    [quote, show] =
      useState<
        Extract<Awaited<ReturnType<typeof call>>, { action: "quote" }>["quote"]
      >();
  const heading = {
    tax:
      task.kind === "tax" && task.rule
        ? t("Modifier la règle", "Edit tax rule")
        : t("Ajouter une règle", "Add tax rule"),
    refundCredit: t("Rembourser cet avoir", "Refund credit note"),
    credit: refund
      ? t("Émettre et rembourser", "Issue and refund")
      : t("Émettre un avoir", "Issue credit note"),
    settings: t("Profil de facturation", "Billing profile"),
    product: t("Nouveau produit", "New product"),
    plan: t("Nouveau tarif", "New price"),
    archive: t("Archiver", "Archive"),
    enroll: t("Créer un contrat", "Create agreement"),
    quote: t("Proposer un tarif", "Propose price"),
  }[task.kind];
  const note = {
    tax: t(
      "J’ai vérifié le pays, le régime et le taux. La nouvelle version concernera les nouveaux contrats.",
      "I checked the country, treatment and rate. The new revision applies to new agreements.",
    ),
    refundCredit: t(
      "J’ai vérifié que cet avoir reste à rembourser. J’autorise le remboursement sur le moyen de paiement d’origine.",
      "I’ve checked that this credit note is still unpaid. I authorize a refund to the original payment method.",
    ),
    credit: refund
      ? t(
          "Je confirme l’émission définitive de l’avoir et son remboursement sur le moyen de paiement d’origine.",
          "I confirm that this credit note is final and authorize a refund to the original payment method.",
        )
      : t(
          "Je confirme l’émission définitive de l’avoir sans demander de remboursement au prestataire.",
          "I confirm that this credit note is final. No refund will be requested from the provider.",
        ),
    settings: t(
      "J’autorise ce profil et ces relances pour les clients consentants. Désactiver la facturation interrompt les encaissements futurs liés au catalogue.",
      "I authorize these settings and reminders for customers who opted in. Disabling billing stops future catalog charges.",
    ),
    product: t(
      "Je confirme la création du produit.",
      "I confirm product creation.",
    ),
    plan: t(
      "Ce tarif sera définitif. Pour changer le prix, je devrai publier un nouveau tarif.",
      "This price is final. To change it, I’ll need to publish a new price.",
    ),
    archive: t(
      "Les contrats en cours resteront actifs. L’archivage est définitif.",
      "Existing agreements continue. Archiving is final.",
    ),
    enroll: t(
      "Je confirme les informations de facturation et la création d’un lien privé. Le client autorisera le paiement.",
      "I confirm the billing details and private link. The customer will authorize payment.",
    ),
    quote: t(
      "Je confirme la proposition. Le tarif actuel reste en vigueur jusqu’à l’accord du client.",
      "I confirm the proposal. Pricing stays unchanged until the customer agrees.",
    ),
  }[task.kind];
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    if (!f.has("consent")) return;
    const proof = {
      password: String(f.get("password")),
      factor: field(f, "code").toLowerCase(),
      consent: true as const,
    };
    wait(true);
    fail("");
    try {
      const r = await call(
        scope,
        task.kind === "settings"
          ? {
              action: "settings",
              profile: profile(f),
              enabled: f.has("enabled"),
              version: panel.version,
              ...proof,
            }
          : { action: "write", key, command: command(task, f), ...proof },
      );
      if ("url" in r && r.url) reveal(r.url);
      else if ("quote" in r) show(r.quote);
      else close(true);
    } catch (e) {
      fail(message(e instanceof Error ? e.message : "unavailable", t));
    } finally {
      wait(false);
    }
  }
  return (
    <Dialog
      title={url ? t("Lien privé du payeur", "Private payer link") : heading}
      closeLabel={t("Fermer", "Close")}
      close={() => close(!!url || !!quote)}
      busy={busy}
    >
      {url || quote ? (
        <div className="p-stack credentialForm">
          {url ? (
            <>
              <Alert tone="warning">
                {t(
                  "Partagez ce lien uniquement avec le client. Il permet de payer, de télécharger les factures et de résilier le contrat.",
                  "Share this link only with the customer. They can use it to pay, download invoices and cancel the contract.",
                )}
              </Alert>
              <Field label={t("Lien privé", "Private link")}>
                <Input value={url} readOnly />
              </Field>
              <CopyButton
                value={url}
                label={t("Copier le lien", "Copy link")}
                copied={t("Copié", "Copied")}
                failed={t("Copie impossible", "Copy failed")}
              />
            </>
          ) : (
            quote &&
            task.kind === "quote" && (
              <>
                <strong>
                  {quote.name} ·{" "}
                  {money({ ...task.plan, amount: quote.amount }, t)}
                </strong>
                <p>
                  {t("Prorata", "Adjustment")} ·{" "}
                  {money({ ...task.plan, amount: quote.adjustment }, t)}
                </p>
                <strong>
                  {t("Prochaine échéance", "Next payment")} ·{" "}
                  {money({ ...task.plan, amount: quote.total }, t)}
                </strong>
                <Alert tone="info">
                  {t(
                    "Invitez le client à valider sur son lien privé avant le ",
                    "Ask the customer to accept on their private link before ",
                  )}
                  {instant(quote.expiresAt, t)}
                </Alert>
              </>
            )
          )}
          <Button onClick={() => close(true)}>{t("Terminé", "Done")}</Button>
        </div>
      ) : (
        <form
          onSubmit={submit}
          className="p-stack credentialForm"
          autoComplete="off"
        >
          <Fields {...{ task, panel, t, scope, refund, select, onEdit }} />
          <label key={`${revision}-${refund}`} className="liveConsent">
            <input type="checkbox" name="consent" required />
            <span>{note}</span>
          </label>
          <div className="credentialProof">
            <strong>
              <ShieldCheck />
              {t("Confirmez votre identité", "Confirm your identity")}
            </strong>
            <Password t={t} />
            <Code t={t} backup />
          </div>
          {error && <Alert>{error}</Alert>}
          <Button type="submit" loading={busy}>
            {task.kind === "settings"
              ? t("Enregistrer", "Save")
              : task.kind === "plan"
                ? t("Publier le tarif", "Publish price")
                : task.kind === "enroll"
                  ? t("Créer le lien", "Create link")
                  : heading}
          </Button>
        </form>
      )}
    </Dialog>
  );
}

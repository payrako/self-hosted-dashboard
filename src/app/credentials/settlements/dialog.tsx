import { useState, type FormEvent } from "react";
import {
  Alert,
  Button,
  Dialog,
  Field,
  Input,
  Select,
  Textarea,
} from "@payrako/ui";
import { Download, LockKeyhole } from "lucide-react";
import { useAccount } from "../../access/context";
import { Password, Code } from "../../access/forms";
import type { Scope } from "../../access/model";
import type { T } from "../../lib";
import { processorName } from "../../processors";
import {
  amount,
  describe,
  day,
  money,
  run,
  sources,
  type Command,
  type Currency,
  type Filter,
  type Statement,
  type Task,
  type Preview,
  type View,
} from "./model";
import { download, templates } from "./files";
import { Unit } from "./parts";

type Props = {
  t: T;
  scope: Scope;
  task: Task;
  accounts: View["accounts"];
  currency: Currency;
  close: () => void;
  connect: () => void;
  done: (message: string, patch?: Partial<Filter>) => void;
};
type Checked = { file: Statement; preview: Preview };
function Sample({ t, checked }: { t: T; checked: Checked }) {
  const { file, preview } = checked;
  return (
    <div className="p-stack bankSample">
      <div className="accessInfo">
        <b>{sources(t)[file.source]}</b>
        {file.source !== "bank" && (
          <small>
            {processorName(file.provider)} · {file.store}
          </small>
        )}
        <small>
          {preview.rows}{" "}
          {preview.rows === 1 ? t("ligne", "row") : t("lignes", "rows")} ·{" "}
          {t("Aperçu des références", "Reference preview")}
        </small>
      </div>
      {preview.totals.map((x) => (
        <div className="bankPreview" key={x.currency}>
          <b>
            {x.count}{" "}
            {file.source === "bank"
              ? x.count === 1
                ? t("crédit", "credit")
                : t("crédits", "credits")
              : x.count === 1
                ? t("versement", "payout")
                : t("versements", "payouts")}{" "}
            · {money(x.amount, x.currency, t)}
          </b>
          {file.source !== "bank" && (
            <small>
              {t("Commissions", "Fees")} · {money(x.fees, x.currency, t)}
            </small>
          )}
        </div>
      ))}
      <div>
        {preview.sample.map((s) => (
          <div className="title" key={s.reference}>
            <small>
              {s.reference} · {day(s.date, t)}
            </small>
            <b>{money(s.amount, s.currency, t)}</b>
          </div>
        ))}
      </div>
      {preview.unknown > 0 && (
        <Alert tone="warning">
          {t("Paiements non identifiés", "Unknown payments")} ·{" "}
          {preview.unknown}.{" "}
          {t(
            "Vérifiez les références et le compte PSP.",
            "Check references and PSP account.",
          )}
        </Alert>
      )}
    </div>
  );
}
function instructions(t: T, source: Statement["source"]) {
  return {
    bank: t(
      "Crédits positifs uniquement. Utilisez un identifiant stable par écriture et la référence exacte du virement si disponible.",
      "Positive credits only. Use a stable ID per entry and the exact transfer reference when available.",
    ),
    standard: t(
      "Un versement complet par groupe de lignes. Pour un paiement, utilisez son identifiant Payrako ou order: suivi du numéro de commande. Pour chaque débit de remboursement, renseignez refund_reference avec l’identifiant Payrako ou PSP du remboursement.",
      "One complete payout per group of rows. Use the Payrako ID or order: followed by the order reference. Set refund_reference to the Payrako or PSP refund ID for each refund debit.",
    ),
    stripe: t(
      "Export détaillé des versements automatiques avec payment_metadata[payrako_id]. Incluez source_id et charge_id pour les remboursements.",
      "Itemized automatic payouts with payment_metadata[payrako_id]. Include source_id and charge_id for refunds.",
    ),
    adyen: t(
      "Export d’un seul compte marchand avec une ligne MerchantPayout par lot, sans conversion de devise. Conservez Modification Reference et Psp Reference.",
      "One merchant account with a MerchantPayout row per batch, without FX. Keep Modification Reference and Psp Reference.",
    ),
  }[source];
}
export function BankDialog({
  t,
  scope,
  task,
  accounts,
  currency,
  close,
  connect,
  done,
}: Props) {
  const account = useAccount()!;
  const [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const [source, choose] = useState<Statement["source"]>("bank");
  const [csv, replace] = useState(""),
    [checked, check] = useState<Checked>();
  const [unit, setUnit] = useState(currency);
  const [date] = useState(() => new Date().toISOString().slice(0, 10));
  const importing = task.action === "import",
    previewing = importing && !checked;
  const eligible = accounts.filter(
    (a) =>
      task.action === "rate" || source === "standard" || source === a.provider,
  );
  const needsAccount =
    task.action === "rate" || (previewing && source !== "bank");
  const suggested = task.action === "rate" ? task.account : undefined;
  const key = (a: View["accounts"][number]) =>
    JSON.stringify([a.provider, a.store]);
  const withdrawing = task.action === "retire" && task.kind === "import";
  const title = importing
    ? t("Importer un relevé", "Import statement")
    : task.action === "rate"
      ? t("Ajouter un tarif", "Add rate")
      : task.action === "link"
        ? task.credit
          ? t("Associer le crédit", "Link credit")
          : t("Dissocier le crédit", "Unlink credit")
        : task.kind === "rate"
          ? t("Retirer le tarif", "Withdraw rate")
          : t("Retirer le relevé", "Withdraw statement");
  async function read(file: File) {
    wait(true);
    fail("");
    replace("");
    try {
      if (file.size > 262144) throw Error("settlement_format");
      const text = await file.text();
      if (!text || text.includes("\uFFFD")) throw Error("settlement_format");
      replace(text);
    } catch (err) {
      fail(describe(err, t));
    } finally {
      wait(false);
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "");
    const selected = eligible.find((a) => key(a) === value("account"));
    wait(true);
    fail("");
    try {
      if (needsAccount && !selected) throw Error("settlement_account");
      if (importing && !checked) {
        if (new TextEncoder().encode(csv).length > 262144)
          throw Error("settlement_format");
        const file: Statement =
          source === "bank" ? { source, csv } : { source, csv, ...selected! };
        const reply = await run(scope, { action: "preview", file });
        if (reply.kind === "saved" && reply.duplicate)
          return done(
            t(
              "Relevé déjà importé. Aucun doublon créé.",
              "Statement already imported. No duplicates created.",
            ),
            { section: "imports" },
          );
        if (reply.kind !== "preview") throw Error("unavailable");
        check({ file, preview: reply });
        return;
      }
      const proof = {
        password: value("password"),
        factor: value("code") || undefined,
      };
      const reason = value("reason").trim();
      let command: Command;
      let patch: Partial<Filter> | undefined;
      if (task.action === "import") {
        if (!checked) throw Error("invalid_request");
        command = {
          action: "import",
          file: checked.file,
          digest: checked.preview.digest,
          ...proof,
        };
        const first = checked.preview.sample[0];
        patch = {
          section: checked.file.source === "bank" ? "bank" : "payouts",
          currency: first.currency,
          month: first.date.slice(0, 7),
        };
      } else if (task.action === "rate") {
        command = {
          action: "rate",
          rate: {
            ...selected!,
            currency: unit,
            effective: value("effective"),
            bps: amount(value("percent"), false, 10000),
            fixed: amount(value("fixed"), unit === "XOF", 100000000),
          },
          ...proof,
        };
        patch = { section: "rates" };
      } else if (task.action === "retire") {
        command = {
          action: "retire",
          id: task.id,
          kind: task.kind,
          reason,
          ...proof,
        };
        patch = { section: task.kind === "rate" ? "rates" : "imports" };
      } else
        command = {
          action: "link",
          id: task.id,
          credit: task.credit,
          reason,
          ...proof,
        };
      const reply = await run(scope, command);
      if (reply.kind !== "saved" && reply.kind !== "ok")
        throw Error("unavailable");
      done(
        reply.kind === "saved" && reply.duplicate
          ? t("Ce relevé existe déjà.", "Statement already exists.")
          : t(
              "Modification enregistrée. Le rapprochement a été recalculé.",
              "Changes saved. Reconciliation recalculated.",
            ),
        patch,
      );
    } catch (err) {
      fail(describe(err, t));
    } finally {
      wait(false);
    }
  }
  return (
    <Dialog
      title={
        withdrawing
          ? t("Retirer ce relevé ?", "Withdraw this statement?")
          : title
      }
      close={close}
      busy={busy}
      closeLabel={t("Fermer", "Close")}
    >
      <form
        method="post"
        autoComplete="off"
        className="p-stack credentialForm bankForm"
        onSubmit={submit}
      >
        <small>
          {account.merchant?.name} ·{" "}
          {t("Aucun mouvement de fonds", "No movement of funds")}
        </small>
        {previewing && (
          <Field label={t("Format du relevé", "Statement format")}>
            <Select
              name="source"
              value={source}
              disabled={busy}
              onChange={(e) => {
                choose(e.target.value as Statement["source"]);
                fail("");
                replace("");
              }}
            >
              {Object.entries(sources(t)).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {needsAccount &&
          (eligible.length ? (
            <Field label={t("Compte PSP", "PSP account")}>
              <Select
                name="account"
                required
                key={source}
                defaultValue={
                  suggested
                    ? key(suggested)
                    : eligible.length === 1
                      ? key(eligible[0])
                      : ""
                }
              >
                <option value="" disabled>
                  {t("Sélectionner un compte", "Select an account")}
                </option>
                {eligible.map((a) => (
                  <option key={key(a)} value={key(a)}>
                    {processorName(a.provider)} · {a.store}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <Button variant="outline" type="button" onClick={connect}>
              {t("Connecter un PSP", "Connect provider")}
            </Button>
          ))}
        {previewing && (
          <div className="p-stack" key={source}>
            <p>{instructions(t, source)}</p>
            {(source === "bank" || source === "standard") && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  download("payrako-" + source, templates[source] + "\r\n")
                }
              >
                <Download />
                {t("Télécharger le modèle CSV", "Download CSV template")}
              </Button>
            )}
            <Field
              label={t("Fichier CSV", "CSV file")}
              hint={t(
                "UTF-8 · 256 Kio · 1 500 lignes · 100 versements maximum",
                "UTF-8 · 256 KiB · up to 1,500 rows and 100 payouts",
              )}
            >
              <Input
                type="file"
                accept=".csv,text/csv"
                disabled={busy}
                onChange={(e) => {
                  const f = e.currentTarget.files?.[0];
                  e.currentTarget.value = "";
                  if (f) void read(f);
                }}
              />
            </Field>
            <Field
              label={t(
                "Contenu CSV à vérifier ou à coller",
                "CSV to review or paste",
              )}
              hint={t(
                "Retirez les données personnelles et bancaires inutiles avant l’import.",
                "Remove unnecessary personal and bank details before importing.",
              )}
            >
              <Textarea
                name="csv"
                required
                rows={4}
                spellCheck={false}
                disabled={busy}
                value={csv}
                maxLength={262144}
                onChange={(e) => replace(e.target.value)}
              />
            </Field>
          </div>
        )}
        {checked && (
          <>
            <Sample {...{ t, checked }} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => {
                check(undefined);
                fail("");
              }}
            >
              {t("Modifier le relevé", "Edit statement")}
            </Button>
          </>
        )}
        {task.action === "rate" && (
          <>
            <div className="bankRate">
              <Field label={t("Date d’effet", "Effective date")}>
                <Input
                  name="effective"
                  required
                  type="date"
                  min="2000-01-01"
                  max="2099-12-31"
                  defaultValue={date}
                />
              </Field>
              <Field label={t("Devise", "Currency")}>
                <Unit {...{ t, value: unit, select: setUnit }} />
              </Field>
              <Field label={t("Taux (%)", "Rate (%)")}>
                <Input
                  name="percent"
                  required
                  inputMode="decimal"
                  maxLength={6}
                  placeholder="1,50"
                />
              </Field>
              <Field label={t("Frais fixes", "Fixed fee")}>
                <Input
                  name="fixed"
                  required
                  inputMode="decimal"
                  maxLength={12}
                  defaultValue="0"
                />
              </Field>
            </div>
            <p>
              {t(
                "Le taux est appliqué à chaque paiement et arrondi à l’unité monétaire minimale avant ajout des frais fixes. Le tarif prend effet à la date du versement.",
                "The rate is applied per payment and rounded to the smallest currency unit before adding the fixed fee. The payout date determines the rate.",
              )}
            </p>
          </>
        )}
        {(task.action === "link" || task.action === "retire") && (
          <>
            <b>{task.label}</b>
            <p>
              {withdrawing
                ? t(
                    "Ses lignes seront exclues du rapprochement. Les remboursements resteront inchangés. Le journal sera conservé.",
                    "Its entries will be excluded from reconciliation. Refunds will stay unchanged and the audit log will be kept.",
                  )
                : task.action === "retire"
                  ? t(
                      "Cette opération exclut ces données des calculs et préserve le journal.",
                      "This excludes the data from calculations and preserves the audit log.",
                    )
                  : t(
                      "Vérifiez la référence sur votre relevé bancaire. Les autres contrôles restent actifs.",
                      "Verify the reference against the bank statement. Other checks remain active.",
                    )}
            </p>
            <Field label={t("Motif", "Reason")}>
              <Input required minLength={5} maxLength={180} name="reason" />
            </Field>
          </>
        )}
        {!previewing && (
          <div className="p-stack credentialProof">
            <strong>
              <LockKeyhole size={16} />
              {t("Confirmer votre identité", "Confirm your identity")}
            </strong>
            <Password t={t} />
            {account.data.me.mfa && <Code t={t} backup />}
          </div>
        )}
        {error && <Alert>{error}</Alert>}
        <Button
          type="submit"
          loading={busy}
          disabled={needsAccount && !eligible.length}
        >
          {previewing
            ? t("Vérifier le relevé", "Preview statement")
            : checked
              ? t("Confirmer l’import", "Confirm import")
              : title}
        </Button>
        {withdrawing && (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={close}
          >
            {t("Conserver le relevé", "Keep statement")}
          </Button>
        )}
      </form>
    </Dialog>
  );
}

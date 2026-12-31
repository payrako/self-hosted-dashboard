import { useState, type FormEvent } from "react";
import { Alert, Button, Dialog, Field, Input, Select } from "@payrako/ui";
import { LockKeyhole } from "lucide-react";
import { useAccount } from "../../access/context";
import { Code, Password } from "../../access/forms";
import type { Scope } from "../../access/model";
import type { T } from "../../lib";
import { processorName } from "../../processors";
import {
  drivers,
  labels,
  problem,
  send,
  delays,
  cadence,
  buildSetup,
  instruction,
  type Action,
  type Task,
  type View,
  type Driver,
} from "./model";

type Props = {
  t: T;
  task: Task;
  scope: Scope;
  accounts: View["accounts"];
  close: () => void;
  done: () => void;
  vault: () => void;
  paused: boolean;
};
function Frequency({ minutes, t }: { minutes: number; t: T }) {
  return (
    <Field label={t("Fréquence", "Frequency")}>
      <Select name="minutes" defaultValue={minutes}>
        {delays.map((n) => (
          <option key={n} value={n}>
            {cadence(n, t)}
          </option>
        ))}
      </Select>
    </Field>
  );
}
function Secret({ driver, t }: { driver: Driver; t: T }) {
  return (
    <Field
      label={
        driver.endsWith("_feed")
          ? t("Jeton dédié à la passerelle", "Gateway token")
          : t("Clé de lecture", "Read credential")
      }
      hint={t(
        "Utilisez un identifiant réservé à cette source. Le coffre le conserve chiffré.",
        "Encrypted in the vault. Use a dedicated credential for this source.",
      )}
    >
      <Input
        type="password"
        name="secret"
        required
        minLength={16}
        maxLength={1024}
        autoComplete="new-password"
        spellCheck={false}
        placeholder={driver === "stripe" ? "rk_live_…" : "••••••••••••••••"}
      />
    </Field>
  );
}
function Fields({
  t,
  driver,
  accounts,
}: {
  t: T;
  driver: Driver;
  accounts: View["accounts"];
}) {
  const bank = driver === "bank_feed" || driver === "qonto",
    feed = driver.endsWith("_feed");
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <Field label={t("Nom de la source", "Source name")}>
        <Input
          required
          name="label"
          minLength={2}
          maxLength={54}
          placeholder={
            bank
              ? t("Compte principal", "Main account")
              : t("Boutique en ligne", "Online store")
          }
        />
      </Field>
      {driver === "qonto" && (
        <>
          <Field label={t("Identifiant de connexion API", "API login")}>
            <Input
              name="login"
              required
              autoComplete="off"
              placeholder="atelier-1234"
              maxLength={128}
              spellCheck={false}
            />
          </Field>
          <Field
            label={t(
              "Identifiant du compte bancaire (UUID)",
              "Bank account ID (UUID)",
            )}
          >
            <Input
              name="account"
              placeholder="bank_account_id"
              required
              minLength={36}
              maxLength={36}
              autoComplete="off"
              spellCheck={false}
            />
          </Field>
        </>
      )}
      {!bank && (
        <Field label={t("Compte PSP", "PSP account")}>
          <Select
            name="account"
            required
            defaultValue={
              accounts.length === 1
                ? JSON.stringify([accounts[0].provider, accounts[0].store])
                : ""
            }
          >
            <option value="" disabled>
              {t("Choisir un compte", "Choose account")}
            </option>
            {accounts.map((a) => (
              <option
                key={a.provider}
                value={JSON.stringify([a.provider, a.store])}
              >
                {processorName(a.provider)} · {a.store}
              </option>
            ))}
          </Select>
        </Field>
      )}
      {feed && (
        <>
          <Field
            label={t("URL de la passerelle", "Gateway URL")}
            hint={t(
              "HTTPS public, sans paramètres ni redirection. Le jeton sera transmis à cet hôte.",
              "Direct public HTTPS, no query or redirects. The token will be sent to this host.",
            )}
          >
            <Input
              name="endpoint"
              required
              type="url"
              maxLength={500}
              placeholder="https://reports.example.org/credits"
              autoComplete="off"
              spellCheck={false}
            />
          </Field>
          <details className="sourceProtocol">
            <summary>
              {t("Format de la passerelle", "Gateway protocol")}
            </summary>
            <p>
              {t(
                "Payrako ajoute ?sequence=1 à l’URL et envoie le jeton Bearer. Renvoyez HTTP 204 si le fichier est absent, sinon HTTP 200 avec le numéro demandé et le CSV complet.",
                "Payrako appends ?sequence=1 to the URL and sends the Bearer token. Return HTTP 204 when absent or 200 with the requested sequence and complete CSV.",
              )}
            </p>
            <code>{'{"sequence":1,"csv":"…"}'}</code>
          </details>
        </>
      )}
      <div className="sourceParams">
        {driver === "stripe" || driver === "qonto" ? (
          <Field label={t("À partir du (UTC)", "Start date (UTC)")}>
            <Input
              type="date"
              required
              name="since"
              min="2000-01-01"
              max={today}
              defaultValue={new Date(Date.now() - 7 * 86400000)
                .toISOString()
                .slice(0, 10)}
            />
          </Field>
        ) : (
          <Field
            label={
              driver === "adyen"
                ? t("Premier lot Adyen", "First Adyen batch")
                : t("Premier numéro", "First sequence")
            }
          >
            <Input
              type="number"
              name="next"
              required
              min="1"
              max="2147483646"
              defaultValue={feed ? 1 : undefined}
            />
          </Field>
        )}
        <Frequency t={t} minutes={60} />
      </div>
      <Secret {...{ t, driver }} />
      <label className="liveConsent">
        <input required type="checkbox" name="consent" />
        {t(
          "J’autorise la lecture récurrente et l’import automatique dès la connexion.",
          "I authorize recurring read access and automatic import upon connection.",
        )}
      </label>
    </>
  );
}
export function SourceDialog({
  task,
  t,
  scope,
  accounts,
  close,
  done,
  vault,
  paused,
}: Props) {
  const account = useAccount()!;
  const [driver, choose] = useState<Driver>(
    "driver" in task ? task.driver : task.source.driver,
  );
  const [action, select] = useState<Action>(
    "action" in task ? task.action : "schedule",
  );
  const [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const source = "source" in task ? task.source : undefined;
  const options = accounts.filter(
    (a) => driver === "payout_feed" || a.provider === driver,
  );
  const missing =
    !source && driver !== "bank_feed" && driver !== "qonto" && !options.length;
  const settings =
    "action" in task &&
    ["schedule", "disconnect", "rotate"].includes(task.action);
  const title = !source
    ? t("Ajouter une source", "Add source")
    : settings
      ? t("Gérer la source", "Manage source")
      : labels(t)[action];
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || missing) return;
    const form = new FormData(e.currentTarget);
    const value = (key: string) => String(form.get(key) ?? "");
    wait(true);
    fail("");
    try {
      const proof = {
        password: value("password"),
        factor: value("code") || undefined,
      };
      if (!source)
        await send(scope, {
          action: "create",
          consent: true,
          setup: buildSetup(form, driver, options),
          ...proof,
        });
      else {
        const target = { id: source.id, version: source.version, ...proof };
        if (action === "rotate")
          await send(scope, { ...target, action, secret: value("secret") });
        else if (action === "schedule") {
          const minutes = delays.find((n) => n === Number(value("minutes")));
          if (!minutes) throw Error("invalid_request");
          await send(scope, { ...target, action, minutes });
        } else await send(scope, { ...target, action });
      }
      done();
    } catch (err) {
      fail(problem(err instanceof Error ? err.message : "unavailable", t));
    } finally {
      wait(false);
    }
  }
  const explanation = {
    run: t(
      "La lecture reprendra à la dernière position enregistrée. Les entrées déjà connues seront contrôlées.",
      "Sync resumes at the saved position and checks known entries.",
    ),
    pause: t(
      "Les lectures en cours seront annulées. Les données et la position de reprise seront conservées.",
      "Current imports will stop. Your data and sync position will be saved.",
    ),
    resume: t(
      "La synchronisation reprendra à la dernière position enregistrée.",
      "Sync will resume from the last saved position.",
    ),
    rotate: t(
      "La nouvelle clé remplace la précédente pour ce compte uniquement.",
      "This replaces the credential for this account only.",
    ),
    schedule: t(
      "La nouvelle fréquence s’appliquera après la prochaine lecture.",
      "The new frequency applies after the next sync.",
    ),
    disconnect: t(
      "La clé sera supprimée et la synchronisation s’arrêtera. Les relevés et le journal seront conservés.",
      "The key will be deleted and syncing will stop. Statements and history will be kept.",
    ),
  };
  return (
    <Dialog
      title={title}
      close={close}
      closeLabel={t("Fermer", "Close")}
      busy={busy}
    >
      <form
        onSubmit={submit}
        className="p-stack credentialForm sourceForm"
        autoComplete="off"
        method="post"
      >
        <small>
          {account.merchant?.name} ·{" "}
          {t("Lecture seule, aucun transfert", "Read only, no transfer")}
        </small>
        {!source ? (
          <>
            <Field label={t("Type de source", "Source type")}>
              <Select
                value={driver}
                name="driver"
                disabled={busy}
                onChange={(e) => {
                  choose(e.target.value as Driver);
                  fail("");
                }}
              >
                {Object.entries(drivers(t)).map(([key, title]) => (
                  <option key={key} value={key}>
                    {title}
                  </option>
                ))}
              </Select>
            </Field>
            <p>{instruction(driver, t)}</p>
            {missing ? (
              <Button type="button" variant="outline" onClick={vault}>
                {t("Connecter un compte PSP", "Connect a PSP account")}
              </Button>
            ) : (
              <Fields key={driver} {...{ t, driver, accounts: options }} />
            )}
          </>
        ) : (
          <>
            <div className="accessInfo">
              <b>{source.label}</b>
              <small>
                {source.host} · {drivers(t)[driver]}
              </small>
            </div>
            {settings && (
              <Field label={t("Action", "Action")}>
                <Select
                  name="action"
                  disabled={busy}
                  value={action}
                  onChange={(e) => {
                    select(e.target.value as Action);
                    fail("");
                  }}
                >
                  {(["schedule", "rotate", "disconnect"] as const).map((a) => (
                    <option
                      value={a}
                      key={a}
                      disabled={
                        (a !== "disconnect" && paused) ||
                        (a === "schedule" && source.busy)
                      }
                    >
                      {labels(t)[a]}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {action === "schedule" && (
              <Frequency {...{ t, minutes: source.minutes }} />
            )}
            {action === "rotate" && <Secret t={t} driver={driver} />}
            {action === "disconnect" ? (
              <Alert tone="warning">{explanation[action]}</Alert>
            ) : (
              <p>{explanation[action]}</p>
            )}
          </>
        )}
        {!missing && (
          <>
            <div className="p-stack credentialProof">
              <strong>
                <LockKeyhole size={16} />
                {t("Confirmer votre identité", "Confirm your identity")}
              </strong>
              <Password t={t} />
              {account.data.me.mfa && <Code t={t} backup />}
            </div>
            {error && <Alert>{error}</Alert>}
            <Button type="submit" loading={busy}>
              {source
                ? labels(t)[action]
                : t("Activer la synchronisation", "Enable sync")}
            </Button>
          </>
        )}
      </form>
    </Dialog>
  );
}

import { useState, type ReactNode, type FormEvent } from "react";
import { Alert, Button, Dialog, Field, Input, Select } from "@payrako/ui";
import { currencies, type T } from "../lib";
import { command, type Reply } from "./commands";
import { useAccount } from "./context";
import { message, workspaceLink, type Merchant } from "./model";
export type Translate = { t: T };
export type Values = Record<string, string>;
export const readProfile = ({
  merchantName: name,
  country,
  currency,
}: Values) => ({ name, country, currency });
export function ProfileFields({ t, existing }: { t: T; existing?: Merchant }) {
  const { countryOptions: options } = useAccount()!;
  return (
    <>
      <Field label={t("Nom du marchand", "Merchant name")}>
        <Input
          required
          name="merchantName"
          minLength={2}
          maxLength={80}
          placeholder={t("Ex. Boutique Plateau", "E.g. Plateau Store")}
          defaultValue={existing?.name}
        />
      </Field>
      <div className="accessGrid">
        <Field label={t("Pays", "Country")}>
          <Select
            name="country"
            required
            autoComplete="country"
            defaultValue={existing?.country ?? "CI"}
          >
            {options.map((o) => (
              <option key={o.code} value={o.code}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("Devise des rapports", "Reporting currency")}>
          <Select name="currency" defaultValue={existing?.currency ?? "XOF"}>
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
      </div>
    </>
  );
}
export function Password({ t }: Translate) {
  return (
    <Field label={t("Votre mot de passe", "Your password")}>
      <Input
        name="password"
        type="password"
        autoComplete="current-password"
        maxLength={128}
        required
      />
    </Field>
  );
}
export function Code({ t, backup = false }: Translate & { backup?: boolean }) {
  return (
    <Field
      label={
        backup
          ? t(
              "Code d’authentification ou de secours",
              "Authenticator or recovery code",
            )
          : t("Code à 6 chiffres", "6-digit code")
      }
    >
      <Input
        name="code"
        inputMode={backup ? "text" : "numeric"}
        autoComplete="one-time-code"
        minLength={6}
        maxLength={backup ? 16 : 6}
        required
      />
    </Field>
  );
}
type ActionProps = Translate & {
  area?: "organizations" | "security";
  password?: boolean;
  danger?: boolean;
  body: (form: Values) => Record<string, unknown>;
  submit: string;
  children?: ReactNode;
  onBusy?: (value: boolean) => void;
  after?: (result: Reply) => void;
};
export function finish(result: Reply) {
  if (result.merchant) location.assign(workspaceLink(result.merchant));
  else location.reload();
}
export function ActionForm({
  t,
  area = "organizations",
  body,
  children,
  password,
  danger,
  submit,
  after = finish,
  onBusy,
}: ActionProps) {
  const { data, team } = useAccount()!;
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = Object.fromEntries(
      new FormData(event.currentTarget),
    ) as Values;
    const action = body(fields);
    const target =
      area === "organizations" &&
      action.action !== "create" &&
      action.action !== "respond"
        ? { organization: team?.id, version: team?.version }
        : {};
    wait(true);
    onBusy?.(true);
    fail("");
    try {
      const result = await command(
        area,
        {
          ...target,
          ...action,
          ...(password ? { password: fields.password } : {}),
        },
        data.me.person,
      );
      if (result.error) {
        fail(result.error);
        return;
      }
      after(result);
    } catch {
      fail("unavailable");
    } finally {
      wait(false);
      onBusy?.(false);
    }
  }
  return (
    <form className="p-stack accessForm" onSubmit={send}>
      {children}
      {password && <Password t={t} />}
      {error && (
        <Alert>
          {message(error, t)}
          {["stale_version", "unauthorized", "invitation_unavailable"].includes(
            error,
          ) && (
            <Button variant="secondary" onClick={() => location.reload()}>
              {t("Actualiser", "Refresh")}
            </Button>
          )}
        </Alert>
      )}
      <Button
        type="submit"
        loading={busy}
        variant={danger ? "danger" : "primary"}
      >
        {submit}
      </Button>
    </form>
  );
}
export function Action({
  title,
  trigger,
  primary = false,
  label,
  ...props
}: ActionProps & {
  title: string;
  trigger?: ReactNode;
  primary?: boolean;
  label?: string;
}) {
  const [open, show] = useState(false),
    [busy, setBusy] = useState(false);
  return (
    <>
      <Button
        variant={primary ? "primary" : props.danger ? "ghost" : "secondary"}
        className={props.danger ? "accessDanger" : undefined}
        aria-label={label}
        onClick={() => show(true)}
      >
        {trigger ?? title}
      </Button>
      {open && (
        <Dialog
          busy={busy}
          close={() => show(false)}
          title={title}
          closeLabel={props.t("Fermer", "Close")}
        >
          <ActionForm
            {...props}
            onBusy={setBusy}
            after={(data) => {
              show(false);
              (props.after ?? finish)(data);
            }}
          />
        </Dialog>
      )}
    </>
  );
}

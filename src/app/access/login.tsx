import { useState, type FormEvent } from "react";
import { Alert, Button, Input, Field } from "@payrako/ui";
import {
  ArrowRight,
  ArrowLeft,
  LockKeyhole,
  MailCheck,
  ShieldCheck,
} from "lucide-react";
import type { T } from "../lib";
import { login } from "../actions";
import { command } from "./commands";
import { message } from "./model";

type Screen = "login" | "register" | "reset";
export function IdentityForm({
  register,
  t,
  expired,
  demo,
}: {
  t: T;
  expired?: boolean;
  register?: boolean;
  demo: boolean;
}) {
  const [screen, screenTo] = useState<Screen>(register ? "register" : "login");
  const [sent, confirm] = useState(false),
    [local, setLocal] = useState(false),
    [mfa, requireFactor] = useState(false);
  const [email, address] = useState(""),
    [error, fail] = useState(""),
    [notice, show] = useState(false),
    [busy, wait] = useState(false);
  const signing = screen === "login",
    signup = screen === "register";
  const title = mfa
    ? t("Double authentification", "Two-step verification")
    : signing
      ? t("Console marchande", "Merchant console")
      : sent
        ? signup
          ? t("Confirmez votre adresse e-mail", "Verify your email address")
          : t("Réinitialisez votre mot de passe", "Reset your password")
        : signup
          ? t("Créer un compte", "Create an account")
          : t("Mot de passe oublié", "Forgot password");
  function move(next: Screen) {
    screenTo(next);
    confirm(false);
    requireFactor(false);
    fail("");
    show(false);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const value = (key: string) => String(form.get(key) ?? "").trim();
    const password = String(form.get("password") ?? "");
    wait(true);
    fail("");
    show(false);
    try {
      if (demo && signing && !email.trim()) {
        if (await login(password)) {
          location.assign("/");
          return;
        }
        fail("demo_password");
        return;
      }
      const sending = !signing && !sent;
      const body = sending
        ? { action: "request", purpose: screen, email: email.trim() }
        : {
            action: screen,
            email: email.trim(),
            password,
            ...(sent ? { code: value("code") } : {}),
            ...(signup ? { name: value("name") } : {}),
            ...(mfa ? { factor: value("factor").toLowerCase() } : {}),
          };
      const result = await command("auth", body);
      if (result.error === "factor_required") {
        requireFactor(true);
        return;
      }
      if (result.error) {
        fail(result.error);
        return;
      }
      if (sending) {
        confirm(true);
        setLocal(!!result.local);
        return;
      }
      if (screen === "reset") {
        move("login");
        show(true);
        return;
      }
      location.assign("/");
    } catch {
      fail("unavailable");
    } finally {
      wait(false);
    }
  }
  return (
    <form
      className="p-stack identityForm"
      onSubmit={submit}
      key={screen + String(sent)}
    >
      <div className="authIcon">
        {mfa ? <ShieldCheck /> : sent ? <MailCheck /> : <LockKeyhole />}
      </div>
      <h1>{title}</h1>
      <p>
        {mfa
          ? t(
              "Saisissez le code de votre application d’authentification ou un code de secours.",
              "Enter a code from your authenticator app or use a recovery code.",
            )
          : signing
            ? t(
                "Connectez-vous pour suivre vos paiements et gérer votre équipe.",
                "Sign in to track payments and manage your team.",
              )
            : sent
              ? local
                ? t(
                    "Saisissez le code local à 8 chiffres dans les 15 minutes.",
                    "Enter your 8-digit local code within 15 minutes.",
                  )
                : signup
                  ? t(
                      "Si vous pouvez créer un compte avec cette adresse, vous recevrez un code à 8 chiffres valable 15 minutes.",
                      "If you can create an account with this email, you’ll receive an 8-digit code valid for 15 minutes.",
                    )
                  : t(
                      "Si un compte utilise cette adresse, vous recevrez un code à 8 chiffres valable 15 minutes.",
                      "If an account uses this email, you’ll receive an 8-digit code valid for 15 minutes.",
                    )
              : signup
                ? t(
                    "Saisissez votre adresse professionnelle pour créer ou rejoindre une organisation.",
                    "Enter your work email to create or join an organization.",
                  )
                : t(
                    "Saisissez l’adresse de votre compte pour demander un code de réinitialisation.",
                    "Enter your account email to request a password reset code.",
                  )}
      </p>
      {expired && signing && !mfa && (
        <Alert tone="warning">
          {t(
            "Votre session a expiré. Reconnectez-vous pour continuer.",
            "Your session expired. Sign in again to continue.",
          )}
        </Alert>
      )}
      {notice && (
        <Alert tone="success">
          {t(
            "Mot de passe mis à jour. Connectez-vous avec votre nouveau mot de passe.",
            "Password updated. Sign in with your new password.",
          )}
        </Alert>
      )}
      <div hidden={mfa} className="identityFields">
        <Field label={t("Adresse e-mail", "Email address")}>
          <Input
            type="email"
            name="email"
            autoComplete="username"
            placeholder={t("nom@entreprise.com", "name@company.com")}
            value={email}
            onChange={(e) => address(e.target.value)}
            readOnly={sent}
            required={!signing || !demo}
            maxLength={254}
          />
        </Field>
        {sent && (
          <>
            {local && (
              <div className="localMail">
                {t(
                  "Pour récupérer le code en local, ouvrez le dossier deploy et exécutez",
                  "To get your code locally, open the deploy folder and run",
                )}{" "}
                <code>sh local.sh code</code>
              </div>
            )}
            <Field
              label={t(
                "Code de vérification à 8 chiffres",
                "8-digit verification code",
              )}
            >
              <Input
                inputMode="numeric"
                pattern="[0-9]{8}"
                required
                name="code"
                autoComplete="one-time-code"
                autoFocus
              />
            </Field>
            {signup && (
              <Field label={t("Nom complet", "Full name")}>
                <Input
                  autoComplete="name"
                  name="name"
                  minLength={2}
                  maxLength={80}
                  required
                />
              </Field>
            )}
          </>
        )}
        {(signing || sent) && (
          <Field
            label={
              !signing
                ? t("Nouveau mot de passe", "New password")
                : t("Mot de passe", "Password")
            }
            hint={
              sent
                ? t(
                    "Utilisez au moins 15 caractères.",
                    "Use at least 15 characters.",
                  )
                : undefined
            }
          >
            <Input
              type="password"
              name="password"
              minLength={sent ? 15 : 1}
              maxLength={128}
              autoComplete={signing ? "current-password" : "new-password"}
              required
            />
          </Field>
        )}
      </div>
      {mfa && (
        <Field
          label={t(
            "Code d’authentification ou de secours",
            "Authentication or recovery code",
          )}
        >
          <Input
            name="factor"
            autoFocus
            autoComplete="one-time-code"
            required
            minLength={6}
            maxLength={16}
          />
        </Field>
      )}
      {error && (
        <Alert>
          {error === "demo_password"
            ? t(
                "Mot de passe de test incorrect. Vérifiez le mot de passe de la démo locale.",
                "Incorrect test password. Check the local demo password and try again.",
              )
            : message(error, t)}
        </Alert>
      )}
      <Button loading={busy} type="submit" size="lg">
        {signing
          ? t("Se connecter", "Sign in")
          : !sent
            ? t("Recevoir un code", "Get a code")
            : signup
              ? t("Créer mon compte", "Create my account")
              : t("Réinitialiser le mot de passe", "Reset password")}
        <ArrowRight />
      </Button>
      {signing && !mfa ? (
        <>
          <div className="title">
            <Button
              className="link"
              variant="ghost"
              onClick={() => move("register")}
            >
              {t("Créer un compte", "Create an account")}
            </Button>
            <Button variant="ghost" onClick={() => move("reset")}>
              {t("Mot de passe oublié ?", "Forgot password?")}
            </Button>
          </div>
          {demo && (
            <small className="demoHint">
              {t(
                "Démo locale · Laissez l’adresse e-mail vide et saisissez le mot de passe de test.",
                "Local demo · Leave the email field blank and enter the test password.",
              )}
            </small>
          )}
        </>
      ) : (
        <Button variant="ghost" onClick={() => move(mfa ? screen : "login")}>
          <ArrowLeft />
          {t("Retour", "Back")}
        </Button>
      )}
    </form>
  );
}

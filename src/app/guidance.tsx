import { Integrations } from "./credentials/panel";
import { LanguageButton, useFormLanguage } from "./access/language";
import { IdentityForm } from "./access/login";
import { localKey, useAccount } from "./access/context";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Brand,
  Badge,
  Button,
  Card,
  Alert,
  Progress,
  CodeBlock,
  TransactionBreakdown,
  CopyButton,
  Input,
  Field,
  StatusIndicator,
} from "@payrako/ui";
import {
  ArrowRight,
  LockKeyhole,
  FlaskConical,
  Download,
  ShieldCheck,
} from "lucide-react";
import { login } from "./actions";
import { request, type T, type Result } from "./lib";
import type { Go } from "./navigation";
type View = { t: T; go: Go };

export function SignIn({
  signup,
  t: initial,
  expired,
  merchant = false,
  demo = false,
}: {
  t: T;
  expired?: boolean;
  merchant?: boolean;
  signup?: boolean;
  demo?: boolean;
}) {
  const { t, setEnglish } = useFormLanguage(initial);
  const [error, set] = useState<"" | "password" | "unavailable">(""),
    [busy, wait] = useState(false);
  return (
    <main className="signin">
      <div className="authBrand">
        <Brand />
        <LanguageButton t={t} onChange={setEnglish} />
      </div>
      {!merchant ? (
        <IdentityForm register={signup} t={t} expired={expired} demo={demo} />
      ) : (
        <form
          className="p-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            wait(true);
            set("");
            try {
              const ok = await login(
                String(new FormData(e.currentTarget).get("password")),
              );
              if (ok) {
                location.reload();
                return;
              }
              set("password");
            } catch {
              set("unavailable");
            }
            wait(false);
          }}
        >
          <div className="authIcon">
            <LockKeyhole />
          </div>
          <h1>{t("Compte marchand Jèko", "Jèko merchant account")}</h1>
          <p>
            {t(
              "Ici, vous pouvez demander un paiement réel. La connexion ne déclenche aucun débit.",
              "You can request live payments here. Signing in won’t charge anyone.",
            )}
          </p>
          {expired && (
            <Alert tone="warning">
              {t(
                "Votre session a expiré. Reconnectez-vous pour continuer.",
                "Your session expired. Sign in again to continue.",
              )}
            </Alert>
          )}
          <Field
            label={t("Mot de passe Payrako", "Payrako password")}
            error={
              error === "password"
                ? t(
                    "Mot de passe incorrect. Vérifiez la valeur de DASHBOARD_PASSWORD dans deploy/.env.",
                    "Incorrect password. Check DASHBOARD_PASSWORD in deploy/.env.",
                  )
                : error
                  ? t(
                      "Connexion impossible pour le moment. Réessayez dans un instant.",
                      "Can’t sign in right now. Try again in a moment.",
                    )
                  : undefined
            }
          >
            <Input
              type="password"
              name="password"
              required
              aria-invalid={!!error}
              autoComplete="current-password"
            />
          </Field>
          <Button size="lg" loading={busy} type="submit">
            {t("Se connecter", "Sign in")}
            <ArrowRight />
          </Button>
          <small>
            {t(
              "Utilisez la valeur de DASHBOARD_PASSWORD dans le fichier local deploy/.env.",
              "Use the DASHBOARD_PASSWORD value in your local deploy/.env file.",
            )}
          </small>
        </form>
      )}
      <div className="authArt" aria-hidden="true">
        <svg viewBox="0 0 560 560" fill="none">
          <defs>
            <pattern
              id="dots"
              width="16"
              height="16"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="1" cy="1" r=".8" fill="currentColor" opacity=".4" />
            </pattern>
          </defs>
          <circle
            cx="280"
            cy="280"
            r="260"
            fill="url(#dots)"
            stroke="currentColor"
            strokeOpacity=".15"
          />
          {[80, 152, 220].map((r) => (
            <circle
              key={r}
              cx="280"
              cy="280"
              r={r}
              stroke="currentColor"
              strokeOpacity=".16"
            />
          ))}
          {[128, 280, 432].map((y, i) => (
            <g key={y}>
              <path
                stroke="currentColor"
                strokeWidth="2"
                d={
                  "M40 " +
                  y +
                  " H120 C190 " +
                  y +
                  " 180 280 272 280 S360 " +
                  (560 - y) +
                  " 440 " +
                  (560 - y) +
                  " H520"
                }
                opacity={i === 0 ? 1 : 0.4}
              />
              <circle cx="96" cy={y} r="8" fill="currentColor" />
              <circle cx="464" cy={y} r="8" fill="currentColor" />
            </g>
          ))}
        </svg>
        <span>
          <Brand />
        </span>
      </div>
      <div className="authNote">
        {merchant ? (
          <Badge tone="warning">{t("Argent réel", "Real money")}</Badge>
        ) : (
          <>
            <FlaskConical /> {t("Mode test", "Sandbox")} ·{" "}
            {t("Aucun paiement réel", "No real payments")}
          </>
        )}
      </div>
    </main>
  );
}

export function Guide({
  t,
  go,
  start,
  done,
  pick,
}: View & { start: () => void; done: string[]; pick: (id: string) => void }) {
  const account = useAccount();
  const live = account?.merchant?.selection?.environment === "production";
  const last =
    typeof window === "undefined"
      ? null
      : localStorage.getItem(localKey("payrako.last"));
  const steps = [
    [
      "scope",
      live
        ? t("Vérifier le marchand", "Check merchant")
        : t("Vérifier le projet local", "Check the local project"),
      () => go("settings"),
    ],
    [
      "docs",
      account
        ? t("Vérifier les accès API", "Check API access")
        : t("Localiser la clé de test", "Locate your test key"),
      () => go("developers"),
    ],
    [
      "payment",
      live
        ? t("Vérifier les connecteurs", "Review connectors")
        : t("Simuler un paiement", "Simulate a payment"),
      live ? () => go("processors") : start,
    ],
    [
      "result",
      live
        ? t("Consulter les paiements", "View payments")
        : t("Vérifier le résultat", "Check the outcome"),
      () => (last ? pick(last) : go("payments")),
    ],
  ] as const;
  return (
    <div className="dual">
      <Card className="p-stack">
        <h2>
          {live
            ? t("Premiers pas en production", "Production setup")
            : t("Votre premier paiement test", "Your first test payment")}{" "}
          · {done.length}/4
        </h2>
        <Progress label={t("Démarrage", "Setup")} value={done.length} max={4} />
        {steps.map(([id, name, open]) => (
          <button className="step" key={id} onClick={open}>
            <StatusIndicator tone={done.includes(id) ? "success" : "neutral"}>
              {name}
            </StatusIndicator>
            <ArrowRight />
          </button>
        ))}
      </Card>
      <Card className="p-stack">
        <h2>
          {live ? "Production" : t("Environnement de test", "Test environment")}
        </h2>
        <p>
          {account
            ? account.team?.name + " · " + account.merchant?.name
            : t(
                "Le marchand et le projet sont déjà configurés. Votre progression reste sur cet appareil.",
                "Your merchant and project are ready. Your progress stays on this device.",
              )}
        </p>
        <p>
          {live
            ? t(
                "Vérifiez le compte PSP et le routage avant de confirmer un paiement réel.",
                "Check the PSP account and routing before confirming a live payment.",
              )
            : t(
                "Choisissez « Succès » pour voir le résultat immédiatement ou ouvrez le lien de confirmation pour tester la page de paiement.",
                "Choose “Success” for an immediate result, or open the confirmation link to test checkout.",
              )}
        </p>
        <Button variant="secondary" onClick={() => go("processors")}>
          {t("Voir les connecteurs", "View connectors")}
        </Button>
      </Card>
    </div>
  );
}
export function Settings({ t, go }: View) {
  const accounts = useQuery({
    queryKey: ["accounts"],
    queryFn: () => request<Result<"/v1/accounts">>("accounts"),
  });
  const rule = useQuery({
    queryKey: ["rules"],
    queryFn: () => request<Result<"/v1/rules">>("rules"),
  });
  return (
    <div className="dual">
      <Card className="p-stack">
        <h2>{t("Espace de travail", "Workspace")}</h2>
        {(accounts.isError || rule.isError) && (
          <Alert>
            {t(
              "Certaines informations manquent. Actualisez la page.",
              "Some details are missing. Refresh the page.",
            )}
            <Button
              variant="secondary"
              onClick={() => {
                void accounts.refetch();
                void rule.refetch();
              }}
            >
              {t("Actualiser", "Refresh")}
            </Button>
          </Alert>
        )}
        <TransactionBreakdown
          items={[
            [t("Organisation", "Organization"), "Demo Merchant"],
            [t("Projet", "Project"), t("Projet local", "Local project")],
            [t("Environnement", "Environment"), "Sandbox"],
            [
              t("Simulateurs actifs", "Active simulators"),
              accounts.data
                ? accounts.data.enabled.join(", ") || t("Aucun", "None")
                : "—",
            ],
            [
              t("Règle active", "Active rule"),
              rule.data ? "v" + rule.data.version : "—",
            ],
            ["Webhooks", t("Récepteur local", "Local receiver")],
          ]}
        />
        <p>
          {t(
            "Cet espace est associé à un seul marchand. Les membres et leurs droits se gèrent en dehors de cette console.",
            "This workspace is linked to one merchant. Members and permissions are managed outside this dashboard.",
          )}
        </p>
        <Button variant="secondary" onClick={() => go("guide")}>
          {t("Reprendre le guide", "Resume setup")}
        </Button>
      </Card>
      <Card className="p-stack">
        <h2>Production</h2>
        <Alert tone="warning">
          <LockKeyhole />
          {t("Désactivée par le serveur", "Disabled by the server")}
        </Alert>
        <p>
          {t(
            "Avant toute activation, il faut un compte PSP vérifié, des clés de production dans un coffre, une authentification forte, des webhooks vérifiés et un routage validé.",
            "Activation requires a verified PSP account, vaulted production keys, strong authentication, verified webhooks and validated routing.",
          )}
        </p>
        <p>
          {t(
            "N’utilisez jamais d’identifiants réels en mode test.",
            "Never use live credentials in the sandbox.",
          )}
        </p>
        <Button variant="secondary" onClick={() => go("routing")}>
          {t("Vérifier le routage de test", "Review test routing")}
        </Button>
      </Card>
    </div>
  );
}
export function Developers({ t, go, tab }: View & { tab?: string }) {
  const account = useAccount();
  if (account)
    return (
      <Integrations
        t={t}
        go={go}
        tab={tab}
        key={
          account.merchant!.id + (tab === "merchant" ? ":production" : ":test")
        }
      />
    );
  const command =
    'curl http://127.0.0.1:4600/v1/operations -H "Authorization: Bearer $API_KEY"';
  return (
    <div className="dual">
      <Card className="p-stack">
        <h2>{t("Clé API de test", "Test API key")}</h2>
        <p>
          {t(
            "Dans votre terminal côté serveur, chargez API_KEY depuis deploy/.env. Gardez cette clé hors du navigateur.",
            "Load API_KEY from deploy/.env in your server terminal. Keep this key out of the browser.",
          )}
        </p>
        <CodeBlock>{command}</CodeBlock>
        <div className="row">
          <CopyButton
            label={t("Copier la commande", "Copy command")}
            copied={t("Copié", "Copied")}
            failed={t("Copie impossible", "Copy failed")}
            value={command}
          >
            {t("Copier", "Copy")}
          </CopyButton>
          <a href="/openapi.json" download>
            <Download /> OpenAPI 3.1
          </a>
        </div>
      </Card>
      <Card className="p-stack">
        <h2>Webhooks</h2>
        <p>
          {t(
            "Le récepteur local vérifie Payrako-Signature avec SIGNING_KEY. La destination et les abonnements sont fixes dans la sandbox.",
            "The local receiver verifies Payrako-Signature with SIGNING_KEY. The sandbox fixes the destination and event subscriptions.",
          )}
        </p>
        <CodeBlock>POST http://receiver:8080/events</CodeBlock>
        <Button variant="secondary" onClick={() => go("activity")}>
          {t("Voir les livraisons", "View deliveries")}
          <ArrowRight />
        </Button>
      </Card>
    </div>
  );
}

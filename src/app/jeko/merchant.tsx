"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  ShieldCheck,
  Store as Shop,
  KeyRound,
  Trash2,
} from "lucide-react";
import {
  PaymentLogo,
  Brand,
  Badge,
  Button,
  Card,
  Alert,
  Skeleton,
} from "@payrako/ui";
import type { T } from "../lib";
import { LanguageButton, useFormLanguage } from "../access/language";
import { SignIn } from "../guidance";
import { Setup, Password } from "./setup";
import { Collection, Confirm, Status } from "./collection";
import {
  explanation,
  type Discovery,
  type Review,
  type Result,
  type View,
} from "./types";

async function call(body: Record<string, unknown>): Promise<Result> {
  const res = await fetch("/jeko/access", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-payrako-intent": "merchant-trial",
    },
    body: JSON.stringify(body),
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error);
  return data;
}

function Workspace({ t: initial }: { t: T }) {
  const { t, setEnglish } = useFormLanguage(initial);
  const [view, update] = useState<View>();
  const [discovery, discover] = useState<Discovery>();
  const [review, prepare] = useState<Review>();
  const [mode, change] = useState<"setup" | "new" | "status" | "remove">(
    "setup",
  );
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  const lock = useRef(false);
  const title = useRef<HTMLDivElement>(null);
  const send = useCallback(async (body: Record<string, unknown>) => {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    warn("");
    try {
      const r = await call(body);
      if ("stores" in r) discover(r);
      else if ("phone" in r) prepare(r);
      else {
        update(r);
        discover(undefined);
        prepare(undefined);
        change(
          !r.store
            ? "setup"
            : r.last &&
                (body.action !== "save" ||
                  ["unknown", "pending"].includes(r.last.status))
              ? "status"
              : "new",
        );
      }
    } catch (e) {
      const code = e instanceof Error ? e.message : "unavailable";
      warn(code);
      if (body.action === "confirm" && code !== "password") {
        prepare(undefined);
        update(undefined);
      }
    } finally {
      lock.current = false;
      wait(false);
      if (body.action !== "state")
        requestAnimationFrame(() => title.current?.focus());
    }
  }, []);
  useEffect(() => {
    void send({ action: "state" });
  }, [send]);
  function show(m: typeof mode) {
    if (lock.current) return;
    warn("");
    discover(undefined);
    prepare(undefined);
    change(m);
    requestAnimationFrame(() => title.current?.focus());
  }
  const controls = { t, send, busy };
  const home = () =>
    show(view?.store ? (view.last ? "status" : "new") : "setup");
  const ready = view?.store;
  const stage =
    mode === "setup" ? (discovery ? 1 : 0) : mode === "status" ? 3 : 2;
  return (
    <main className="merchantShell">
      <nav aria-label={t("Navigation principale", "Main navigation")}>
        <Brand />
        <div className="row">
          <LanguageButton t={t} onChange={setEnglish} />
          <a href="/#processors">
            <ArrowLeft />
            {t("Connecteurs", "Connectors")}
          </a>
        </div>
      </nav>
      <header>
        <div className="row">
          <h1>
            <PaymentLogo name="jeko" />{" "}
            {t("Compte marchand Jèko", "Jèko merchant account")}
          </h1>
          <Badge tone="warning">{t("Argent réel", "Real money")}</Badge>
        </div>
        <p>
          {t(
            "Ces paiements passent par votre magasin Jèko. Les simulations restent séparées.",
            "These payments use your Jèko store. Simulations are kept separate.",
          )}
        </p>
      </header>
      <div className="merchantGrid">
        <section aria-label={t("Paiement direct", "Direct payment")}>
          <Card>
            <div className="trialSteps">
              {[
                t("Clés API", "API keys"),
                t("Magasin", "Store"),
                t("Paiement", "Payment"),
                t("Résultat", "Result"),
              ].map((label, i) => (
                <span
                  aria-current={i === stage ? "step" : undefined}
                  key={i}
                  data-ready={i <= stage}
                >
                  <i>{i + 1}</i>
                  {label}
                </span>
              ))}
            </div>
            <div className="trialBody p-stack" tabIndex={-1} ref={title}>
              {error && <Alert>{explanation(error, t)}</Alert>}
              {!view ? (
                busy || !error ? (
                  <Skeleton className="skeleton" />
                ) : (
                  <Button onClick={() => location.reload()}>
                    {t("Recharger", "Reload")}
                  </Button>
                )
              ) : mode === "remove" ? (
                <form
                  method="post"
                  className="p-stack"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const password = new FormData(event.currentTarget).get(
                      "password",
                    );
                    event.currentTarget.reset();
                    send({
                      action: "remove",
                      password,
                      revision: view.revision,
                    });
                  }}
                >
                  <h2>
                    {t("Supprimer les clés locales", "Delete local keys")}
                  </h2>
                  <Alert tone="warning">
                    {t(
                      "La suppression ne révoque pas la clé chez Jèko et n’annule aucun paiement. Pour reprendre le suivi, reconnectez le même magasin.",
                      "This won’t revoke the key at Jèko or cancel any payments. Reconnect the same store to resume tracking.",
                    )}
                  </Alert>
                  <Password t={t} />
                  <Button variant="danger" loading={busy} type="submit">
                    {t("Supprimer les clés locales", "Delete local keys")}
                  </Button>
                  <Button variant="ghost" disabled={busy} onClick={home}>
                    {t("Annuler", "Cancel")}
                  </Button>
                </form>
              ) : mode === "setup" ? (
                <Setup
                  {...controls}
                  discovery={discovery}
                  cancel={ready || discovery ? home : undefined}
                />
              ) : mode === "status" && view.last ? (
                <Status
                  {...controls}
                  receipt={view.last}
                  connected={!!ready}
                  again={() => show("new")}
                />
              ) : review ? (
                <Confirm
                  {...controls}
                  review={review}
                  cancel={() => show("new")}
                />
              ) : (
                <Collection {...controls} view={view} />
              )}
            </div>
          </Card>
        </section>
        <aside className="p-stack">
          {ready && (
            <Card className="p-stack">
              <div className="merchantHeading">
                <Shop />
                <h2>{ready.name}</h2>
              </div>
              <code>{ready.id}</code>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => show("setup")}
              >
                <KeyRound />
                {t("Remplacer les clés", "Replace keys")}
              </Button>
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => show("remove")}
              >
                <Trash2 />
                {t("Supprimer les clés", "Delete keys")}
              </Button>
            </Card>
          )}
          <Card className="p-stack">
            <div className="merchantHeading">
              <ShieldCheck />
              <h2>{t("Marchands accessibles", "Merchant access")}</h2>
            </div>
            <p>
              {t(
                "Dans Jèko Business, créez une clé dédiée avec ces trois permissions.",
                "In Jèko Business, create a dedicated key with these three permissions.",
              )}
            </p>
            <ul className="merchantScopes">
              <li>
                <code>stores:read</code>
                {t("Magasins", "Stores")}
              </li>
              <li>
                <code>payments:write</code>
                {t("Encaissement", "Collection")}
              </li>
              <li>
                <code>payments:read</code>
                {t("Suivi du statut", "Status check")}
              </li>
            </ul>
            <a
              target="_blank"
              rel="noopener noreferrer"
              href="https://business.jeko.africa/"
            >
              {t("Ouvrir Jèko Business", "Open Jèko Business")}
              <ArrowUpRight />
            </a>
          </Card>
          <p className="merchantPrivacy">
            {t(
              "Les clés sont chiffrées sur le serveur local. Une fois enregistrées, elles ne seront plus visibles.",
              "Keys are encrypted on the local server. You won’t see them again after saving.",
            )}
          </p>
        </aside>
      </div>
    </main>
  );
}
export default function Merchant({
  en,
  signedIn,
}: {
  en: boolean;
  signedIn: boolean;
}) {
  const t: T = (fr, eng) => (en ? eng : fr);
  return signedIn ? <Workspace t={t} /> : <SignIn t={t} merchant />;
}

"use client";
import { saveLanguage } from "./access/language";
import { useLiveScope } from "./reporting";
import { Production, LiveCreate } from "./production";
import {
  useMemo,
  useState,
  useRef,
  useEffect,
  useSyncExternalStore,
} from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
  useMutation,
} from "@tanstack/react-query";
import { Alert, Button, Dialog, Toast } from "@payrako/ui";
import { Plus } from "lucide-react";
import {
  Chrome,
  readLocation,
  titleOf,
  type Destination,
  type Go,
} from "./navigation";
import { SignIn, Guide, Settings, Developers } from "./guidance";
import Overview, { Monitoring } from "./overview";
import Payments from "./payments";
import { Feed } from "./signals";
import { Transactions, Inspector } from "./transactions";
import Rules from "./rules";
import Activity from "./activity";
import Connectors from "./connectors";
import NewOperation from "./new-operation";
import { request, type T } from "./lib";

import { Personal, localKey, usePermissions } from "./access/context";
import type { Account } from "./access/model";
import { Welcome } from "./access/business";
import { AccountSettings } from "./access/settings";
type Props = {
  signup?: boolean;
  locale?: "fr" | "en";
  demo: boolean;
  account: Account | null;
  section?: string;
  trial: boolean;
  en: boolean;
  signedIn: boolean;
  checkout: string;
};
function subscribeNetwork(notify: () => void) {
  window.addEventListener("offline", notify);
  window.addEventListener("online", notify);
  return () => {
    window.removeEventListener("offline", notify);
    window.removeEventListener("online", notify);
  };
}
function Workspace({
  demo,
  en,
  checkout,
  t,
  trial,
  account,
  section,
}: Omit<Props, "signedIn"> & { t: T }) {
  const client = useQueryClient();
  const permissions = usePermissions();
  const online = useSyncExternalStore(
    subscribeNetwork,
    () => navigator.onLine,
    () => true,
  );
  const [denied, deny] = useState(false);
  const [locationState, setRoute] = useState<Destination>({ page: "overview" });
  const [id, setId] = useState(""),
    [error, warn] = useState(""),
    [creating, create] = useState(false),
    [expired, expire] = useState(false);
  const [done, setDone] = useState<string[]>([]),
    [notice, say] = useState("");
  const inFlight = useRef(false);
  const { page } = locationState;
  const live = account?.merchant?.selection?.environment === "production";
  const scope = useLiveScope();
  function mark(key: string) {
    setDone((old) => {
      if (old.includes(key)) return old;
      const updated = [...old, key];
      localStorage.setItem(localKey("payrako.start"), updated.join(","));
      return updated;
    });
  }
  useEffect(() => {
    const onChange = () => {
      setRoute(readLocation());
      deny(false);
      warn("");
      create(false);
      setId("");
      window.scrollTo(0, 0);
    };
    const signIn = () => expire(true);
    const forbidden = () => deny(true);
    window.addEventListener("payrako:forbidden", forbidden);
    onChange();
    window.addEventListener("hashchange", onChange);
    window.addEventListener("payrako:expired", signIn);
    return () => {
      window.removeEventListener("hashchange", onChange);
      window.removeEventListener("payrako:expired", signIn);
      window.removeEventListener("payrako:forbidden", forbidden);
    };
  }, []);
  useEffect(() => {
    const saved = localStorage.getItem(localKey("payrako.start"));
    setDone(
      ["scope", "docs", "payment", "result"].filter(
        (k) => k === "scope" || saved?.split(",").includes(k),
      ),
    );
  }, [live]);
  useEffect(() => {
    document.title = titleOf(page, t) + " · Payrako";
    if (page === "developers") mark("docs");
    if (live && page === "processors") mark("payment");
    if (live && page === "payments") mark("result");
  }, [page, live]);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => say(""), 3200);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  const go: Go = (p, filters = {}) => {
    const q = new URLSearchParams();
    for (const [name, value] of Object.entries(filters))
      if (value) q.set(name, value);
    const target = "#" + p + (q.size ? "?" + q : "");
    if (location.hash === target) {
      setRoute(readLocation());
      return;
    }
    location.hash = target;
  };
  function start() {
    if (!permissions.canCreate || (live && page === "transfers")) {
      deny(true);
      return;
    }
    warn("");
    create(true);
  }
  const mutation = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      if (live) throw Error("environment_changed");
      if (inFlight.current) throw Error("pending");
      inFlight.current = true;
      try {
        // Preserve the replay key on network failure without putting phone numbers in browser storage.
        const slot =
          localKey("intent:") +
          JSON.stringify(body.direct ? { ...body, direct: undefined } : body);
        const key = sessionStorage.getItem(slot) ?? crypto.randomUUID();
        sessionStorage.setItem(slot, key);
        const op = await request<{ id: string }>("operations", body, key);
        sessionStorage.removeItem(slot);
        return op;
      } finally {
        inFlight.current = false;
      }
    },
    retry: false,
    onSuccess: (op, body) => {
      create(false);
      warn("");
      setId(op.id);
      if (body.kind === "payment") {
        mark("payment");
        localStorage.setItem(localKey("payrako.last"), op.id);
      }
      void client.invalidateQueries();
    },
    onError: (e) =>
      warn(
        e.message === "forbidden"
          ? t(
              "Votre rôle ne permet pas cette action.",
              "Your role doesn’t allow this action.",
            )
          : e.message === "offline"
            ? t(
                "Vous êtes hors ligne. Rétablissez la connexion avant de confirmer.",
                "You’re offline. Reconnect before confirming.",
              )
            : e.message === "amount_exceeded"
              ? t(
                  "Montant indisponible. Actualisez la page et vérifiez le solde.",
                  "Amount unavailable. Refresh the page and check the balance.",
                )
              : e.message === "no_eligible_provider"
                ? t(
                    "Aucun PSP compatible. Vérifiez le compte connecté et la règle de routage publiée.",
                    "No eligible provider. Check the connected account and the published routing rule.",
                  )
                : e.message === "invalid_request"
                  ? t(
                      "Vérifiez le montant et les références de test.",
                      "Check the amount and test references.",
                    )
                  : t(
                      "Résultat à vérifier. Consultez les paiements avant de refaire la demande.",
                      "Outcome unconfirmed. Check your payments before submitting another request.",
                    ),
      ),
  });
  if (expired) return <SignIn t={t} demo={demo} expired />;
  // Account settings are common to both modes. Keep the one-time recovery dialog
  // mounted while enabling MFA replaces the session and resets the environment.
  if (page === "settings" && account)
    return (
      <Chrome
        {...{ en, t, page, go, live, create: start, progress: done.length }}
      >
        <AccountSettings section={locationState.section ?? section} t={t} />
      </Chrome>
    );
  if (live && !scope)
    return (
      <Alert>
        {t("Accès à la production refusé.", "Production access denied.")}
      </Alert>
    );
  const ledger = ["payments", "refunds", "recurring", "transfers"].includes(
    page,
  );
  const management =
    live && page === "refunds"
      ? "refunds"
      : live && page === "recurring"
        ? "subscriptions"
        : undefined;
  const action =
    management === "refunds"
      ? t("Gérer les remboursements", "Manage refunds")
      : management
        ? t("Gérer les abonnements", "Manage subscriptions")
        : t("Nouvelle opération", "New operation");
  return (
    <Chrome
      live={live}
      {...{ en, t, page, go, create: start, progress: done.length }}
    >
      {live && account?.collectionsPending && (
        <Alert tone="warning">
          {t(
            "Vous pouvez ajouter vos clés et tester en sandbox. Payrako doit valider ce marchand avant le premier encaissement réel.",
            "You can add your keys and test in sandbox. Payrako must approve this merchant before you can collect live payments.",
          )}
        </Alert>
      )}
      {account?.merchant?.paused && (
        <Alert tone="warning">
          {t(
            "Marchand suspendu. Les nouvelles opérations sont bloquées.",
            "Merchant paused. New operations are blocked.",
          )}
        </Alert>
      )}
      {!online && (
        <Alert tone="warning">
          {t(
            "Vous êtes hors ligne. Les données peuvent être obsolètes. Reconnectez-vous pour effectuer une opération.",
            "You’re offline. Data may be out of date. Reconnect to make changes.",
          )}
        </Alert>
      )}
      {denied && (
        <Alert>
          {t(
            "Accès refusé. Demandez à un administrateur de vérifier vos droits.",
            "Access denied. Ask an administrator to check your permissions.",
          )}
          <Button variant="secondary" onClick={() => deny(false)}>
            {t("Fermer", "Close")}
          </Button>
        </Alert>
      )}
      {error && !id && !creating && <Alert>{error}</Alert>}
      {(page === "overview" || page === "analytics") && (
        <Overview
          {...{ en, t, go }}
          expanded={page === "analytics"}
          start={start}
        />
      )}
      {page === "overview" && (
        <div className="operationsAndFeed">
          <Transactions
            {...{ en, t }}
            pick={setId}
            showAll={() => go("payments")}
          />
          <div className="lowerPanels">
            <Feed {...{ t, en, go }} pick={setId} />
            <Monitoring t={t} go={go} />
          </div>
        </div>
      )}
      {ledger && (
        <Payments
          action={
            (permissions.canCreate || management) && (
              <Button
                disabled={live && page === "transfers"}
                onClick={
                  management
                    ? () => go("developers", { status: management })
                    : start
                }
                aria-label={action}
              >
                <Plus />
                <span>{action}</span>
              </Button>
            )
          }
          key={JSON.stringify(locationState)}
          initial={locationState}
          {...{ en, t }}
          pick={setId}
        />
      )}
      {scope && <Production {...{ t, scope, go }} route={locationState} />}
      {!live && page === "routing" && <Rules t={t} en={en} />}
      {page === "processors" && (
        <Connectors trial={trial && !live} t={t} go={go} say={say} />
      )}
      {!live && (page === "activity" || page === "reviews") && (
        <Activity {...{ t, en, go }} pick={setId} initial={locationState} />
      )}
      {page === "developers" && (
        <Developers t={t} go={go} tab={locationState.status} />
      )}
      {page === "settings" && <Settings t={t} go={go} />}
      {page === "guide" && <Guide {...{ t, go, start, done }} pick={setId} />}
      {notice && <Toast tone="success">{notice}</Toast>}
      {creating && scope && (
        <LiveCreate {...{ t, scope, go }} close={() => create(false)} />
      )}
      {creating && !live && (
        <Dialog
          title={action}
          close={() => {
            create(false);
            warn("");
          }}
          busy={mutation.isPending}
          closeLabel={t("Fermer", "Close")}
        >
          <NewOperation
            t={t}
            en={en}
            initial={
              page === "transfers"
                ? "transfer"
                : page === "recurring"
                  ? "recurring"
                  : "payment"
            }
            error={error}
            busy={mutation.isPending}
            create={(body) => mutation.mutate(body)}
          />
        </Dialog>
      )}
      {id && (
        <Inspector
          key={id}
          {...{ id, t, en, error, checkout, go }}
          busy={mutation.isPending}
          onSuccess={() => {
            if (localStorage.getItem(localKey("payrako.last")) === id)
              mark("result");
          }}
          close={() => {
            setId("");
            warn("");
          }}
          followUp={(op, kind, amount) =>
            mutation.mutate({
              kind,
              parent: op.id,
              currency: op.currency,
              amount,
            })
          }
        />
      )}
    </Chrome>
  );
}
export default function Console({
  signup,
  locale,
  demo,
  signedIn,
  en,
  checkout,
  trial,
  account,
  section,
}: Props) {
  useEffect(() => {
    if (locale) saveLanguage(locale === "en");
  }, [locale]);
  const client = useMemo(
    () =>
      new QueryClient({
        defaultOptions: {
          mutations: { networkMode: "always", retry: false },
          queries: { retry: 1, staleTime: 5000 },
        },
      }),
    [
      account?.data.me.session,
      account?.merchant?.id,
      account?.merchant?.selection?.version,
      account?.merchant?.selection?.environment,
    ],
  );
  const t: T = (fr, eng) => (en ? eng : fr);
  return signedIn ? (
    <Personal.Provider value={account}>
      <div
        className="personalRoot"
        data-session={account?.data.me.session}
        data-revision={account?.merchant?.selection?.version}
        data-mode={account?.merchant?.selection?.environment}
        data-person={account?.data.me.person}
        data-merchant={account?.merchant?.id}
      >
        <QueryClientProvider client={client}>
          {account &&
          (!account.team || account.team.archived || !account.merchant) ? (
            <Welcome t={t} />
          ) : (
            <Workspace
              key={account?.merchant?.id}
              {...{ en, t, checkout, trial, account, section, demo }}
            />
          )}
        </QueryClientProvider>
      </div>
    </Personal.Provider>
  ) : (
    <SignIn t={t} demo={demo} signup={signup} />
  );
}

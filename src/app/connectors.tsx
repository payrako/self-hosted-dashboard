import { useCapabilities, isRoutable, processorName } from "./processors";
import { recordChange } from "./signals";
import { useState } from "react";
import {
  PaymentLogo,
  Card,
  Button,
  Select,
  Skeleton,
  EmptyState,
  Alert,
  ErrorState,
  ProcessorCard,
  ProviderConnectionStatus,
  FilterBar,
  Input,
  Dialog,
  StatusIndicator,
} from "@payrako/ui";
import { useProcessorAccounts } from "./reporting";
import { liveTab, providers } from "./credentials/live/model";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Search, KeyRound } from "lucide-react";
import { request, localized, type T } from "./lib";
import type { Go } from "./navigation";

import { useAccount, usePermissions, useProduction } from "./access/context";
const productionCapabilities: Record<
  string,
  Record<string, string>
> = Object.fromEntries(
  providers.map((p) => [p, { payment: p === "jeko" ? "direct" : "hosted" }]),
);
export default function Connectors({
  t,
  go,
  say,
  trial,
}: {
  trial: boolean;
  t: T;
  go: Go;
  say: (msg: string) => void;
}) {
  const { manage } = usePermissions();
  const account = useAccount();
  const [q, search] = useState(""),
    [kind, filter] = useState("payment"),
    [available, only] = useState(""),
    [pending, confirm] = useState("");
  const client = useQueryClient();
  const live = useProduction();
  const accounts = useProcessorAccounts();
  const sandbox = useCapabilities();
  const matrix = live
    ? {
        data: productionCapabilities,
        isError: false,
        refetch: accounts.refetch,
      }
    : sandbox;
  const change = useMutation({
    mutationFn: ({
      provider,
      enabled,
    }: {
      provider: string;
      enabled: boolean;
    }) => request("accounts", { provider, enabled }),
    onSuccess: async (_, v) => {
      recordChange(client, {
        kind: "processors",
        name: v.provider,
        enabled: v.enabled,
      });
      await client.invalidateQueries({ queryKey: ["accounts"] });
      confirm("");
      say(
        v.provider +
          " · " +
          (v.enabled
            ? t("Connecté", "Connected")
            : t("Déconnecté", "Disconnected")),
      );
    },
  });
  if (accounts.isError || matrix.isError)
    return (
      <ErrorState
        message={t(
          "Impossible de charger le catalogue des PSP.",
          "Couldn’t load the provider catalog.",
        )}
        retry={() => {
          void accounts.refetch();
          if (!live) void matrix.refetch();
        }}
        label={t("Réessayer", "Retry")}
      />
    );
  if (!matrix.data || !accounts.data) return <Skeleton className="skeleton" />;
  const enabled: string[] = accounts.data.enabled;
  const entries = Object.entries(matrix.data);
  const term = q.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  const unavailable = ["NovaSend", "Flutterwave", "CinetPay"].filter(
    (name) =>
      !(name.toLowerCase() in matrix.data!) &&
      name.toLowerCase().includes(term),
  );
  const matches = entries.filter(
    ([name, caps]) =>
      name.includes(term) && (!available || caps[kind] === available),
  );
  return (
    <section className="p-stack">
      {manage && account && !term && (
        <button
          type="button"
          className="merchantEntry vaultEntry"
          onClick={() => go("developers", { status: "vault" })}
        >
          <span className="merchantIcon">
            <KeyRound aria-hidden="true" />
          </span>
          <span>
            <b>{t("Coffre PSP", "PSP vault")}</b>
            <small>
              {live
                ? t("Gérer les identifiants de ", "Manage credentials for ")
                : t(
                    "Gérer les identifiants de test de ",
                    "Manage test credentials for ",
                  )}
              {account.merchant?.name}
            </small>
          </span>
          <ArrowRight aria-hidden="true" />
        </button>
      )}

      {trial && "jeko".includes(term) && (
        <a className="merchantEntry" href="/jeko">
          <PaymentLogo name="jeko" variant="full" />
          <span>
            <b>{t("Compte marchand Jèko", "Jèko merchant account")}</b>
            <small>
              {t(
                "Configurer Jèko et tester un paiement réel",
                "Set up Jèko and test a live payment",
              )}
            </small>
          </span>
          <ArrowRight aria-hidden="true" />
        </a>
      )}
      <FilterBar label={t("Catalogue", "Catalog")}>
        <div className="find">
          <Search />
          <Input
            type="search"
            aria-label={t("Rechercher un PSP", "Find a PSP")}
            value={q}
            onChange={(e) => search(e.target.value)}
            placeholder={t("Nom du PSP", "Processor name")}
          />
        </div>
        <Select
          aria-label={t("Opération", "Operation")}
          value={kind}
          onChange={(e) => filter(e.target.value)}
        >
          {Object.keys(entries[0]?.[1] ?? {}).map((k) => (
            <option key={k} value={k}>
              {localized(k, t)}
            </option>
          ))}
        </Select>
        <Select
          aria-label={t("Disponibilité", "Availability")}
          value={available}
          onChange={(e) => only(e.target.value)}
        >
          <option value="">
            {t("Toutes les capacités", "All capabilities")}
          </option>
          {Array.from(
            new Set(entries.flatMap(([, caps]) => Object.values(caps))),
          ).map((k) => (
            <option key={k} value={k}>
              {localized(k, t)}
            </option>
          ))}
        </Select>
      </FilterBar>
      <p>
        {live
          ? t(
              "Gérez vos identifiants de production dans le coffre PSP.",
              "Manage your production credentials in the PSP vault.",
            )
          : t(
              "Les simulations fonctionnent sans clé. Gérez vos clés de test dans le coffre PSP.",
              "Simulations don’t require keys. Manage your test keys in the PSP vault.",
            )}
      </p>
      {change.isError && !pending && (
        <Alert>
          {change.error.message === "credential_revoked"
            ? t(
                "Mettez à jour les identifiants dans le coffre PSP avant de reconnecter ce prestataire.",
                "Update the credentials in the PSP vault before reconnecting this provider.",
              )
            : t(
                "Connexion impossible. Vérifiez que le compte est actif.",
                "Couldn’t connect. Check that the account is active.",
              )}
        </Alert>
      )}
      <div className="dual">
        {matches.map(([name, caps]) => {
          const active = enabled.includes(name),
            routable = live || isRoutable(caps),
            native = Object.values(caps).includes("sandbox");
          return (
            <ProcessorCard
              name={processorName(name)}
              key={name}
              status={
                routable ? (
                  <ProviderConnectionStatus
                    connected={active}
                    label={
                      active
                        ? t("Connecté", "Connected")
                        : t("Déconnecté", "Disconnected")
                    }
                  />
                ) : (
                  <StatusIndicator>
                    {t("Hors routage", "Not routed")}
                  </StatusIndicator>
                )
              }
            >
              <div className="title">
                <span>{localized(kind, t)}</span>
                <b>{localized(caps[kind], t)}</b>
              </div>
              {live ? (
                <p>{name === "jeko" ? "XOF" : "EUR · USD"}</p>
              ) : (
                name === "jeko" && (
                  <p>
                    {t(
                      "Paiement direct en XOF · Simulation locale",
                      "Direct XOF payment · Local simulation",
                    )}
                  </p>
                )
              )}
              <details>
                <summary>
                  {t("Toutes les opérations", "All operations")}
                </summary>
                {Object.entries(caps).map(([k, value]) => (
                  <div className="pair" key={k}>
                    <span>{localized(k, t)}</span>
                    {localized(value, t)}
                  </div>
                ))}
                <p>
                  {live
                    ? t(
                        "Les opérations disponibles dépendent du compte connecté.",
                        "Available operations depend on the connected account.",
                      )
                    : native
                      ? t(
                          "Connecteur de test. Les paramètres restent sur le serveur.",
                          "Test connector. Settings stay on the server.",
                        )
                      : routable
                        ? t(
                            "Ce simulateur local ne traite aucun paiement réel. Les pays, devises et moyens de paiement par PSP ne sont pas disponibles.",
                            "This local simulator doesn’t process live payments. Countries, currencies and payment methods by provider are unavailable.",
                          )
                        : t(
                            "Pays, devises et moyens de paiement non communiqués.",
                            "Country, currency and method coverage unavailable.",
                          )}
                </p>
              </details>
              {routable ? (
                <div className="row">
                  <Button
                    variant="secondary"
                    disabled={!manage || change.isPending}
                    onClick={() => {
                      if (live) {
                        const provider = providers.find((p) => p === name);
                        if (provider)
                          go("developers", { status: liveTab(provider) });
                        return;
                      }
                      change.reset();
                      if (active) confirm(name);
                      else change.mutate({ provider: name, enabled: true });
                    }}
                  >
                    {live && active
                      ? t("Gérer le compte", "Manage account")
                      : active
                        ? t("Déconnecter", "Disconnect")
                        : t("Connecter", "Connect")}
                  </Button>
                  {active && (
                    <Button
                      variant="ghost"
                      className="link"
                      onClick={() => go("routing")}
                    >
                      {t("Configurer le routage", "Configure routing")}
                      <ArrowRight />
                    </Button>
                  )}
                </div>
              ) : (
                <small>
                  {t(
                    "Connecteur de test isolé. La connexion au prestataire n’a pas été vérifiée.",
                    "Isolated test connector. The connection to the provider hasn’t been verified.",
                  )}
                </small>
              )}
            </ProcessorCard>
          );
        })}
      </div>
      {!matches.length && (
        <EmptyState
          title={t("Aucun connecteur compatible", "No matching connector")}
          description={t(
            "Essayez un autre nom de PSP ou changez le filtre.",
            "Try another provider name or change the filter.",
          )}
        />
      )}
      {!live && unavailable.length > 0 && (
        <Card className="p-stack">
          <h2>{unavailable.join(" · ")}</h2>
          <p>
            {t(
              "Ces intégrations ne sont pas disponibles en mode test. Ne saisissez aucun identifiant. Les pays, devises et moyens de paiement par PSP ne sont pas précisés.",
              "These integrations aren’t available in the sandbox. Don’t enter credentials. Country, currency and payment method details are unavailable for these providers.",
            )}
          </p>
        </Card>
      )}
      {pending && (
        <Dialog
          title={t("Déconnecter ", "Disconnect ") + pending + " ?"}
          closeLabel={t("Fermer", "Close")}
          close={() => confirm("")}
          busy={change.isPending}
        >
          <p>
            {t(
              "Vous ne pourrez plus utiliser ce simulateur pour de nouvelles opérations ni pour rembourser les paiements associés.",
              "You won’t be able to use this simulator for new operations or to refund its payments.",
            )}
          </p>
          {change.isError && (
            <Alert>
              {t(
                "Impossible d’enregistrer cette modification.",
                "Couldn’t save this change.",
              )}
            </Alert>
          )}
          <Button
            variant="danger"
            loading={change.isPending}
            onClick={() => change.mutate({ provider: pending, enabled: false })}
          >
            {t("Confirmer la déconnexion", "Confirm disconnection")}
          </Button>
        </Dialog>
      )}
    </section>
  );
}

import { useEffect, useState } from "react";
import { Alert, Button, Dialog, EnvironmentSwitcher } from "@payrako/ui";
import type { T } from "../lib";
import type { Page, Go } from "../navigation";
import type { Mode } from "./model";
import { workspaceLink } from "./model";
import { useAccount } from "./context";
import { changeEnvironment } from "./change-environment";

type Props = { t: T; go: Go; page: Page };
export function EnvironmentMenu({ t, page, go }: Props) {
  const account = useAccount();
  const merchant = account?.merchant;
  const selected = merchant?.selection;
  const active = selected?.environment ?? "sandbox";
  const [next, choose] = useState<Mode>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [stale, freeze] = useState(false);
  const label = t("Prérequis de production", "Production requirements");
  const close = () => {
    choose(undefined);
    fail("");
  };
  const channel =
    merchant && account
      ? "payrako.environment." + account.data.me.session + "." + merchant.id
      : null;

  useEffect(() => {
    if (!channel) return;
    const sync =
      typeof BroadcastChannel === "function"
        ? new BroadcastChannel(channel)
        : null;
    const update = () => freeze(true);
    if (sync) sync.onmessage = update;
    const restored = (e: PageTransitionEvent) => {
      if (e.persisted) update();
    };
    window.addEventListener("pageshow", restored);
    window.addEventListener("payrako:stale", update);
    return () => {
      sync?.close();
      window.removeEventListener("pageshow", restored);
      window.removeEventListener("payrako:stale", update);
    };
  }, [channel]);

  if (!account || !merchant || !selected)
    return (
      <EnvironmentSwitcher
        environment="sandbox"
        label={label}
        onReview={() => go("settings")}
      />
    );
  const allowed = selected.production === "available";
  async function apply() {
    if (!account || !merchant || !selected || !next || busy) return;
    if (!navigator.onLine) {
      fail(
        t(
          "Reconnectez-vous pour changer d’environnement.",
          "Reconnect to switch environments.",
        ),
      );
      return;
    }
    wait(true);
    const result = await changeEnvironment(account.data.me.person, {
      merchant: merchant.id,
      session: account.data.me.session,
      version: selected.version,
      environment: next,
    }).catch(() => "unavailable");
    if (result === "ok") {
      if (channel && typeof BroadcastChannel === "function") {
        const sync = new BroadcastChannel(channel);
        sync.postMessage("changed");
        sync.close();
      }
      // A new document destroys query caches, open dialogs and in-memory one-time secrets.
      const section =
        page === "settings"
          ? new URLSearchParams(location.search).get("section")
          : null;
      const nextUrl = section
        ? workspaceLink(merchant.id, section)
        : workspaceLink(merchant.id) + "#" + page;
      history.replaceState(history.state, "", nextUrl);
      location.reload();
      return;
    }
    wait(false);
    if (
      result === "environment_changed" ||
      result === "unauthorized" ||
      result === "forbidden"
    )
      freeze(true);
    else
      fail(
        result === "disabled"
          ? t(
              "La production est désactivée sur cette installation.",
              "Production is disabled on this installation.",
            )
          : t(
              "Changement non confirmé. Actualisez la page pour vérifier le mode actif.",
              "Switch unconfirmed. Refresh to check the active environment.",
            ),
      );
  }
  const unlocked = next === "sandbox" || allowed;
  return (
    <>
      <EnvironmentSwitcher
        environment={active}
        label={label}
        onReview={() => choose("production")}
        onChange={allowed ? choose : undefined}
      />
      {stale ? (
        <Dialog
          title={t("Votre espace a changé", "Your workspace has changed")}
          busy
          close={() => location.reload()}
          closeLabel={t("Actualiser", "Refresh")}
        >
          <div className="p-stack">
            <p>
              {t(
                "Actualisez cette page pour vérifier l’environnement actif avant de continuer.",
                "Refresh this page to check the active environment before continuing.",
              )}
            </p>
            <Button onClick={() => location.reload()}>
              {t("Actualiser la page", "Refresh page")}
            </Button>
          </div>
        </Dialog>
      ) : (
        next && (
          <Dialog
            title={
              !unlocked
                ? label
                : next === "production"
                  ? t("Passer en production", "Switch to production")
                  : t("Revenir en Sandbox", "Return to Sandbox")
            }
            close={close}
            busy={busy}
            closeLabel={t("Fermer", "Close")}
          >
            <div className="p-stack environmentReview">
              <strong>
                {account.team?.name} · {merchant.name}
              </strong>
              {unlocked ? (
                <>
                  <Alert tone={next === "production" ? "warning" : "neutral"}>
                    {next === "production"
                      ? t(
                          "Vous allez consulter les données réelles de ce marchand. Les opérations que vous confirmerez pourront déplacer de l’argent.",
                          "You’ll see this merchant’s live data. Operations you confirm can move real money.",
                        )
                      : t(
                          "Vous retrouverez vos données de test. Les paiements et abonnements réels en cours continueront normalement.",
                          "You’ll see your test data again. Existing live payments and subscriptions will continue as usual.",
                        )}
                  </Alert>
                  <p>
                    {t(
                      "Le changement concerne cette session. Les clés API, les permissions et les réglages restent inchangés.",
                      "This switch applies to your session. API keys, permissions and settings stay the same.",
                    )}
                  </p>
                </>
              ) : (
                <p>
                  {selected.production === "role"
                    ? t(
                        "Seuls les propriétaires et les administrateurs peuvent accéder à la production.",
                        "Only owners and administrators can access production.",
                      )
                    : selected.production === "restricted"
                      ? t(
                          "Ce marchand n’a pas accès à la production. Contactez l’administrateur de la plateforme.",
                          "This merchant does not have production access. Contact the platform administrator.",
                        )
                      : t(
                          "La production est désactivée sur cette installation. Vous pouvez continuer vos essais en Sandbox.",
                          "Production is disabled on this installation. You can keep testing in Sandbox.",
                        )}
                </p>
              )}
              {error && <Alert>{error}</Alert>}
              <div className="row">
                <Button variant="secondary" onClick={close} disabled={busy}>
                  {unlocked ? t("Annuler", "Cancel") : t("Fermer", "Close")}
                </Button>
                {unlocked && (
                  <Button loading={busy} onClick={apply}>
                    {next === "production"
                      ? t("Ouvrir la production", "Open production")
                      : t("Ouvrir la Sandbox", "Open Sandbox")}
                  </Button>
                )}
              </div>
            </div>
          </Dialog>
        )
      )}
    </>
  );
}

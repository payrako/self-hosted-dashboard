import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Dialog, Skeleton } from "@payrako/ui";
import { liveTab, snapshot, type Provider } from "./credentials/live/model";
import { LiveDialog } from "./credentials/live/dialog";
import type { T } from "./lib";
import type { Scope } from "./access/model";
import type { Destination, Go } from "./navigation";
import { NotificationCenter } from "./credentials/notifications/panel";
import { Cases } from "./credentials/discrepancies/panel";
import { Sources } from "./credentials/sources/panel";
import { Bank } from "./credentials/settlements/panel";
import { Monitor } from "./credentials/monitor/panel";
import { SmartRouting } from "./credentials/routing/panel";
import { LiveEntry } from "./credentials/live/panel";

type Props = { t: T; go: Go; scope: Scope };
export function Production({
  route,
  ...props
}: Props & { route: Destination }) {
  const { page, status } = route;
  switch (page) {
    case "routing":
      return <SmartRouting {...props} />;
    case "reviews": {
      const Panel =
        status === "notifications"
          ? NotificationCenter
          : status === "cases"
            ? Cases
            : status === "sources"
              ? Sources
              : status === "bank"
                ? Bank
                : null;
      return Panel ? (
        <Panel {...props} initial={route} key={JSON.stringify(route)} />
      ) : (
        <Monitor
          {...props}
          initialSection={route.section}
          orderId={route.search}
          key={JSON.stringify(route)}
        />
      );
    }
    case "activity":
      return (
        <Monitor
          {...props}
          activity
          initialSection="deliveries"
          allDeliveries={status !== "dead"}
          key={"activity" + status}
        />
      );
    default:
      return null;
  }
}

export function LiveCreate({
  scope,
  t,
  go,
  close,
}: Props & { close: () => void }) {
  const [provider, choose] = useState<Provider>();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["live", provider, scope],
    enabled: !!provider,
    queryFn: () => snapshot(scope, provider!),
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  function open(p: Provider) {
    close();
    go("developers", { status: liveTab(p) });
  }
  if (
    provider &&
    query.data?.binding &&
    !query.data.paused &&
    !query.isError &&
    !query.isFetching
  ) {
    return (
      <LiveDialog
        {...{ scope, provider, t, close }}
        initial={{ action: "prepare" }}
        view={query.data}
        done={() => {
          void client.invalidateQueries({ queryKey: ["live"] });
          open(provider);
        }}
      />
    );
  }
  return (
    <Dialog
      title={t("Nouvelle opération", "New operation")}
      close={close}
      closeLabel={t("Fermer", "Close")}
    >
      <div className="p-stack">
        <Alert tone="warning">
          {t(
            "Argent réel. Choisissez le prestataire qui traitera le paiement après votre confirmation.",
            "Real money. Choose the provider that will process this payment after you confirm.",
          )}
        </Alert>
        {!provider ? (
          <LiveEntry t={t} go={go} select={choose} />
        ) : query.isFetching ? (
          <Skeleton />
        ) : (
          <>
            {query.isError && (
              <Alert>
                {t(
                  "Impossible de vérifier le compte.",
                  "Could not verify this account.",
                )}
              </Alert>
            )}
            <Button onClick={() => open(provider)}>
              {t("Gérer le compte PSP", "Manage PSP account")}
            </Button>
            <Button variant="secondary" onClick={() => choose(undefined)}>
              {t("Changer de prestataire", "Change provider")}
            </Button>
          </>
        )}
      </div>
    </Dialog>
  );
}

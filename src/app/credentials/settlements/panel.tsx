import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, IconButton, Skeleton } from "@payrako/ui";
import {
  ArrowLeft,
  CalendarSync,
  FileUp,
  Landmark,
  RefreshCw,
} from "lucide-react";
import type { T } from "../../lib";
import { CaseEntry } from "../discrepancies/panel";
import type { Go, Destination } from "../../navigation";
import { useAccount } from "../../access/context";
import type { Scope } from "../../access/model";
import { describe, history, type Filter, type Task } from "./model";
import { Ledger } from "./ledger";
import { BankDialog } from "./dialog";
import { Payout } from "./detail";

type Props = { t: T; go: Go };
export function BankEntry({ t, go }: Props) {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => go("reviews", { status: "bank" })}
    >
      <Landmark />
      {t("Versements bancaires", "Bank payouts")}
    </Button>
  );
}
export function Bank({
  scope,
  t,
  go,
  initial,
}: Props & { scope: Scope; initial?: Destination }) {
  const account = useAccount()!;
  const client = useQueryClient();
  const [filter, set] = useState<Filter>(() => {
    const c = initial?.currency ?? account.merchant?.currency;
    return {
      action: "history",
      search: initial?.section === "refunds" ? initial.search : undefined,
      section:
        initial?.section === "refunds"
          ? "refunds"
          : initial?.section === "credit"
            ? "bank"
            : initial?.section === "payments"
              ? "payments"
              : "payouts",
      month:
        initial?.days && /^20\d{2}-(0[1-9]|1[0-2])$/.test(initial.days)
          ? initial.days
          : new Date().toISOString().slice(0, 7),
      currency: c === "EUR" || c === "USD" ? c : "XOF",
      page: 0,
    };
  });
  const [task, edit] = useState<Task>(),
    [id, select] = useState<string | undefined>(
      initial?.section === "payout" &&
        initial.search &&
        /^[a-f0-9-]{36}$/.test(initial.search)
        ? initial.search
        : undefined,
    ),
    [notice, say] = useState("");
  const query = useQuery({
    queryKey: ["live", "settlements", scope, filter],
    queryFn: () => history(scope, filter),
    retry: false,
    gcTime: 0,
    refetchInterval: task || id ? false : 15000,
    placeholderData: (previous, old) => {
      const last = old?.queryKey.at(-1) as Filter | undefined;
      return last?.currency === filter.currency &&
        last.month === filter.month &&
        last.section === filter.section &&
        last.provider === filter.provider &&
        last.search === filter.search &&
        last.page === filter.page
        ? previous
        : undefined;
    },
  });
  const view = query.data;
  function change(patch: Partial<Filter>) {
    say("");
    set((old) => ({ ...old, page: 0, ...patch }));
  }
  function refresh() {
    void client.invalidateQueries({ queryKey: ["live", "settlements", scope] });
  }
  function done(message: string, patch?: Partial<Filter>) {
    edit(undefined);
    if (patch && !id)
      change({ search: undefined, provider: undefined, ...patch });
    say(message);
    refresh();
  }
  const connect = () => go("developers", { status: "vault" });
  const disabled = !!view?.paused || query.isError || query.isPlaceholderData;
  return (
    <div className="p-stack accessArea credentialsArea livePanel bankPanel">
      <div className="title">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            if (id) {
              select(undefined);
              say("");
              refresh();
            } else go("reviews", { status: "live" });
          }}
        >
          <ArrowLeft />
          {id
            ? filter.section === "refunds"
              ? t("Retour aux remboursements", "Back to refunds")
              : t("Tous les versements", "All payouts")
            : t("Rapprochement réel", "Live reconciliation")}
        </Button>
        <div className="row">
          {!id && <CaseEntry {...{ t, go }} />}
          {!id && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => go("reviews", { status: "sources" })}
            >
              <CalendarSync />
              {t("Synchronisation", "Sync sources")}
            </Button>
          )}
          <IconButton
            label={t("Actualiser les versements", "Refresh payouts")}
            variant="outline"
            loading={query.isFetching}
            onClick={() => {
              say("");
              refresh();
            }}
          >
            <RefreshCw />
          </IconButton>
          {!id && (
            <Button
              size="sm"
              disabled={!view || disabled}
              onClick={() => edit({ action: "import" })}
            >
              <FileUp />
              {t("Importer un relevé", "Import statement")}
            </Button>
          )}
        </div>
      </div>
      {!id && (
        <div className="accessInfo">
          <h2>{t("Versements bancaires", "Bank payouts")}</h2>
          <small>
            {account.merchant?.name} ·{" "}
            {t(
              "Comparez les paiements confirmés, les commissions du PSP et les crédits de votre banque.",
              "Compare confirmed payments, processor fees and bank credits.",
            )}
          </small>
        </div>
      )}
      {query.isPending && (
        <>
          <span role="status">
            {t("Vérification des relevés…", "Checking statements…")}
          </span>
          <Skeleton className="skeleton" />
        </>
      )}
      {query.error && (
        <Alert>
          {query.error instanceof Error && query.error.message === "unavailable"
            ? t(
                "Impossible de charger les rapprochements. Actualisez la liste pour réessayer.",
                "We couldn’t load the reconciliation results. Refresh the list to try again.",
              )
            : describe(query.error, t)}
        </Alert>
      )}
      {view?.paused && (
        <Alert tone="warning">
          {t(
            "Marchand suspendu. Consultation uniquement.",
            "Merchant suspended. Read only.",
          )}
        </Alert>
      )}
      {notice && <Alert tone="success">{notice}</Alert>}
      {view &&
        (id ? (
          <Payout
            key={id}
            {...{ scope, t, id, disabled, edit }}
            paused={!!task}
          />
        ) : (
          <Ledger
            {...{ view, t, edit, filter, change, disabled, connect }}
            open={(key) => {
              say("");
              select(key);
              window.scrollTo(0, 0);
            }}
          />
        ))}
      {task && view && (
        <BankDialog
          {...{ scope, t, task, done, connect }}
          accounts={view.accounts}
          currency={filter.currency}
          close={() => edit(undefined)}
        />
      )}
    </div>
  );
}

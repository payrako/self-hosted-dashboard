import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  Skeleton,
  Switch,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@payrako/ui";
import {
  Globe2,
  Archive,
  ArrowUpRight,
  Box,
  Boxes,
  FileText,
  ListChecks,
  Plus,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
import type { T } from "../../lib";
import type { Go } from "../../navigation";
import type { Scope } from "../../access/model";
import { money } from "../subscriptions/model";
import { Taxes } from "./taxes";
import { BillingDialog } from "./dialog";
import { Agreements, Invoices } from "./records";
import { load, cadence, message, type Task, type Panel } from "./model";
import "./style.css";

function Products({
  panel,
  t,
  enabled,
  open,
}: {
  panel: Panel;
  t: T;
  enabled: boolean;
  open: (task: Task) => void;
}) {
  const [archived, include] = useState(false),
    [search, find] = useState("");
  const query = search.trim().toLowerCase();
  const match = (p: { name: string; code: string }) =>
    (p.name + " " + p.code).toLowerCase().includes(query);
  const products = panel.products
    .filter((p) => archived || !p.archived)
    .map((product) => ({
      product,
      plans: panel.plans.filter(
        (p) =>
          p.productId === product.id &&
          (archived || !p.archived) &&
          (match(p) || match(product)),
      ),
    }))
    .filter(({ product, plans }) => match(product) || plans.length);
  return (
    <div className="p-stack">
      <div className="subBar billSearch">
        <Input
          type="search"
          placeholder={t(
            "Rechercher un produit ou un tarif",
            "Search products and prices",
          )}
          aria-label={t("Recherche catalogue", "Search catalog")}
          value={search}
          onChange={(e) => find(e.target.value)}
        />
        <Switch
          label={t("Inclure les archives", "Include archived")}
          checked={archived}
          onCheckedChange={include}
        />
      </div>
      {!products.length && (
        <Card className="subEmpty">
          <span className="accessSymbol">
            <Boxes />
          </span>
          <h3>
            {panel.products.length
              ? t("Aucun résultat", "No results")
              : t("Créez votre premier produit", "Create your first product")}
          </h3>
          <p>
            {panel.products.length
              ? t(
                  "Essayez un autre nom ou incluez les archives.",
                  "Try a different name or include archived items.",
                )
              : t(
                  "Ajoutez un ou plusieurs tarifs ponctuels ou récurrents à chaque produit.",
                  "Add one or more one-time or recurring prices to each product.",
                )}
          </p>
        </Card>
      )}
      {products.map(({ product, plans }) => (
        <Card className="billProduct p-stack" key={product.id}>
          <div className="subBar">
            <div className="subLine">
              <span className="accessSymbol">
                <Box />
              </span>
              <div>
                <h3>{product.name}</h3>
                <small>{product.code}</small>
              </div>
            </div>
            {product.archived ? (
              <Badge>{t("Archivé", "Archived")}</Badge>
            ) : (
              <div className="subLine">
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={t("Archiver ", "Archive ") + product.name}
                  disabled={!enabled}
                  onClick={() => open({ kind: "archive", item: product })}
                >
                  <Archive />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!enabled}
                  onClick={() => open({ kind: "plan", product })}
                >
                  <Plus />
                  {t("Nouveau tarif", "New price")}
                </Button>
              </div>
            )}
          </div>
          {!plans.length ? (
            <p>
              {t(
                "Aucun tarif pour ce produit.",
                "No prices for this product yet.",
              )}
            </p>
          ) : (
            <div className="billPrices">
              {plans.map((plan) => {
                const wallet = plan.currency === "XOF",
                  ready = panel.providers.some(
                    (p) => (p === "jeko") === wallet,
                  );
                return (
                  <div key={plan.id} className="billPrice">
                    <div className="subBar">
                      <strong>{plan.name}</strong>
                      {plan.archived ? (
                        <Badge>{t("Archivé", "Archived")}</Badge>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={t("Archiver ", "Archive ") + plan.name}
                          disabled={!enabled}
                          onClick={() => open({ kind: "archive", item: plan })}
                        >
                          <Archive />
                        </Button>
                      )}
                    </div>
                    <small>{plan.code}</small>
                    <div className="subLine billRate">
                      <b>{money(plan, t)}</b>
                      <small>
                        {plan.cadence === "once" ? "" : " / "}
                        {cadence(t)[plan.cadence]}
                      </small>
                    </div>
                    <div className="subLine">
                      <Badge tone={plan.trialDays ? "success" : "neutral"}>
                        {plan.trialDays
                          ? plan.trialDays === 1
                            ? t("1 jour d’essai", "1-day trial")
                            : plan.trialDays +
                              t(" jours d’essai", " trial days")
                          : t("Sans essai", "No trial")}
                      </Badge>
                      <small>
                        {t("Taxe incluse", "Included tax")} ·{" "}
                        {(plan.taxBps / 100).toLocaleString(t("fr", "en"))} %
                      </small>
                    </div>
                    {!ready && !plan.archived && (
                      <small>
                        {wallet
                          ? t("Connexion Jèko requise", "Connect Jèko")
                          : t(
                              "Connexion Stripe ou Adyen requise",
                              "Connect Stripe or Adyen",
                            )}
                      </small>
                    )}
                    {!plan.archived && (
                      <Button
                        variant="outline"
                        disabled={!enabled || !ready}
                        onClick={() => open({ kind: "enroll", plan })}
                      >
                        {t("Créer un contrat", "Create agreement")}
                        <ArrowUpRight />
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}
export function BillingCenter({
  scope,
  t,
  go,
  manage,
}: {
  scope: Scope;
  t: T;
  go: Go;
  manage: (reference: string) => void;
}) {
  const client = useQueryClient(),
    [task, open] = useState<Task>(),
    [tab, select] = useState("products"),
    [saved, say] = useState(false);
  const q = useQuery({
    queryKey: ["billing", scope, "panel"],
    queryFn: () => load(scope),
    retry: false,
    gcTime: 0,
    refetchInterval: task ? false : 30000,
    refetchOnWindowFocus: !task,
  });
  function refresh() {
    void client.invalidateQueries({ queryKey: ["billing", scope] });
  }
  const p = q.data;
  if (!p)
    return q.isError ? (
      <Alert>
        {message(q.error.message, t)}{" "}
        <Button variant="outline" onClick={refresh}>
          {t("Réessayer", "Retry")}
        </Button>
      </Alert>
    ) : (
      <Skeleton className="skeleton" />
    );
  const enabled = p.enabled && p.available && !p.paused && p.mfa;
  const props = { scope, t, panel: p, manage, open, enabled };
  return (
    <div className="subCenter p-stack billCenter">
      <div className="subBar">
        <div className="subLine">
          <h2>{p.profile?.company ?? t("Facturation", "Billing")}</h2>
          <Badge tone={enabled ? "success" : "neutral"}>
            {enabled ? t("Active", "Active") : t("Inactive", "Inactive")}
          </Badge>
        </div>
        <div className="subLine">
          <Button
            size="sm"
            variant="outline"
            aria-label={t("Actualiser la facturation", "Refresh billing")}
            disabled={q.isFetching}
            onClick={refresh}
          >
            <RefreshCw />
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!p.mfa || (!p.available && !p.enabled)}
            onClick={() => open({ kind: "settings" })}
          >
            <SlidersHorizontal />
            {t("Profil de facturation", "Billing profile")}
          </Button>
          <Button
            size="sm"
            disabled={!enabled}
            onClick={() => open({ kind: "product" })}
          >
            <Plus />
            {t("Nouveau produit", "New product")}
          </Button>
        </div>
      </div>
      {saved && (
        <Alert tone="success">
          {t("Modification enregistrée", "Changes saved")}
        </Alert>
      )}
      {q.isError && <Alert>{message(q.error.message, t)}</Alert>}
      {!p.available ? (
        <Alert tone="info">
          {t(
            "L’opérateur doit autoriser la facturation pour ce marchand.",
            "The operator must enable billing for this merchant.",
          )}
        </Alert>
      ) : !p.mfa ? (
        <div>
          <Button
            variant="outline"
            onClick={() => go("settings", { section: "security" })}
          >
            {t(
              "Activer la double authentification",
              "Enable two-factor authentication",
            )}
          </Button>
        </div>
      ) : p.paused ? (
        <Alert>{t("Marchand suspendu.", "Merchant suspended.")}</Alert>
      ) : !p.enabled ? (
        <Alert tone="info">
          {t(
            "Pour publier un tarif, complétez votre profil et activez la facturation.",
            "Complete your profile and enable billing to publish a price.",
          )}
        </Alert>
      ) : !p.providers.length ? (
        <div>
          <Button
            variant="outline"
            onClick={() => go("developers", { status: "subscriptions" })}
          >
            {t(
              "Configurer les abonnements et un PSP",
              "Set up subscriptions and a processor",
            )}
          </Button>
        </div>
      ) : null}
      {p.profile?.channelId &&
        !p.channels.some(
          (c) =>
            c.id === p.profile?.channelId && c.version === p.channelVersion,
        ) && (
          <Alert tone="warning">
            {t(
              "Le canal de relance a changé. Vérifiez le profil de facturation avant le prochain envoi.",
              "The reminder channel has changed. Check your billing profile before the next reminder.",
            )}
          </Alert>
        )}
      <Tabs
        value={tab}
        onValueChange={(v) => {
          select(v);
          say(false);
        }}
      >
        <TabsList aria-label={t("Gestion de la facturation", "Billing tools")}>
          <TabsTrigger value="products">
            <Boxes />
            {t("Catalogue", "Catalog")}
          </TabsTrigger>
          <TabsTrigger value="contracts">
            <ListChecks />
            {t("Contrats", "Agreements")}
          </TabsTrigger>
          <TabsTrigger value="invoices">
            <FileText />
            {t("Factures", "Invoices")}
          </TabsTrigger>
          <TabsTrigger value="taxes">
            <Globe2 />
            {t("Taxes", "Taxes")}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="taxes">
          <Taxes {...props} />
        </TabsContent>
        <TabsContent value="products">
          <Products {...props} />
        </TabsContent>
        <TabsContent value="contracts">
          <Agreements {...props} />
        </TabsContent>
        <TabsContent value="invoices">
          <Invoices {...props} />
        </TabsContent>
      </Tabs>
      {task && (
        <BillingDialog
          {...props}
          task={task}
          close={(done) => {
            open(undefined);
            say(done);
            if (!done) return;
            if (task.kind === "enroll") select("contracts");
            if (task.kind === "product") select("products");
            refresh();
            for (const key of ["subscriptions", "credentials", "refunds"])
              void client.invalidateQueries({ queryKey: [key, scope] });
          }}
        />
      )}
    </div>
  );
}

import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  GitBranch,
  ShieldCheck,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Field,
  IconButton,
  Input,
  ProcessorIdentity,
  Select,
  Switch,
} from "@payrako/ui";
import type { T } from "../../lib";
import { processorName } from "../../processors";
import { formatHosted } from "../live/model";
import { split, strategies, valid, type Policy, type View } from "./model";

type Props = {
  t: T;
  view: View;
  policy: Policy;
  change: (p: Policy) => void;
  connect: (provider: string) => void;
  publish: () => void;
  reset: () => void;
  dirty: boolean;
  stale: boolean;
};
export function Editor({
  t,
  view,
  policy,
  change,
  connect,
  publish,
  reset,
  dirty,
  stale,
}: Props) {
  const { strategy, order, weights, overrides } = policy;
  const labels = strategies(t);
  const weighted = strategy === "weighted";
  const ids = [
    ...order,
    ...view.rails.map((r) => r.provider).filter((id) => !order.includes(id)),
  ];
  const connected = view.rails.some(
    (r) => r.storeId && order.includes(r.provider),
  );
  function include(id: string, yes: boolean) {
    const next = yes ? [...order, id] : order.filter((p) => p !== id);
    change({
      ...policy,
      order: next,
      overrides: overrides.filter((o) => next.includes(o.first)),
      weights: weighted ? split(next) : undefined,
    });
  }
  function move(i: number, step: number) {
    const next = order.slice();
    [next[i], next[i + step]] = [next[i + step], next[i]];
    change({ ...policy, order: next });
  }
  function priority(currency: "EUR" | "USD", first: string) {
    const next = overrides.filter((o) => o.currency !== currency);
    if (first) next.push({ currency, first });
    change({ ...policy, overrides: next });
  }
  const help = {
    priority: t(
      "Le premier compte disponible est vérifié en priorité.",
      "The first available account is checked first.",
    ),
    adaptive: t(
      "Payrako alterne les comptes jusqu’à trois contrôles par compte, puis privilégie la disponibilité et la rapidité.",
      "Payrako rotates accounts until each has three checks, then prioritizes availability and speed.",
    ),
    weighted: t(
      "Pour une même référence, la répartition reste identique tant que la règle et les comptes ne changent pas.",
      "The same reference keeps its allocation as long as the rule and accounts stay the same.",
    ),
  };
  return (
    <Card className="p-stack routingEditor">
      <div className="title">
        <h2>
          <GitBranch />
          {t("Règle de routage", "Routing policy")}
        </h2>
        <Switch
          label={t("Activer le routage", "Enable routing")}
          checked={policy.enabled}
          onCheckedChange={(enabled) => change({ ...policy, enabled })}
        />
      </div>
      <div
        className="strategyPicker"
        role="group"
        aria-label={t("Stratégie", "Strategy")}
      >
        {(Object.keys(labels) as Policy["strategy"][]).map((value) => (
          <button
            type="button"
            key={value}
            aria-pressed={value === strategy}
            onClick={() => {
              if (value !== strategy)
                change({
                  ...policy,
                  strategy: value,
                  weights: value === "weighted" ? split(order) : undefined,
                });
            }}
          >
            {labels[value]}
          </button>
        ))}
      </div>
      <p>{help[strategy]}</p>
      <div className="routeAccounts">
        {ids.map((id) => {
          const rail = view.rails.find((r) => r.provider === id);
          if (!rail) return null;
          const index = order.indexOf(id);
          const active = index >= 0;
          const name = processorName(id);
          const paused =
            !!rail.cooldownUntil && Date.parse(rail.cooldownUntil) > Date.now();
          return (
            <div className="routeAccount" key={id}>
              <div className="routeAccountMain">
                <span className="routePosition" aria-hidden>
                  {active ? index + 1 : "–"}
                </span>
                <div className="accessInfo">
                  <div className="row">
                    <ProcessorIdentity name={id} />
                    <Badge
                      tone={
                        !rail.storeId
                          ? "neutral"
                          : paused
                            ? "warning"
                            : "success"
                      }
                    >
                      {!rail.storeId
                        ? t("À connecter", "Not connected")
                        : paused
                          ? t("En pause", "Cooling down")
                          : t("Connecté", "Connected")}
                    </Badge>
                  </div>
                  <small>
                    {rail.samples
                      ? t("Disponibilité ", "Availability ") +
                        rail.successes +
                        "/" +
                        rail.samples +
                        (rail.latencyMs !== null
                          ? " · " + rail.latencyMs + " ms"
                          : "")
                      : t("Aucun contrôle récent", "No recent checks")}
                  </small>
                </div>
                {weighted && active && (
                  <div className="routeWeight">
                    <Input
                      aria-label={t("Part · ", "Share for ") + name}
                      type="number"
                      min="1"
                      max="100"
                      value={weights?.[id] || ""}
                      onChange={(e) =>
                        change({
                          ...policy,
                          weights: { ...weights, [id]: Number(e.target.value) },
                        })
                      }
                    />
                    <span>%</span>
                  </div>
                )}
                <div className="row routeArrows">
                  <IconButton
                    label={t("Monter ", "Move up ") + name}
                    size="sm"
                    onClick={() => move(index, -1)}
                    disabled={index <= 0}
                  >
                    <ArrowUp />
                  </IconButton>
                  <IconButton
                    label={t("Descendre ", "Move down ") + name}
                    size="sm"
                    onClick={() => move(index, 1)}
                    disabled={!active || index === order.length - 1}
                  >
                    <ArrowDown />
                  </IconButton>
                </div>
              </div>
              <div className="title routeAccountFoot">
                <label className="routeCheck">
                  <input
                    type="checkbox"
                    aria-label={
                      t("Inclure ", "Include ") +
                      name +
                      " · " +
                      rail.currencies.join(" / ")
                    }
                    checked={active}
                    disabled={active && order.length === 1}
                    onChange={(e) => include(id, e.target.checked)}
                  />
                  {rail.currencies.join(" / ")}
                </label>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => connect(id)}
                  aria-label={
                    rail.storeId
                      ? t("Gérer ", "Manage ") + name + " · " + rail.storeId
                      : t("Connecter ", "Connect ") + name
                  }
                >
                  {rail.storeId ?? t("Connecter", "Connect")}
                  <ArrowUpRight />
                </Button>
              </div>
            </div>
          );
        })}
      </div>
      {weighted && !valid(policy) && (
        <p role="alert">
          {t(
            "Attribuez au moins 1 % à chaque compte. Les parts doivent totaliser 100 %.",
            "Assign at least 1% to each account. Shares must total 100%.",
          )}
        </p>
      )}
      <div className="routePair">
        {(["EUR", "USD"] as const).map((currency) => (
          <Field
            key={currency}
            label={t("Priorité ", "Priority · ") + currency}
          >
            <Select
              name={"first" + currency}
              value={
                overrides.find((o) => o.currency === currency)?.first ?? ""
              }
              onChange={(e) => priority(currency, e.target.value)}
            >
              <option value="">{t("Par défaut", "Default")}</option>
              {order.map((id) => (
                <option key={id} value={id}>
                  {processorName(id)}
                </option>
              ))}
            </Select>
          </Field>
        ))}
      </div>
      <div className="routeGuard">
        <Switch
          label={t("Bascule automatique", "Automatic failover")}
          checked={policy.fallback}
          onCheckedChange={(fallback) => change({ ...policy, fallback })}
        />
        <p>
          {policy.fallback
            ? t(
                "En cas de panne, Payrako peut passer au compte suivant uniquement si la demande n’a pas encore été envoyée.",
                "If a provider is unavailable, Payrako can switch to the next account only before sending the request.",
              )
            : t(
                "Seul le premier choix peut recevoir la commande.",
                "Only the first choice can receive the order.",
              )}
        </p>
      </div>
      <details className="pastKeys">
        <summary>
          {t("Limites et disponibilité", "Limits and availability")}
        </summary>
        {view.rails.map((r) => (
          <p key={r.provider}>
            {processorName(r.provider)} ·{" "}
            {r.currencies
              .map(
                (c) =>
                  formatHosted(r.minAmount, c, t) +
                  " – " +
                  formatHosted(r.maxAmount, c, t),
              )
              .join(" / ")}
          </p>
        ))}
        <p>
          {t(
            "Les 20 derniers contrôles sur 24 h sont propres au compte. Deux échecs rapprochés le mettent en pause pendant 60 s. Un refus du payeur ne le pénalise pas.",
            "The latest 20 checks over 24h belong to this account. Two failures within one minute pause it for 60s. Payer declines do not count.",
          )}
        </p>
      </details>
      {policy.enabled && !connected && (
        <p>
          {t(
            "Connectez au moins un des comptes de la règle pour pouvoir l’activer.",
            "Connect at least one account in this rule to activate it.",
          )}
        </p>
      )}
      <div className="title routeActions">
        {dirty ? (
          <Button size="sm" variant="ghost" onClick={reset}>
            {t("Annuler les modifications", "Discard changes")}
          </Button>
        ) : (
          <small>
            <Check aria-hidden size={15} />{" "}
            {view.version
              ? "Version " + view.version
              : t("Par défaut", "Default")}
          </small>
        )}
        <Button
          onClick={publish}
          disabled={
            !dirty ||
            stale ||
            !valid(policy) ||
            (policy.enabled && (!connected || view.paused))
          }
        >
          <ShieldCheck />
          {t("Publier la règle", "Publish policy")}
        </Button>
      </div>
    </Card>
  );
}

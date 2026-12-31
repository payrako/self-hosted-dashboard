import { DirectFields, useDirectPayment } from "./direct-payment";
import { useProcessors, defaultProcessors, processorName } from "./processors";
import { recordChange } from "./signals";
import {
  Card,
  Button,
  Select,
  Switch,
  RoutingFlow,
  RoutingRule,
  IconButton,
  Field,
  Input,
  Textarea,
  Alert,
  Skeleton,
} from "@payrako/ui";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  Play,
  Upload,
  Download,
  Plus,
  Trash2,
} from "lucide-react";
import type { components } from "../api";
import { currencies, localized, request, money, type T } from "./lib";

type BasePolicy = components["schemas"]["Policy"];
type Policy = Omit<BasePolicy, "order" | "overrides"> & {
  order: string[];
  overrides?: {
    currency: NonNullable<BasePolicy["overrides"]>[number]["currency"];
    first: string;
  }[];
  weights?: Record<string, number>;
};
type Snapshot = { version: number; policy: Policy };
type Saved = Snapshot & { history: Snapshot[] };
type Preview = { order: string[]; reason: string };
type Exception = NonNullable<Policy["overrides"]>[number];
import { localKey, usePermissions } from "./access/context";
const serialize = (rule: Policy) => JSON.stringify(rule, null, 2);

function Exceptions({
  rule,
  update,
  t,
}: {
  rule: Policy;
  update: (r: Policy) => void;
  t: T;
}) {
  const list = rule.overrides ?? [];
  const available = currencies.filter(
    (c) => !list.some((o) => o.currency === c),
  );
  function change(i: number, patch: Partial<Exception>) {
    update({
      ...rule,
      overrides: list.map((o, n) => (i === n ? { ...o, ...patch } : o)),
    });
  }
  return (
    <details open={list.length > 0 || undefined}>
      <summary>
        {t("Priorités par devise", "Currency priorities")} ({list.length})
      </summary>
      {list.map((o, i) => (
        <div className="row" key={i}>
          <Select
            aria-label={t("Devise", "Currency") + " " + (i + 1)}
            value={o.currency}
            onChange={(e) =>
              change(i, { currency: e.target.value as Exception["currency"] })
            }
          >
            {[o.currency, ...available].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <Select
            aria-label={t("Priorité pour ", "First for ") + o.currency}
            value={o.first}
            onChange={(e) =>
              change(i, { first: e.target.value as Exception["first"] })
            }
          >
            {rule.order.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </Select>
          <IconButton
            label={t("Supprimer ", "Remove ") + o.currency}
            onClick={() =>
              update({ ...rule, overrides: list.filter((x) => x !== o) })
            }
          >
            <Trash2 />
          </IconButton>
        </div>
      ))}
      <Button
        variant="secondary"
        size="sm"
        disabled={!available.length}
        onClick={() =>
          update({
            ...rule,
            overrides: [
              ...list,
              {
                currency: available[0] as Exception["currency"],
                first: rule.order[0],
              },
            ],
          })
        }
      >
        <Plus />
        {t("Ajouter une priorité", "Add priority")}
      </Button>
    </details>
  );
}

export default function Rules({ t, en }: { t: T; en: boolean }) {
  const { manage } = usePermissions();
  const draftKey = localKey("payrako.routing.demo.v1");
  const client = useQueryClient();
  const processors = useProcessors();
  const direct = useDirectPayment();
  const [saved, setSaved] = useState<Saved>();
  const [rule, setRule] = useState<Policy>();
  const [currency, setCurrency] = useState("EUR");
  const [text, setText] = useState(""),
    [notice, setNotice] = useState(""),
    [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const dirty = !!saved && text !== serialize(saved.policy);
  const changed = rule && text !== serialize(rule);
  function clear() {
    setNotice("");
    setError("");
  }
  function edit(r: Policy) {
    setRule(r);
    setText(serialize(r));
    clear();
  }
  function failure(e: unknown) {
    const code = e instanceof Error ? e.message : "";
    setError(
      code === "stale_version"
        ? t(
            "La règle a changé. Exportez votre brouillon avant de recharger la version active.",
            "The rule has changed. Export your draft before reloading the active version.",
          )
        : code === "unavailable"
          ? t(
              "Serveur inaccessible. Vérifiez la version active avant de réessayer.",
              "Server unavailable. Check the active version before retrying.",
            )
          : t(
              "Vérifiez le format JSON, l’ordre des priorités et les devises en double.",
              "Check the JSON format, priority order and duplicate currencies.",
            ),
    );
  }
  async function load(restore: boolean) {
    setBusy("load");
    clear();
    try {
      const current = await request<Saved>("rules");
      setSaved(current);
      edit(current.policy);
      const raw = restore && sessionStorage.getItem(draftKey);
      if (raw) {
        const [base, source] = JSON.parse(raw);
        if (typeof source === "string") {
          setText(source);
          setNotice(
            base === current.version
              ? t(
                  "Un brouillon est disponible. Importez le JSON pour reprendre vos modifications.",
                  "Draft available. Import the JSON to resume editing.",
                )
              : t(
                  "Une nouvelle version est active. Comparez votre brouillon JSON avant de l’importer.",
                  "A newer version is active. Compare the draft JSON before importing.",
                ),
          );
        }
      }
    } catch (e) {
      failure(e);
    } finally {
      setBusy("");
    }
  }
  useEffect(() => {
    void load(true);
  }, []);
  useEffect(() => {
    if (!saved) return;
    if (!dirty) {
      sessionStorage.removeItem(draftKey);
      return;
    }
    sessionStorage.setItem(draftKey, JSON.stringify([saved.version, text]));
    const stop = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", stop);
    return () => window.removeEventListener("beforeunload", stop);
  }, [saved, text, dirty]);
  if (!saved || !rule)
    return error ? (
      <Alert>
        {error}{" "}
        <Button variant="secondary" onClick={() => load(true)}>
          {t("Réessayer", "Retry")}
        </Button>
      </Alert>
    ) : (
      <Skeleton className="skeleton" />
    );
  async function run(action: "simulate" | "import" | "save") {
    if (busy || !saved || !rule) return;
    setBusy(action);
    clear();
    try {
      if (action === "save") {
        const result = await request<Snapshot>("rules", {
          expected: saved.version,
          policy: rule,
        });
        setSaved({ ...result, history: [result, ...saved.history] });
        edit(result.policy);
        recordChange(client, { kind: "routing", version: result.version });
        void client.invalidateQueries({ queryKey: ["rules"] });
        setNotice(
          t("Version publiée", "Published version") + " · v" + result.version,
        );
        return;
      }
      const policy = action === "import" ? JSON.parse(text) : rule;
      if (!policy || typeof policy !== "object" || Array.isArray(policy))
        throw Error();
      const preview = await request<Preview>("simulate", {
        policy,
        key: "sandbox-demo",
        request: {
          kind: "payment",
          amount: 4900,
          currency,
          ...(action === "simulate" ? direct.command : {}),
        },
      });
      if (action === "import") edit(policy);
      setNotice(
        [
          action === "import" && t("Importé en brouillon", "Imported to draft"),
          preview.order.join(" → "),
          localized(preview.reason, t),
        ]
          .filter(Boolean)
          .join(" · "),
      );
    } catch (e) {
      failure(e);
    } finally {
      setBusy("");
    }
  }
  const available = processors.filter((id) => !rule.order.includes(id));
  const extended =
    processors.some((id) => !defaultProcessors.includes(id)) ||
    rule.order.some((id) => !defaultProcessors.includes(id));
  const legacyWeight =
    !rule.weights &&
    rule.order.length === 2 &&
    rule.order.every((id) => defaultProcessors.includes(id));
  const weights =
    rule.weights ??
    Object.fromEntries(
      rule.order.map((id, index) => [
        id,
        Math.floor(100 / rule.order.length) +
          (index < 100 % rule.order.length ? 1 : 0),
      ]),
    );
  const totalWeight = Object.values(weights).reduce((sum, n) => sum + n, 0);
  const invalidWeights =
    rule.strategy === "weighted" &&
    !!rule.weights &&
    (totalWeight !== 100 ||
      Object.values(weights).some((n) => !Number.isInteger(n) || n < 1));
  function move(index: number, step: number) {
    if (!rule) return;
    const order = [...rule.order];
    const target = index + step;
    [order[index], order[target]] = [order[target], order[index]];
    edit({ ...rule, order });
  }
  const descriptions = {
    priority: t(
      "Le premier PSP connecté de la liste est prioritaire.",
      "The first connected provider in the list takes priority.",
    ),
    weighted: !legacyWeight
      ? rule.weights
        ? rule.order
            .map((id) => processorName(id) + " " + weights[id] + " %")
            .join(" · ")
        : t(
            "Les PSP compatibles se partagent les paiements à parts égales.",
            "Payments are split evenly across eligible providers.",
          )
      : "Atlas " +
        (rule.atlasWeight ?? 50) +
        " % · Boreal " +
        (100 - (rule.atlasWeight ?? 50)) +
        " %",
    latency: t(
      "Le temps de réponse simulé le plus court est prioritaire.",
      "Prefer the lowest simulated response time.",
    ),
    success: t(
      "Le taux de réussite simulé le plus élevé est prioritaire.",
      "Prefer the highest simulated success rate.",
    ),
    cost: t(
      "Le coût simulé le plus faible est prioritaire.",
      "Prefer the lowest simulated cost.",
    ),
  };
  return (
    <div className="cards ruleCards">
      <Card>
        <fieldset disabled={!!busy || !!changed} className="p-stack">
          <div className="title">
            <h2>{t("Ordre d’exécution", "Execution order")}</h2>
            <span className="version">
              v{saved.version}
              {dirty ? " · " + t("Brouillon", "Draft") : ""}
            </span>
          </div>
          <Field label={t("Stratégie", "Strategy")}>
            <Select
              value={rule.strategy}
              onChange={(e) =>
                edit({
                  ...rule,
                  strategy: e.target.value as Policy["strategy"],
                  weights: undefined,
                })
              }
            >
              {Object.keys(descriptions).map((s) => (
                <option key={s} value={s}>
                  {localized(s, t)}
                </option>
              ))}
            </Select>
          </Field>
          {rule.strategy === "weighted" &&
            extended &&
            !legacyWeight &&
            rule.order.length > 1 && (
              <div className="p-stack">
                <div className="distribution">
                  {rule.order.map((id) => (
                    <Field key={id} label={processorName(id) + " (%)"}>
                      <Input
                        aria-label={processorName(id) + " (%)"}
                        type="number"
                        min={1}
                        max={100}
                        step={1}
                        value={weights[id] || ""}
                        onChange={(e) =>
                          edit({
                            ...rule,
                            weights: {
                              ...weights,
                              [id]: Number(e.target.value),
                            },
                          })
                        }
                      />
                    </Field>
                  ))}
                </div>
                {invalidWeights && (
                  <Alert>
                    {t(
                      "Chaque part doit dépasser 0 %. Le total doit être égal à 100 %.",
                      "Each share must be above 0%. Shares must total 100%.",
                    )}{" "}
                    ({totalWeight} %)
                  </Alert>
                )}
              </div>
            )}
          {rule.strategy === "weighted" && legacyWeight && (
            <Field label={descriptions.weighted}>
              <input
                type="range"
                min={0}
                max={100}
                value={rule.atlasWeight ?? 50}
                onChange={(e) =>
                  edit({ ...rule, atlasWeight: Number(e.target.value) })
                }
              />
            </Field>
          )}
          <div className="flow">
            <RoutingFlow label={t("Ordre du routage", "Routing order")}>
              <div className="origin">
                {t("Paiement entrant", "Incoming payment")}
              </div>
              {rule.order.map((name, i) => (
                <RoutingRule key={name} index={i + 1} name={name}>
                  <div className="routingControls">
                    {i > 0 && (
                      <IconButton
                        label={t("Monter ", "Move up ") + name}
                        size="sm"
                        onClick={() => move(i, -1)}
                      >
                        <ArrowUp />
                      </IconButton>
                    )}
                    {i < rule.order.length - 1 && (
                      <IconButton
                        label={t("Descendre ", "Move down ") + name}
                        size="sm"
                        onClick={() => move(i, 1)}
                      >
                        <ArrowDown />
                      </IconButton>
                    )}
                    {extended && (
                      <IconButton
                        label={t("Retirer ", "Remove ") + name}
                        size="sm"
                        disabled={
                          rule.order.length < 2 ||
                          rule.overrides?.some((o) => o.first === name)
                        }
                        onClick={() =>
                          edit({
                            ...rule,
                            order: rule.order.filter((id) => id !== name),
                            weights: undefined,
                          })
                        }
                      >
                        <Trash2 />
                      </IconButton>
                    )}
                  </div>
                </RoutingRule>
              ))}
            </RoutingFlow>
          </div>
          {available.length > 0 && (
            <Field label={t("Ajouter un PSP", "Add a processor")}>
              <Select
                value=""
                onChange={(e) => {
                  const id = e.target.value;
                  if (available.includes(id))
                    edit({
                      ...rule,
                      order: [...rule.order, id],
                      weights: undefined,
                    });
                }}
              >
                <option value="" disabled>
                  {t("Choisir un PSP", "Select a processor")}
                </option>
                {available.map((id) => (
                  <option key={id} value={id}>
                    {processorName(id)}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Switch
            label={t(
              "Autoriser le basculement avant envoi",
              "Enable fallback before dispatch",
            )}
            checked={rule.fallback}
            onCheckedChange={(fallback) => edit({ ...rule, fallback })}
          />
          <Exceptions rule={rule} update={edit} t={t} />
          <p>
            {t(
              "Les priorités par devise passent avant la stratégie. Le routage par pays ou moyen de paiement est indisponible.",
              "Currency priorities override the strategy. You can’t route by country or payment method here.",
            )}
          </p>
        </fieldset>
      </Card>
      <div className="p-stack">
        <Card>
          <fieldset disabled={!!busy || !!changed} className="p-stack">
            <h2>{t("Avant publication", "Before publishing")}</h2>
            <p>
              {descriptions[rule.strategy]}{" "}
              {rule.fallback && rule.order.length > 1
                ? t(
                    "Si rien n’a été envoyé, le PSP compatible suivant peut prendre le relais.",
                    "The next eligible provider can take over if the request hasn’t been sent.",
                  )
                : t(
                    "Un seul PSP sera sollicité.",
                    "Only one processor will be used.",
                  )}
            </p>
            {!!rule.overrides?.length && (
              <strong>
                {rule.overrides
                  .map((x) => x.currency + " → " + x.first)
                  .join(" · ")}
              </strong>
            )}
            <DirectFields
              selection={direct}
              t={t}
              onCurrency={(c) => {
                setCurrency(c);
                clear();
              }}
            />
            <Field label={t("Devise du test", "Test currency")}>
              <Select
                value={currency}
                onChange={(e) => {
                  setCurrency(e.target.value);
                  clear();
                }}
              >
                {(direct.selected?.currencies ?? currencies).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <p>
              {t("Simulation à données fixes", "Fixed simulation")} ·{" "}
              {money(4900, currency, en)} · {t("Aucun envoi", "No dispatch")}
            </p>
            <div className="inline">
              <Button
                variant="secondary"
                disabled={invalidWeights || !direct.valid}
                loading={busy === "simulate"}
                onClick={() => run("simulate")}
              >
                <Play />
                {t("Simuler", "Simulate")}
              </Button>
              <Button
                disabled={!manage || invalidWeights}
                loading={busy === "save"}
                onClick={() => run("save")}
              >
                {t("Publier la règle", "Publish rule")}
              </Button>
            </div>
          </fieldset>
          <p className="p-alert" data-tone="info" role="status">
            {notice}
          </p>
          {error && (
            <Alert>
              {error}{" "}
              <Button variant="secondary" onClick={() => load(false)}>
                {t("Recharger et abandonner", "Reload and discard")}
              </Button>
            </Alert>
          )}
        </Card>
        <Card>
          <div className="p-stack">
            <Field label={t("Restaurer en brouillon", "Restore to draft")}>
              <Select
                disabled={!!busy || !!changed}
                value=""
                onChange={(e) => {
                  const s = saved.history.find(
                    (x) => x.version === +e.target.value,
                  );
                  if (s) edit(s.policy);
                }}
              >
                <option value="">
                  {t("Choisir une version", "Select a version")}
                </option>
                {saved.history.map((s) => (
                  <option key={s.version} value={s.version}>
                    v{s.version} · {localized(s.policy.strategy, t)}
                  </option>
                ))}
              </Select>
            </Field>
            <details open={changed || undefined}>
              <summary>{t("Configuration JSON", "JSON configuration")}</summary>
              <Textarea
                aria-label="JSON"
                spellCheck={false}
                disabled={!!busy}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  clear();
                }}
              />
              {changed && (
                <p>
                  {t(
                    "Importez vos modifications pour les tester et réactiver l’éditeur.",
                    "Import your changes to test them and re-enable the editor.",
                  )}
                </p>
              )}
              <div className="inline">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!!busy}
                  onClick={() => run("import")}
                >
                  <Upload />
                  {t("Importer", "Import")}
                </Button>
                {changed && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={!!busy}
                    onClick={() => edit(rule)}
                  >
                    {t("Annuler", "Cancel")}
                  </Button>
                )}
              </div>
            </details>
            <a
              href={
                "data:application/json;charset=utf-8," +
                encodeURIComponent(text)
              }
              download="payrako.json"
            >
              <Download />
              {t("Exporter", "Export")} JSON
            </a>
          </div>
        </Card>
      </div>
    </div>
  );
}

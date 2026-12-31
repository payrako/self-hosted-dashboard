import {
  Badge,
  Button,
  Card,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@payrako/ui";
import {
  Ellipsis,
  Mail,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
} from "lucide-react";
import type { T } from "../../lib";
import { stamp } from "../routing/model";
import { TrackingLink } from "./tracking";
import { ProviderIcon, ProviderName } from "./provider";
import {
  actions,
  choices,
  providers,
  topics,
  type Channel,
  type Task,
} from "./model";

type Controls = { t: T; disabled: boolean; edit: (task: Task) => void };
function ChannelRow({
  t,
  channel: c,
  edit,
  disabled,
}: Controls & { channel: Channel }) {
  const pending = c.state === "pending",
    active = c.state === "active",
    expired =
      c.attempts >= 5 ||
      (!!c.expiresAt && Date.parse(c.expiresAt) <= Date.now());
  const names = actions(t);
  const main = pending
    ? expired
      ? "resend"
      : "verify"
    : active
      ? "test"
      : "resume";
  const state = active
    ? t("Actif", "Active")
    : pending
      ? expired
        ? t("Code expiré", "Code expired")
        : t("À vérifier", "Verify")
      : t("En pause", "Paused");
  return (
    <section className="noticeRoute">
      <div className="title">
        <div className="noticeIdentity">
          <ProviderIcon provider={c.provider} />
          <div className="accessInfo">
            <b>{c.recipient}</b>
            <small>
              {providers[c.provider]} ·{" "}
              {c.sender
                ? t("Expéditeur ", "From ") + c.sender
                : t("Expéditeur par défaut", "Default sender")}
            </small>
          </div>
        </div>
        <Badge tone={active ? "success" : pending ? "warning" : "neutral"}>
          {state}
        </Badge>
      </div>
      <div className="accessInfo">
        <span>
          {c.priority === "all"
            ? t("Tous les niveaux", "All priorities")
            : t("Critiques uniquement", "Critical only")}{" "}
          · {c.locale.toUpperCase()}
        </span>
        <small>
          {c.topics.length === 3
            ? t("Tous les événements", "All events")
            : c.topics.map((topic) => topics(t)[topic]).join(" · ")}
        </small>
      </div>
      {pending && c.expiresAt ? (
        <small>
          {expired
            ? t("Demandez un nouveau code.", "Request a new code.")
            : t("Code valable jusqu’au ", "Code valid until ") +
              stamp(c.expiresAt, t)}
        </small>
      ) : (
        <div className="noticeUsage">
          <small>{t("Alertes sur 24 h", "Alerts over 24 h")}</small>
          <b>
            {c.used} / {c.dailyLimit}
          </b>
          <meter
            min={0}
            max={c.dailyLimit}
            value={Math.min(c.used, c.dailyLimit)}
            aria-label={t("Alertes sur 24 h", "Alerts over 24 h")}
          />
        </div>
      )}
      {!pending && (
        <TrackingLink
          t={t}
          channel={c}
          disabled={disabled}
          open={() => edit({ action: "track", channel: c })}
        />
      )}
      <div className="title">
        <Button
          size="sm"
          variant={pending ? "primary" : "outline"}
          disabled={disabled}
          onClick={() => edit({ action: main, channel: c })}
        >
          {active ? <Send /> : <ShieldCheck />}
          {names[main]}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger
            className="p-btn noticeMore"
            disabled={disabled}
            aria-label={
              t("Gérer le canal · ", "Manage channel · ") + c.recipient
            }
          >
            <Ellipsis size={18} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {!pending && (
              <DropdownMenuItem
                onSelect={() => edit({ action: "rules", channel: c })}
              >
                {names.rules}
              </DropdownMenuItem>
            )}
            {c.tracking && (
              <DropdownMenuItem
                onSelect={() => edit({ action: "untrack", channel: c })}
              >
                {names.untrack}
              </DropdownMenuItem>
            )}
            {pending && !expired && (
              <DropdownMenuItem
                onSelect={() => edit({ action: "resend", channel: c })}
              >
                {names.resend}
              </DropdownMenuItem>
            )}
            {active && (
              <DropdownMenuItem
                onSelect={() => edit({ action: "pause", channel: c })}
              >
                {names.pause}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              onSelect={() =>
                edit({ action: "enroll", medium: c.medium, channel: c })
              }
            >
              {t("Remplacer la configuration", "Replace configuration")}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => edit({ action: "remove", channel: c })}
            >
              {names.remove}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </section>
  );
}
export function Channels({
  channels,
  ...controls
}: Controls & { channels: Channel[] }) {
  const { t, disabled, edit } = controls;
  return (
    <div className="noticeColumns">
      {(["email", "sms"] as const).map((medium) => {
        const routes = channels.filter((c) => c.medium === medium);
        const email = medium === "email",
          Icon = email ? Mail : MessageSquare;
        return (
          <Card key={medium} className="noticeColumn">
            <div className="title">
              <div className="row">
                <span className="caseIcon">
                  <Icon size={18} />
                </span>
                <h3>{email ? "E-mail" : "SMS"}</h3>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={disabled || channels.length >= 12}
                onClick={() => edit({ action: "enroll", medium })}
              >
                <Plus />
                {email
                  ? t("Ajouter un e-mail", "Add email")
                  : t("Ajouter un SMS", "Add SMS")}
              </Button>
            </div>
            {routes.length ? (
              routes.map((c) => (
                <ChannelRow key={c.id} {...controls} channel={c} />
              ))
            ) : (
              <div className="noticeBlank">
                <div className="row noticeCatalog">
                  {choices[medium].map((provider) => (
                    <ProviderName key={provider} provider={provider} />
                  ))}
                </div>
                <b>
                  {email
                    ? t("Aucune adresse configurée", "No email address yet")
                    : t("Aucun numéro configuré", "No phone number yet")}
                </b>
                <small>
                  {email
                    ? t(
                        "Ajoutez une adresse e-mail pour recevoir les alertes de rapprochement.",
                        "Add an email address to receive reconciliation alerts.",
                      )
                    : t(
                        "Prévenez la personne de garde par SMS dès qu’un écart devient critique.",
                        "Text the person on call as soon as a discrepancy becomes critical.",
                      )}
                </small>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}

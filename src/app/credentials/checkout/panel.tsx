import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Badge, Card, Switch, Skeleton } from "@payrako/ui";
import { Save, RotateCcw } from "lucide-react";
import { explain } from "../model";
import type { Scope } from "../../access/model";
import type { T } from "../../lib";
import type { Go } from "../../navigation";
import {
  readSettings,
  type Profile,
  type Settings,
  type Action,
} from "./model";
import { Editor } from "./editor";
import { ConfirmCheckout } from "./proof";
import { HistoryList } from "./history";
import { Preview } from "./preview";
import "./style.css";
type Props = { t: T; scope: Scope; go: Go };
export function CheckoutPanel(props: Props) {
  const { t, scope } = props;
  const query = useQuery({
    queryKey: ["checkout", scope],
    queryFn: () => readSettings(scope),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  if (query.isError)
    return (
      <Alert>
        {explain(query.error.message, t)}{" "}
        <Button variant="outline" onClick={() => void query.refetch()}>
          {t("Réessayer", "Retry")}
        </Button>
      </Alert>
    );
  if (!query.data) return <Skeleton className="skeleton" />;
  return <Studio {...props} data={query.data} />;
}
function Studio({ t, scope, go, data }: Props & { data: Settings }) {
  const client = useQueryClient();
  const [draft, update] = useState<Pick<Settings, "profile" | "version">>();
  const [dialog, open] = useState<Action>();
  const [notice, say] = useState("");
  const [uploading, loading] = useState(false);
  const profile = draft?.profile ?? data.profile;
  const changed = draft && draft.version !== data.version;
  function patch(next: Partial<Profile>) {
    say("");
    update((old) => ({
      version: old?.version ?? data.version,
      profile: { ...(old?.profile ?? data.profile), ...next },
    }));
  }
  const active = data.profile.enabled && data.available && !data.paused;
  const validName = /^[\p{L}\p{M}\p{N} '&.()_-]{1,48}$/u.test(
    profile.name.trim(),
  );
  const done = async () => {
    const saved = dialog?.action === "publish";
    open(undefined);
    if (saved) update(undefined);
    say(
      saved
        ? t(
            "Paramètres de la page de paiement enregistrés.",
            "Checkout settings saved.",
          )
        : t("Lien annulé.", "Link cancelled."),
    );
    await Promise.all(
      ["checkout", "credentials"].map((id) =>
        client.invalidateQueries({ queryKey: [id, scope] }),
      ),
    );
  };
  return (
    <div className="p-stack">
      {notice && <Alert tone="success">{notice}</Alert>}
      {changed && (
        <Alert tone="warning">
          {t(
            "Une nouvelle version a été publiée. Réinitialisez le formulaire pour la charger. Vous perdrez vos modifications en cours.",
            "A new version was published. Reset the form to load it. You’ll lose your unsaved changes.",
          )}
        </Alert>
      )}
      <div className="shopStudio">
        <form
          className="p-stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (!data.mfa || !validName || changed || uploading) return;
            open({
              action: "publish",
              version: data.version,
              profile: { ...profile, name: profile.name.trim() },
            });
          }}
        >
          <Editor t={t} profile={profile} patch={patch} uploading={loading} />
          {!validName && (
            <Alert>
              {t(
                "Saisissez un nom de boutique sans lien ni caractère spécial.",
                "Enter a store name without links or special characters.",
              )}
            </Alert>
          )}
          <Card className="p-stack">
            <div className="title">
              <h2>{t("Publication", "Publish")}</h2>
              <Badge tone={active ? "success" : "neutral"}>
                {active ? t("En ligne", "Live") : t("Désactivé", "Off")} · v
                {data.version}
              </Badge>
            </div>
            <Switch
              label={t(
                "Accepter les nouvelles sessions",
                "Accept new sessions",
              )}
              checked={profile.enabled}
              disabled={!profile.enabled && (!data.available || data.paused)}
              onCheckedChange={(enabled) => patch({ enabled })}
            />
            {!data.available && (
              <p>
                {t(
                  "Vous pouvez préparer votre thème. Pour le publier, demandez à l’opérateur d’autoriser l’accès en production.",
                  "You can prepare your theme now. Ask the operator to enable live access before publishing.",
                )}
              </p>
            )}
            {data.returnUrl && (
              <p>
                {t("Retour à la boutique", "Return to store")} ·{" "}
                {data.returnUrl}
              </p>
            )}
            {!data.mfa && (
              <Button
                variant="outline"
                onClick={() => go("settings", { section: "security" })}
              >
                {t(
                  "Activer la double authentification",
                  "Enable two-factor authentication",
                )}
              </Button>
            )}
            <div className="row">
              <Button
                type="submit"
                disabled={
                  !data.mfa ||
                  uploading ||
                  changed ||
                  !validName ||
                  (!draft && !!data.version)
                }
              >
                <Save />
                {profile.enabled
                  ? t("Publier le checkout", "Publish checkout")
                  : t("Enregistrer le thème", "Save theme")}
              </Button>
              <Button
                variant="ghost"
                disabled={!draft || uploading}
                onClick={() => {
                  update(undefined);
                  say("");
                }}
              >
                <RotateCcw />
                {t("Réinitialiser", "Reset")}
              </Button>
            </div>
          </Card>
        </form>
        <Preview t={t} profile={profile} />
      </div>
      <HistoryList
        rows={data.recent}
        t={t}
        cancel={data.mfa ? (id) => open({ action: "cancel", id }) : undefined}
      />
      {dialog && (
        <ConfirmCheckout
          scope={scope}
          t={t}
          name={
            dialog.action === "cancel"
              ? (data.recent.find((x) => x.id === dialog.id)?.reference ??
                dialog.id)
              : profile.name
          }
          action={dialog}
          done={done}
          close={() => open(undefined)}
        />
      )}
    </div>
  );
}

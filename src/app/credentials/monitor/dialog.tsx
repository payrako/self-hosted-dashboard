import { useState, type FormEvent } from "react";
import { Alert, Button, Dialog, Field, Input } from "@payrako/ui";
import { LockKeyhole } from "lucide-react";
import { useAccount } from "../../access/context";
import type { Scope } from "../../access/model";
import { Password, Code } from "../../access/forms";
import type { T } from "../../lib";
import { change, describe, type Task } from "./model";

type Props = {
  task: Task;
  t: T;
  scope: Scope;
  close: () => void;
  done: (secret?: string) => void;
};
export function DestinationDialog({ t, task, scope, close, done }: Props) {
  const account = useAccount()!;
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  const { action, version, host } = task;
  const title =
    action === "replay"
      ? t("Rejouer la notification", "Replay notification")
      : action === "disconnect"
        ? t("Retirer la destination", "Remove destination")
        : host
          ? t("Remplacer la destination", "Replace destination")
          : t("Ajouter une destination", "Add destination");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    wait(true);
    fail("");
    try {
      const proof = {
        password: String(data.get("password")),
        factor: String(data.get("code") || "") || undefined,
        version,
      };
      const reply = await change(
        scope,
        task.action === "replay"
          ? { ...proof, action: "replay", id: task.id }
          : task.action === "disconnect"
            ? { ...proof, action: "disconnect" }
            : {
                ...proof,
                action: "destination",
                url: String(data.get("url")).trim(),
              },
      );
      form.reset();
      done("secret" in reply ? reply.secret : undefined);
    } catch (err) {
      fail(describe(err, t));
    } finally {
      wait(false);
    }
  }
  return (
    <Dialog
      title={title}
      close={close}
      busy={busy}
      closeLabel={t("Fermer", "Close")}
    >
      <form
        method="post"
        autoComplete="off"
        className="p-stack credentialForm"
        onSubmit={submit}
      >
        {host && (
          <div className="accessInfo">
            <b>{host}</b>
            <small>
              {account.merchant?.name} · v{version}
            </small>
          </div>
        )}
        {task.action === "replay" ? (
          <>
            <div className="liveReference">
              <code>
                {task.event} · {task.orderId}
                <br />
                {task.id}
              </code>
            </div>
            <p>
              {t(
                "La même notification sera renvoyée avec son identifiant d’origine. Aucun nouveau débit ne sera effectué.",
                "This resends the notification with its original ID. There’s no new charge.",
              )}
            </p>
          </>
        ) : (
          <>
            {host && (
              <Alert tone="warning">
                {t(
                  "La clé sera révoquée et les envois en attente seront annulés. Les requêtes déjà envoyées peuvent encore arriver.",
                  "This revokes the key and cancels pending deliveries. Requests already sent may still arrive.",
                )}
              </Alert>
            )}
            {action === "destination" && (
              <>
                <Field label={t("URL de réception", "Receiver URL")}>
                  <Input
                    name="url"
                    type="url"
                    autoComplete="off"
                    required
                    placeholder="https://shop.example/webhooks/payrako"
                    maxLength={1024}
                  />
                </Field>
                <p>
                  {t(
                    "Utilisez une adresse HTTPS publique sans paramètres. Après enregistrement, copiez la clé sur votre serveur puis lancez le test signé pour activer les envois.",
                    "Use a public HTTPS URL without query parameters. After saving, copy the key to your server and run the signed test to enable deliveries.",
                  )}
                </p>
              </>
            )}
          </>
        )}
        <div className="p-stack credentialProof">
          <strong>
            <LockKeyhole size={16} />
            {t("Confirmer votre identité", "Confirm your identity")}
          </strong>
          <Password t={t} />
          {account.data.me.mfa && <Code t={t} backup />}
        </div>
        {error && <Alert>{error}</Alert>}
        <Button type="submit" loading={busy}>
          {title}
        </Button>
      </form>
    </Dialog>
  );
}

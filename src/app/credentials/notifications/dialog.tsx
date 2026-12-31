import { useState, type FormEvent } from "react";
import { Alert, Button, Dialog, Field, Input } from "@payrako/ui";
import { LockKeyhole, ArrowRight } from "lucide-react";
import { useAccount } from "../../access/context";
import { Code, Password } from "../../access/forms";
import type { Scope } from "../../access/model";
import type { T } from "../../lib";
import { ProviderName } from "./provider";
import { actions, describe, submit, type Task } from "./model";
import { TrackingFields, missingOrigin } from "./tracking";
import { ProviderFields, Rules } from "./settings";

type Props = {
  t: T;
  scope: Scope;
  task: Task;
  done: () => void;
  close: () => void;
};
function Instructions({ t, task }: { t: T; task: Task }) {
  const info = {
    untrack: t(
      "Les alertes continueront d’être envoyées. Le suivi s’arrêtera, y compris pour les messages en attente, et le secret sera effacé. Si nécessaire, retirez aussi le webhook chez le fournisseur.",
      "Alerts will keep going out. Tracking will stop, including for pending messages, and the secret will be deleted. Remove the webhook with the provider if needed.",
    ),
    resend: t(
      "Le nouveau code remplacera le précédent et restera valable 10 minutes. Des frais peuvent s’appliquer.",
      "The new code replaces the old one and expires in 10 minutes. Fees may apply.",
    ),
    pause: t(
      "Les alertes en attente seront annulées. Elles ne seront pas envoyées à la reprise.",
      "Pending alerts will be canceled. They won’t be sent when you resume.",
    ),
    resume: t(
      "Seuls les prochains événements sélectionnés seront envoyés.",
      "Only new matching events will be sent.",
    ),
    remove: t(
      "Les identifiants et le destinataire seront supprimés. Les envois programmés seront annulés. Les messages déjà envoyés peuvent encore arriver.",
      "The credentials and recipient will be deleted. Scheduled messages will be canceled. Messages already sent may still arrive.",
    ),
    test: t(
      "Un message de test sera envoyé à ce destinataire. Des frais peuvent s’appliquer.",
      "This sends a test message to this recipient. Charges may apply.",
    ),
    retry: t(
      "Vérifiez la cause de l’échec avant de réessayer. Le fournisseur peut facturer ce nouvel envoi.",
      "Check why delivery failed before trying again. The provider may charge for this new attempt.",
    ),
    dismiss: t(
      "Le journal conservera cet incident. Aucun message ne sera envoyé.",
      "The issue stays in the journal. No message will be sent.",
    ),
  };
  if (task.action === "enroll") return null;
  if (task.action === "track")
    return <TrackingFields channel={task.channel} t={t} />;
  if (task.action === "rules")
    return (
      <>
        <Rules medium={task.channel.medium} channel={task.channel} t={t} />
        <small>
          {t(
            "Les nouvelles règles annulent les envois encore en attente.",
            "Updating the rules cancels queued messages.",
          )}
        </small>
      </>
    );
  if (task.action === "verify")
    return (
      <Field
        label={t(
          "Code reçu par le destinataire",
          "Recipient verification code",
        )}
        hint={t(
          "Saisissez les 6 chiffres du code dans les 10 minutes. Après cinq erreurs, demandez un nouveau code.",
          "Enter the 6-digit code within 10 minutes. After five incorrect attempts, request a new code.",
        )}
      >
        <Input
          name="verification"
          inputMode="numeric"
          pattern="[0-9]{6}"
          autoComplete="one-time-code"
          maxLength={6}
          required
        />
      </Field>
    );
  return (
    <Alert tone={task.action === "remove" ? "warning" : "neutral"}>
      {info[task.action]}
    </Alert>
  );
}
export function NotificationDialog({ t, task, scope, done, close }: Props) {
  const account = useAccount()!;
  const [next, step] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const enroll = task.action === "enroll",
    first = enroll && !next;
  const target = "job" in task ? task.job : task.channel;
  const blocked = task.action === "track" && missingOrigin(task.channel);
  const title =
    task.action === "track"
      ? t("Suivi de livraison", "Delivery tracking")
      : enroll
        ? task.medium === "email"
          ? t("Canal e-mail", "Email channel")
          : t("Canal SMS", "SMS channel")
        : actions(t)[task.action];
  function advance(form: HTMLFormElement, value: boolean) {
    fail("");
    step(value);
    requestAnimationFrame(() => {
      form.closest("[role=dialog]")?.scrollTo(0, 0);
      form
        .querySelector<HTMLElement>(
          "[data-step]:not([hidden]) :is(input:checked,select)",
        )
        ?.focus();
    });
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    if (first) return advance(e.currentTarget, true);
    wait(true);
    fail("");
    try {
      await submit(scope, task, new FormData(e.currentTarget));
      done();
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
      closeLabel={t("Fermer", "Close")}
      busy={busy}
    >
      <form
        autoComplete="off"
        method="post"
        className="p-stack credentialForm noticeForm"
        onSubmit={save}
      >
        <small className="row">
          {account.merchant?.name}
          {target && (
            <>
              · <ProviderName provider={target.provider} /> ·{" "}
              {target.recipient ?? "—"}
            </>
          )}
        </small>
        {enroll && (
          <>
            <div className="noticeStep">
              <b>
                {first
                  ? t(
                      "1 / 2  ·  Fournisseur et destinataire",
                      "1 / 2  ·  Provider and recipient",
                    )
                  : t(
                      "2 / 2  ·  Règles et confirmation",
                      "2 / 2  ·  Rules and confirmation",
                    )}
              </b>
            </div>
            <div data-step="" className="p-stack" hidden={next}>
              {task.channel && (
                <Alert tone="warning">
                  {t(
                    "Le remplacement suspendra ce canal, arrêtera le suivi et annulera les envois en attente. Pour le réactiver, vérifiez de nouveau le destinataire.",
                    "Replacing these details pauses the channel, stops tracking and cancels pending deliveries. Verify the recipient again to reactivate it.",
                  )}
                </Alert>
              )}
              <ProviderFields
                t={t}
                medium={task.medium}
                channel={task.channel}
              />
            </div>
            {next && (
              <div data-step="" className="p-stack">
                <Rules t={t} channel={task.channel} medium={task.medium} />
                <label className="liveConsent">
                  <input type="checkbox" name="consent" required />
                  {t(
                    "Le destinataire accepte ces alertes. J’autorise l’envoi du code et les frais éventuels du fournisseur.",
                    "The recipient agrees to alerts. I authorize the code and potential provider charges.",
                  )}
                </label>
              </div>
            )}
          </>
        )}
        <Instructions t={t} task={task} />
        {!first && !blocked && (
          <div className="p-stack credentialProof">
            <strong>
              <LockKeyhole size={16} />
              {t("Confirmer votre identité", "Confirm your identity")}
            </strong>
            <Password t={t} />
            {account.data.me.mfa && <Code t={t} backup />}
          </div>
        )}
        {error && <Alert>{error}</Alert>}
        <div className="row noticeButtons">
          {next && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={(e) => advance(e.currentTarget.form!, false)}
            >
              {t("Retour", "Back")}
            </Button>
          )}
          {blocked ? (
            <Button type="button" onClick={close}>
              {t("Fermer", "Close")}
            </Button>
          ) : (
            <Button type="submit" loading={busy}>
              {first ? (
                <>
                  {t("Continuer", "Continue")}
                  <ArrowRight />
                </>
              ) : enroll ? (
                t("Envoyer le code", "Send code")
              ) : task.action === "track" ? (
                task.channel.tracking ? (
                  t("Remplacer le secret", "Replace secret")
                ) : (
                  actions(t).track
                )
              ) : (
                title
              )}
            </Button>
          )}
        </div>
      </form>
    </Dialog>
  );
}

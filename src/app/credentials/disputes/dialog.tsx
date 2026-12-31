import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Dialog,
  Field,
  Input,
  Select,
  Skeleton,
  Switch,
  Textarea,
} from "@payrako/ui";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Code, Password } from "../../access/forms";
import type { Scope } from "../../access/model";
import type { T } from "../../lib";
import { processorName } from "../../processors";
import { integrationRequest } from "../model";
import {
  reason,
  requirements,
  money,
  type Command,
  type Detail,
  type Options,
  type ResponseInput,
  type Task,
} from "./model";

async function encode(file: File, maxPdfBytes: number) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf =
    new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-" &&
    new TextDecoder().decode(bytes.slice(-1024)).includes("%%EOF");
  const jpeg =
    bytes[0] === 255 &&
    bytes[1] === 216 &&
    bytes[2] === 255 &&
    bytes.at(-2) === 255 &&
    bytes.at(-1) === 217;
  if ((pdf && file.size > maxPdfBytes) || (!pdf && !jpeg))
    throw Error("invalid_evidence");
  let value = "";
  for (let i = 0; i < bytes.length; i += 8192)
    value += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(value);
}
type Draft = { input: ResponseInput; key: string };
function Prepare({
  options,
  t,
  review,
}: {
  options: Options;
  t: T;
  review: (draft: Draft) => void;
}) {
  const [strategy, choose] = useState(options.strategies[0]?.code ?? ""),
    [accept, select] = useState(!options.strategies.length),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const defense = options.strategies.find((s) => s.code === strategy);
  async function next(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const key = crypto.randomUUID(),
      revision = options.revision;
    if (accept && options.accept) {
      review({ key, input: { action: "accept", revision, consent: true } });
      return;
    }
    if (!defense) return;
    wait(true);
    fail("");
    try {
      const fields = new FormData(e.currentTarget);
      const message = String(fields.get("statement") ?? "").trim() || undefined;
      const files = defense.documents.flatMap((d) => {
        return fields
          .getAll("doc:" + d.code)
          .flatMap((file) =>
            file instanceof File && file.size ? [{ type: d.code, file }] : [],
          );
      });
      if (
        files.length > 6 ||
        files.reduce((n, d) => n + d.file.size, 0) > 3145728
      )
        throw Error("invalid_evidence");
      if (!files.length && !message && !defense.satisfied)
        throw Error("evidence_required");
      const documents = await Promise.all(
        files.map(async ({ type, file }) => ({
          type,
          content: await encode(file, options.maxPdfBytes),
        })),
      );
      review({
        key,
        input: {
          action: "defend",
          revision,
          consent: true,
          reasonCode: strategy,
          message,
          documents,
        },
      });
    } catch (e) {
      fail(reason(e, t));
    } finally {
      wait(false);
    }
  }
  if (!options.accept && !defense)
    return (
      <Alert>
        {t(
          "Vous ne pouvez pas répondre ici. Ouvrez le dossier chez votre prestataire.",
          "You can’t respond here. Open the case with your provider.",
        )}
      </Alert>
    );
  return (
    <form className="p-stack credentialForm" onSubmit={next}>
      {options.accept && options.strategies.length > 0 && (
        <Field label={t("Votre décision", "Your decision")}>
          <Select
            value={accept ? "accept" : "defend"}
            onChange={(e) => {
              select(e.target.value === "accept");
              fail("");
            }}
            disabled={busy}
          >
            <option value="defend">
              {t("Défendre le paiement", "Defend the payment")}
            </option>
            <option value="accept">
              {t("Accepter le litige", "Accept dispute")}
            </option>
          </Select>
        </Field>
      )}
      {accept ? (
        <Alert>
          {t(
            "En acceptant ce débit, vous renoncez définitivement à le contester.",
            "If you accept the charge, you permanently give up the right to challenge it.",
          )}
        </Alert>
      ) : (
        defense && (
          <>
            {!options.text && (
              <Field label={t("Motif de défense", "Defense reason")}>
                <Select
                  disabled={busy}
                  value={strategy}
                  onChange={(e) => {
                    choose(e.target.value);
                    fail("");
                  }}
                >
                  {options.strategies.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.code}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {options.text && (
              <Field label={t("Argumentaire", "Supporting statement")}>
                <Textarea
                  name="statement"
                  rows={4}
                  maxLength={4000}
                  placeholder={t(
                    "Décrivez la commande, la livraison et les échanges pertinents.",
                    "Describe the order, delivery and relevant communication.",
                  )}
                />
              </Field>
            )}
            <div key={strategy} className="p-stack">
              {defense.documents.map((d) =>
                d.available ? (
                  <small key={d.code}>
                    {d.code} · {t("Déjà reçue", "Already received")}
                  </small>
                ) : (
                  <Field
                    key={d.code}
                    label={
                      options.text
                        ? t("Pièce justificative", "Supporting document")
                        : d.code
                    }
                  >
                    <Input
                      type="file"
                      multiple={d.requirement === "OneOrMore"}
                      name={"doc:" + d.code}
                      accept="application/pdf,image/jpeg"
                      required={
                        !defense.satisfied && d.requirement !== "Optional"
                      }
                    />
                  </Field>
                ),
              )}
              <p>
                {options.text
                  ? t(
                      "Joignez un PDF ou un JPEG de 3 Mio maximum, ou rédigez un argumentaire.",
                      "Attach one PDF or JPEG up to 3 MiB, or provide a statement.",
                    )
                  : t(
                      "PDF jusqu’à 2 Mo ou JPEG. Maximum 6 pièces et 3 Mio au total.",
                      "PDF up to 2 MB or JPEG. Up to 6 files and 3 MiB in total.",
                    )}{" "}
                {t(
                  "Masquez les informations inutiles, en particulier les numéros de carte.",
                  "Redact unnecessary details, especially card numbers.",
                )}
              </p>
            </div>
          </>
        )
      )}
      {error && <Alert>{error}</Alert>}
      <Button type="submit" loading={busy}>
        {t("Vérifier la réponse", "Review response")}
      </Button>
    </form>
  );
}
export function DisputeDialog({
  task,
  scope,
  t,
  close,
}: {
  task: Task;
  scope: Scope;
  t: T;
  close: (notice?: string) => void;
}) {
  const view = task.kind === "settings" ? task.view : undefined,
    row = task.kind === "respond" ? task.row : undefined;
  const [enabled, enable] = useState(!!view?.enabled),
    [subscribe, listen] = useState(!!view?.subscribed),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [draft, review] = useState<Draft>();
  const q = useQuery({
    queryKey: ["disputes", scope, "requirements", row?.id, row?.revision],
    queryFn: () => requirements(scope, row!),
    enabled: !!row,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fields = new FormData(e.currentTarget);
    if (!fields.has("consent")) return;
    const proof = {
      password: String(fields.get("password")),
      factor: String(fields.get("code")).trim().toLowerCase(),
    };
    const command: Command = view
      ? {
          action: "settings",
          consent: true,
          version: view.version,
          destinationVersion: view.destinationVersion,
          enabled,
          subscribe,
          ...proof,
        }
      : { action: "respond", id: row!.id, ...draft!, ...proof };
    wait(true);
    fail("");
    try {
      const r: Detail | { ok: true } = await integrationRequest(
        scope,
        command,
        "disputes",
      );
      close(
        "ok" in r
          ? t("Réglages enregistrés.", "Settings saved.")
          : r.response === "sent"
            ? t(
                "Réponse transmise au prestataire.",
                "Response sent to the processor.",
              )
            : r.response === "failed"
              ? t(
                  "Le prestataire a refusé la réponse. Consultez le dossier.",
                  "Response rejected. Review this case.",
                )
              : t(
                  "Envoi non confirmé. Vérifiez le dossier chez le prestataire sans renvoyer votre réponse.",
                  "Submission unconfirmed. Check with the provider. Don’t resubmit your response.",
                ),
      );
    } catch (e) {
      fail(reason(e, t));
    } finally {
      wait(false);
    }
  }
  const input = draft?.input;
  return (
    <Dialog
      title={
        view
          ? t("Réglages des litiges", "Dispute settings")
          : draft
            ? t("Confirmer la décision", "Confirm decision")
            : t("Répondre au litige", "Respond to dispute")
      }
      busy={busy}
      closeLabel={t("Fermer", "Close")}
      close={() => close()}
    >
      <div className="p-stack dpDialog">
        {row && (
          <div className="dpPair">
            <span>
              {processorName(row.provider)} · {row.orderId}
            </span>
            <b>{money(row, t)}</b>
          </div>
        )}
        {row && !draft ? (
          q.isError ? (
            <Alert>{reason(q.error, t)}</Alert>
          ) : !q.data ? (
            <Skeleton className="skeleton" />
          ) : (
            <Prepare t={t} options={q.data} review={review} />
          )
        ) : (
          <form
            className="p-stack credentialForm"
            autoComplete="off"
            onSubmit={submit}
          >
            {view && (
              <>
                <Switch
                  label={t(
                    "Autoriser les réponses réelles",
                    "Enable live responses",
                  )}
                  checked={enabled}
                  onCheckedChange={enable}
                  disabled={
                    busy || (!view.enabled && (!view.available || view.paused))
                  }
                />
                <p>
                  {t(
                    "Ce réglage s’applique à la console et aux clés autorisées à gérer les litiges. Le suivi continue si vous le désactivez.",
                    "This setting applies to the dashboard and keys with dispute permissions. Tracking continues if you turn it off.",
                  )}
                </p>
                <Switch
                  label={t(
                    "Envoyer les événements dispute.updated",
                    "Send dispute.updated events",
                  )}
                  checked={subscribe}
                  onCheckedChange={listen}
                  disabled={busy || !view.destinationVersion}
                />
                <p>
                  {view.destinationVersion
                    ? t(
                        "Vérifiez que votre serveur utilise verifySubscriptionWebhook du SDK Node (0.6 ou version ultérieure) ou une vérification équivalente.",
                        "Check that your server uses verifySubscriptionWebhook from the Node SDK (0.6 or later) or an equivalent check.",
                      )
                    : t(
                        "Vérifiez une destination dans le rapprochement réel pour activer les événements.",
                        "Verify a destination in live reconciliation before enabling events.",
                      )}
                </p>
              </>
            )}
            {input?.action === "defend" && (
              <div className="dpReview">
                <b>
                  {t("Défendre le paiement", "Defend payment")} ·{" "}
                  {input.reasonCode}
                </b>
                {input.message && <p>{input.message}</p>}
                <small>
                  {t("Pièces jointes", "Attachments")} ·{" "}
                  {input.documents?.length ?? 0}
                </small>
              </div>
            )}
            {input?.action === "accept" && (
              <Alert>
                {t(
                  "Vous acceptez définitivement le débit contesté.",
                  "You are permanently accepting the disputed debit.",
                )}
              </Alert>
            )}
            <label className="liveConsent">
              <input required type="checkbox" name="consent" />
              <span>
                {view
                  ? t(
                      "J’applique ces réglages à ce marchand.",
                      "Apply these settings to this merchant.",
                    )
                  : input?.action === "accept"
                    ? t(
                        "J’accepte ce litige et renonce à le contester.",
                        "I accept this dispute and waive my defense.",
                      )
                    : t(
                        "J’autorise l’envoi définitif de la défense et des pièces au prestataire.",
                        "I authorize final submission of the defense and documents to the processor.",
                      )}
              </span>
            </label>
            <div className="credentialProof">
              <strong>
                <ShieldCheck />
                {t("Confirmez votre identité", "Confirm your identity")}
              </strong>
              <Password t={t} />
              <Code backup t={t} />
            </div>
            {error && <Alert>{error}</Alert>}
            <div className="dpPair">
              {draft && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    review(undefined);
                    fail("");
                  }}
                >
                  <ArrowLeft />
                  {t("Recommencer", "Start over")}
                </Button>
              )}
              <Button type="submit" loading={busy}>
                {view
                  ? t("Enregistrer les réglages", "Save settings")
                  : input?.action === "accept"
                    ? t("Accepter le litige", "Accept dispute")
                    : t("Envoyer la défense", "Submit defense")}
              </Button>
            </div>
          </form>
        )}
      </div>
    </Dialog>
  );
}

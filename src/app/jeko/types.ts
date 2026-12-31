import { paymentBrand } from "@payrako/ui";
import type { T } from "../lib";
export type Store = { id: string; name: string };
export type Discovery = { ticket: string; stores: Store[] };
export type Review = {
  ticket: string;
  phone: string;
  amount: number;
  store: Store;
  method: string;
};
export type Receipt = {
  id: string;
  amount: number;
  store: Store;
  method: string;
  reference: string;
  createdAt: number;
  status: "confirmed" | "declined" | "pending" | "unknown" | "rejected";
  requestId?: string;
  checkAfter?: number;
  reason?: string;
  nextAction?: { type: "ussd" } | { type: "redirect"; url: string };
};
export type View = {
  revision: number;
  maxAmount: number;
  methods: string[];
  phonePattern: string;
  store?: Store;
  last?: Receipt;
};
export type Result = View | Discovery | Review;
export type Controls = {
  t: T;
  busy: boolean;
  send: (body: Record<string, unknown>) => void;
};
export const methodName = (m: string) => paymentBrand(m)?.label ?? m;
export const xof = (amount: number) =>
  amount.toLocaleString("fr-FR") + " F CFA";
export function explanation(code: string, t: T) {
  const errors: Record<string, string> = {
    invalid: t(
      "Vérifiez les champs et le format des adresses de retour.",
      "Check the fields and return addresses.",
    ),
    phone: t(
      "Saisissez +225, puis 01, 05 ou 07 et huit chiffres.",
      "Enter +225, followed by 01, 05 or 07 and eight more digits.",
    ),
    password: t(
      "Mot de passe de la console incorrect.",
      "Incorrect console password.",
    ),
    expired: t(
      "La demande a expiré ou a changé. Rechargez la page.",
      "This request expired or changed. Reload the page.",
    ),
    credentials: t(
      "Jèko a refusé cette clé. Vérifiez son identifiant et sa valeur.",
      "Jèko rejected the key. Check the key ID and value.",
    ),
    stores_scope: t(
      "Ajoutez la permission stores:read à la clé pour afficher vos magasins.",
      "Grant the key stores:read to list your stores.",
    ),
    read_scope: t(
      "Ajoutez la permission payments:read à la clé pour vérifier les paiements.",
      "Grant the key payments:read to check payment status.",
    ),
    write_scope: t(
      "Vérifiez que la clé dispose de la permission payments:write.",
      "Check that the key has the payments:write permission.",
    ),
    no_store: t(
      "Aucun magasin accessible. Vérifiez les accès de la clé dans Jèko Business.",
      "No stores available. Check the key’s permissions in Jèko Business.",
    ),
    pending: t(
      "Vérifiez d’abord le paiement en cours avec le même magasin.",
      "Check the open payment with the same store first.",
    ),
    provider: t(
      "Jèko est momentanément inaccessible.",
      "Jèko is temporarily unavailable.",
    ),
    disabled: t(
      "Les encaissements sont désactivés pour cet opérateur ou ce compte.",
      "Collections are disabled for this method or account.",
    ),
    throttled: t(
      "Limite de requêtes Jèko atteinte. Patientez avant de vérifier à nouveau le statut.",
      "Jèko’s request limit has been reached. Wait before checking the status again.",
    ),
    unauthorized: t(
      "Reconnectez-vous depuis la console locale.",
      "Sign in again from the local console.",
    ),
    busy: t(
      "Une demande est en cours. Actualisez le statut avant de continuer.",
      "A request is in progress. Refresh before proceeding.",
    ),
    unverified: t(
      "Paiement non confirmé. Vérifiez la référence dans Jèko Business avant toute nouvelle demande.",
      "Payment unconfirmed. Check the reference in Jèko Business before sending another request.",
    ),
  };
  return (
    errors[code] ??
    t(
      "Service indisponible. Rechargez la page et vérifiez la dernière demande avant de réessayer.",
      "Service unavailable. Refresh the page and check the last request before trying again.",
    )
  );
}

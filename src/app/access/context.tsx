"use client";
import { createContext, useContext } from "react";
import type { Account, Binding } from "./model";
export const Personal = createContext<Account | null>(null);
export const useAccount = () => useContext(Personal);
export const useProduction = () =>
  useAccount()?.merchant?.selection?.environment === "production";
export function usePermissions() {
  const account = useAccount();
  const permissions = account?.team?.permissions ?? {
    manage: !account,
    operate: !account,
    approve: false,
  };
  return {
    ...permissions,
    canCreate:
      (account?.merchant?.selection?.environment === "production"
        ? permissions.manage && !account.collectionsPending
        : permissions.operate) && !account?.merchant?.paused,
    start:
      permissions.operate &&
      !account?.merchant?.paused &&
      account?.merchant?.selection?.environment !== "production",
  };
}
export function binding(): Binding | undefined {
  const root =
    typeof document === "undefined"
      ? null
      : document.querySelector<HTMLElement>(
          "[data-session][data-revision][data-mode]",
        );
  if (!root) return undefined;
  const { session, revision, mode } = root.dataset;
  if (!session || !revision || (mode !== "sandbox" && mode !== "production"))
    throw Error("environment_changed");
  return { session, revision: Number(revision), environment: mode };
}
export const scope = () => {
  const node =
    typeof document !== "undefined"
      ? document.querySelector<HTMLElement>("[data-person]")
      : null;
  return node
    ? {
        person: node.dataset.person!,
        merchant: node.dataset.merchant!,
        binding: binding(),
      }
    : undefined;
};
export const localKey = (key: string) => {
  const ctx = scope();
  return ctx
    ? ctx.person +
        "." +
        ctx.merchant +
        "." +
        (ctx.binding?.environment === "production" ? "production." : "") +
        key
    : key;
};

import type { paths } from "../../../live-api";
import type { Scope } from "../../access/model";
import { integrationRequest, type Command } from "../model";

type Endpoint = paths["/v1/live/keys"];
export type Access =
  Endpoint["get"]["responses"][200]["content"]["application/json"];
export type Change =
  Endpoint["post"]["requestBody"]["content"]["application/json"];
type Reply = Endpoint["post"]["responses"][200]["content"]["application/json"];
export async function snapshot(scope: Scope): Promise<Access> {
  const view: Access = await integrationRequest(scope, undefined, "keys");
  if (view.environment !== "live") throw Error("unavailable");
  return view;
}
export async function update(
  scope: Scope,
  c: Command,
  accepted: boolean,
): Promise<Reply> {
  let change: Change;
  if (c.action === "revoke") change = c;
  else {
    if (!accepted) throw Error("missing_confirmation");
    if (c.action === "rotate" && c.overlap !== 1440)
      change = { ...c, overlap: c.overlap, consent: true };
    else if (c.action === "issue" || c.action === "edit") {
      const scopes = c.scopes.filter(
        (s) =>
          s === "read" ||
          s === "reconciliation" ||
          s === "payments" ||
          s === "refunds" ||
          s === "disputes" ||
          s === "subscriptions" ||
          s === "fiscal" ||
          s === "billing",
      );
      if (
        scopes.length !== c.scopes.length ||
        (scopes.includes("fiscal") && !scopes.includes("billing"))
      )
        throw Error("invalid_scope");
      change = { ...c, scopes, consent: true };
    } else throw Error("invalid_request");
  }
  const reply: Reply = await integrationRequest(scope, change, "keys");
  if ("secret" in reply && !reply.secret.startsWith("prk_live_"))
    throw Error("unavailable");
  return reply;
}

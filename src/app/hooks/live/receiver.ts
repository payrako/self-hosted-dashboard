import { forward, reply } from "../forward";
export function receiver(provider: "jeko" | "stripe" | "adyen") {
  return async function POST(
    request: Request,
    { params }: { params: Promise<{ tenant: string }> },
  ) {
    if (process.env.PAYRAKO_LIVE !== "1") return reply(404);
    const { tenant } = await params;
    const signed: Record<string, string> = {};
    if (provider === "jeko") {
      const signature = request.headers.get("jeko-signature") ?? "";
      const event = request.headers.get("jeko-event") ?? "";
      if (!/^[a-f0-9]{64}$/.test(signature) || !/^[A-Z_]{1,64}$/.test(event))
        return reply(401);
      signed["Jeko-Signature"] = signature;
      signed["Jeko-Event"] = event;
    } else if (provider === "stripe") {
      const signature = request.headers.get("stripe-signature");
      if (!signature || signature.length > 2048) return reply(401);
      signed["Stripe-Signature"] = signature;
    }
    // Adyen signs fields in every JSON item. Do not forward cookies or authorization.
    if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(tenant))
      return reply(401);
    return forward(
      request,
      "/hooks/live/" + tenant + "/" + provider,
      "application/json",
      signed,
    );
  };
}

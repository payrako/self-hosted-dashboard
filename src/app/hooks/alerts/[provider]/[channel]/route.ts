import { forward, reply } from "../../../forward";

const headers = {
  resend: ["svix-id", "svix-timestamp", "svix-signature"],
  brevo: ["authorization"],
  twilio: ["x-twilio-signature"],
  djosend: [
    "x-djosend-event-id",
    "x-djosend-event-type",
    "x-djosend-timestamp",
    "x-djosend-signature",
  ],
};

export async function POST(
  request: Request,
  { params }: { params: Promise<{ provider: string; channel: string }> },
) {
  if (process.env.PAYRAKO_LIVE !== "1") return reply(404);
  const { provider, channel } = await params;
  const path = "/hooks/alerts/" + provider + "/" + channel;
  const url = new URL(request.url);
  if (
    !Object.hasOwn(headers, provider) ||
    !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(channel) ||
    url.pathname !== path ||
    url.search
  )
    return reply(404);
  const signed: Record<string, string> = {};
  for (const name of headers[provider as keyof typeof headers]) {
    const value = request.headers.get(name);
    if (!value || value.length > 2048) return reply(401);
    if (
      name === "authorization" &&
      !/^Bearer [A-Za-z0-9._~+/=-]{32,512}$/.test(value)
    )
      return reply(401);
    signed[name] = value;
  }
  return forward(
    request,
    path,
    provider === "twilio"
      ? "application/x-www-form-urlencoded"
      : "application/json",
    signed,
  );
}

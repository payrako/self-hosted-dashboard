// Forward exact bytes to the fixed live origin. Only provider-specific headers are supplied.
export const reply = (status: number) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store" } });
const limit = 64 * 1024;

export async function forward(
  request: Request,
  path: string,
  type: string,
  signed: Record<string, string>,
) {
  if (
    !request.body ||
    request.headers.has("content-encoding") ||
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
      type
  )
    return reply(415);
  if (Number(request.headers.get("content-length")) > limit) return reply(413);
  try {
    const reader = request.body.getReader();
    const bytes = new Uint8Array(limit);
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > limit) {
        await reader.cancel();
        return reply(413);
      }
      bytes.set(value, size);
      size += value.length;
    }
    const result = await fetch("http://live:4603" + path, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
      headers: {
        "Content-Type": type,
        ...signed,
      },
      body: bytes.slice(0, size),
    });
    await result.body?.cancel();
    return reply(result.ok ? 200 : result.status);
  } catch {
    return reply(503);
  }
}

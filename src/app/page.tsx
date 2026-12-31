import { authenticated } from "./actions";
import Console from "./console";
import { cookies } from "next/headers";
import { snapshot } from "./access/session";
import { select } from "./access/model";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{
    merchant?: string;
    section?: string;
    lang?: string;
    signup?: string;
  }>;
}) {
  const language = (await cookies()).get("lang")?.value;
  const data = await snapshot();
  const query = await searchParams;
  const signedIn = !!data || (await authenticated());
  const locale =
    !signedIn && (query.lang === "fr" || query.lang === "en")
      ? query.lang
      : undefined;
  const en = (locale ?? language) === "en";
  const account = data ? select(data, query.merchant, en ? "en" : "fr") : null;
  if (
    account?.merchant &&
    (process.env.PAYRAKO_PUBLIC === "1" ||
      process.env.PAYRAKO_COLLECTION_MERCHANTS !== undefined)
  ) {
    const approved = (process.env.PAYRAKO_COLLECTION_MERCHANTS ?? "")
      .split(",")
      .map((id) => id.trim());
    account.collectionsPending = !approved.includes(account.merchant.id);
  }
  if (account) account.publicApiOrigin = process.env.PAYRAKO_API_ORIGIN;
  return (
    <Console
      demo={
        process.env.PAYRAKO_PUBLIC !== "1" && !!process.env.DASHBOARD_PASSWORD
      }
      key={[account?.data.me.person, account?.merchant?.id].join(":")}
      en={en}
      account={account}
      section={query.section}
      trial={!data && !!process.env.MERCHANT_TRIAL_TOKEN}
      signedIn={signedIn}
      signup={!signedIn && query.signup === "1"}
      locale={locale}
      checkout={process.env.CHECKOUT_ORIGIN ?? "http://127.0.0.1:4602"}
    />
  );
}

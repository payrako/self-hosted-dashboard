import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { authenticated } from "../actions";
import Merchant from "./merchant";
import "./merchant.css";

export const metadata = { title: "Jèko · Payrako" };
export default async function Page() {
  if (!process.env.MERCHANT_TRIAL_TOKEN) notFound();
  return (
    <Merchant
      en={(await cookies()).get("lang")?.value === "en"}
      signedIn={await authenticated()}
    />
  );
}

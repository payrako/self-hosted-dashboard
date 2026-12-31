import "@fontsource-variable/urbanist";
import "@payrako/ui/base.css";
import "@payrako/ui/tokens.css";
import "@payrako/ui/ui.css";

import "./style.css";
import { cookies } from "next/headers";
export const metadata = {
  title: "Payrako · Console",
  robots: { index: false, follow: false },
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      data-theme={
        (await cookies()).get("theme")?.value === "dark" ? "dark" : "light"
      }
      lang={(await cookies()).get("lang")?.value === "en" ? "en" : "fr"}
    >
      <body>{children}</body>
    </html>
  );
}

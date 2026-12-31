import { ArrowUpRight } from "lucide-react";
import type { T } from "../../lib";

export function ReturnLink({
  t,
  item,
}: {
  t: T;
  item: { id: string; currency: string; createdAt: string };
}) {
  const query = new URLSearchParams({
    status: "bank",
    section: "refunds",
    currency: item.currency,
    days: item.createdAt.slice(0, 7),
    search: item.id,
  });
  return (
    <a className="subLine" href={`#reviews?${query}`}>
      {t("Voir le rapprochement", "View reconciliation")}{" "}
      <ArrowUpRight size={15} aria-hidden />
    </a>
  );
}

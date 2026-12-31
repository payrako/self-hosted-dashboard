import { Button } from "@payrako/ui";
import { ArrowRight, ArrowUpLeft } from "lucide-react";
import type { T } from "../../lib";
import type { Go } from "../../navigation";

export function RefundEntry({ t, go }: { t: T; go: Go }) {
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() => go("developers", { status: "refunds" })}
    >
      <ArrowUpLeft />
      {t("Remboursements réels", "Live refunds")}
      <ArrowRight />
    </Button>
  );
}

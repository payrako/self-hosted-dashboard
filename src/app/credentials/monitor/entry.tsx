import { Button } from "@payrako/ui";
import { ArrowRight, RefreshCcwDot } from "lucide-react";
import type { T } from "../../lib";
import type { Go } from "../../navigation";

export function MonitorEntry({ t, go }: { t: T; go: Go }) {
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() => go("reviews", { status: "live" })}
    >
      <RefreshCcwDot />
      {t("Rapprochement réel", "Live reconciliation")}
      <ArrowRight />
    </Button>
  );
}

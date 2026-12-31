import type { T } from "../lib";
import { Button } from "@payrako/ui";
import { ChevronLeft, ChevronRight } from "lucide-react";
export function Pages({
  t,
  stack,
  next,
  move,
}: {
  t: T;
  stack: string[];
  next: string | null;
  move: (s: string[]) => void;
}) {
  if (!next && !stack.length) return null;
  return (
    <div className="title">
      <Button
        size="sm"
        variant="outline"
        disabled={!stack.length}
        onClick={() => move(stack.slice(0, -1))}
      >
        <ChevronLeft />
        {t("Précédent", "Previous")}
      </Button>
      <small>
        {t("Page ", "Page ")}
        {stack.length + 1}
      </small>
      <Button
        size="sm"
        variant="outline"
        disabled={!next}
        onClick={() => next && move([...stack, next])}
      >
        {t("Suivant", "Next")}
        <ChevronRight />
      </Button>
    </div>
  );
}

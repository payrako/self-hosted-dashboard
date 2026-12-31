import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Card, Tabs, TabsContent, TabsList, TabsTrigger } from "@payrako/ui";
import type { Go } from "./navigation";
import type { T } from "./lib";

type Metric = readonly [LucideIcon, string, string | number, (() => void)?];

export function ActivityLayout({
  t,
  go,
  reviews,
  stats,
  children,
}: {
  t: T;
  go: Go;
  reviews: boolean;
  stats: readonly Metric[];
  children: ReactNode;
}) {
  const value = reviews ? "reviews" : "webhooks";
  return (
    <>
      <div className="metrics activityMetrics">
        {stats.map(([Icon, label, count, open]) => {
          const content = (
            <>
              <span>
                <Icon size={16} />
                {label}
              </span>
              <strong>{count}</strong>
            </>
          );
          return open ? (
            <button type="button" key={label} onClick={open}>
              {content}
            </button>
          ) : (
            <Card key={label}>{content}</Card>
          );
        })}
      </div>
      <Tabs
        value={value}
        onValueChange={(v) => go(v === "reviews" ? "reviews" : "activity")}
      >
        <TabsList
          variant="line"
          aria-label={t("Journal d’activité", "Activity log")}
        >
          <TabsTrigger value="webhooks">Webhooks</TabsTrigger>
          <TabsTrigger value="reviews">
            {t("Rapprochement", "Reconciliation")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value={value}>{children}</TabsContent>
      </Tabs>
    </>
  );
}

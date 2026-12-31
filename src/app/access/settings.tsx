import { useState } from "react";
import { Tabs, TabsTrigger, TabsList, TabsContent, Badge } from "@payrako/ui";
import { useAccount, usePermissions } from "./context";
import { roleName } from "./model";
import { TeamPanel, HistoryPanel } from "./team";
import { Organization, Merchants, Invitations } from "./business";
import { Security } from "./security";
import type { Translate } from "./forms";
export function AccountSettings({
  t,
  section,
}: Translate & { section?: string }) {
  const { team } = useAccount()!,
    { manage } = usePermissions();
  const tabs = [
    ["organization", t("Organisation", "Organization"), Organization],
    ["merchants", t("Marchands", "Merchants"), Merchants],
    ["team", t("Équipe", "Team"), TeamPanel],
    ["security", t("Sécurité", "Security"), Security],
    ["history", t("Journal", "Audit log"), HistoryPanel],
  ] as const;
  const pages = tabs.filter(
    ([id]) => manage || !["team", "history"].includes(id),
  );
  const [active, select] = useState(
    section && pages.some(([id]) => id === section) ? section : "organization",
  );
  return (
    <div className="accessArea p-stack">
      <div className="title">
        <h2>{team!.name}</h2>
        <Badge tone="success">{roleName(team!.role, t)}</Badge>
      </div>
      <Invitations t={t} />
      <Tabs
        value={active}
        onValueChange={(value) => {
          select(value);
          const url = new URL(location.href);
          url.searchParams.set("section", value);
          history.replaceState(history.state, "", url);
        }}
      >
        <TabsList
          aria-label={t("Paramètres du compte", "Account settings")}
          variant="line"
        >
          {pages.map(([key, name]) => (
            <TabsTrigger key={key} value={key}>
              {name}
            </TabsTrigger>
          ))}
        </TabsList>
        {pages.map(([key, , Panel]) => (
          <TabsContent key={key} value={key}>
            <Panel t={t} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

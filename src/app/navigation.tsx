import { saveLanguage } from "./access/language";
import { Notifications } from "./signals";
import { useState, useEffect, type ReactNode } from "react";
import {
  LayoutGrid,
  BookOpenText,
  ArrowLeftRight,
  Undo2,
  Repeat2,
  Send,
  ChartNoAxesCombined,
  Blocks,
  Workflow,
  FileCheck2,
  Activity,
  Code2,
  Settings2,
  BookOpen,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronsUpDown,
  Menu,
  FlaskConical,
  ChevronDown,
  RefreshCw,
  Sun,
  Moon,
  Search,
  LogOut,
  Globe2,
  Box,
  ArrowUpRight,
  Building2,
} from "lucide-react";
import {
  Brand,
  Button,
  Avatar,
  IconButton,
  CommandPalette,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  Progress,
  Drawer,
} from "@payrako/ui";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { useAccount, usePermissions } from "./access/context";
import { initials, roleName, workspaceLink } from "./access/model";
import { EnvironmentMenu } from "./access/environment";
import { logout } from "./actions";
import type { T } from "./lib";
export function sections(t: T) {
  return {
    overview: [
      t("Vue d’ensemble", "Overview"),
      LayoutGrid,
      t("Espace de travail", "Workspace"),
    ],
    payments: [t("Paiements", "Payments"), ArrowLeftRight, ""],
    refunds: [t("Remboursements", "Refunds"), Undo2, ""],
    transfers: [t("Transferts", "Transfers"), Send, ""],
    recurring: [t("Récurrences", "Recurring payments"), Repeat2, ""],
    processors: [t("Connecteurs", "Connectors"), Blocks, "Orchestration"],
    routing: [t("Routage", "Routing"), Workflow, ""],
    reviews: [t("Rapprochement", "Reconciliation"), FileCheck2, ""],
    analytics: [
      t("Analyses", "Analytics"),
      ChartNoAxesCombined,
      t("Performance", "Performance"),
    ],
    activity: [
      t("Activité", "Activity"),
      Activity,
      t("Développement", "Development"),
    ],
    developers: [t("Développeurs", "Developers"), Code2, ""],
  } as const;
}
export type Page = keyof ReturnType<typeof sections> | "settings" | "guide";
export type Destination = {
  page: Page;
  search?: string;
  status?: string;
  section?: string;
  currency?: string;
  processor?: string;
  days?: string;
};
export type Go = (page: Page, filters?: Omit<Destination, "page">) => void;
export function readLocation(): Destination {
  const [page, query] = location.hash.slice(1).split("?");
  const params = new URLSearchParams(query);
  if (
    !Object.hasOwn(
      sections((a) => a),
      page,
    ) &&
    !["settings", "guide"].includes(page)
  )
    return { page: "overview" };
  const pick = (key: string) => {
    const s = params.get(key);
    if (key === "search")
      return s && /^[a-z0-9._-]{1,64}$/i.test(s) ? s : undefined;
    return s && /^[a-z0-9_-]{1,36}$/i.test(s) ? s : undefined;
  };
  return {
    page: page as Page,
    status: pick("status"),
    section: pick("section"),
    search: pick("search"),
    currency: pick("currency"),
    processor: pick("processor"),
    days: pick("days"),
  };
}
export function titleOf(page: Page, t: T) {
  return page === "settings"
    ? t("Paramètres", "Settings")
    : page === "guide"
      ? t("Guide de démarrage", "Getting started")
      : sections(t)[page][0];
}
export function Chrome({
  t,
  en,
  page,
  live,
  go,
  create,
  progress,
  children,
}: {
  t: T;
  en: boolean;
  page: Page;
  live: boolean;
  go: Go;
  create: () => void;
  progress: number;
  children: ReactNode;
}) {
  const account = useAccount(),
    permissions = usePermissions();
  const letters = account ? initials(account.data.me.name) : "DM";
  const [orchestration, expand] = useState(true),
    [drawer, setDrawer] = useState(false),
    [small, collapse] = useState(false),
    [dark, setDark] = useState(false),
    [palette, search] = useState(false);
  const client = useQueryClient();
  const loading = useIsFetching() > 0;
  useEffect(() => {
    collapse(localStorage.getItem("payrako.nav") === "compact");
    setDark(document.documentElement.dataset.theme === "dark");
    function keys(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!document.querySelector("[role=dialog]")) search(true);
      }
    }
    function resize() {
      if (innerWidth > 930) setDrawer(false);
    }
    window.addEventListener("keydown", keys);
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("keydown", keys);
      window.removeEventListener("resize", resize);
    };
  }, []);
  function switchLanguage() {
    saveLanguage(!en);
    location.reload();
  }
  function theme() {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    document.cookie =
      "theme=" + next + "; path=/; SameSite=Strict; max-age=31536000";
    setDark(!dark);
  }
  const nav = sections(t);
  const pages = Object.keys(nav) as (keyof typeof nav)[];
  const commands = pages.map((key) => {
    const [name, Icon] = nav[key];
    return { name, icon: <Icon />, select: () => go(key) };
  });
  function select(key: Page) {
    setDrawer(false);
    go(key);
  }
  const link = (key: keyof typeof nav) => {
    const [label, Icon] = nav[key];
    return (
      <button
        key={key}
        aria-current={page === key ? "page" : undefined}
        title={label}
        aria-label={label}
        onClick={() => select(key)}
      >
        <Icon />
        <span>{label}</span>
      </button>
    );
  };
  const menuSearch = (
    <button
      className="searchKey"
      aria-keyshortcuts="Meta+k Control+k"
      aria-label={t("Rechercher ⌘ K", "Search ⌘ K")}
      onClick={() => {
        setDrawer(false);
        search(true);
      }}
    >
      <Search />
      <span>{t("Rechercher", "Search")}</span>
      <kbd>⌘ K</kbd>
    </button>
  );
  const links = (
    <>
      {menuSearch}
      <nav aria-label={t("Navigation principale", "Main navigation")}>
        <div className="groupName">Menu</div>
        {link("overview")}
        {link("payments")}
        {link("transfers")}
        {link("refunds")}
        {link("recurring")}
        <button
          className="disclosure"
          aria-expanded={orchestration}
          title="Orchestration"
          onClick={() => expand(!orchestration)}
        >
          <Workflow />
          <span>Orchestration</span>
          <ChevronDown />
        </button>
        {orchestration && (
          <div className="subLinks">
            {link("processors")}
            {link("routing")}
            {link("reviews")}
          </div>
        )}
        {link("analytics")}
        {link("activity")}
        {link("developers")}
      </nav>
      <div className="railEnd">
        <div className="groupName">{t("Général", "General")}</div>
        <button
          className="guideLink"
          onClick={() => select("guide")}
          title={titleOf("guide", t)}
          aria-current={page === "guide" ? "page" : undefined}
        >
          <BookOpen />
          <span>{titleOf("guide", t)}</span>
          <small> {progress}/4</small>
        </button>
        <Progress
          value={progress}
          max={4}
          label={t("Démarrage", "Getting started")}
        />
        <button
          onClick={() => select("settings")}
          title={titleOf("settings", t)}
          aria-label={titleOf("settings", t)}
          aria-current={page === "settings" ? "page" : undefined}
        >
          <Settings2 />
          <span>{titleOf("settings", t)}</span>
        </button>
        <div className="utilities">
          {" "}
          <IconButton
            className="docsButton desktop"
            label={t("Documentation", "Documentation")}
            onClick={() => go("developers")}
          >
            <BookOpenText />
          </IconButton>
          <IconButton
            className="refresh desktop"
            label={t("Actualiser", "Refresh")}
            onClick={() => void client.invalidateQueries()}
          >
            <RefreshCw className={loading ? "refreshing" : ""} />
          </IconButton>
          <IconButton
            className="themeToggle desktop"
            label={
              dark
                ? t("Thème clair", "Light mode")
                : t("Thème sombre", "Dark mode")
            }
            onClick={theme}
          >
            {dark ? <Sun /> : <Moon />}
          </IconButton>
        </div>
        <button className="onlyMobile" onClick={theme}>
          {dark ? <Sun /> : <Moon />}
          {dark ? t("Mode clair", "Light mode") : t("Mode sombre", "Dark mode")}
        </button>
        <button className="onlyMobile" onClick={switchLanguage}>
          <Globe2 />
          <span lang={en ? "fr" : "en"}>{en ? "Français" : "English"}</span>
        </button>
      </div>
    </>
  );
  const profile = (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="user"
        aria-label={
          letters + " · " + t("Compte et langue", "Account and language")
        }
        title={t("Compte et langue", "Account and language")}
      >
        <Avatar initials={letters} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem disabled>
          {account
            ? account.data.me.name + " · " + roleName(account.team!.role, t)
            : "Demo Merchant · " + t("Administrateur", "Administrator")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={switchLanguage}>
          <Globe2 />
          <span lang={en ? "fr" : "en"}>{en ? "Français" : "English"}</span>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => select("settings")}>
          <Settings2 />
          {titleOf("settings", t)}
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={async () => {
            await logout();
            location.assign("/");
          }}
        >
          <LogOut />
          {t("Déconnexion", "Sign out")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
  const sandbox = t("Projet local", "Local project");
  const scope = (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="scope"
        title={t("Organisation et projet", "Organization and project")}
      >
        <Building2 />
        <span>
          <b>{account?.merchant?.name ?? "Demo Merchant"}</b>{" "}
          <small>{account?.team?.name ?? sandbox}</small>
        </span>
        <ChevronsUpDown />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {account ? (
          <>
            {account.data.organizations
              .filter((o) => !o.archived)
              .flatMap((o) =>
                o.merchants.map((m) => (
                  <DropdownMenuItem
                    key={m.id}
                    disabled={m.id === account.merchant?.id}
                    onSelect={() => location.assign(workspaceLink(m.id))}
                  >
                    <Building2 />
                    <span className="merchantOption">
                      {o.name} · {m.name}
                    </span>
                  </DropdownMenuItem>
                )),
              )}
            <DropdownMenuItem
              onSelect={() =>
                location.assign(
                  workspaceLink(account.merchant?.id, "merchants"),
                )
              }
            >
              <Settings2 />
              {t("Gérer les marchands", "Manage merchants")}
            </DropdownMenuItem>
          </>
        ) : (
          <>
            <DropdownMenuItem onSelect={() => select("settings")}>
              <Box />
              Demo Merchant · {sandbox}
              <ArrowUpRight />
            </DropdownMenuItem>
            <DropdownMenuItem disabled>
              {t(
                "Un seul projet dans cette sandbox",
                "One project in this sandbox",
              )}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
  return (
    <div className="shell" data-compact={small}>
      <a
        className="skip"
        href="#workspace"
        onClick={(e) => {
          e.preventDefault();
          document.querySelector<HTMLElement>("#workspace")?.focus();
        }}
      >
        {t("Aller au contenu", "Skip to content")}
      </a>
      <aside className="rail">
        <div className="wordmark">
          <Brand />
          <IconButton
            label={t("Réduire la barre latérale", "Collapse sidebar")}
            onClick={() => {
              collapse(true);
              localStorage.setItem("payrako.nav", "compact");
            }}
          >
            <PanelLeftClose />
          </IconButton>
        </div>
        {links}
      </aside>
      {drawer && (
        <Drawer
          side="left"
          title={<Brand />}
          className="rail mobileRail"
          close={() => setDrawer(false)}
          closeLabel={t("Fermer", "Close")}
        >
          {scope}
          {links}
        </Drawer>
      )}
      <div className="canvas">
        <header className="bar">
          <IconButton
            label="Menu"
            className="onlyMobile"
            onClick={() => setDrawer(true)}
          >
            <Menu />
          </IconButton>
          {small && (
            <IconButton
              label={t("Développer la barre latérale", "Expand sidebar")}
              className="desktop"
              onClick={() => {
                collapse(false);
                localStorage.setItem("payrako.nav", "wide");
              }}
            >
              <PanelLeftOpen />
            </IconButton>
          )}
          <h1>{titleOf(page, t)}</h1>
          {live && (
            <span className="sr-only">{t("Argent réel", "Real money")}</span>
          )}
          <div className="barEnd">
            {scope}
            <EnvironmentMenu {...{ t, page, go }} />
            <Notifications t={t} go={go} />
            {profile}
          </div>
        </header>
        {palette && (
          <CommandPalette
            title={t("Recherche globale", "Global search")}
            placeholder={t(
              "Section ou identifiant de transaction",
              "Page or transaction ID",
            )}
            empty={t(
              "Aucun résultat. Essayez une autre section ou un identifiant.",
              "No results. Try another section or an ID.",
            )}
            closeLabel={t("Fermer", "Close")}
            close={() => search(false)}
            searchLabel={t("Chercher la transaction", "Find transaction")}
            lookup={(search) => go("payments", { search })}
            items={[
              ...commands,
              ...(permissions.canCreate && !(live && page === "transfers")
                ? [
                    {
                      name: t("Nouvelle opération", "New operation"),
                      icon: <FlaskConical />,
                      select: create,
                    },
                  ]
                : []),
              ...(["guide", "settings"] as const).map((p) => ({
                name: titleOf(p, t),
                select: () => go(p),
              })),
            ]}
          />
        )}
        <main tabIndex={-1} id="workspace" key={page}>
          {children}
        </main>
      </div>
    </div>
  );
}

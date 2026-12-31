import { Badge, Button, IconButton, Input, Select } from "@payrako/ui";
import { ArrowLeft, ArrowRight, Search, X } from "lucide-react";
import type { T } from "../../lib";
import { units, type Detail, type Currency } from "./model";

export function Status({ t, status }: { t: T; status: Detail["status"] }) {
  if (status === "matched")
    return <Badge tone="success">{t("Rapproché", "Reconciled")}</Badge>;
  if (status === "waiting")
    return <Badge tone="neutral">{t("En attente", "Pending")}</Badge>;
  return <Badge tone="warning">{t("À examiner", "Needs review")}</Badge>;
}
export function Unit({
  t,
  value,
  select,
}: {
  t: T;
  value: Currency;
  select: (currency: Currency) => void;
}) {
  return (
    <Select
      aria-label={t("Devise", "Currency")}
      value={value}
      onChange={(e) => select(e.target.value as Currency)}
    >
      {units.map((unit) => (
        <option key={unit}>{unit}</option>
      ))}
    </Select>
  );
}
export function Lookup({
  t,
  clearLabel,
  label,
  term,
  apply,
}: {
  t: T;
  label: string;
  clearLabel?: string;
  term?: string;
  apply: (value?: string) => void;
}) {
  return (
    <form
      className="bankLookup"
      key={term ?? ""}
      onSubmit={(e) => {
        e.preventDefault();
        apply(
          String(new FormData(e.currentTarget).get("reference")).trim() ||
            undefined,
        );
      }}
    >
      <Input
        aria-label={label}
        placeholder={label}
        name="reference"
        defaultValue={term}
        maxLength={128}
        autoComplete="off"
      />
      {term && (
        <IconButton
          type="button"
          label={clearLabel ?? t("Effacer la recherche", "Clear search")}
          variant="ghost"
          onClick={() => apply()}
        >
          <X />
        </IconButton>
      )}
      <IconButton
        type="submit"
        label={t("Rechercher", "Search")}
        variant="outline"
      >
        <Search />
      </IconButton>
    </form>
  );
}
export function Pages({
  t,
  page,
  more,
  go,
}: {
  t: T;
  page: number;
  more: boolean;
  go: (value: number) => void;
}) {
  if (!page && !more) return null;
  return (
    <div className="title bankPage">
      <Button
        variant="outline"
        size="sm"
        disabled={!page}
        onClick={() => go(page - 1)}
      >
        <ArrowLeft />
        {t("Précédent", "Previous")}
      </Button>
      <small>Page {page + 1}</small>
      <Button
        size="sm"
        variant="outline"
        disabled={!more}
        onClick={() => go(page + 1)}
      >
        {t("Suivant", "Next")}
        <ArrowRight />
      </Button>
    </div>
  );
}

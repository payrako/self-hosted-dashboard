import { useState } from "react";
import { Button } from "@payrako/ui";
import { Languages } from "lucide-react";
import type { T } from "../lib";

export function saveLanguage(english: boolean) {
  const language = english ? "en" : "fr";
  document.cookie = `lang=${language}; path=/; SameSite=Strict; max-age=31536000`;
  document.documentElement.lang = language;
}

export function useFormLanguage(initial: T) {
  const [english, setEnglish] = useState(initial("fr", "en") === "en");
  const t: T = (fr, en) => (english ? en : fr);
  return { t, setEnglish };
}

export function LanguageButton({
  t,
  onChange,
}: {
  t: T;
  onChange: (english: boolean) => void;
}) {
  const next = t("en", "fr");
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      lang={next}
      onClick={() => {
        saveLanguage(next === "en");
        onChange(next === "en");
      }}
    >
      <Languages />
      {t("English", "Français")}
    </Button>
  );
}

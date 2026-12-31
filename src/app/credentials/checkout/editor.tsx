import { useState, useRef, type ChangeEvent } from "react";
import {
  Card,
  Button,
  Input,
  Field,
  Select,
  Switch,
  PaymentLogo,
  paymentBrand,
  Alert,
  ShopMark,
} from "@payrako/ui";
import { Palette, Upload, WalletCards, Check } from "lucide-react";
import type { T } from "../../lib";
import { pixels, type Method, type Profile } from "./model";
const methods: Method[] = ["wave", "orange", "mtn", "moov", "djamo", "hosted"];
const colors = [
  "#96e465",
  "#16bea7",
  "#6558d3",
  "#192a40",
  "#ef8559",
  "#d56592",
];
export function Editor({
  t,
  profile: p,
  patch,
  uploading,
}: {
  t: T;
  profile: Profile;
  patch: (next: Partial<Profile>) => void;
  uploading: (value: boolean) => void;
}) {
  const [error, fail] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  async function logo(e: ChangeEvent<HTMLInputElement>) {
    const blob = e.target.files?.[0];
    if (!blob) return;
    e.target.value = "";
    uploading(true);
    fail(false);
    try {
      patch({ logo: await pixels(blob) });
    } catch {
      fail(true);
    } finally {
      uploading(false);
    }
  }
  return (
    <>
      <Card className="p-stack">
        <h2>
          <Palette />
          {t("Identité visuelle", "Brand identity")}
        </h2>
        <div className="row shopLogo">
          <ShopMark {...p} />
          <input
            name="logo"
            ref={file}
            type="file"
            hidden
            accept="image/png,image/jpeg,image/webp"
            onChange={logo}
          />
          <Button variant="outline" onClick={() => file.current?.click()}>
            <Upload />
            {t("Importer un logo", "Upload logo")}
          </Button>
          {p.logo && (
            <Button variant="ghost" onClick={() => patch({ logo: null })}>
              {t("Retirer", "Remove")}
            </Button>
          )}
        </div>
        <small>
          {t(
            "PNG, JPEG ou WebP · 2 Mo max. · recadrage carré",
            "PNG, JPEG or WebP · up to 2 MB · cropped to square",
          )}
        </small>
        {error && (
          <Alert>
            {t(
              "Choisissez une image carrée ou presque, au format PNG, JPEG ou WebP (2 Mo maximum).",
              "Choose a square or nearly square PNG, JPEG or WebP image up to 2 MB.",
            )}
          </Alert>
        )}
        <Field label={t("Nom affiché", "Display name")}>
          <Input
            name="displayName"
            value={p.name}
            maxLength={48}
            required
            onChange={(e) => patch({ name: e.target.value })}
          />
        </Field>
        <div
          className="shopColors"
          role="group"
          aria-label={t("Couleur principale", "Primary color")}
        >
          {colors.map((c) => (
            <button
              type="button"
              key={c}
              style={{ backgroundColor: c }}
              aria-label={c}
              aria-pressed={p.accent === c}
              onClick={() => patch({ accent: c })}
            >
              {p.accent === c && <Check />}
            </button>
          ))}
          <label>
            <input
              type="color"
              value={p.accent}
              onChange={(e) => patch({ accent: e.target.value })}
              aria-label={t("Couleur personnalisée", "Custom color")}
            />
            {p.accent.toUpperCase()}
          </label>
        </div>
        <div className="shopFields">
          <Field label={t("Thème", "Theme")}>
            <Select
              name="theme"
              value={p.theme}
              onChange={(e) =>
                patch({ theme: e.target.value as Profile["theme"] })
              }
            >
              <option value="light">{t("Clair", "Light")}</option>
              <option value="dark">{t("Sombre", "Dark")}</option>
            </Select>
          </Field>
          <Field label={t("Langue initiale", "Default language")}>
            <Select
              name="locale"
              value={p.locale}
              onChange={(e) =>
                patch({ locale: e.target.value as Profile["locale"] })
              }
            >
              <option value="fr">Français</option>
              <option value="en">English</option>
            </Select>
          </Field>
        </div>
      </Card>
      <Card className="p-stack">
        <h2>
          <WalletCards />
          {t("Moyens de paiement", "Payment methods")}
        </h2>
        <div className="shopMethods">
          {methods.map((id) => {
            const enabled = p.methods.includes(id);
            return (
              <div key={id}>
                {id === "hosted" ? <WalletCards /> : <PaymentLogo name={id} />}
                <Switch
                  label={
                    id === "hosted"
                      ? t("Lien EUR / USD", "EUR / USD link")
                      : paymentBrand(id)!.label
                  }
                  checked={enabled}
                  disabled={enabled && p.methods.length === 1}
                  onCheckedChange={(v) =>
                    patch({
                      methods: v
                        ? [...p.methods, id]
                        : p.methods.filter((m) => m !== id),
                    })
                  }
                />
              </div>
            );
          })}
        </div>
        <p>
          {t(
            "Jèko traite les paiements directs en XOF. Pour les liens en EUR et USD, la règle de routage publiée s’applique à Stripe et Adyen.",
            "Jèko handles direct payments in XOF. EUR and USD links follow your published routing rule for Stripe and Adyen.",
          )}
        </p>
        <Field
          label={t("Durée de validité en minutes", "Link lifetime in minutes")}
        >
          <Input
            name="minutes"
            type="number"
            min={5}
            max={30}
            required
            value={p.minutes || ""}
            onChange={(e) => patch({ minutes: Number(e.target.value) })}
          />
        </Field>
      </Card>
    </>
  );
}

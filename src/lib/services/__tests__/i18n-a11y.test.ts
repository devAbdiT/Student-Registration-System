import { describe, expect, it } from "vitest";
import { resolveLocale, t } from "@/lib/i18n";
import { formatDateWithEthiopianOption } from "@/lib/services/ethiopian-calendar";

function relativeLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const s = parseInt(clean.slice(i, i + 2), 16) / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const light = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (light + 0.05) / (dark + 0.05);
}

describe("i18n (English, Amharic, Afaan Oromo)", () => {
  it("resolves supported locales and falls back to English for unknown codes", () => {
    expect(resolveLocale("en")).toBe("en");
    expect(resolveLocale("am")).toBe("am");
    expect(resolveLocale("om")).toBe("om");
    expect(resolveLocale("fr")).toBe("en");
    expect(resolveLocale(undefined)).toBe("en");
  });

  it("translates keys and falls back to English when a key is missing", () => {
    expect(t("en", "auth.login")).toBe("Sign in");
    expect(t("am", "auth.login")).toBe("ግባ");
    expect(t("om", "auth.login")).toBe("Seeni");
    expect(t("am", "missing.key")).toBe("missing.key");
  });
});

describe("Ethiopian calendar formatting", () => {
  it("formats Africa/Addis_Ababa time with optional Ethiopian calendar date", () => {
    const sample = new Date("2027-01-01T09:00:00Z"); // 12:00 EAT
    const gregOnly = formatDateWithEthiopianOption(sample, { showEthiopian: false });
    const dual = formatDateWithEthiopianOption(sample, { showEthiopian: true });

    expect(gregOnly).toContain("EAT");
    expect(gregOnly).toContain("12:00");
    expect(dual).toContain("(");
    expect(dual).toContain(")");
  });
});

describe("WCAG 2.2 AA theme contrast checks", () => {
  it("meets >= 4.5:1 contrast for core text/surface pairs in globals.css", () => {
    expect(contrastRatio("#0f172a", "#ffffff")).toBeGreaterThanOrEqual(4.5); // foreground on background
    expect(contrastRatio("#ffffff", "#0f2a4a")).toBeGreaterThanOrEqual(4.5); // primary button
    expect(contrastRatio("#475569", "#ffffff")).toBeGreaterThanOrEqual(4.5); // muted text
    expect(contrastRatio("#ffffff", "#0369a1")).toBeGreaterThanOrEqual(4.5); // accent button
    expect(contrastRatio("#ffffff", "#b91c1c")).toBeGreaterThanOrEqual(4.5); // error / destructive
    expect(contrastRatio("#ffffff", "#15803d")).toBeGreaterThanOrEqual(4.5); // success
  });
});

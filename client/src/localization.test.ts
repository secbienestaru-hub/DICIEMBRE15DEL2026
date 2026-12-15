import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as ts from "typescript";
import { describe, expect, it } from "vitest";
import { appLocales } from "../../shared/accessibility";
import { getLocalizedLanguageLabel, groupLanguagesByCountry, hasTranslation, languageOptions, translate } from "./localization";

describe("first-wave localization", () => {
  it("offers 50 languages and preserves the six original options", () => {
    expect(languageOptions.map((option) => option.value)).toEqual(appLocales);
    expect(languageOptions).toHaveLength(50);
    expect(languageOptions.slice(0, 6).map((option) => option.value)).toEqual([
      "es-419", "en-US", "en-GB", "fr-FR", "de-DE", "pt-BR"
    ]);
    expect(languageOptions.map((option) => option.flagRegion)).toHaveLength(50);
    expect(languageOptions.every((option) => /^[a-z]{2}$/.test(option.flagRegion))).toBe(true);
    expect(languageOptions.slice(0, 6).map((option) => option.flagRegion)).toEqual([
      "ar", "us", "gb", "fr", "de", "br"
    ]);
  });

  it("shows one flag per country while keeping all language choices", () => {
    const countries = groupLanguagesByCountry();
    const indianLanguages = countries.find((country) => country.flagRegion === "in")?.options ?? [];
    expect(countries).toHaveLength(new Set(languageOptions.map((option) => option.flagRegion)).size);
    expect(countries.reduce((count, country) => count + country.options.length, 0)).toBe(50);
    expect(indianLanguages.map((option) => option.value)).toEqual([
      "hi-IN", "pa-IN", "mr-IN", "te-IN", "ta-IN", "gu-IN", "kn-IN", "ml-IN"
    ]);
  });

  it("displays language names in the currently selected interface language", () => {
    const spanishNames = new Intl.DisplayNames(["es-419"], { type: "language" });
    const russian = languageOptions.find((option) => option.value === "ru-RU");
    const italian = languageOptions.find((option) => option.value === "it-IT");
    expect(russian).toBeDefined();
    expect(italian).toBeDefined();
    if (russian && italian) {
      expect(getLocalizedLanguageLabel(russian, spanishNames)).toBe("ruso (Rusia)");
      expect(getLocalizedLanguageLabel(italian, spanishNames)).toBe("italiano (Italia)");
    }
  });

  it("translates shared interface labels and preserves Spanish source text", () => {
    const accessibilityLabels = [
      ["es-419", "Accesibilidad"],
      ["en-US", "Accessibility"],
      ["en-GB", "Accessibility"],
      ["fr-FR", "Accessibilité"],
      ["de-DE", "Barrierefreiheit"],
      ["pt-BR", "Acessibilidade"]
    ] as const;
    for (const [locale, expected] of accessibilityLabels) {
      expect(translate(locale, "Accesibilidad")).toBe(expected);
    }
    expect(translate("fr-FR", "Idioma")).toBe("Langue");
    expect(translate("de-DE", "Idioma")).toBe("Sprache");
  });

  it("translates the reservation flow while preserving its Spanish default", () => {
    expect(translate("es-419", "Mis reservas")).toBe("Mis reservas");
    expect(translate("en-US", "Mis reservas")).toBe("My reservations");
    expect(translate("fr-FR", "Confirmar cupo")).toBe("Confirmer la place");
    expect(translate("de-DE", "Registrarse o ingresar")).toBe("Registrieren oder anmelden");
  });

  it("falls back to the source string when a translation is not yet available", () => {
    expect(translate("en-US", "A user-entered title")).toBe("A user-entered title");
    expect(translate("zh-CN", "A user-entered title")).toBe("A user-entered title");
  });

  it("translates the sign-in and language controls for every added locale", () => {
    const coreLabels = [
      "ACCESO INSTITUCIONAL",
      "Te damos la bienvenida",
      "Ingresá con tu cuenta de Google para consultar el menú y gestionar tus reservas.",
      "Las cuentas nuevas requieren validación manual de personal autorizado antes de poder ingresar.",
      "Continuar con Google",
      "Acceso administrativo",
      "Entrar como invitado",
      "Acceso protegido · tus datos se gestionan de forma segura",
      "Idioma",
      "Buscar idioma",
      "MENÚ PRINCIPAL",
      "Más secciones",
      "Cerrar sesión",
      "No se encontraron idiomas.",
      "El soporte para este idioma está en preparación; los textos sin traducir se mostrarán en español."
    ];
    for (const locale of appLocales.slice(6)) {
      for (const source of coreLabels) expect(hasTranslation(locale, source)).toBe(true);
    }
  });

  it("explains the Spanish fallback in the selected new language", () => {
    const notice = "El soporte para este idioma está en preparación; los textos sin traducir se mostrarán en español.";
    expect(translate("en-US", notice)).not.toBe(notice);
    expect(translate("zh-CN", notice)).toContain("西班牙语");
  });

  it("has explicit translations for every static UI key in the six initial locales", () => {
    const sourceDirectory = dirname(fileURLToPath(import.meta.url));
    const files = readdirSync(sourceDirectory)
      .filter((file) => file.endsWith(".tsx") && file !== "localization.tsx")
      .map((file) => join(sourceDirectory, file));
    const sources = new Set<string>();

    for (const file of files) {
      const sourceFile = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      const visit = (node: ts.Node) => {
        if (ts.isCallExpression(node)
          && ts.isIdentifier(node.expression)
          && node.expression.text === "t"
          && node.arguments.length > 0) {
          const argument = node.arguments[0];
          if (ts.isStringLiteral(argument) || ts.isNoSubstitutionTemplateLiteral(argument)) {
            sources.add(argument.text);
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(sourceFile);
    }

    const initialLocales = appLocales.slice(0, 6);
    const missing = initialLocales.flatMap((locale) =>
      [...sources].filter((source) => !hasTranslation(locale, source)).map((source) => `${locale}: ${source}`)
    );
    expect(missing).toEqual([]);
  });
});

import { z } from "zod";

export const appLocales = [
  "es-419", "en-US", "en-GB", "fr-FR", "de-DE", "pt-BR",
  "es-ES", "it-IT", "nl-NL", "ru-RU", "zh-CN", "zh-TW", "ja-JP", "ko-KR",
  "hi-IN", "ar-SA", "bn-BD", "ur-PK", "pa-IN", "mr-IN", "te-IN", "ta-IN",
  "gu-IN", "kn-IN", "ml-IN", "id-ID", "ms-MY", "vi-VN", "th-TH", "fil-PH",
  "sw-TZ", "tr-TR", "pl-PL", "uk-UA", "ro-RO", "el-GR", "he-IL", "fa-IR",
  "cs-CZ", "hu-HU", "da-DK", "sv-SE", "nb-NO", "fi-FI", "hr-HR", "sr-RS",
  "bg-BG", "sk-SK", "sl-SI", "et-EE"
] as const;
export type AppLocale = (typeof appLocales)[number];

export const fontFamilyValues = [
  "arial", "calibri", "aptos", "georgia", "times-new-roman", "verdana", "tahoma", "trebuchet"
] as const;
export type FontFamily = (typeof fontFamilyValues)[number];

export const accessibilityPreferencesSchema = z.object({
  textSize: z.enum(["normal", "large", "veryLarge"]),
  fontScale: z.number().min(0.8).max(1.5).default(1),
  fontFamily: z.enum(fontFamilyValues).default("arial"),
  language: z.enum(appLocales).default("es-419"),
  highContrast: z.boolean(),
  simplifiedInterface: z.boolean(),
  reduceMotion: z.boolean(),
  colorDifferentiation: z.boolean(),
  keyboardOptimized: z.boolean(),
  readingAssistance: z.boolean(),
  largerControls: z.boolean()
}).strict();

export type AccessibilityPreferences = z.infer<typeof accessibilityPreferencesSchema>;

export const defaultAccessibilityPreferences: AccessibilityPreferences = {
  textSize: "normal",
  fontScale: 1,
  fontFamily: "arial",
  language: "es-419",
  highContrast: false,
  simplifiedInterface: false,
  reduceMotion: false,
  colorDifferentiation: false,
  keyboardOptimized: false,
  readingAssistance: false,
  largerControls: false
};

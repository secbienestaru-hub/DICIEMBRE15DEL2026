import { describe, expect, it } from "vitest";
import { accessibilityPreferencesSchema, defaultAccessibilityPreferences } from "./accessibility";

describe("accessibility preferences", () => {
  it("defines independent, opt-in preferences with readable text as the default", () => {
    expect(accessibilityPreferencesSchema.parse(defaultAccessibilityPreferences)).toEqual({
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
    });
  });

  it("rejects unsupported settings and values", () => {
    expect(accessibilityPreferencesSchema.safeParse({
      ...defaultAccessibilityPreferences,
      textSize: "huge"
    }).success).toBe(false);
    expect(accessibilityPreferencesSchema.safeParse({
      ...defaultAccessibilityPreferences,
      highContrast: "yes"
    }).success).toBe(false);
    expect(accessibilityPreferencesSchema.safeParse({
      ...defaultAccessibilityPreferences,
      language: "xx-XX"
    }).success).toBe(false);
    expect(accessibilityPreferencesSchema.safeParse({
      ...defaultAccessibilityPreferences,
      language: "zh-CN"
    }).success).toBe(true);
  });

  it("fills new appearance preferences when reading an older saved profile", () => {
    const legacyPreferences = {
      textSize: defaultAccessibilityPreferences.textSize,
      highContrast: defaultAccessibilityPreferences.highContrast,
      simplifiedInterface: defaultAccessibilityPreferences.simplifiedInterface,
      reduceMotion: defaultAccessibilityPreferences.reduceMotion,
      colorDifferentiation: defaultAccessibilityPreferences.colorDifferentiation,
      keyboardOptimized: defaultAccessibilityPreferences.keyboardOptimized,
      readingAssistance: defaultAccessibilityPreferences.readingAssistance,
      largerControls: defaultAccessibilityPreferences.largerControls
    };
    expect(accessibilityPreferencesSchema.parse(legacyPreferences)).toEqual(defaultAccessibilityPreferences);
  });

  it("accepts the font-scale limits and rejects values outside them", () => {
    expect(accessibilityPreferencesSchema.safeParse({
      ...defaultAccessibilityPreferences,
      fontScale: 0.8
    }).success).toBe(true);
    expect(accessibilityPreferencesSchema.safeParse({
      ...defaultAccessibilityPreferences,
      fontScale: 1.5
    }).success).toBe(true);
    expect(accessibilityPreferencesSchema.safeParse({
      ...defaultAccessibilityPreferences,
      fontScale: 0.79
    }).success).toBe(false);
    expect(accessibilityPreferencesSchema.safeParse({
      ...defaultAccessibilityPreferences,
      fontScale: 1.51
    }).success).toBe(false);
  });
});

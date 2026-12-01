import { describe, expect, it } from "vitest";
import {
  DEFAULT_VISUAL_CONFIG,
  getPublishedVisualConfig,
  validateAndSanitizeVisualConfig,
} from "../src/admin-review/visual-config.helper.js";

describe("Sakhi Visual Studio configuration helper", () => {
  it("sanitizes valid visual config and rejects unsafe asset URLs", () => {
    const valid = validateAndSanitizeVisualConfig({
      branding: {
        appName: "  Sakhi Staging  ",
        tagline: "Safer Together",
        logoUrl: "https://cdn.example.com/logo.webp",
      },
      theme: {
        defaultMode: "dark",
        primaryColor: "#5d196a",
        accentRoseColor: "not-a-color",
      },
    });
    expect(valid.branding.appName).toBe("Sakhi Staging");
    expect(valid.theme.defaultMode).toBe("dark");
    expect(valid.theme.primaryColor).toBe("#5D196A");
    expect(valid.theme.accentRoseColor).toBe(DEFAULT_VISUAL_CONFIG.theme.accentRoseColor);

    expect(() =>
      validateAndSanitizeVisualConfig({
        branding: { logoUrl: "javascript:alert(1)" },
      }),
    ).toThrow(/Visual asset URL/);
  });

  it("returns only published defaults when database is unavailable", async () => {
    const result = await getPublishedVisualConfig({} as never);
    expect(result.schemaVersion).toBe(1);
    expect(result.publishedVersion).toBe(1);
    expect(result.config.branding.appName).toBe("Sakhi");
    expect((result as Record<string, unknown>).draft).toBeUndefined();
  });
});

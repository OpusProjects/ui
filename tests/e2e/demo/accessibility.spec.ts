import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES: [string, string][] = [
  ["/", "Overview"],
  ["/jobs", "Jobs"],
  ["/projects", "Projects"],
  ["/credentials", "Credentials"],
  ["/metrics", "Metrics"],
  ["/config", "Configuration"],
  ["/components", "Components"],
];

// Every page can be used without seeing it, by keyboard and by voice, as far as
// a program can tell: WCAG 2.2 AA and the good practices that axe knows. In both
// themes, since each has its own colours, and also as narrow as a phone.
const RULES = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22aa",
  "best-practice",
];

const SCREENS = [
  { name: "light", theme: "light", width: 1280 },
  { name: "dark", theme: "dark", width: 1280 },
  { name: "on a phone", theme: "light", width: 390 },
] as const;

for (const { name, theme, width } of SCREENS) {
  for (const [path, heading] of PAGES) {
    test(`${path} is accessible, ${name}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await expect(page.locator("h1").first()).toContainText(heading);
      // Not while a part is still asking for what it shows
      await expect(page.locator("main [aria-busy=true]")).toHaveCount(0);
      const { violations } = await new AxeBuilder({ page })
        .withTags(RULES)
        .analyze();
      expect(
        violations.map(
          (v) =>
            `${v.id}: ${v.nodes.map((n) => `${n.target} ${n.any[0]?.message ?? ""}`).join(" | ")}`,
        ),
      ).toEqual([]);
    });
  }
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`the menu of a column is accessible, open, ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/components");
    const wrong = async () =>
      (await new AxeBuilder({ page }).withTags(RULES).analyze()).violations.map(
        (v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`,
      );
    await page.getByRole("button", { name: "Volume", exact: true }).click();
    await page.getByLabel("Volume contains").fill("volume-00");
    expect(await wrong()).toEqual([]);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Kind", exact: true }).click();
    await page.getByRole("checkbox", { name: "Tape" }).check();
    expect(await wrong()).toEqual([]);
  });
}

test("the dialog and the search are accessible, open", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/components");
  const wrong = async () =>
    (await new AxeBuilder({ page }).withTags(RULES).analyze()).violations.map(
      (v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`,
    );
  await page.getByRole("button", { name: "Open a dialog" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await wrong()).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Type / to search" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await wrong()).toEqual([]);
});

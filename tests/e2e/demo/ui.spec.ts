import { expect, test, type Locator, type Page } from "@playwright/test";

// @opusprojects/ui: the look, on the demo's Components page and in the frame
// every page shares.

const panel = (page: Page, title: string) =>
  page.locator("section").filter({
    has: page.getByRole("heading", { name: title, exact: true }),
  });

test.beforeEach(async ({ page }) => {
  await page.goto("/components");
});

test("the stylesheets and the fonts of the packages are applied", async ({
  page,
}) => {
  const body = await page.evaluate(async () => {
    const style = getComputedStyle(document.body);
    await document.fonts.ready;
    return {
      accent: style.getPropertyValue("--uu-accent").trim(),
      font: style.fontFamily,
      loaded: document.fonts.check('15px "IBM Plex Sans"'),
    };
  });
  expect(body.accent).toBe("#00838f");
  expect(body.font).toContain("IBM Plex Sans");
  expect(body.loaded).toBe(true);
  // A class of a CSS module, not only the theme's variables.
  await expect(page.getByRole("button", { name: "Open a dialog" })).toHaveCSS(
    "border-radius",
    "6px",
  );
});

test("the theme chosen applies at once and is remembered", async ({ page }) => {
  await page.getByRole("button", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Same as the system" }).click();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme");
});

test("a dialog takes the focus and Escape gives it back", async ({ page }) => {
  const opener = page.getByRole("button", { name: "Open a dialog" });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "A dialog" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test("the page behind a dialog gets darker, in both themes", async ({
  page,
}) => {
  const veil = async (colour: string) => {
    await page.getByRole("button", { name: "Open a dialog" }).click();
    const dialog = page.getByRole("dialog", { name: "A dialog" });
    await expect(dialog.locator("..")).toHaveCSS("background-color", colour);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  };
  await page.emulateMedia({ colorScheme: "light" });
  await veil("rgba(27, 37, 51, 0.35)");
  // Dark because the system is, then because it was chosen here.
  await page.emulateMedia({ colorScheme: "dark" });
  await veil("rgba(0, 0, 0, 0.55)");
  await page.emulateMedia({ colorScheme: "light" });
  await page.getByRole("button", { name: "Dark" }).click();
  await veil("rgba(0, 0, 0, 0.55)");
});

test("a question is answered by its action, not by Enter", async ({ page }) => {
  const asking = panel(page, "Asking first");
  const answer = page.getByTestId("answer");
  await asking.getByRole("button", { name: "Remove" }).click();
  await page.keyboard.press("Enter");
  await expect(answer).toHaveText("Kept");
  await asking.getByRole("button", { name: "Remove" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Remove", exact: true })
    .click();
  await expect(answer).toHaveText("Removed");
});

test("a long table pages, and the page is in the address", async ({ page }) => {
  const volumes = panel(page, "Volumes");
  const pager = volumes.getByRole("navigation", { name: "volumes pages" });
  await pager.getByRole("combobox").selectOption("20");
  await expect(volumes.locator("tbody tr")).toHaveCount(20);
  await expect(pager).toContainText("1–20 of 1,023");
  await pager.getByRole("button", { name: "Next volumes" }).click();
  await expect(volumes.locator("tbody tr").first()).toContainText(
    "volume-0021",
  );
  await expect(page).toHaveURL(/volumes-page=2/);
  await page.reload();
  await expect(volumes.locator("tbody tr").first()).toContainText(
    "volume-0021",
  );
});

test("a list of chips folds what does not fit", async ({ page }) => {
  const words = panel(page, "Words");
  await expect(words.getByText("backup")).toHaveCount(0);
  await words.getByRole("button", { name: "+2 more" }).click();
  await expect(words.getByText("backup")).toBeVisible();
  await words.getByRole("button", { name: "+1 more" }).click();
  await expect(words.getByText("two.example.net")).toBeVisible();
});

test("the button of a folded list stands on the line of its value", async ({
  page,
}) => {
  await page.evaluate(() => document.fonts.ready);
  const words = panel(page, "Words");
  // Where the text of an element stands: an empty box with no height, put
  // after the text, sits on its baseline.
  const baseline = (of: Locator) =>
    of.evaluate((element) => {
      const probe = document.createElement("span");
      probe.style.display = "inline-block";
      element.append(probe);
      const { bottom } = probe.getBoundingClientRect();
      probe.remove();
      return bottom;
    });
  // A value in the page's own type, which is larger than the button's.
  const value = await baseline(words.getByText("Reception"));
  const more = await baseline(words.getByRole("button", { name: "+3 more" }));
  expect(Math.abs(more - value)).toBeLessThan(0.5);
});

test("a field copies its value and says so", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const address = panel(page, "Address");
  await address.getByRole("button", { name: "Copy the address" }).click();
  await expect(address.getByRole("status")).toHaveText("Copied");
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe("https://warehouse.example.net/api/events");
  // Only for a moment: the button is then ready for the next copy.
  await expect(
    address.getByRole("button", { name: "Copy the address" }),
  ).toBeVisible();
  await expect(address.getByRole("status")).toBeEmpty();
});

test("the copy button names an abbreviation as it is written", async ({
  page,
}) => {
  await expect(panel(page, "URL").getByRole("button")).toHaveAccessibleName(
    "Copy the URL",
  );
  await expect(panel(page, "Address").getByRole("button")).toHaveAccessibleName(
    "Copy the address",
  );
});

test("a switch shows one view or the other", async ({ page }) => {
  const machines = panel(page, "Machines");
  await expect(
    machines.getByRole("list", { name: "Machines by site" }),
  ).toContainText("North");
  await machines.getByRole("button", { name: "Names" }).click();
  await expect(machines.getByLabel("Sites")).toHaveText("North\nSouth");
});

test("a regular switch is as tall as the search beside it", async ({
  page,
}) => {
  const requests = panel(page, "Requests");
  const choice = requests.getByRole("group", { name: "Which requests" });
  const running = choice.getByRole("button", { name: "Running", exact: true });
  await expect(running.locator("svg")).toBeVisible();
  await running.click();
  await expect(running).toHaveAttribute("aria-pressed", "true");
  const height = async (of: Locator) => (await of.boundingBox())?.height ?? 0;
  const search = requests.getByRole("searchbox");
  const difference = async () =>
    Math.abs((await height(choice)) - (await height(search)));
  expect(await difference()).toBeLessThan(1);
  expect(await height(choice)).toBeLessThan(40);
  // A finger needs more room than a pointer.
  await page.setViewportSize({ width: 390, height: 800 });
  await expect.poll(() => height(choice)).toBeGreaterThanOrEqual(44);
  expect(await height(search)).toBeGreaterThanOrEqual(44);
  expect(await difference()).toBeLessThan(1);
});

test("a chart, a tree and a failure say what they show", async ({ page }) => {
  await expect(panel(page, "Temperature").locator("svg").first()).toBeVisible();
  await expect(panel(page, "Tree")).toContainText("warehouse");
  await expect(page.getByRole("alert")).toContainText("Something broke");
});

test("a long product name takes one line of the menu", async ({ page }) => {
  await page.evaluate(() => document.fonts.ready);
  const box = async (of: Locator) => {
    const found = await of.boundingBox();
    if (!found) throw new Error("not on the page");
    return found;
  };
  const name = page
    .getByRole("complementary")
    .getByText("Demo", { exact: true });
  const line = (await box(name)).height;
  // The demo's own name is short: one about as wide as the menu has room for.
  const found = await name.elementHandle();
  await found?.evaluate((shown) => {
    shown.textContent = "Warehouse Planning";
  });
  const long = await box(
    page.getByRole("complementary").getByText("Warehouse Planning"),
  );
  expect(long.width).toBeGreaterThan(187);
  expect(long.height).toBe(line);
  // The search box and the theme switch share the edges it stays within.
  const search = await box(page.locator("aside button[aria-keyshortcuts]"));
  const theme = await box(page.getByRole("group", { name: "Theme" }));
  expect(search.x).toBeCloseTo(theme.x, 0);
  expect(search.width).toBeCloseTo(theme.width, 0);
  expect(long.width).toBeLessThanOrEqual(theme.width);
});

test("the search box of the menu says the key that opens it", async ({
  page,
}) => {
  const box = page.locator("aside button[aria-keyshortcuts]");
  await expect(box).toHaveText("Type / to search");
  await page.keyboard.press("/");
  await expect(page.getByRole("dialog").locator("input")).toBeFocused();
});

test("a switch says how many each option holds, but not zero", async ({
  page,
}) => {
  const choice = page.getByRole("group", { name: "Which requests" });
  const counts = choice.locator("[data-count]");
  await expect(counts).toHaveText(["3", "200+"]);
  await expect(
    choice.getByRole("button", { name: "Waiting 3" }),
  ).toHaveAttribute("aria-pressed", "true");
  // The narrowest phones: the icons make room, and nothing sticks out.
  await page.setViewportSize({ width: 320, height: 800 });
  await expect(counts.first()).toBeVisible();
  await expect(choice.locator("svg").first()).toBeHidden();
  const inside = await choice.evaluate(
    (group) => group.scrollWidth <= group.clientWidth,
  );
  expect(inside).toBe(true);
});

test("nothing is wider than a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(
    panel(page, "Volumes").locator("tbody tr").first(),
  ).toBeVisible();
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test("a header opens a menu that orders the rows both ways", async ({
  page,
}) => {
  const volumes = panel(page, "Volumes");
  const header = volumes.getByRole("columnheader", { name: "Volume" });
  const button = header.getByRole("button", { name: "Volume" });
  const menu = page.getByRole("dialog", { name: "Order and filter: Volume" });
  const first = volumes.locator("tbody tr").first();
  // From any page, back to the first one.
  await volumes.getByRole("button", { name: "Next volumes" }).click();
  await button.click();
  await menu.getByRole("button", { name: "Z to A" }).click();
  await expect(menu).toBeHidden();
  await expect(header).toHaveAttribute("aria-sort", "descending");
  await expect(first).toContainText("volume-1023");
  await expect(page).not.toHaveURL(/volumes-page/);
  // The order in use is pressed, and has the focus.
  await button.click();
  const last = menu.getByRole("button", { name: "Z to A" });
  await expect(last).toHaveAttribute("aria-pressed", "true");
  await expect(last).toBeFocused();
  await menu.getByRole("button", { name: "A to Z" }).click();
  await expect(header).toHaveAttribute("aria-sort", "ascending");
  await expect(first).toContainText("volume-0001");
  // A number and a time have words of their own, and no filter unless asked.
  const used = volumes.getByRole("columnheader", { name: "Used" });
  await used.getByRole("button").click();
  const orders = page.getByRole("dialog", { name: "Order: Used" });
  await expect(orders.getByRole("button")).toHaveText([
    "Lowest first",
    "Highest first",
  ]);
  await orders.getByRole("button", { name: "Lowest first" }).click();
  await expect(header).not.toHaveAttribute("aria-sort");
  await expect(first).toContainText("volume-0001");
  await volumes.getByRole("button", { name: "Added" }).click();
  await page.getByRole("button", { name: "Newest first" }).click();
  await expect(first).toContainText("2026-10-27");
});

test("a column is narrowed to a text, and another to the values ticked", async ({
  page,
}) => {
  const volumes = panel(page, "Volumes");
  const rows = volumes.locator("tbody tr");
  const open = (name: string) =>
    volumes.getByRole("columnheader", { name }).getByRole("button").click();

  await open("Volume");
  const text = page.getByLabel("Volume contains");
  await text.fill("VOLUME-000");
  await expect(rows).toHaveCount(9);
  await expect(volumes.getByRole("status")).toHaveText("Showing 9 of 1,023");
  // Enter closes the menu, and leaves it closed.
  await text.press("Enter");
  await expect(text).toBeHidden();
  await expect(
    volumes.getByRole("button", { name: "Volume Filtered" }),
  ).toBeFocused();

  // Each value with the rows it would show, given the other filter; those
  // with nothing there have a name too.
  await open("Kind");
  const menu = page.getByRole("dialog", { name: "Order and filter: Kind" });
  await expect(menu.locator("label")).toHaveText([
    "Cloud2",
    "Disk3",
    "None2",
    "Tape2",
  ]);
  const before = await menu.boundingBox();
  await menu.getByRole("checkbox", { name: "Disk" }).check();
  await expect(rows).toHaveCount(3);
  await menu.getByRole("checkbox", { name: "None" }).check();
  await expect(rows).toHaveCount(5);
  // It stays open, and doesn't move, to tick more.
  expect((await menu.boundingBox())?.y).toBe(before?.y);
  await menu.getByRole("button", { name: "Clear this filter" }).click();
  await expect(rows).toHaveCount(9);

  // With nothing left, the headers stay: they are the way back.
  await open("Volume");
  await text.fill("nothing like this");
  await expect(rows).toHaveText("No row matches the filters.");
  await page.keyboard.press("Escape");
  await volumes.getByRole("button", { name: "Clear filters" }).click();
  await expect(volumes.getByRole("status")).toHaveCount(0);
  await expect(rows.first()).toContainText("volume-0001");
});

test("the menu of a header closes as any other, and stays in the window", async ({
  page,
}) => {
  const volumes = panel(page, "Volumes");
  const button = volumes.getByRole("button", { name: "Used" });
  const menu = page.getByRole("dialog", { name: "Order: Used" });
  // By the keyboard, and back to the header.
  await button.press("Enter");
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(button).toBeFocused();
  // The header again, and a click anywhere else.
  await button.click();
  await button.click();
  await expect(menu).toBeHidden();
  await button.click();
  await page.mouse.click(5, 5);
  await expect(menu).toBeHidden();
  // On a phone, the last column is at the edge.
  await page.setViewportSize({ width: 390, height: 700 });
  await button.click();
  const box = (await menu.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(box.y + box.height).toBeLessThanOrEqual(700);
});

test("the row under the pointer lights up, and only that one", async ({
  page,
}) => {
  const rows = panel(page, "Volumes").locator("tbody tr");
  await expect(rows.nth(1)).toBeVisible();
  // The colours of a row's cells, each one once.
  const colours = (row: Locator) =>
    row
      .locator("th, td")
      .evaluateAll((cells) => [
        ...new Set(cells.map((cell) => getComputedStyle(cell).backgroundColor)),
      ]);
  const [plain, ...others] = await colours(rows.nth(1));
  expect(others).toEqual([]);
  expect(await colours(rows.nth(0))).toEqual([plain]);
  await rows.nth(0).hover();
  await expect.poll(() => colours(rows.nth(0))).not.toContain(plain);
  // One colour, all the way across.
  expect(await colours(rows.nth(0))).toHaveLength(1);
  expect(await colours(rows.nth(1))).toEqual([plain]);
  // As long as the lines between the rows, and past the text at both ends.
  const { row, line, first } = await rows.nth(0).evaluate((tr) => {
    const x = (el: Element) => {
      const { left, right } = el.getBoundingClientRect();
      return [Math.round(left), Math.round(right)];
    };
    const cell = tr.firstElementChild!;
    return {
      row: x(tr),
      line: x(tr.closest("table")!),
      first: Math.round(
        cell.firstElementChild!.getBoundingClientRect().left -
          cell.getBoundingClientRect().left,
      ),
    };
  });
  expect(row).toEqual(line);
  expect(first).toBe(10);
  // The page is no wider for it.
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
  // The next row takes it over.
  await rows.nth(1).hover();
  await expect.poll(() => colours(rows.nth(1))).not.toContain(plain);
  expect(await colours(rows.nth(0))).toEqual([plain]);
});

test("a table opens with the rows that suit the height of the window", async ({
  page,
}) => {
  const volumes = panel(page, "Volumes");
  const rows = volumes.locator("tbody tr");
  await expect(rows.first()).toBeVisible();
  const { top, height } = await rows.first().evaluate((row) => {
    const box = row.getBoundingClientRect();
    return { top: box.top + window.scrollY, height: box.height };
  });
  // Under the last row, the pager and the margins of the page: 92px.
  const open = async (fitting: number) => {
    await page.setViewportSize({
      width: 1280,
      height: Math.ceil(top + 92 + (fitting + 0.5) * height),
    });
    await page.reload();
  };
  // Two rows of free space are no reason for ten more.
  await open(12);
  await expect(rows).toHaveCount(10);
  // Four are: twenty, and a little scrolling.
  await open(14);
  await expect(rows).toHaveCount(20);
  // Further up only what fits: not fifty where thirty do.
  await open(30);
  await expect(rows).toHaveCount(20);
  await open(52);
  await expect(rows).toHaveCount(50);
  // What the reader chooses is kept, whatever the window.
  await volumes.getByRole("combobox").selectOption("10");
  await page.reload();
  await expect(rows).toHaveCount(10);
});

test("the search button of the menu is found by the text it shows", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Type / to search" }),
  ).toHaveText("Type / to search");
});

test("in a dialog, Escape and a click outside close the open menu first", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Open a dialog" }).click();
  const dialog = page.getByRole("dialog", { name: "A dialog" });
  const menu = page.getByRole("dialog", { name: "Order and filter: Kind" });
  const header = dialog.getByRole("button", { name: "Kind" });
  await header.click();
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(dialog).toBeVisible();
  // Also with the focus on neither of its controls.
  await header.click();
  await menu.locator("hr").click();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(dialog).toBeVisible();
  await header.click();
  await page.mouse.click(5, 5);
  await expect(menu).toBeHidden();
  await expect(dialog).toBeVisible();
  // With no menu open, they close the dialog.
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("the hint of a header never shows over its menu", async ({ page }) => {
  const volumes = panel(page, "Volumes");
  const button = volumes.getByRole("button", { name: "Volume", exact: true });
  await expect(button).toHaveAttribute("title", "Volume");
  await button.click();
  const menu = page.getByRole("dialog", { name: "Order and filter: Volume" });
  expect(await menu.evaluate((el) => el.closest("[title]"))).toBeNull();
});

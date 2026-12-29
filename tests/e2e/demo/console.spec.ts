import { expect, test, type Page } from "@playwright/test";

// @opusprojects/console: what an admin app is made of, on the demo's pages.
// The demo's own invented service answers; a test that needs it to fail
// answers in its place.

const PAGES: [string, string][] = [
  ["/", "Overview"],
  ["/jobs", "Jobs"],
  ["/jobs/certificates", "certificates"],
  ["/projects", "Projects"],
  ["/projects/scripts", "scripts"],
  ["/credentials", "Credentials"],
  ["/credentials/vault", "vault"],
  ["/metrics", "Metrics"],
  ["/config", "Configuration"],
  ["/components", "Components"],
];

// Every page opens on its own heading, with no error on the way.
for (const [path, heading] of PAGES)
  test(`${path} opens`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.goto(path);
    await expect(page.locator("h1").first()).toContainText(heading);
    await expect(page.locator("main")).not.toContainText("Could not");
    expect(errors).toEqual([]);
  });

const card = (page: Page, name: string) =>
  page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name, exact: true }) });

test("the overview names what needs a person, worst first", async ({
  page,
}) => {
  await page.goto("/");
  const issues = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Needs attention" }) })
    .getByRole("listitem");
  await expect(issues).toHaveText([
    "Job backup-report is failing",
    "Project templates cannot be pulled",
    "Job certificates is stale",
  ]);
  await issues.first().getByRole("link").click();
  await expect(page).toHaveURL(/\/jobs\/backup-report$/);
});

test("a short list of what needs attention links to the rest", async ({
  page,
}) => {
  const attention = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Needs attention" }) });
  const issues = attention.getByRole("listitem");
  const more = attention.getByRole("link", { name: /^See all/ });
  // The demo's own three are all listed: there is no rest to go to.
  await page.goto("/");
  await expect(issues).toHaveCount(3);
  await expect(more).toHaveCount(0);
  const title = attention.getByRole("heading");
  await expect(title).toContainText("Needs attention3");
  // The same service with five more late jobs, ahead of the failing one.
  await page.route("**/api/v1/jobs", async (route) => {
    const response = await route.fetch();
    const jobs = (await response.json()) as { id: string }[];
    const late = jobs.find((job) => job.id === "certificates");
    const others = [1, 2, 3, 4, 5].map((n) => ({
      ...late,
      id: `certificates-${n}`,
      title: `certificates-${n}`,
    }));
    await route.fulfill({ response, json: [...others, ...jobs] });
  });
  await page.reload();
  // Five of the seven jobs, the failing one among them, and the project.
  await expect(issues).toHaveCount(6);
  await expect(issues.first()).toHaveText("Job backup-report is failing");
  await expect(more).toHaveText("See all 7 jobs that need attention");
  // It starts where the title does, not where the issues' text does.
  const left = async (l: typeof more) => (await l.boundingBox())!.x;
  expect(await left(more)).toBeCloseTo(await left(title), 0);
  // The number after the title counts those left out too.
  await expect(title).toContainText("Needs attention8");
  await more.click();
  await expect(page).toHaveURL(/\/jobs$/);
  await expect(page.locator("h1")).toContainText("Jobs");
});

test("the menu marks the page it is on, and an unknown one leads home", async ({
  page,
}) => {
  await page.goto("/jobs/certificates");
  const menu = page.getByRole("complementary");
  await expect(menu.getByRole("link", { name: "Jobs" })).toBeVisible();
  // The name of the app only says where one is.
  await expect(menu.getByText("Demo", { exact: true })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Demo" })).toHaveCount(0);
  await page.goto("/nowhere");
  await expect(page).toHaveURL(/\/$/);
});

test("a restricted caller's menu leaves the admin pages out", async ({
  page,
}) => {
  await page.route("**/api/v1/auth", (route) =>
    route.fulfill({
      json: { me: { role: "restricted", method: "api_key", csrf_token: "x" } },
    }),
  );
  await page.goto("/jobs");
  await expect(page.getByRole("link", { name: "Configuration" })).toHaveCount(
    0,
  );
  await expect(page.getByRole("link", { name: "Metrics" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
});

for (const [device, width] of [
  ["computer", 1280],
  ["phone", 390],
] as const)
  test(`the menu keeps still while the version loads, on a ${device}`, async ({
    page,
  }) => {
    // A first visit: this browser remembers no version yet, and the answer
    // that carries it waits until it is let through.
    let answer = () => {};
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    await page.route("**/api/v1/", async (route) => {
      await held;
      await route.continue();
    });
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/jobs");
    const menu = page.getByRole("complementary");
    const places = async () => {
      // A font that arrives moves things a little, whatever the version does.
      await page.evaluate(() => document.fonts.ready);
      return {
        first: await menu.getByRole("link", { name: "Overview" }).boundingBox(),
        search: await menu.locator("button[aria-keyshortcuts]").boundingBox(),
      };
    };
    await expect(page.locator("article h2").first()).toBeVisible();
    await expect(menu.getByText("v1.2.3")).toHaveCount(0);
    const before = await places();
    expect(before.first).not.toBeNull();
    expect(before.search).not.toBeNull();
    answer();
    await expect(menu.getByText("v1.2.3")).toBeVisible();
    expect(await places()).toEqual(before);
  });

test("a reload shows the last version until the server says another", async ({
  page,
}) => {
  await page.goto("/jobs");
  const menu = page.getByRole("complementary");
  await expect(menu.getByText("v1.2.3")).toBeVisible();
  // The service was updated, and its answer waits until it is let through.
  let answer = () => {};
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route("**/api/v1/", async (route) => {
    await held;
    await route.fulfill({ json: { version: "1.3.0" } });
  });
  await page.reload();
  await expect(menu.getByText("v1.2.3")).toBeVisible();
  answer();
  await expect(menu.getByText("v1.3.0")).toBeVisible();
  await expect(menu.getByText("v1.2.3")).toHaveCount(0);
  // The new one is what is remembered: it shows with no answer at all.
  await page.route("**/api/v1/", () => {});
  await page.reload();
  await expect(menu.getByText("v1.3.0")).toBeVisible();
});

test("Sign out is in the menu before it is known who this is", async ({
  page,
}) => {
  // Who this is stays unanswered for the whole test.
  await page.route("**/api/v1/auth", () => {});
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
});

test("the search and the order narrow a list, and Show all undoes it", async ({
  page,
}) => {
  await page.goto("/jobs");
  const titles = page.locator("article h2");
  await expect(titles.first()).toHaveText("address-book");
  await page.getByRole("button", { name: "Order" }).click();
  await page.getByRole("menuitemradio", { name: "Z to A" }).click();
  await expect(titles.first()).toHaveText("new-machines");
  await page.getByRole("searchbox").fill("machine");
  await expect(titles).toHaveText(["new-machines", "backup-report"]);
  await page.getByRole("button", { name: "Show all" }).click();
  await expect(titles).toHaveCount(5);
  // The order is remembered, the search is not.
  await page.reload();
  await expect(titles.first()).toHaveText("new-machines");
});

test("a write carries the session's CSRF token", async ({ page }) => {
  await page.goto("/jobs");
  const sent = page.waitForRequest((r) => r.method() === "POST");
  await card(page, "disk-usage").getByRole("button", { name: "Run" }).click();
  expect((await sent).headers()["x-csrf-token"]).toBe("demo-csrf-token");
  await expect(card(page, "disk-usage").getByRole("status")).toHaveText("Done");
});

test("a write refused for an old token is sent once more", async ({ page }) => {
  let asked = 0;
  await page.route("**/api/v1/auth", async (route) => {
    asked += 1;
    const token = asked === 1 || asked === 2 ? "old" : "demo-csrf-token";
    await route.fulfill({
      json: { me: { role: "admin", method: "ldap", csrf_token: token } },
    });
  });
  await page.goto("/jobs");
  await card(page, "disk-usage").getByRole("button", { name: "Run" }).click();
  await expect(card(page, "disk-usage").getByRole("status")).toHaveText("Done");
  expect(asked).toBe(3);
});

test("running them all asks first and counts what failed", async ({ page }) => {
  await page.goto("/jobs");
  await page.getByRole("button", { name: "Run all" }).click();
  const dialog = page.getByRole("dialog", { name: "Run 5 jobs?" });
  await dialog.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByText("4 run, 1 failed")).toBeVisible();
});

test("a list that cannot be loaded says why", async ({ page }) => {
  await page.route("**/api/v1/jobs", (route) =>
    route.fulfill({ status: 500, json: { error: "The disk is full" } }),
  );
  await page.goto("/jobs");
  await expect(page.getByRole("alert")).toContainText("Could not load jobs");
  await expect(page.getByRole("alert")).toContainText("The disk is full");
});

test("a session that ended goes to the sign-in page and back", async ({
  page,
}) => {
  await page.route("**/api/v1/jobs", (route) =>
    route.fulfill({ status: 401, json: { error: "Sign in" } }),
  );
  await page.goto("/jobs");
  await page.waitForURL("**/api/v1/login?next=%2Fjobs");
});

test("a job shows its settings, its last change and its runs", async ({
  page,
}) => {
  await page.goto("/jobs/certificates");
  await expect(page.getByLabel("Settings as YAML")).toContainText("retries: 3");
  await page.getByRole("button", { name: "JSON" }).click();
  await expect(page.getByLabel("Settings as JSON")).toContainText(
    '"retries": 3',
  );
  await expect(page.getByLabel("Last change of the settings")).toContainText(
    "retries: 2",
  );
  const runs = page.locator("tbody tr");
  await expect(runs.nth(1)).toContainText("Manual by ana");
  await expect(runs.nth(1)).toContainText("1,023 hosts, 12 groups");
  await expect(runs.nth(7)).toContainText("Failed");
});

test("the runs of a job are ordered and filtered from their headers", async ({
  page,
}) => {
  await page.goto("/jobs/certificates");
  const table = page.locator("table");
  const rows = table.locator("tbody tr");
  const open = (name: string) =>
    table.getByRole("columnheader", { name }).getByRole("button").click();
  await expect(rows.nth(1)).toContainText("Manual by ana");
  // The kinds alone, without who asked.
  await open("Type");
  await expect(page.getByRole("checkbox", { name: "ana" })).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Manual" }).check();
  await expect(rows.filter({ hasNotText: "Manual" })).toHaveCount(0);
  await expect(rows.filter({ hasText: "Manual by ana" })).not.toHaveCount(0);
  await page.getByRole("button", { name: "Clear this filter" }).click();
  await open("Result");
  await page.getByRole("checkbox", { name: "Failed" }).check();
  await expect(rows.filter({ hasNotText: "Failed" })).toHaveCount(0);
  await page.getByRole("button", { name: "Clear this filter" }).click();
  await open("Took");
  await expect(
    page.getByRole("button", { name: "Highest first" }),
  ).toBeVisible();
});

test("a project never shows the token in its address", async ({ page }) => {
  for (const path of ["/projects", "/projects/scripts"]) {
    await page.goto(path);
    await expect(
      page.getByText("git.example.net/demo/scripts", { exact: true }),
    ).toBeVisible();
    expect(await page.content()).not.toContain("s3cret");
  }
});

test("a credential says where it is read from, and what is missing", async ({
  page,
}) => {
  await page.goto("/credentials");
  await expect(card(page, "reports")).toContainText("Missing");
  await expect(card(page, "reports")).toContainText("REPORTS_TOKEN is not set");
  await expect(card(page, "old-token")).toContainText("Unused");
  await page.goto("/credentials/directory");
  await expect(page.locator("main")).toContainText("the LDAP login");
});

test("the metrics page charts the traffic after three samples", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/metrics");
  await expect(page.locator("main")).toContainText("Collecting");
  // A line needs two points, and each point the growth since the last sample.
  for (let i = 0; i < 2; i++) {
    const scraped = page.waitForResponse(/\/metrics$/);
    await page.clock.runFor(10_000);
    await scraped;
  }
  await expect(
    page.getByLabel(/^Incoming requests \(per minute\), latest/),
  ).toBeVisible();
  await expect(page.locator("main")).toContainText("/api/v1/jobs/{id}/run");
});

test("a name in a table is underlined only when it is a link", async ({
  page,
}) => {
  await page.goto("/config");
  const link = page.getByRole("row").getByRole("link", { name: "vault" });
  await expect(link).toHaveCSS("text-decoration-line", "underline");
  await expect(link).toHaveCSS("font-weight", "400");
  await page.goto("/components");
  const plain = page.getByRole("row").getByText("volume-0001");
  await expect(plain).toHaveCSS("text-decoration-line", "none");
  await expect(plain).toHaveCSS("font-weight", "400");
});

test("the configuration says who may sign in", async ({ page }) => {
  await page.goto("/config");
  await expect(page.locator("main")).toContainText("LDAPS");
  await page.getByText("LDAP access rules (2)").click();
  await expect(page.getByRole("row", { name: /^operators/ })).toContainText(
    "Everything",
  );
  await expect(page.locator("main")).toContainText("https://vault.example.net");
});

test("Ctrl+K finds what is configured and opens it", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("Overview");
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog").getByRole("combobox").fill("git-t");
  await expect(page.getByRole("option")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/credentials\/git-token$/);
});

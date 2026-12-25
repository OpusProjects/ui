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

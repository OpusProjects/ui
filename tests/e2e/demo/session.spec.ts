import { expect, test, type Page } from "@playwright/test";

// The warning before the browser session ends, which every app started with
// startApp has. The demo's service answers, and each test decides what it
// says about the session; the page's clock moves only when told to.

interface Session {
  // What every answer says is left; null: it does not say.
  seconds: number | null;
  // Over: the next question about it is answered 401.
  over: boolean;
  // How the service answers a request to extend: the new time left, or a
  // status that is not a success.
  extend: { seconds: number } | { status: number };
  // The CSRF tokens of the requests to extend it, one for each.
  asked: (string | undefined)[];
  // How long the page took to open: the ten minutes may have started at any
  // moment of it.
  opening: number;
}

const HEADER = "x-session-expires-in";

// Opens the Jobs page with a session of ten minutes, and stops its clock.
async function open(page: Page, seconds: number | null = 600) {
  const session: Session = {
    seconds,
    over: false,
    extend: { seconds: 3600 },
    asked: [],
    opening: 0,
  };
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === "/api/v1/login") return route.continue();
    if (path === "/api/v1/session/extend") {
      session.asked.push(request.headers()["x-csrf-token"]);
      return "status" in session.extend
        ? route.fulfill({
            status: session.extend.status,
            json: { error: "Not now" },
          })
        : route.fulfill({
            status: 204,
            headers: { [HEADER]: String(session.extend.seconds) },
          });
    }
    if (session.over)
      return route.fulfill({ status: 401, json: { error: "Sign in" } });
    const response = await route.fetch();
    const headers = response.headers();
    delete headers[HEADER];
    if (session.seconds !== null) headers[HEADER] = String(session.seconds);
    await route.fulfill({ response, headers });
  });
  await page.clock.install();
  const start = await page.evaluate(() => Date.now());
  await page.goto("/jobs");
  await expect(page.locator("article h2").first()).toBeVisible();
  await expect(
    page.getByRole("complementary").getByText("v1.2.3"),
  ).toBeVisible();
  const stop = (await page.evaluate(() => Date.now())) + 1000;
  await page.clock.pauseAt(stop);
  session.opening = stop - start;
  // From here on only what a test does moves the end.
  session.seconds = null;
  return session;
}

const dialog = (page: Page) =>
  page.getByRole("dialog", { name: "Still there?" });
const count = (page: Page) => dialog(page).getByRole("timer");
const stay = (page: Page) =>
  dialog(page).getByRole("button", { name: "Stay signed in" });

// To the first second of the warning: as far as is surely before it at once,
// and from there a second at a time.
async function toTheWarning(page: Page, session: Session) {
  await page.clock.fastForward(539_000 - session.opening);
  await expect(dialog(page)).toHaveCount(0);
  for (let ms = 0; ms <= session.opening + 1000; ms += 1000) {
    await page.clock.runFor(1000);
    if ((await dialog(page).count()) > 0) break;
  }
  // The page is open: from now on the ten minutes start when they are given.
  session.opening = 0;
  await expect(count(page)).toHaveText("60");
}

test("a service that does not say when the session ends gets no warning", async ({
  page,
}) => {
  await open(page, null);
  await page.clock.fastForward(24 * 3600 * 1000);
  await page.clock.runFor(5000);
  await expect(dialog(page)).toHaveCount(0);
});

test("the last minute of a session is counted, by the clock", async ({
  page,
}) => {
  const session = await open(page);
  await toTheWarning(page, session);
  await expect(dialog(page)).toContainText(
    "You will be signed out in 60 seconds.",
  );
  await expect(stay(page)).toBeFocused();
  await page.clock.runFor(1000);
  await expect(count(page)).toHaveText("59");
  // A computer that slept for half a minute ran no timer meanwhile.
  await page.clock.fastForward(30_000);
  await expect(count(page)).toHaveText("29");
  await page.clock.fastForward(28_000);
  await expect(dialog(page)).toContainText(
    "You will be signed out in 1 second.",
  );
});

test("Stay signed in extends the session and closes the warning", async ({
  page,
}) => {
  const session = await open(page);
  await toTheWarning(page, session);
  await stay(page).click();
  await expect(dialog(page)).toHaveCount(0);
  expect(session.asked).toEqual(["demo-csrf-token"]);
  // The new end is an hour away: nothing at the old one.
  await page.clock.fastForward(120_000);
  await page.clock.runFor(2000);
  await expect(dialog(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/jobs$/);
});

test("closing the warning any other way stays signed in too", async ({
  page,
}) => {
  const session = await open(page);
  session.extend = { seconds: 600 };
  const ways = [
    () => page.keyboard.press("Escape"),
    () => dialog(page).getByRole("button", { name: "Close" }).click(),
    () => page.mouse.click(5, 5),
  ];
  for (const [i, close] of ways.entries()) {
    await toTheWarning(page, session);
    await close();
    await expect(dialog(page)).toHaveCount(0);
    expect(session.asked).toHaveLength(i + 1);
  }
});

test("a session that could not be extended says so, and can be tried again", async ({
  page,
}) => {
  const session = await open(page);
  await toTheWarning(page, session);
  session.extend = { status: 503 };
  await stay(page).click();
  await expect(dialog(page).getByRole("status")).toHaveText(
    "Could not keep you signed in. Try again.",
  );
  await expect(stay(page)).toBeFocused();
  session.extend = { seconds: 3600 };
  await page.keyboard.press("Enter");
  await expect(dialog(page)).toHaveCount(0);
  expect(session.asked).toHaveLength(2);
});

test("a session at its maximum says it can't last any longer", async ({
  page,
}) => {
  const session = await open(page);
  await toTheWarning(page, session);
  session.extend = { seconds: 40 };
  await stay(page).click();
  await expect(dialog(page).getByRole("status")).toHaveText(
    "This session can't last any longer. Sign in again to go on.",
  );
  await expect(count(page)).toHaveText("40");
  await expect(stay(page)).toHaveCount(0);
  await expect(
    dialog(page).getByRole("button", { name: "Sign out" }),
  ).toBeVisible();
  // Put away, it does not come back, and nothing more is asked for.
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await page.clock.runFor(10_000);
  await expect(dialog(page)).toHaveCount(0);
  expect(session.asked).toHaveLength(1);
});

test("a session that ended goes to the sign-in page, once the service says so", async ({
  page,
}) => {
  const session = await open(page);
  await toTheWarning(page, session);
  // First the service cannot be reached: the page stays, and asks again.
  let refused = 0;
  await page.route("**/api/v1/auth", async (route) => {
    refused += 1;
    if (refused === 1) return route.abort();
    return route.fallback();
  });
  session.over = true;
  const failed = page.waitForEvent("requestfailed");
  await page.clock.fastForward(60_000);
  await failed;
  await expect(dialog(page).getByRole("status")).toHaveText(
    "Checking whether you are still signed in…",
  );
  await expect(page).toHaveURL(/\/jobs$/);
  const signIn = page.waitForURL("**/api/v1/login?next=%2Fjobs");
  await expect
    .poll(async () => {
      if (!page.url().includes("login")) await page.clock.runFor(1000);
      return page.url();
    })
    .toContain("/api/v1/login");
  await signIn;
});

test("a session another tab extended closes the warning at the end", async ({
  page,
}) => {
  const session = await open(page);
  await toTheWarning(page, session);
  session.seconds = 1800;
  await page.clock.fastForward(60_000);
  await expect(dialog(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/jobs$/);
  expect(session.asked).toEqual([]);
});

test("Sign out in the warning ends the session as the menu does", async ({
  page,
}) => {
  const session = await open(page);
  await toTheWarning(page, session);
  const sent = page.waitForRequest("**/api/v1/logout");
  await dialog(page).getByRole("button", { name: "Sign out" }).click();
  expect((await sent).postData()).toBe("next=%2F");
});

test("the warning fits a phone, and stays still while it counts", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const session = await open(page);
  await toTheWarning(page, session);
  await page.evaluate(() => document.fonts.ready);
  const before = await dialog(page).boundingBox();
  expect(before?.width).toBeLessThanOrEqual(390 - 2 * 16);
  await page.clock.fastForward(49_000);
  await expect(count(page)).toHaveText("11");
  expect(await dialog(page).boundingBox()).toEqual(before);
});

test("the demo shows the warning when asked to", async ({ page }) => {
  await page.goto("/components");
  await page.getByRole("button", { name: "End it in a minute" }).click();
  await expect(count(page)).toHaveText(/^(60|5\d)$/);
  await stay(page).click();
  await expect(dialog(page)).toHaveCount(0);
  await page.reload();
  await expect(page.locator("h1")).toContainText("Components");
  await expect(dialog(page)).toHaveCount(0);
});

import { expect, test, type Page } from "@playwright/test";

/**
 * End-to-end coverage of the real user journey.
 *
 * Runs against a live server and a real database. Sessions created here are
 * tagged with the deployment's data mode, exactly like a real respondent.
 */

/**
 * Drives the quiz through the keyboard path (1–9 to answer, Enter to advance).
 * This is both far more reliable than chasing animated pointer targets and a
 * genuine check that the quiz is fully operable without a mouse.
 */
async function completeQuiz(page: Page, optionKey = "1"): Promise<string> {
  await page.goto("/quiz", { waitUntil: "domcontentloaded" });
  await page.waitForSelector('input[type="checkbox"]');
  await page.check('input[type="checkbox"]');
  await page.getByRole("button", { name: /Begin the quiz/ }).click({ timeout: 30_000 });
  await page.waitForSelector("button[aria-pressed]");
  await answerAllQuestions(page, optionKey);
  await page.waitForURL(/\/results\/[a-z0-9]+/, { waitUntil: "commit", timeout: 60_000 });
  await page.waitForSelector("h1", { timeout: 60_000 });
  return page.url();
}

async function answerAllQuestions(page: Page, optionKey = "1", count = 6) {
  for (let i = 0; i < count; i += 1) {
    await page.keyboard.press(optionKey);
    // Wait for the selection to actually commit before advancing, otherwise the
    // Enter handler fires against the previous (empty) state.
    await page.locator('button[aria-pressed="true"]').first().waitFor({ timeout: 30_000 });
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      () =>
        location.pathname.startsWith("/results") ||
        document.querySelectorAll('button[aria-pressed="true"]').length === 0,
      undefined,
      { timeout: 30_000 },
    );
  }
}

// The quiz helper drives six real interactions against a dev server; give it room.
test.describe.configure({ timeout: 240_000 });

test.describe("landing page", () => {
  test("states the promise and the evidence policy", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("How rare are you");
    await expect(page.getByRole("link", { name: /Discover my rarity/ }).first()).toBeVisible();
    await expect(page.getByText("Published lifetime prevalence")).toBeVisible();
    await expect(page.getByText("Not a global percentile")).toBeVisible();
  });

  test("exposes methodology and privacy", async ({ page }) => {
    await page.goto("/methodology");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Every number");
    await expect(page.getByText("We never multiply individual prevalences.")).toBeVisible();

    await page.goto("/privacy");
    await expect(page.getByText("What we do not collect")).toBeVisible();
  });
});

test.describe("quiz journey", () => {
  test("intake requires explicit consent before a session begins", async ({ page }) => {
    await page.goto("/quiz");
    const begin = page.getByRole("button", { name: /Begin the quiz/ });
    await expect(begin).toBeDisabled();
    await page.check('input[type="checkbox"]');
    await expect(begin).toBeEnabled();
  });

  test("completes, reveals a result and shows the evidence trail", async ({ page }) => {
    const url = await completeQuiz(page);
    expect(url).toMatch(/\/results\/[a-z0-9]{16}$/);

    await expect(page.getByText("Your result", { exact: false }).first()).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("The breakdown")).toBeVisible();
    await expect(page.getByText("Published research").first()).toBeVisible();

    // An evidence panel expands to reveal source and limitations.
    await page.locator("summary").first().click();
    await expect(page.getByText(/Limitations/).first()).toBeVisible();
    await expect(page.getByText(/Source ·/).first()).toBeVisible();
  });

  test("restores answers after a reload", async ({ page }) => {
    await page.goto("/quiz");
    await page.waitForSelector('input[type="checkbox"]');
    await page.check('input[type="checkbox"]');
    await page.getByRole("button", { name: /Begin the quiz/ }).click();
    await page.waitForSelector("button[aria-pressed]");

    await page.keyboard.press("2");
    await page.waitForTimeout(150);
    // Autosave is debounced (450 ms) and best-effort: wait for the actual PATCH
    // instead of guessing at a sleep.
    const saved = page.waitForResponse(
      (r) => r.url().includes("/api/session/answers") && r.request().method() === "PATCH",
      { timeout: 30_000 },
    );
    await page.keyboard.press("Enter");
    await saved;

    await page.reload();
    await page.waitForSelector("button[aria-pressed]");
    await expect(page.getByText("QUESTION 02")).toBeVisible();
  });

  test("does not allow a second completion to overwrite a published result", async ({ page }) => {
    const url = await completeQuiz(page);
    const response = await page.request.post("/api/session/complete", { data: {} });
    expect(response.ok()).toBeTruthy();
    const body = await response.json();
    expect(new URL(url).pathname).toBe(`/results/${body.publicId}`);
    expect(body.alreadyComplete).toBe(true);
  });
});

test.describe("sharing and challenges", () => {
  test("creates a challenge link and produces a real comparison", async ({ page, browser }) => {
    await completeQuiz(page);
    await page.getByRole("button", { name: /Create challenge link/ }).click();
    const code = page.locator("code").first();
    await expect(code).toBeVisible();
    const challengeUrl = await code.innerText();
    expect(challengeUrl).toContain("/challenge/");

    const friendContext = await browser.newContext();
    const friend = await friendContext.newPage();
    await friend.goto(challengeUrl);
    await expect(friend.getByRole("heading", { level: 1 })).toContainText("Someone wants to know");

    await friend.getByRole("link", { name: /Take the challenge/ }).click();
    await friend.waitForSelector('input[type="checkbox"]');
    await friend.check('input[type="checkbox"]');
    await friend.getByRole("button", { name: /Begin the quiz/ }).click();
    await friend.waitForSelector("button[aria-pressed]");
    await answerAllQuestions(friend);
    await friend.waitForURL(/\/results\/[a-z0-9]+/, { waitUntil: "commit", timeout: 60_000 });
    await friend.locator("h1").first().waitFor({ timeout: 60_000 });
    await expect(friend.getByText("You and your challenger")).toBeVisible({ timeout: 60_000 });
    await expect(friend.getByText(/same answer/i).first()).toBeVisible({ timeout: 60_000 });
    await friendContext.close();
  });

  test("serves a share card image and private-by-link metadata", async ({ page }) => {
    const url = await completeQuiz(page);
    const id = url.split("/").pop()!;

    const card = await page.request.get(`/results/${id}/share-card?traits=0`);
    expect(card.status()).toBe(200);
    expect(card.headers()["content-type"]).toContain("image/png");

    const og = await page.request.get(`/results/${id}/opengraph-image`);
    expect(og.status()).toBe(200);

    const html = await (await page.request.get(`/results/${id}`)).text();
    expect(html).toContain("noindex");
  });
});

test.describe("security and robustness", () => {
  test("unknown result ids render the not-found page and stay unindexed", async ({ page }) => {
    // With Cache Components the prerendered shell is flushed before the private
    // lookup runs, so the document status stays 200 by design. What matters is
    // that the streamed document is the 404 UI, is noindex, and leaks nothing.
    const response = await page.goto("/results/aaaaaaaaaaaaaaaa");
    await expect(page.getByRole("heading", { name: /This page isn.t here/i })).toBeVisible();
    const robots = await page.locator('meta[name="robots"]').first().getAttribute("content");
    expect(robots).toContain("noindex");
    await expect(page.getByRole("heading", { name: /How rare are you, really/i })).toHaveCount(0);
    expect(response?.status()).toBeLessThan(500);
  });

  test("rejects unauthenticated submissions and invalid answers", async ({ page }) => {
    const anonymous = await page.request.patch("/api/session/answers", {
      data: { answers: { "q-handedness": "left" } },
    });
    expect(anonymous.status()).toBe(401);

    await page.goto("/quiz");
    await page.waitForSelector('input[type="checkbox"]');
    await page.check('input[type="checkbox"]');
    await page.getByRole("button", { name: /Begin the quiz/ }).click();
    await page.waitForSelector("button[aria-pressed]");

    const invalid = await page.request.patch("/api/session/answers", {
      data: { answers: { "q-handEdness": "left" } },
    });
    expect(invalid.status()).toBe(422);

    const held = await page.request.patch("/api/session/answers", {
      data: { answers: { "q-absolute-pitch": "yes" } },
    });
    expect(held.status()).toBe(422);
  });

  test("the admin console is not publicly reachable", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("public statistics contain no personal data", async ({ page }) => {
    const response = await page.request.get("/api/stats");
    const body = await response.json();
    expect(body).toHaveProperty("completedResponses");
    expect(body).toHaveProperty("traits");
    expect(JSON.stringify(body)).not.toContain("atch_token");
    expect(JSON.stringify(body)).not.toMatch(/[a-f0-9]{32}/);
  });
});

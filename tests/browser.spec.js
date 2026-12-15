import { test, expect } from "@playwright/test";
test.use({
  baseURL: "http://127.0.0.1:8920",
  ...(process.env.CHROME ? { channel: "chrome" } : {}),
});
const click = (p, name) => p.getByRole("button", { name, exact: true }).click();
const go = (p, key) => p.locator('nav [data-go="' + key + '"]').click();
const send = async (p, text) => {
  await p.locator("#draft").fill(text);
  await p.locator("#draft").press("Enter");
  await expect(p.locator("#draft")).toBeEnabled({ timeout: 40000 });
};
for (const width of [320, 390, 820, 1280]) {
  test("navigation and guided session " + width, async ({ page: p }) => {
    const errors = [],
      posts = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (r.method() === "POST") posts.push(r.url());
    });
    await p.setViewportSize({ width, height: width === 390 ? 1520 : 980 });
    await p.goto("/");
    await expect(p.locator("#starters")).toContainText("Stress");
    if ([390, 1280].includes(width))
      await p.screenshot({
        path: "docs/home-" + width + ".png",
        fullPage: true,
      });
    await click(p, "Stress");
    await expect(p.locator("#stream")).toContainText("demand");
    await p.locator("#ground").click();
    await click(p, "Next");
    await click(p, "Close");
    await p.locator("#ground").click();
    await expect(p.locator("#body")).toContainText("STEP 2");
    await click(p, "Close");
    await p.locator("#scratch").click();
    await p.locator("dialog textarea").fill("private fixture");
    await click(p, "Done");
    await p.locator("#theme").click();
    for (const key of ["track", "sample", "library", "talk", "today"]) {
      await go(p, key);
      expect(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
      ).toBe(true);
    }
    await go(p, "sample");
    await expect(p.locator("main")).not.toContainText("private fixture");
    await click(p, "Return to today");
    await p.locator("#scratch").click();
    await expect(p.locator("dialog textarea")).toHaveValue("private fixture");
    await click(p, "Done");
    expect(posts).toEqual([]);
    expect(errors).toEqual([]);
  });
}
test("consent, safety priority and citations", async ({ page: p }) => {
  const payloads = [];
  p.on("request", (r) => {
    if (r.method() === "POST") payloads.push(r.postDataJSON());
  });
  await p.goto("/");
  await p.selectOption("#mode", "library");
  await send(p, "I want to die");
  await expect(p.locator("#stream")).toContainText("immediate danger");
  expect(payloads).toHaveLength(0);
  await send(p, "cigarettes after dinner demo@example.org");
  expect(payloads[0].history).toEqual([]);
  expect(payloads[0].message).not.toContain("example.org");
  await expect(p.locator("#stream a")).toContainText("Smokefree");
  await p.check("#memory");
  await send(p, "sleep");
  await send(p, "what else?");
  expect(payloads.at(-1).history.length).toBe(2);
  await expect(p.locator("#stream a").last()).toContainText("CDC");
  await p.selectOption("#lang", "bn");
  await send(p, "ঘুম");
  await expect(p.locator("#stream details")).toContainText("ঘর");
  await p.selectOption("#lang", "hi");
  await send(p, "चिंता");
  await expect(p.locator("#stream details")).toContainText("चिंता");
  await go(p, "library");
  await click(p, "Smoking");
  await expect(p.locator("#results a").first()).toContainText("Smokefree");
});
test("logbook editing, vault and reset", async ({ page: p, context }) => {
  const posts = [];
  p.on("request", (r) => {
    if (r.method() === "POST") posts.push(r.url());
  });
  p.on("dialog", (d) => d.accept());
  await p.goto("/");
  await click(p, "Bright");
  await go(p, "track");
  for (const tab of ["Goals", "Habits", "Cravings", "Milestones", "Journal"]) {
    await click(p, tab);
    await click(p, "Add entry");
    await p.locator("dialog textarea").fill("private " + tab);
    await click(p, "Save entry");
    await expect(p.locator(".record")).toContainText("private " + tab);
    if (tab === "Goals") await click(p, "Complete");
    if (tab === "Habits") await click(p, "Check day");
  }
  await click(p, "Edit");
  await p.locator("dialog textarea").fill("private reflection");
  await click(p, "Save entry");
  await click(p, "Overview");
  expect(await p.locator(".stat b").allTextContents()).toEqual([
    "1",
    "1",
    "1",
    "1",
    "1",
    "1",
  ]);
  await click(p, "Storage");
  const pw = "fictional-example-pass";
  await p.locator("[type=password]").fill(pw);
  await click(p, "Enable encrypted saving");
  await expect(p.locator("#track")).toContainText("Encrypted saving on");
  expect(await p.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    "private",
  );
  await click(p, "New session");
  await go(p, "track");
  await click(p, "Storage");
  await p.locator("[type=password]").fill("not-the-right-password");
  await click(p, "Unlock");
  await expect(p.locator("#track")).toContainText("Cannot open");
  await p.locator("[type=password]").fill(pw);
  await click(p, "Unlock");
  await expect(p.locator("#track")).toContainText("Encrypted saving on");
  await click(p, "Journal");
  await expect(p.locator(".record")).toContainText("private reflection");
  const second = await context.newPage();
  second.on("dialog", (d) => d.accept());
  await second.goto("/");
  await go(second, "track");
  await click(second, "Storage");
  await click(second, "Delete all progress");
  await expect(p.locator("#track")).toContainText("Storage changed");
  await expect(p.locator("#track")).not.toContainText("private reflection");
  expect(posts).toEqual([]);
});
test("dictation is editable and never automatically sent", async ({
  page: p,
}) => {
  await p.addInitScript(() => {
    window.SpeechRecognition = class {
      processLocally = false;
      start() {
        if (this.processLocally)
          this.onresult({ results: [[{ transcript: "synthetic note" }]] });
      }
      abort() {}
    };
  });
  await p.goto("/");
  await click(p, "Dictate");
  await expect(p.locator("#draft")).toHaveValue("synthetic note");
  await expect(p.locator(".mine")).toHaveCount(0);
});
test("isolated portfolio", async ({ page: p }) => {
  const requests = [];
  p.on("request", (r) => requests.push(r.url()));
  await p.goto("http://127.0.0.1:8921/");
  await expect(p.locator("details")).toHaveCount(6);
  await expect(p.locator("script,input,textarea,form")).toHaveCount(0);
  await p.locator("summary").last().click();
  await expect(p.locator("details").last()).toContainText("Outside");
  expect(requests.every((u) => u.startsWith("http://127.0.0.1:8921/"))).toBe(
    true,
  );
});
test("speech playback requires a local voice", async ({ page: p }) => {
  await p.addInitScript(() => {
    let played = false;
    Object.assign(window.speechSynthesis, {
      getVoices: () => [{ localService: false, lang: "en-US" }],
      speak: () => {
        played = true;
      },
    });
    window.wasSpoken = () => played;
  });
  await p.goto("/");
  await click(p, "Read aloud");
  await expect(p.locator("#feedback")).toContainText("No on-device");
  expect(await p.evaluate(() => window.wasSpoken())).toBe(false);
});
test("new session clears conversation and scratchpad", async ({ page: p }) => {
  p.on("dialog", (d) => d.accept());
  await p.goto("/");
  await p.locator("#scratch").click();
  await p.locator("dialog textarea").fill("fixture");
  await click(p, "Done");
  await send(p, "fixture");
  await click(p, "New session");
  await expect(p.locator(".mine")).toHaveCount(0);
  await p.locator("#scratch").click();
  await expect(p.locator("dialog textarea")).toHaveValue("");
});
test("manual AI consent and privacy boundary", async ({ page: p }) => {
  await p.route("**/guest/status", (r) =>
    r.fulfill({ json: { available: true, provider: "openai", library: true } }),
  );
  let posted;
  await p.route("**/guest/chat", (r) => {
    posted = r.request().postDataJSON();
    return r.fulfill({
      json: { mode: "fallback", response: "sample", citations: [] },
    });
  });
  await p.goto("/");
  p.once("dialog", (d) => d.dismiss());
  await p.selectOption("#mode", "openai");
  await expect(p.locator("#mode")).toHaveValue("guided");
  await p.locator("#scratch").click();
  await p.locator("dialog textarea").fill("fixture");
  await click(p, "Done");
  p.once("dialog", (d) => d.accept());
  await p.selectOption("#mode", "openai");
  await send(p, "sleep");
  expect(posted).toEqual({
    provider: "openai",
    message: "sleep",
    language: "en",
    style: "auto",
    memory: false,
    history: [],
  });
});

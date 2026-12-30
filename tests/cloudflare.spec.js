import { test, expect } from "@playwright/test";
test.use({ channel: "chrome" });
for (const width of [320, 390, 820, 1280]) {
  test("Pages workspace " + width, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (r.method() !== "GET" || r.url().includes("/api/"))
        errors.push(r.url());
    });
    await page.setViewportSize({ width, height: 844 });
    await page.goto(process.env.CF_TEST_URL || "http://127.0.0.1:8930");
    const fits = async () =>
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    await fits();
    await page.selectOption("#mode", "library");
    await page.fill("#draft", "I have trouble sleeping");
    await page.click("#send button.primary");
    await expect(page.locator("#stream details a")).toBeVisible();
    await fits();
    if (!(await page.isVisible("nav [data-go=library]")))
      await page.click('[aria-label="Toggle navigation"]');
    await page.click("nav [data-go=library]");
    await page.fill("#search input", "ঘুম");
    await page.click("#search button");
    await expect(page.locator("#results details").first()).toBeVisible();
    await fits();
    expect(errors).toEqual([]);
  });
}

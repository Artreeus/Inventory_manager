import { expect as baseExpect, test, type Page } from "@playwright/test";

const expect = baseExpect.configure({ timeout: 30_000 });

const PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "DevPass!2026";

async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /Sign in/i }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 45_000 });
}

async function signOut(page: Page) {
  await page.request.post("/api/auth/logout");
  await page.context().clearCookies();
}

async function signOutViaUi(page: Page) {
  await page.getByRole("button", { name: "My profile" }).click();
  await page.getByRole("menuitem", { name: /Sign out/i }).click();
  await page.waitForURL(/\/login/, { timeout: 45_000 });
}

test.describe("ICT-AMS Public Portal & Documentation", () => {
  test("renders public landing page, documentation portal with Mermaid diagrams, and locale switcher", async ({ page }) => {
    const renderingWarnings: string[] = [];
    page.on("console", (message) => {
      if (["warning", "error"].includes(message.type()) &&
          /hydration|server rendered html|Detected `scroll-behavior: smooth`/i.test(message.text())) {
        renderingWarnings.push(message.text());
      }
    });
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-scroll-behavior", "smooth");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Centralised ICT Asset Inventory");
    const scene = page.locator("[data-landing-scene]");
    await expect(scene).toBeVisible();
    const sceneHasAnimation = () => scene.evaluate((element) =>
      [...element.querySelectorAll("*")].some((part) => getComputedStyle(part).animationName !== "none"),
    );
    await expect.poll(sceneHasAnimation).toBe(true);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(sceneHasAnimation).toBe(false);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.getByRole("link", { name: "Explore the demo" }).click();
    await expect(page).toHaveURL(/#preview$/);
    await expect(page.getByRole("heading", { name: "See the platform in action" })).toBeVisible();
    // Must not expose confidential seeded emails on public portal
    const landingBody = await page.locator("body").innerText();
    expect(landingBody).not.toContain("super.admin@example.org");
    expect(landingBody).not.toContain("DevPass!2026");

    // Verify interactive hero console, workflow stepper, and role explorer
    await page.getByRole("button", { name: "Service Desk & SLA" }).click();
    await expect(page.locator("body")).toContainText("ICT-REQ-2026-00184");
    await page.getByRole("button", { name: "Audit Stream" }).click();
    await expect(page.locator("body")).toContainText("ASSET_ASSIGNED");

    await page.getByRole("button", { name: /ICT Technician/i }).click();
    await expect(page.locator("#roles")).toContainText("Assigned Queue");

    // Verify no horizontal overflow on mobile viewport + interactive mobile navbar drawer
    await page.setViewportSize({ width: 320, height: 812 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.setViewportSize({ width: 375, height: 812 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(overflow).toBe(false);

    await page.getByRole("button", { name: "Open navigation menu" }).click();
    const mobileNav = page.locator('nav[aria-label="Mobile public navigation"]');
    await expect(mobileNav.getByRole("link", { name: "Capabilities" })).toBeVisible();
    await expect(mobileNav.getByRole("link", { name: "Workflow" })).toBeVisible();
    await page.getByRole("button", { name: "Close navigation menu" }).click();
    await expect(mobileNav).toHaveCount(0);

    await page.setViewportSize({ width: 1280, height: 720 });

    // Verify upgraded landing footer sections
    const landingFooter = page.locator("footer");
    await expect(landingFooter).toContainText("Platform");
    await expect(landingFooter).toContainText("Documentation");
    await expect(landingFooter).toContainText("Developer & Standards");

    // Switch locale to Bangla and back to English
    await page.getByRole("group", { name: "Language" }).getByRole("button", { name: "বাংলা" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("কেন্দ্রীভূত আইসিটি সম্পদ");

    await page.getByRole("group", { name: "Language" }).getByRole("button", { name: "EN" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Centralised ICT Asset Inventory");

    // Theme switching & persistence across reload
    await page.getByRole("button", { name: "Theme" }).click();
    await page.getByRole("menuitem", { name: "Dark" }).click();
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(true);
    expect(await page.evaluate(() => localStorage.getItem("ictams_theme"))).toBe("dark");

    await page.reload();
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(true);

    // Public documentation portal (in dark mode + switch back to light)
    await page.goto("/docs");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("System Architecture");
    const docsMap = page.getByRole("navigation", { name: "Architecture shortcuts" });
    await expect(docsMap).toBeVisible();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(docsMap.getByRole("link", { name: /REST API/ })).toHaveCSS("animation-name", "none");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await docsMap.getByRole("link", { name: /REST API/ }).click();
    await expect(page).toHaveURL(/#api$/);
    const contents = page.getByRole("navigation", { name: "On this page" });
    await expect(contents.getByRole("link", { name: "API reference" })).toHaveAttribute("aria-current", "location");
    const endpointSearch = page.getByRole("textbox", { name: "Search endpoints" });
    await endpointSearch.fill("no-such-endpoint");
    await expect(page.getByText("No endpoints match your filters.")).toBeVisible();
    await endpointSearch.clear();
    await expect(page.locator("#erd")).toContainText("Prisma Schema ERD");
    await expect(page.locator("#rbac")).toContainText("Role & permission matrix");
    await expect(page.locator("#api")).toContainText("/api/tickets");
    // Mermaid SVG renders client-side + upgraded footer on docs page
    const organisation = page.locator("#organisation");
    await expect(organisation.locator(".diagram-canvas svg[id^='mmd_']")).toBeVisible({ timeout: 15_000 });
    const fullscreen = organisation.getByRole("button", { name: "Toggle fullscreen" });
    await fullscreen.click();
    await expect(fullscreen).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(fullscreen).toHaveAttribute("aria-pressed", "false");

    await page.setViewportSize({ width: 320, height: 812 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.locator("aside summary").click();
    await contents.getByRole("link", { name: "Database ERD" }).click();
    await expect(page).toHaveURL(/#erd$/);
    await expect(page.locator("aside details")).not.toHaveAttribute("open", "");
    await page.setViewportSize({ width: 1280, height: 720 });
    const docsFooter = page.locator("footer");
    await expect(docsFooter).toContainText("Platform");
    await expect(docsFooter).toContainText("Developer & Standards");

    await page.getByRole("button", { name: "Theme" }).click();
    await page.getByRole("menuitem", { name: "Light" }).click();
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(false);

    await docsFooter.getByRole("link", { name: "Back to top" }).click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(1);
    expect(renderingWarnings).toEqual([]);
  });
});

test.describe("ICT-AMS RBAC & Complete Ticket Lifecycle", () => {
  test("enforces employee RBAC restrictions and completes end-to-end ticket lifecycle", async ({ page }) => {
    test.setTimeout(360_000);
    // 1. Employee signs in and checks restricted routes
    await signIn(page, "employee.w1.1@example.org");
    await expect(page).toHaveURL(/\/dashboard/);

    for (const restricted of ["/users", "/roles", "/settings", "/assets/new"]) {
      await page.goto(restricted);
      await expect(page).toHaveURL(/\/forbidden/);
    }

    // 2. Employee submits a new service request
    const uniqueTitle = `E2E Monitor Flicker ${Date.now()}`;
    await page.goto("/tickets/new");
    await page.getByLabel("Request title").fill(uniqueTitle);
    await page.getByLabel("Problem description").fill("Display monitor flickers intermittently every 10 minutes during spreadsheet work.");
    const [categoryId] = await page.locator("#categoryId").selectOption({ index: 1 });
    const attachment = Buffer.alloc(1_100_000, 65);
    await page.locator('input[name="attachment"]').setInputFiles({
      name: "monitor-log.txt",
      mimeType: "text/plain",
      buffer: attachment,
    });
    await page.getByRole("button", { name: /Submit/i }).click();
    await page.waitForURL((url) => /^\/tickets\/[^/]+$/.test(url.pathname) && url.pathname !== "/tickets/new", {
      timeout: 45_000,
    });
    const ticketUrl = page.url();
    await expect(page.locator("h1")).toContainText(uniqueTitle);
    const ticketId = new URL(ticketUrl).pathname.split("/").at(-1);
    const attachments = await page.request.get(`/api/tickets/${ticketId}/attachments`);
    expect(attachments.ok()).toBe(true);
    const [{ id: attachmentId, size }] = (await attachments.json()).data;
    expect(size).toBe(attachment.length);
    const download = await page.request.get(`/api/files/ticket-attachment/${attachmentId}`);
    expect(download.ok()).toBe(true);
    expect((await download.body()).equals(attachment)).toBe(true);

    const rejectedAsset = await page.request.post("/api/tickets", {
      data: {
        title: "Rejected asset reference",
        description: "This request references an inaccessible asset.",
        categoryId,
        assetId: "missing-asset",
      },
    });
    expect(rejectedAsset.status()).toBe(422);
    expect((await rejectedAsset.json()).error.code).toBe("INVALID_ASSET");

    await signOut(page);

    // 3. ICT Admin assigns technician
    await signIn(page, "ict.admin@example.org");
    await page.goto(ticketUrl);
    await page.getByRole("button", { name: /Assign technician/i }).click();
    await page.locator("select[name='technicianId']").selectOption({ label: "Rahim Uddin" });
    await page.getByRole("dialog").getByRole("button", { name: /Assign technician/i }).click();
    await expect(page.locator("body")).toContainText("Assigned");

    await signOut(page);

    // 4. Technician accepts, starts, and resolves with mandatory resolution notes
    await signIn(page, "tech.rahim@example.org");
    await expect(page).toHaveURL(/\/workspace/);
    await page.goto(ticketUrl);

    await page.getByRole("button", { name: /Accept assignment/i }).click();
    await expect(page.locator("body")).toContainText("Accepted");

    await page.getByRole("button", { name: /Start work/i }).click();
    await expect(page.locator("body")).toContainText("In progress");

    const statusApi = `/api/tickets/${ticketId}`;
    const missingReason = await page.request.patch(statusApi, { data: { toStatus: "ON_HOLD" } });
    expect(missingReason.status()).toBe(422);
    expect((await missingReason.json()).error.code).toBe("HOLD_REASON_REQUIRED");
    const hold = await page.request.patch(statusApi, { data: { toStatus: "ON_HOLD", holdReason: "Waiting for replacement cable." } });
    expect(hold.ok()).toBe(true);
    expect((await hold.json()).data.onHoldAt).toBeTruthy();
    const resume = await page.request.patch(statusApi, { data: { toStatus: "IN_PROGRESS" } });
    expect(resume.ok()).toBe(true);
    expect((await resume.json()).data.onHoldAt).toBeNull();
    await page.reload();

    await page.getByRole("button", { name: /Mark resolved/i }).click();
    await page.locator("textarea[name='resolutionNotes']").fill("Replaced faulty DisplayPort cable and tested monitor refresh stability.");
    await page.getByRole("dialog").getByRole("button", { name: /Mark resolved/i }).click();
    await expect(page.locator("body")).toContainText("Resolved");

    await signOut(page);

    // 5. Employee confirms resolution & submits feedback -> Closed
    await signIn(page, "employee.w1.1@example.org");
    await page.goto(ticketUrl);
    await page.getByRole("button", { name: /Confirm resolution/i }).click();
    await page.locator("textarea[name='comment']").fill("Issue resolved cleanly.");
    await page.getByRole("dialog").getByRole("button", { name: /Confirm resolution/i }).click();
    await expect(page.locator("body")).toContainText("Closed");
  });

  test("verifies Super Admin screens, CSV export, and first sign-in", async ({ page, request }) => {
    test.setTimeout(360_000);
    await signIn(page, "super.admin@example.org");

    const routes = [
      "/dashboard",
      "/assets",
      "/assets/transfers",
      "/assets/maintenance",
      "/assets/categories",
      "/organisation/wings",
      "/organisation/departments",
      "/organisation/rooms",
      "/employees",
      "/reports",
      "/reports/assets",
      "/reports/service",
      "/notifications",
      "/audit-logs",
      "/users",
      "/roles",
      "/settings",
      "/profile",
    ];

    for (const route of routes) {
      const response = await page.goto(route);
      expect(response?.status(), `Route ${route} failed`).toBe(200);
      await expect(page.locator("h1").first()).toBeVisible();
    }

    const csvResp = await page.request.get("/api/reports/export?domain=assets&type=register&format=csv");
    expect(csvResp.status()).toBe(200);
    expect(csvResp.headers()["content-type"]).toContain("text/csv");
    const csvText = await csvResp.text();
    expect(csvText).toContain("Asset ID");

    const assetList = await page.request.get("/api/assets?page=1.5&pageSize=Infinity");
    expect(assetList.ok()).toBe(true);
    const { data: assets, meta } = await assetList.json();
    expect(meta.page).toBe(1);
    expect(meta.pageSize).toBe(20);

    const registered = await page.request.post("/api/assets", {
      data: { name: `E2E transfer asset ${Date.now()}`, categoryId: assets[0].category.id },
    });
    expect(registered.status()).toBe(201);
    const { id: assetId, assetTag } = (await registered.json()).data;
    const incompleteTransfer = await page.request.post("/api/assets/transfers", {
      data: { assetId, reason: "Relocating test equipment" },
    });
    expect(incompleteTransfer.status()).toBe(422);
    expect((await incompleteTransfer.json()).error.code).toBe("DESTINATION_REQUIRED");
    const departmentsResponse = await page.request.get("/api/departments");
    expect(departmentsResponse.ok()).toBe(true);
    const [department] = (await departmentsResponse.json()).data;
    const transfer = await page.request.post("/api/assets/transfers", {
      data: { assetId, reason: "Relocating test equipment", toDepartmentId: department.id },
    });
    expect(transfer.status()).toBe(201);
    expect((await transfer.json()).data.toWingId).toBe(department.wingId);

    await page.goto(`/assets/transfers?q=${encodeURIComponent(assetTag)}`);
    const transferRow = page.getByRole("row").filter({ hasText: assetTag });
    await transferRow.getByRole("button", { name: "Approve" }).click();
    await expect(transferRow).toContainText("Completed");
    const movedAsset = await page.request.get(`/api/assets/${assetId}`);
    expect(movedAsset.ok()).toBe(true);
    expect((await movedAsset.json()).data.departmentId).toBe(department.id);

    const email = `e2e-${Date.now()}@example.invalid`;
    const temporaryPassword = "TempPass!4936";
    await page.goto("/users");
    await page.getByRole("button", { name: /Create user/i }).click();
    await page.locator("#u-name-new").fill("E2E Temporary Password");
    await page.locator("#u-email-new").fill(email);
    await page.locator("#u-pass-new").fill(temporaryPassword);
    await page.getByRole("dialog").getByRole("button", { name: /Create|Save/i }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await signOutViaUi(page);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);

    await signIn(page, email, temporaryPassword);
    await expect(page).toHaveURL(/\/profile/);
    expect((await page.request.get("/api/search?q=monitor")).status()).toBe(403);
    const otherSignIn = await request.post("/api/auth/login", { data: { email, password: temporaryPassword } });
    expect(otherSignIn.ok()).toBe(true);
    expect((await otherSignIn.json()).data.mustChangePassword).toBe(true);
    await page.locator("#cp-current").fill(temporaryPassword);
    await page.locator("#cp-new").fill("ChangedPass!5983");
    await page.locator("#cp-confirm").fill("ChangedPass!5983");
    await page.getByRole("button", { name: /Change password/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    expect((await request.get("/api/auth/me")).status()).toBe(401);
  });

  test("handles stale session cookies without redirect loops and gates role CTAs", async ({ page, baseURL }) => {
    const origin = baseURL ?? "http://127.0.0.1:3000";

    // 1. Stale cookie visiting /login directly must render /login without looping to /dashboard
    await page.context().addCookies([
      { name: "ictams_session", value: "stale-invalid-session-token-for-regression-test", url: origin },
    ]);
    const loginResp = await page.goto("/login");
    expect(loginResp?.status()).toBe(200);
    await expect(page).toHaveURL(/\/login/);
    await expect(page.locator("#email")).toBeVisible();

    // 2. Stale cookie visiting /dashboard must bounce cleanly to /login?session=expired and clear the bogus cookie
    const dashResp = await page.goto("/dashboard");
    expect(dashResp?.status()).toBe(200);
    await expect(page).toHaveURL(/\/login\?session=expired/);
    await expect(page.locator("#email")).toBeVisible();
    const cookiesAfterBounce = await page.context().cookies();
    expect(cookiesAfterBounce.find((c) => c.name === "ictams_session")).toBeUndefined();

    // 3. Employee signs in cleanly from that page and sees only permitted CTAs
    await page.locator("#email").fill("employee.w1.1@example.org");
    await page.locator("#password").fill(PASSWORD);
    await page.getByRole("button", { name: /Sign in/i }).click();
    await page.waitForURL(/\/dashboard/, { timeout: 15_000 });

    await expect(page.locator('a[href="/reports"]')).toHaveCount(0);
    await expect(page.locator('a[href="/reports/assets"]')).toHaveCount(0);
    await expect(page.locator('a[href="/reports/service"]')).toHaveCount(0);
    await expect(page.locator('a[href="/tickets/new"]').first()).toBeVisible();

    await signOutViaUi(page);

    // 4. Read-only Management auditor does not see create-ticket CTAs
    await signIn(page, "auditor@example.org");
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.locator('a[href="/tickets/new"]')).toHaveCount(0);
    await expect(page.locator('a[href="/reports"]').first()).toBeVisible();
  });
});

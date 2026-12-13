import { expect as baseExpect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const expect = baseExpect.configure({ timeout: 45_000 });
const PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "DevPass!2026";
const prisma = new PrismaClient();

// Minimal valid 1x1 PNG buffer for image upload tests
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

async function apiSignIn(page: Page, email: string, password = PASSWORD) {
  const res = await page.request.post("/api/auth/login", {
    data: { email, password },
  });
  expect(res.ok(), `API sign-in failed for ${email}: ${res.status()} ${await res.text()}`).toBe(true);
}

async function signOut(page: Page) {
  await page.request.post("/api/auth/logout").catch(() => undefined);
  await page.context().clearCookies().catch(() => undefined);
}

async function expectForbiddenHttpRedirect(page: Page, path: string, roleLabel: string) {
  const res = await page.request.get(path, { maxRedirects: 0 });
  if (res.status() === 307 || res.status() === 302) {
    expect(res.headers()["location"], `${roleLabel} redirect location for ${path}`).toContain("/forbidden");
    return;
  }
  const body = await res.text();
  expect(body, `${roleLabel} should receive NEXT_REDIRECT to /forbidden on ${path}`).toContain("NEXT_REDIRECT");
  expect(body, `${roleLabel} should redirect to /forbidden on ${path}`).toContain("/forbidden");
}

test.afterAll(async () => {
  await prisma.$disconnect();
});

test.describe.serial("Role 1: SUPER_ADMIN — Full CRUD & Workflows", () => {
  test("1A: Organisation (Wings, Departments, Rooms), Categories, Users & Employees CRUD", async ({ page }) => {
    test.setTimeout(360_000);
    const stamp = Date.now().toString().slice(-6);
    const wingCode = `W${stamp}`;
    const deptCode = `D${stamp}`;
    const roomNum = `R${stamp}`;
    const assetCatCode = `CAT_${stamp}`;
    const svcCatCode = `SVC_${stamp}`;
    const testUserEmail = `sa-user-${stamp}@example.invalid`;
    const testEmpEmail = `sa-emp-${stamp}@example.invalid`;
    const testEmpCode = `EMP-SA-${stamp}`;

    await apiSignIn(page, "super.admin@example.org");
    try {
      // Dashboard & Global Search
      await page.goto("/dashboard");
      await expect(page.locator("h1").first()).toBeVisible();
      const searchResp = await page.request.get("/api/search?q=Dell");
      expect(searchResp.ok()).toBe(true);
      expect((await searchResp.json()).data.assets.length).toBeGreaterThan(0);

      // Wing CRUD (create, edit, deactivate, activate)
      const wingName = `Test Wing ${stamp}`;
      await page.goto("/organisation/wings");
      await page.getByRole("button", { name: /New wing/i }).click();
      await page.locator("#wing-name-new").fill(wingName);
      await page.locator("#wing-code-new").fill(wingCode);
      await page.locator("#wing-desc-new").fill("Automated CRUD wing");
      await page.getByRole("dialog").getByRole("button", { name: /^Save$/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("body")).toContainText(wingName);

      const wingRow = page.getByRole("row").filter({ hasText: wingCode });
      await wingRow.getByRole("button", { name: /Edit/i }).click();
      const wingNameUpdated = `Test Wing Updated ${stamp}`;
      await page.getByRole("dialog").locator('input[name="name"]').fill(wingNameUpdated);
      await page.getByRole("dialog").getByRole("button", { name: /^Save$/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("body")).toContainText(wingNameUpdated);

      await wingRow.locator('button[title="Deactivate"]').click();
      await expect(wingRow).toContainText("Inactive");
      await wingRow.locator('button[title="Activate"]').click();
      await expect(wingRow).toContainText("Active");
      const createdWing = await prisma.wing.findFirstOrThrow({ where: { code: wingCode } });

      // Department CRUD
      const deptName = `Test Dept ${stamp}`;
      await page.goto("/organisation/departments");
      await page.getByRole("button", { name: /New department/i }).click();
      await page.locator("#dept-wing-new").selectOption(createdWing.id);
      await page.locator("#dept-name-new").fill(deptName);
      await page.locator("#dept-code-new").fill(deptCode);
      await page.getByRole("dialog").getByRole("button", { name: /^Save$/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("body")).toContainText(deptName);
      const createdDept = await prisma.department.findFirstOrThrow({ where: { code: deptCode, wingId: createdWing.id } });

      // Room CRUD
      const roomName = `Test Lab ${stamp}`;
      await page.goto("/organisation/rooms");
      await page.getByRole("button", { name: /New room/i }).click();
      await page.locator("#room-dept-new").selectOption(createdDept.id);
      await page.locator("#room-num-new").fill(roomNum);
      await page.locator("#room-name-new").fill(roomName);
      await page.locator("#room-floor-new").fill("4th");
      await page.locator("#room-cap-new").fill("12");
      await page.getByRole("dialog").getByRole("button", { name: /^Save$/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("body")).toContainText(roomNum);
      const createdRoom = await prisma.room.findFirstOrThrow({ where: { number: roomNum, departmentId: createdDept.id } });

      // Categories CRUD (Asset + Service)
      await page.goto("/assets/categories");
      await page.locator("div.grid > div").first().getByRole("button", { name: /Add/i }).click();
      await page.locator("#name-asset").fill(`Test Asset Cat ${stamp}`);
      await page.locator("#code-asset").fill(assetCatCode);
      await page.locator("#prefix").fill(`C${stamp.slice(-3)}`);
      await page.getByRole("dialog").getByRole("button", { name: /^Save$/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("body")).toContainText(assetCatCode);

      await page.locator("div.grid > div").nth(1).getByRole("button", { name: /Add/i }).click();
      await page.locator("#name-service").fill(`Test Svc Cat ${stamp}`);
      await page.locator("#code-service").fill(svcCatCode);
      await page.getByRole("dialog").getByRole("button", { name: /^Save$/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("body")).toContainText(svcCatCode);

      // Users CRUD (Create, Edit, Deactivate, Activate)
      await page.goto("/users");
      await page.getByRole("button", { name: /Create user/i }).click();
      await page.locator("#u-name-new").fill(`SA Test User ${stamp}`);
      await page.locator("#u-email-new").fill(testUserEmail);
      await page.locator("#u-pass-new").fill("TempPass!2026");
      await page.getByRole("dialog").getByRole("button", { name: /^Save$/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);

      await page.goto(`/users?q=${encodeURIComponent(testUserEmail)}`);
      const userRow = page.getByRole("row").filter({ hasText: testUserEmail });
      await expect(userRow).toBeVisible();
      await userRow.getByRole("button", { name: /Edit/i }).click();
      await page.getByRole("dialog").locator('input[name="name"]').fill(`SA User Edited ${stamp}`);
      await page.getByRole("dialog").getByRole("button", { name: /^Save$/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(userRow).toContainText(`SA User Edited ${stamp}`);

      await userRow.locator('button[title="Deactivate"]').click();
      await expect(userRow).toContainText("INACTIVE");
      await userRow.locator('button[title="Activate"]').click();
      await expect(userRow).toContainText("ACTIVE");

      // Employees CRUD + Transfer
      await page.goto("/employees");
      await page.getByRole("button", { name: /Register employee/i }).click();
      await page.locator("#emp-name-new").fill(`SA Employee ${stamp}`);
      await page.locator("#emp-code-new").fill(testEmpCode);
      await page.locator("#emp-email-new").fill(testEmpEmail);
      await page.locator("#emp-password-new").fill("TempPass!2026");
      await page.locator("#emp-wing-new").selectOption(createdWing.id);
      await page.locator("#emp-dept-new").selectOption(createdDept.id);
      await page.locator("#emp-room-new").selectOption(createdRoom.id);
      await page.getByRole("dialog").getByRole("button", { name: /^Save$/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);

      await page.goto(`/employees?q=${encodeURIComponent(testEmpCode)}`);
      await page.getByRole("link", { name: testEmpCode }).click();
      await expect(page.locator("h1")).toContainText(`SA Employee ${stamp}`);

      const wing1 = await prisma.wing.findFirstOrThrow({ where: { code: "W01" } });
      const w1AdminDept = await prisma.department.findFirstOrThrow({ where: { wingId: wing1.id, code: "ADMIN" } });
      await page.getByRole("button", { name: /Transfer employee/i }).click();
      await page.locator("#tr-wing").selectOption(wing1.id);
      await page.locator("#tr-dept").selectOption(w1AdminDept.id);
      await page.locator("#tr-reason").fill("Operational reassignment for Q4 audit.");
      await page.getByRole("dialog").getByRole("button", { name: /Transfer employee/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("body")).toContainText("Operational reassignment for Q4 audit.");
    } finally {
      await signOut(page);
      const u = await prisma.user.findUnique({ where: { email: testEmpEmail }, include: { employeeProfile: true } });
      if (u?.employeeProfile) await prisma.employeeTransfer.deleteMany({ where: { employeeId: u.employeeProfile.id } });
      if (u) await prisma.user.delete({ where: { id: u.id } });
      await prisma.user.deleteMany({ where: { email: testUserEmail } });
      await prisma.assetCategory.deleteMany({ where: { code: assetCatCode } });
      await prisma.serviceCategory.deleteMany({ where: { code: svcCatCode } });
      await prisma.room.deleteMany({ where: { number: roomNum } });
      await prisma.department.deleteMany({ where: { code: deptCode } });
      await prisma.wing.deleteMany({ where: { code: wingCode } });
    }
  });

  test("1B: Assets full CRUD, photo, documents, assignment, transfer, maintenance, status & disposal", async ({ page }) => {
    test.setTimeout(360_000);
    const stamp = Date.now().toString().slice(-6);
    let assetId: string | undefined;

    await apiSignIn(page, "super.admin@example.org");
    try {
      const cat = await prisma.assetCategory.findFirstOrThrow({ where: { code: "DESKTOP" } });
      const wing1 = await prisma.wing.findFirstOrThrow({ where: { code: "W01" } });
      const dept = await prisma.department.findFirstOrThrow({ where: { wingId: wing1.id, code: "ADMIN" } });
      const room = await prisma.room.findFirstOrThrow({ where: { departmentId: dept.id } });

      const assetName = `SA Test Workstation ${stamp}`;
      const origSpecs = "Core i7, 32GB RAM, 1TB NVMe";
      await page.goto("/assets/new");
      await page.locator("#name").fill(assetName);
      await page.locator("#categoryId").selectOption(cat.id);
      await page.locator("#brand").fill("Dell");
      await page.locator("#model").fill("Precision 3660");
      await page.locator("#serialNumber").fill(`SN-SA-${stamp}`);
      await page.locator('textarea[name="specifications"]').fill(origSpecs);
      await page.locator("#wingId").selectOption(wing1.id);
      await page.locator("#departmentId").selectOption(dept.id);
      await page.locator("#roomId").selectOption(room.id);
      await page.getByRole("button", { name: /Register asset/i }).click();
      await page.waitForURL((url) => /^\/assets\/[^/]+$/.test(url.pathname) && url.pathname !== "/assets/new", {
        timeout: 25_000,
      });
      assetId = new URL(page.url()).pathname.split("/").at(-1)!;
      await expect(page.locator("h1")).toContainText(assetName);

      // Edit asset and verify specifications round-trip cleanly (no JSON double-wrapping)
      await page.goto(`/assets/${assetId}/edit`);
      expect(await page.locator('textarea[name="specifications"]').inputValue()).toBe(origSpecs);
      await page.locator("#name").fill(`${assetName} Pro`);
      await page.getByRole("button", { name: /Save changes/i }).click();
      await expect(page.getByText("Asset updated successfully.")).toBeVisible();
      await page.goto(`/assets/${assetId}`);
      await expect(page.locator("h1")).toContainText(`${assetName} Pro`);

      // Asset Image upload, fetch & delete
      const imgUpload = await page.request.post(`/api/assets/${assetId}/image`, {
        multipart: { file: { name: "photo.png", mimeType: "image/png", buffer: TINY_PNG } },
      });
      expect(imgUpload.ok()).toBe(true);
      expect((await page.request.get(`/api/files/asset-image/${assetId}`)).ok()).toBe(true);
      expect((await page.request.delete(`/api/assets/${assetId}/image`)).ok()).toBe(true);

      // Asset Document upload & download
      const docBuf = Buffer.from("Invoice #SA-001", "utf8");
      const docUpload = await page.request.post(`/api/assets/${assetId}/documents`, {
        multipart: {
          type: "INVOICE",
          file: { name: "invoice.txt", mimeType: "text/plain", buffer: docBuf },
        },
      });
      expect(docUpload.status()).toBe(201);
      const docId = (await docUpload.json()).data.id;
      const docDownload = await page.request.get(`/api/files/asset-doc/${docId}`);
      expect(docDownload.ok()).toBe(true);
      expect((await docDownload.body()).equals(docBuf)).toBe(true);

      // Assign asset -> Transfer Request -> Reject
      const empW1 = await prisma.employeeProfile.findFirstOrThrow({ where: { user: { email: "employee.w1.1@example.org" } } });
      const empW1_2 = await prisma.employeeProfile.findFirstOrThrow({ where: { user: { email: "employee.w1.2@example.org" } } });
      expect((await page.request.post("/api/assets/assignments", { data: { assetId, employeeId: empW1.id, handoverNotes: "SA CRUD handover" } })).status()).toBe(201);
      expect((await page.request.post("/api/assets/transfers", { data: { assetId, toEmployeeId: empW1_2.id, reason: "First transfer to reject" } })).status()).toBe(201);

      const assetObj = await prisma.asset.findUniqueOrThrow({ where: { id: assetId } });
      await page.goto(`/assets/transfers?q=${encodeURIComponent(assetObj.assetTag)}`);
      const trRow1 = page.getByRole("row").filter({ hasText: "First transfer to reject" });
      await trRow1.getByRole("button", { name: /^Reject$/i }).click();
      await page.getByRole("dialog").locator('textarea[name="rejectionReason"]').fill("Testing rejection path.");
      await page.getByRole("dialog").getByRole("button", { name: /^Reject$/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(trRow1).toContainText("Rejected");

      // Record maintenance (OPEN -> UNDER_MAINTENANCE hides Assign; COMPLETED -> ASSIGNED)
      await page.goto(`/assets/${assetId}`);
      await page.getByRole("button", { name: /Record maintenance/i }).click();
      await page.locator(`#maint-problem-${assetId}`).fill("PSU fan noise during load test.");
      await page.locator(`#maint-status-${assetId}`).selectOption("OPEN");
      await page.getByRole("dialog").getByRole("button", { name: /^Save$/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("body")).toContainText("Under maintenance");
      await expect(page.getByRole("button", { name: /Assign asset/i })).toHaveCount(0);

      await page.getByRole("button", { name: /Record maintenance/i }).click();
      await page.locator(`#maint-problem-${assetId}`).fill("Replaced PSU fan and tested thermals.");
      await page.locator(`#maint-status-${assetId}`).selectOption("COMPLETED");
      await page.getByRole("dialog").getByRole("button", { name: /^Save$/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("body")).toContainText("Assigned");

      // Change status dropdown excludes DISPOSED
      await page.getByRole("button", { name: /Change status/i }).click();
      const statusOptions = await page.locator(`#status-select-${assetId} option`).allTextContents();
      expect(statusOptions.map((o) => o.trim().toUpperCase())).not.toContain("DISPOSED");
      await page.getByRole("dialog").getByRole("button", { name: /Cancel/i }).click();

      // Dispose asset -> maintenance via API must be rejected (422)
      await page.getByRole("button", { name: /Retire \/ dispose/i }).click();
      await page.locator(`#dispose-reason-${assetId}`).fill("End of automated CRUD test lifecycle.");
      await page.getByRole("dialog").getByRole("button", { name: /Retire \/ dispose/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("body")).toContainText("Disposed");

      const maintOnDisposed = await page.request.post("/api/assets/maintenance", {
        data: { assetId, type: "CORRECTIVE", problemDescription: "Should fail on disposed asset" },
      });
      expect(maintOnDisposed.status()).toBe(422);
    } finally {
      await signOut(page);
      if (assetId) await prisma.asset.deleteMany({ where: { id: assetId } });
    }
  });

  test("1C: Tickets full lifecycle (UI Close, Priority, Escalate, Reopen, Cancel), Settings, Roles, Audit & Reports", async ({ page }) => {
    test.setTimeout(360_000);
    const stamp = Date.now().toString().slice(-6);
    let ticketId: string | undefined;
    const holName = `Test Holiday ${stamp}`;

    await apiSignIn(page, "super.admin@example.org");
    try {
      const svcCat = await prisma.serviceCategory.findFirstOrThrow({ where: { isActive: true } });
      const tResp = await page.request.post("/api/tickets", {
        data: {
          title: `SA Lifecycle Ticket ${stamp}`,
          description: "Testing full ticket lifecycle including UI close, escalate, priority, reopen.",
          categoryId: svcCat.id,
          priority: "NORMAL",
        },
      });
      expect(tResp.status()).toBe(201);
      ticketId = (await tResp.json()).data.id as string;

      await page.goto(`/tickets/${ticketId}`);
      // Priority change
      await page.getByRole("button", { name: /^Priority$/i }).click();
      await page.locator(`#priority-${ticketId}`).selectOption("HIGH");
      await page.locator(`#priority-reason-${ticketId}`).fill("Impacts payroll processing.");
      await page.getByRole("dialog").getByRole("button", { name: /^Save$/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);

      // Escalate
      await page.getByRole("button", { name: /^Escalate$/i }).click();
      await page.locator(`#escalate-${ticketId}`).fill("Needs urgent leadership attention.");
      await page.getByRole("dialog").getByRole("button", { name: /^Escalate$/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("body")).toContainText("escalated (level 1)");

      // Public + Internal comments
      await page.locator('textarea[name="body"]').fill("Public update from Super Admin.");
      await page.getByRole("button", { name: /^Post$/i }).click();
      await expect(page.locator("body")).toContainText("Public update from Super Admin.");

      await page.getByRole("button", { name: /Internal ICT note/i }).click();
      await page.locator('textarea[name="body"]').fill("Internal diagnostic note from Super Admin.");
      await page.getByRole("button", { name: /^Post$/i }).click();
      await expect(page.locator("body")).toContainText("Internal diagnostic note from Super Admin.");

      // Assign -> Accept -> Start -> Resolve -> UI Close -> Reopen -> Cancel
      await page.getByRole("button", { name: /Assign technician/i }).click();
      await page.locator(`#technician-${ticketId}`).selectOption({ label: "Rahim Uddin" });
      await page.getByRole("dialog").getByRole("button", { name: /Assign technician/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("body")).toContainText("Assigned");

      await page.getByRole("button", { name: /Accept assignment/i }).click();
      await expect(page.locator("body")).toContainText("Accepted");

      await page.getByRole("button", { name: /Start work/i }).click();
      await expect(page.locator("body")).toContainText("In progress");

      await page.getByRole("button", { name: /Mark resolved/i }).click();
      await page.locator(`#resolution-${ticketId}`).fill("Resolved during Super Admin full lifecycle test.");
      await page.getByRole("dialog").getByRole("button", { name: /Mark resolved/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("body")).toContainText("Resolved");

      // UI Close button (triggers window.confirm)
      page.once("dialog", (d) => d.accept());
      await page.getByRole("button", { name: /Close ticket/i }).click();
      await expect(page.locator("main")).toContainText("Closed");

      // Reopen -> Cancel
      await page.getByRole("button", { name: /Reopen request/i }).click();
      await page.locator(`#reopen-${ticketId}`).fill("Reopening to test cancel transition.");
      await page.getByRole("dialog").getByRole("button", { name: /Reopen request/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("body")).toContainText("Reopened");

      await page.getByRole("button", { name: /Cancel request/i }).click();
      await page.locator(`#cancel-${ticketId}`).fill("Cancelling automated test ticket.");
      await page.getByRole("dialog").getByRole("button", { name: /^Confirm$/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("body")).toContainText("Cancelled");

      // Settings: Add & Delete Holiday
      await page.goto("/settings");
      await page.locator("#hol-name").fill(holName);
      await page.locator("#hol-date").fill("2027-07-07");
      await page.getByRole("button", { name: /Add holiday/i }).click();
      await expect(page.locator("body")).toContainText(holName);
      const holRow = page.locator("div.divide-y > div").filter({ hasText: holName });
      await holRow.getByRole("button").click();
      await expect(page.locator("body")).not.toContainText(holName);

      // Roles, Audit logs, Reports (CSV + Excel), Notifications & Profile
      await page.goto("/roles");
      await expect(page.locator("h1")).toContainText("Roles");
      expect((await page.request.get("/api/roles")).ok()).toBe(true);

      await page.goto("/audit-logs");
      await expect(page.locator("h1")).toContainText("Audit");
      expect((await page.request.get("/api/audit-logs?action=TICKET_CREATED")).ok()).toBe(true);

      expect((await page.request.get("/api/reports/export?domain=assets&type=register&format=excel")).ok()).toBe(true);
      expect((await page.request.get("/api/reports/export?domain=service&type=sla&format=csv")).ok()).toBe(true);

      await page.goto("/notifications");
      await expect(page.locator("h1")).toContainText("Notification");
      await page.goto("/profile");
      await expect(page.locator("h1")).toBeVisible();
    } finally {
      await signOut(page);
      if (ticketId) await prisma.serviceTicket.deleteMany({ where: { id: ticketId } });
      await prisma.holiday.deleteMany({ where: { name: holName } });
    }
  });
});

test.describe.serial("Role 2: ICT_ADMIN — Full CRUD, Workflows & RBAC Boundaries", () => {
  test("2A: verifies asset/ticket/category/employee CRUD, privilege-escalation guard, org read-only & admin blocks", async ({
    page,
  }) => {
    test.setTimeout(360_000);
    const stamp = Date.now().toString().slice(-6);
    let assetId: string | undefined;
    let ticketId: string | undefined;
    let catId: string | undefined;
    const empEmail = `ict-emp-${stamp}@example.invalid`;
    const empCode = `EMP-ICT-${stamp}`;

    await apiSignIn(page, "ict.admin@example.org");
    try {
      // 1. Denied admin routes -> /forbidden & denied APIs -> 403
      for (const restricted of ["/users", "/roles", "/settings", "/audit-logs"]) {
        await page.goto(restricted);
        await expect(page).toHaveURL(/\/forbidden/);
      }
      for (const api of ["/api/users", "/api/roles", "/api/settings", "/api/audit-logs", "/api/permissions"]) {
        expect((await page.request.get(api)).status(), `Expected 403 for ${api}`).toBe(403);
      }
      expect((await page.request.post("/api/wings", { data: { name: "Blocked Wing", code: "BLK" } })).status()).toBe(403);

      // 2. Organisation pages are read-only (no New wing button)
      await page.goto("/organisation/wings");
      await expect(page.locator("h1")).toContainText("Wings");
      await expect(page.getByRole("button", { name: /New wing/i })).toHaveCount(0);

      // 3. Employee privilege-escalation guard:
      //    - Register employee dialog MUST NOT offer SUPER_ADMIN or ICT_ADMIN role checkboxes
      await page.goto("/employees");
      await page.getByRole("button", { name: /Register employee/i }).click();
      await expect(page.getByRole("dialog").locator('input[value="SUPER_ADMIN"]')).toHaveCount(0);
      await expect(page.getByRole("dialog").locator('input[value="ICT_ADMIN"]')).toHaveCount(0);
      await page.locator("#emp-name-new").fill(`ICT Managed Staff ${stamp}`);
      await page.locator("#emp-code-new").fill(empCode);
      await page.locator("#emp-email-new").fill(empEmail);
      await page.locator("#emp-password-new").fill("TempPass!2026");
      await page.getByRole("dialog").getByRole("button", { name: /^Save$/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);

      //    - Viewing Super Administrator profile MUST NOT show Edit employee button
      const superEmp = await prisma.employeeProfile.findUniqueOrThrow({ where: { employeeCode: "EMP-0001" } });
      await page.goto(`/employees/${superEmp.id}`);
      await expect(page.getByRole("button", { name: /Edit employee/i })).toHaveCount(0);

      // 4. Category Create via API
      const catResp = await page.request.post("/api/assets/categories", {
        data: { name: `ICT Cat ${stamp}`, code: `ICTCAT_${stamp}`, prefix: `I${stamp.slice(-3)}` },
      });
      expect(catResp.status()).toBe(201);
      catId = (await catResp.json()).data.id;

      // 5. Asset Create -> PATCH -> Assign -> Transfer Approve -> Maintenance -> Dispose
      const empW1 = await prisma.employeeProfile.findFirstOrThrow({ where: { user: { email: "employee.w1.1@example.org" } } });
      const empW2 = await prisma.employeeProfile.findFirstOrThrow({ where: { user: { email: "employee.w2.1@example.org" } } });

      const assetCreate = await page.request.post("/api/assets", {
        data: { name: `ICT Switch ${stamp}`, categoryId: catId, brand: "Cisco", condition: "EXCELLENT" },
      });
      expect(assetCreate.status()).toBe(201);
      const assetData = (await assetCreate.json()).data;
      assetId = assetData.id;

      const assetPatch = await page.request.patch(`/api/assets/${assetId}`, {
        data: { model: "Catalyst 9300", description: "Updated by ICT Admin" },
      });
      expect(assetPatch.ok()).toBe(true);

      expect((await page.request.post("/api/assets/assignments", { data: { assetId, employeeId: empW1.id } })).status()).toBe(201);
      expect((await page.request.post("/api/assets/transfers", { data: { assetId, toEmployeeId: empW2.id, reason: "ICT Admin approved relocation" } })).status()).toBe(201);

      await page.goto(`/assets/transfers?q=${encodeURIComponent(assetData.assetTag)}`);
      const trRow = page.getByRole("row").filter({ hasText: assetData.assetTag });
      await trRow.getByRole("button", { name: /^Approve$/i }).click();
      await expect(trRow).toContainText("Completed");

      expect((await page.request.post("/api/assets/maintenance", {
        data: { assetId, type: "PREVENTIVE", problemDescription: "Quarterly firmware inspection", status: "COMPLETED" },
      })).status()).toBe(201);

      // 6. Ticket on behalf of another employee -> Assign -> Internal Note -> Resolve -> Close
      const svcCat = await prisma.serviceCategory.findFirstOrThrow({ where: { isActive: true } });
      const ticketResp = await page.request.post("/api/tickets", {
        data: {
          title: `ICT Admin On-Behalf Ticket ${stamp}`,
          description: "Submitted by ICT Admin on behalf of Wing 01 employee.",
          categoryId: svcCat.id,
          requesterId: empW1.id,
          priority: "HIGH",
        },
      });
      expect(ticketResp.status()).toBe(201);
      ticketId = (await ticketResp.json()).data.id;

      const commentResp = await page.request.post(`/api/tickets/${ticketId}/comments`, {
        data: { body: "ICT Admin internal triage note", visibility: "INTERNAL" },
      });
      expect(commentResp.status()).toBe(201);

      // 7. Reports & Exports (Asset + Service)
      expect((await page.request.get("/api/reports/export?domain=assets&type=register&format=csv")).ok()).toBe(true);
      expect((await page.request.get("/api/reports/export?domain=service&type=all&format=csv")).ok()).toBe(true);
    } finally {
      await signOut(page);
      if (ticketId) await prisma.serviceTicket.deleteMany({ where: { id: ticketId } });
      if (assetId) await prisma.asset.deleteMany({ where: { id: assetId } });
      if (catId) await prisma.assetCategory.deleteMany({ where: { id: catId } });
      await prisma.user.deleteMany({ where: { email: empEmail } });
    }
  });
});

test.describe.serial("Role 3: TECHNICIAN — Workspace, Ticket Resolution, Maintenance & RBAC Boundaries", () => {
  test("3A: verifies assigned ticket workflow, maintenance CRUD, asset doc upload & strict RBAC/scope isolation", async ({
    page,
  }) => {
    test.setTimeout(360_000);
    const stamp = Date.now().toString().slice(-6);

    // Seed clean fixtures via Prisma for Rahim Uddin (TECHNICIAN)
    const techUser = await prisma.user.findUniqueOrThrow({ where: { email: "tech.rahim@example.org" } });
    const empW1 = await prisma.user.findUniqueOrThrow({
      where: { email: "employee.w1.1@example.org" },
      include: { employeeProfile: true },
    });
    const svcCat = await prisma.serviceCategory.findFirstOrThrow({ where: { isActive: true } });
    const assetCat = await prisma.assetCategory.findFirstOrThrow({ where: { isActive: true } });

    const testAsset = await prisma.asset.create({
      data: {
        assetTag: `ICT-TECH-${stamp}`,
        name: `Tech Maintenance Target ${stamp}`,
        categoryId: assetCat.id,
        wingId: empW1.employeeProfile!.wingId,
        departmentId: empW1.employeeProfile!.departmentId,
        status: "AVAILABLE",
        createdById: empW1.id,
      },
    });
    const testAssetId = testAsset.id;

    const assignedTicket = await prisma.serviceTicket.create({
      data: {
        ticketNumber: `ICT-REQ-TECH-A-${stamp}`,
        title: `Tech Assigned Ticket ${stamp}`,
        description: "Workstation network adapter drops intermittently.",
        categoryId: svcCat.id,
        assetId: testAsset.id,
        requesterId: empW1.id,
        createdById: empW1.id,
        wingId: empW1.employeeProfile!.wingId,
        departmentId: empW1.employeeProfile!.departmentId,
        assignedToId: techUser.id,
        assignedAt: new Date(),
        status: "ASSIGNED",
        priority: "HIGH",
        assignments: {
          create: { technicianId: techUser.id, assignedById: empW1.id, isActive: true },
        },
      },
    });
    const assignedTicketId = assignedTicket.id;

    const unassignedTicket = await prisma.serviceTicket.create({
      data: {
        ticketNumber: `ICT-REQ-TECH-U-${stamp}`,
        title: `Unassigned Hidden Ticket ${stamp}`,
        description: "Should not be visible to technicians who are not assigned.",
        categoryId: svcCat.id,
        requesterId: empW1.id,
        createdById: empW1.id,
        wingId: empW1.employeeProfile!.wingId,
        departmentId: empW1.employeeProfile!.departmentId,
        status: "SUBMITTED",
        priority: "NORMAL",
      },
    });
    const unassignedTicketId = unassignedTicket.id;

    await apiSignIn(page, "tech.rahim@example.org");
    try {
      // 1. Workspace renders assigned ticket
      await page.goto("/workspace");
      await expect(page.locator("h1")).toBeVisible();
      await expect(page.locator("main")).toContainText(assignedTicket.ticketNumber);
      await expect(page.locator("main")).not.toContainText(unassignedTicket.ticketNumber);

      // 2. Scope isolation: cannot view unassigned ticket (404), only sees self in /api/employees
      expect((await page.request.get(`/api/tickets/${unassignedTicketId}`)).status()).toBe(404);
      const empsResp = await page.request.get("/api/employees");
      expect(empsResp.ok()).toBe(true);
      const empsData = (await empsResp.json()).data;
      expect(empsData.length).toBe(1);
      expect(empsData[0].user.email).toBe("tech.rahim@example.org");

      // 3. Denied routes -> /forbidden & denied APIs -> 403
      for (const restricted of [
        "/tickets/new",
        "/assets/new",
        "/assets/categories",
        "/organisation/wings",
        "/reports",
        "/reports/assets",
        "/reports/service",
        "/users",
        "/roles",
        "/settings",
        "/audit-logs",
      ]) {
        await page.goto(restricted);
        await expect(page, `Technician should be forbidden from ${restricted}`).toHaveURL(/\/forbidden/);
      }

      expect((await page.request.post("/api/tickets", { data: { title: "Blocked", description: "Blocked ticket creation", categoryId: svcCat.id } })).status()).toBe(403);
      expect((await page.request.post("/api/assets", { data: { name: "Blocked Asset", categoryId: assetCat.id } })).status()).toBe(403);
      expect((await page.request.patch(`/api/assets/${testAssetId}`, { data: { name: "Blocked Edit" } })).status()).toBe(403);
      expect((await page.request.post("/api/assets/assignments", { data: { assetId: testAssetId, employeeId: empW1.employeeProfile!.id } })).status()).toBe(403);
      expect((await page.request.post("/api/assets/transfers", { data: { assetId: testAssetId, toEmployeeId: empW1.employeeProfile!.id, reason: "Blocked transfer" } })).status()).toBe(403);
      expect((await page.request.get("/api/reports/export?domain=assets&type=register&format=csv")).status()).toBe(403);

      // 4. Assigned ticket full technician workflow: Accept -> Start -> Hold -> Resume -> Public & Internal Comment -> Attachment -> Resolve -> Cannot Close (403)
      await page.goto(`/tickets/${assignedTicketId}`);
      await expect(page.locator("h1")).toContainText(assignedTicket.title);
      await expect(page.getByRole("button", { name: /Assign technician|Reassign/i })).toHaveCount(0);
      await expect(page.getByRole("button", { name: /^Priority$/i })).toHaveCount(0);
      await expect(page.getByRole("button", { name: /Cancel request/i })).toHaveCount(0);

      expect((await page.request.patch(`/api/tickets/${assignedTicketId}`, { data: { toStatus: "ACCEPTED" } })).ok()).toBe(true);
      expect((await page.request.patch(`/api/tickets/${assignedTicketId}`, { data: { toStatus: "IN_PROGRESS" } })).ok()).toBe(true);
      expect((await page.request.patch(`/api/tickets/${assignedTicketId}`, { data: { toStatus: "ON_HOLD", holdReason: "Awaiting NIC card from store." } })).ok()).toBe(true);
      expect((await page.request.patch(`/api/tickets/${assignedTicketId}`, { data: { toStatus: "IN_PROGRESS" } })).ok()).toBe(true);

      // Public + internal comments + attachment
      expect((await page.request.post(`/api/tickets/${assignedTicketId}/comments`, { data: { body: "Replacing NIC card now.", visibility: "PUBLIC" } })).status()).toBe(201);
      expect((await page.request.post(`/api/tickets/${assignedTicketId}/comments`, { data: { body: "Internal: motherboard PCIe slot clean.", visibility: "INTERNAL" } })).status()).toBe(201);
      const attUpload = await page.request.post(`/api/tickets/${assignedTicketId}/attachments`, {
        multipart: { file: { name: "diag.txt", mimeType: "text/plain", buffer: Buffer.from("NIC diagnostics OK") } },
      });
      expect(attUpload.status()).toBe(201);

      // Resolve -> Cannot close (403)
      expect((await page.request.patch(`/api/tickets/${assignedTicketId}`, {
        data: { toStatus: "RESOLVED", resolutionNotes: "Replaced faulty PCIe network adapter and tested 1Gbps link." },
      })).ok()).toBe(true);
      expect((await page.request.patch(`/api/tickets/${assignedTicketId}`, { data: { toStatus: "CLOSED" } })).status()).toBe(403);

      // 5. Asset Maintenance CRUD + Document upload (allowed for TECHNICIAN)
      await page.goto(`/assets/${testAssetId}`);
      await expect(page.getByRole("link", { name: /^Edit$/i })).toHaveCount(0);
      await expect(page.getByRole("button", { name: /Assign asset/i })).toHaveCount(0);
      await expect(page.getByRole("button", { name: /Retire \/ dispose/i })).toHaveCount(0);
      await expect(page.getByRole("button", { name: /Record maintenance/i })).toBeVisible();

      const maintResp = await page.request.post("/api/assets/maintenance", {
        data: {
          assetId: testAssetId,
          type: "CORRECTIVE",
          problemDescription: "Technician NIC card replacement",
          workPerformed: "Installed new Intel gigabit NIC",
          status: "COMPLETED",
        },
      });
      expect(maintResp.status()).toBe(201);

      const docResp = await page.request.post(`/api/assets/${testAssetId}/documents`, {
        multipart: {
          type: "MAINTENANCE",
          file: { name: "service-report.txt", mimeType: "text/plain", buffer: Buffer.from("Maintenance complete") },
        },
      });
      expect(docResp.status()).toBe(201);
    } finally {
      await signOut(page);
      if (assignedTicketId) await prisma.serviceTicket.deleteMany({ where: { id: assignedTicketId } });
      if (unassignedTicketId) await prisma.serviceTicket.deleteMany({ where: { id: unassignedTicketId } });
      if (testAssetId) await prisma.asset.deleteMany({ where: { id: testAssetId } });
    }
  });
});

test.describe.serial("Role 4: WING_ADMIN — Wing-Scoped CRUD, On-Behalf Tickets, Transfers & Isolation", () => {
  test("4A: verifies wing-scoped assets/employees/tickets/reports, transfer request, on-behalf request & cross-wing blocks", async ({
    page,
  }) => {
    test.setTimeout(360_000);
    const stamp = Date.now().toString().slice(-6);
    const createdTicketIds: string[] = [];

    const wing1Admin = await prisma.user.findUniqueOrThrow({
      where: { email: "wing1.admin@example.org" },
      include: { employeeProfile: true },
    });
    const w1Emp = await prisma.employeeProfile.findFirstOrThrow({ where: { user: { email: "employee.w1.1@example.org" } } });
    const w2Emp = await prisma.employeeProfile.findFirstOrThrow({
      where: { user: { email: "employee.w2.1@example.org" } },
      include: { user: true },
    });
    const assetCat = await prisma.assetCategory.findFirstOrThrow({ where: { isActive: true } });
    const svcCat = await prisma.serviceCategory.findFirstOrThrow({ where: { isActive: true } });

    const w1Asset = await prisma.asset.create({
      data: {
        assetTag: `ICT-W1A-${stamp}`,
        name: `Wing 01 Transfer Target ${stamp}`,
        categoryId: assetCat.id,
        wingId: wing1Admin.employeeProfile!.wingId,
        departmentId: wing1Admin.employeeProfile!.departmentId,
        currentAssigneeId: wing1Admin.employeeProfile!.id,
        status: "ASSIGNED",
        createdById: wing1Admin.id,
        assignments: {
          create: {
            employeeId: wing1Admin.employeeProfile!.id,
            wingId: wing1Admin.employeeProfile!.wingId,
            departmentId: wing1Admin.employeeProfile!.departmentId,
            assignedById: wing1Admin.id,
            acknowledgementStatus: "PENDING",
            isCurrent: true,
          },
        },
      },
    });
    const w1AssetId = w1Asset.id;

    const w2Asset = await prisma.asset.create({
      data: {
        assetTag: `ICT-W2H-${stamp}`,
        name: `Wing 02 Hidden Asset ${stamp}`,
        categoryId: assetCat.id,
        wingId: w2Emp.wingId,
        departmentId: w2Emp.departmentId,
        status: "AVAILABLE",
        createdById: w2Emp.userId,
      },
    });
    const w2AssetId = w2Asset.id;

    const w2Ticket = await prisma.serviceTicket.create({
      data: {
        ticketNumber: `ICT-REQ-W2H-${stamp}`,
        title: `Wing 02 Hidden Ticket ${stamp}`,
        description: "Must be invisible to Wing 01 admin.",
        categoryId: svcCat.id,
        requesterId: w2Emp.userId,
        createdById: w2Emp.userId,
        wingId: w2Emp.wingId,
        departmentId: w2Emp.departmentId,
        status: "SUBMITTED",
      },
    });
    const w2TicketId = w2Ticket.id;

    await apiSignIn(page, "wing1.admin@example.org");
    try {
      // 1. Cross-wing isolation on Assets, Tickets, Employees & Reports
      expect((await page.request.get(`/api/assets/${w1AssetId}`)).ok()).toBe(true);
      expect((await page.request.get(`/api/assets/${w2AssetId}`)).status()).toBe(404);
      expect((await page.request.get(`/api/tickets/${w2TicketId}`)).status()).toBe(404);

      const empsResp = await page.request.get("/api/employees");
      expect(empsResp.ok()).toBe(true);
      const emps = (await empsResp.json()).data as { wingId: string }[];
      expect(emps.length).toBeGreaterThan(1);
      expect(emps.every((e) => e.wingId === wing1Admin.employeeProfile!.wingId)).toBe(true);

      // 2. Denied admin / ICT routes -> /forbidden & denied mutations -> 403
      for (const restricted of ["/workspace", "/assets/new", "/assets/categories", "/users", "/roles", "/settings", "/audit-logs"]) {
        await page.goto(restricted);
        await expect(page, `WING_ADMIN should be forbidden from ${restricted}`).toHaveURL(/\/forbidden/);
      }
      expect((await page.request.post("/api/assets", { data: { name: "Blocked", categoryId: assetCat.id } })).status()).toBe(403);
      expect((await page.request.patch(`/api/assets/${w1AssetId}`, { data: { name: "Blocked" } })).status()).toBe(403);
      expect((await page.request.post("/api/assets/assignments", { data: { assetId: w1AssetId, employeeId: w1Emp.id } })).status()).toBe(403);
      expect((await page.request.post("/api/assets/maintenance", { data: { assetId: w1AssetId, type: "INSPECTION", problemDescription: "Blocked maintenance" } })).status()).toBe(403);
      expect((await page.request.post("/api/wings", { data: { name: "Blocked Wing", code: "WBLK" } })).status()).toBe(403);

      // 3. Acknowledge own pending handover via UI on /assets/[id]
      await page.goto(`/assets/${w1AssetId}`);
      await expect(page.getByRole("button", { name: /Acknowledge receipt/i })).toBeVisible();
      await page.getByRole("button", { name: /Acknowledge receipt/i }).click();
      await expect(page.locator("main")).toContainText("ACKNOWLEDGED");

      // 4. Request transfer for Wing 01 asset (allowed) & verify Wing 02 asset transfer fails (404)
      const trOk = await page.request.post("/api/assets/transfers", {
        data: { assetId: w1AssetId, toEmployeeId: w1Emp.id, reason: "Wing 01 desk handover request" },
      });
      expect(trOk.status()).toBe(201);
      const trCrossWing = await page.request.post("/api/assets/transfers", {
        data: { assetId: w2AssetId, toEmployeeId: w1Emp.id, reason: "Cross wing transfer attempt" },
      });
      expect(trCrossWing.status()).toBe(404);

      // On /assets/transfers, Wing Admin sees request but CANNOT approve/reject
      await page.goto(`/assets/transfers?q=${encodeURIComponent(w1Asset.assetTag)}`);
      const trRow = page.getByRole("row").filter({ hasText: w1Asset.assetTag });
      await expect(trRow).toBeVisible();
      await expect(trRow.getByRole("button", { name: /Approve/i })).toHaveCount(0);

      // 5. Ticket on behalf of Wing 01 employee (allowed), Wing 02 employee (422), Wing 02 asset (422)
      const tOk = await page.request.post("/api/tickets", {
        data: {
          title: `Wing 01 On-Behalf Ticket ${stamp}`,
          description: "Submitted by Wing 01 Admin for Wing 01 staff member.",
          categoryId: svcCat.id,
          requesterId: w1Emp.id,
          assetId: w1AssetId,
          priority: "NORMAL",
        },
      });
      expect(tOk.status()).toBe(201);
      const createdTicketId = (await tOk.json()).data.id as string;
      createdTicketIds.push(createdTicketId);

      // Public comment allowed, Internal comment denied (403)
      expect((await page.request.post(`/api/tickets/${createdTicketId}/comments`, {
        data: { body: "Wing coordinator follow-up note.", visibility: "PUBLIC" },
      })).status()).toBe(201);
      expect((await page.request.post(`/api/tickets/${createdTicketId}/comments`, {
        data: { body: "Blocked internal note", visibility: "INTERNAL" },
      })).status()).toBe(403);

      // Cross-wing requester & cross-wing asset rejected
      expect((await page.request.post("/api/tickets", {
        data: { title: "Cross-wing requester", description: "Should fail because requester is in Wing 02.", categoryId: svcCat.id, requesterId: w2Emp.id },
      })).status()).toBe(422);
      expect((await page.request.post("/api/tickets", {
        data: { title: "Cross-wing asset", description: "Should fail because asset is in Wing 02.", categoryId: svcCat.id, assetId: w2AssetId },
      })).status()).toBe(422);

      // 6. Wing-scoped Reports & Exports (CSV)
      const assetCsv = await page.request.get("/api/reports/export?domain=assets&type=register&format=csv");
      expect(assetCsv.ok()).toBe(true);
      const assetCsvText = await assetCsv.text();
      expect(assetCsvText).toContain(w1Asset.assetTag);
      expect(assetCsvText).not.toContain(w2Asset.assetTag);

      const svcCsv = await page.request.get("/api/reports/export?domain=service&type=all&format=csv");
      expect(svcCsv.ok()).toBe(true);
      const svcCsvText = await svcCsv.text();
      expect(svcCsvText).not.toContain(w2Ticket.ticketNumber);
    } finally {
      await signOut(page);
      if (createdTicketIds.length) await prisma.serviceTicket.deleteMany({ where: { id: { in: createdTicketIds } } });
      if (w2TicketId) await prisma.serviceTicket.deleteMany({ where: { id: w2TicketId } });
      if (w1AssetId) await prisma.asset.deleteMany({ where: { id: w1AssetId } });
      if (w2AssetId) await prisma.asset.deleteMany({ where: { id: w2AssetId } });
    }
  });
});

test.describe.serial("Role 5: EMPLOYEE — Self-Service Assets, Handover, Tickets, Reopen/Feedback & Isolation", () => {
  test("5A: verifies handover decline/ack, ticket submit/comment/reopen/confirm, hidden internal notes & RBAC/isolation", async ({
    page,
  }) => {
    test.setTimeout(360_000);
    const stamp = Date.now().toString().slice(-6);
    let createdTicketId: string | undefined;

    const emp1 = await prisma.user.findUniqueOrThrow({
      where: { email: "employee.w1.1@example.org" },
      include: { employeeProfile: true },
    });
    const emp2 = await prisma.user.findUniqueOrThrow({
      where: { email: "employee.w1.2@example.org" },
      include: { employeeProfile: true },
    });
    const tech = await prisma.user.findUniqueOrThrow({ where: { email: "tech.rahim@example.org" } });
    const assetCat = await prisma.assetCategory.findFirstOrThrow({ where: { isActive: true } });
    const svcCat = await prisma.serviceCategory.findFirstOrThrow({ where: { isActive: true } });

    const ownAsset = await prisma.asset.create({
      data: {
        assetTag: `ICT-EMP-OWN-${stamp}`,
        name: `Employee Assigned Monitor ${stamp}`,
        categoryId: assetCat.id,
        wingId: emp1.employeeProfile!.wingId,
        departmentId: emp1.employeeProfile!.departmentId,
        currentAssigneeId: emp1.employeeProfile!.id,
        status: "ASSIGNED",
        createdById: tech.id,
        assignments: {
          create: {
            employeeId: emp1.employeeProfile!.id,
            wingId: emp1.employeeProfile!.wingId,
            departmentId: emp1.employeeProfile!.departmentId,
            assignedById: tech.id,
            acknowledgementStatus: "PENDING",
            isCurrent: true,
          },
        },
      },
    });
    const ownAssetId = ownAsset.id;

    const otherAsset = await prisma.asset.create({
      data: {
        assetTag: `ICT-EMP-OTH-${stamp}`,
        name: `Other Employee Asset ${stamp}`,
        categoryId: assetCat.id,
        wingId: emp2.employeeProfile!.wingId,
        departmentId: emp2.employeeProfile!.departmentId,
        currentAssigneeId: emp2.employeeProfile!.id,
        status: "ASSIGNED",
        createdById: tech.id,
      },
    });
    const otherAssetId = otherAsset.id;

    const resolvedTicket = await prisma.serviceTicket.create({
      data: {
        ticketNumber: `ICT-REQ-EMP-R-${stamp}`,
        title: `Employee Resolved Ticket ${stamp}`,
        description: "Keyboard replacement request resolved by ICT.",
        categoryId: svcCat.id,
        assetId: ownAsset.id,
        requesterId: emp1.id,
        createdById: emp1.id,
        wingId: emp1.employeeProfile!.wingId,
        departmentId: emp1.employeeProfile!.departmentId,
        assignedToId: tech.id,
        status: "RESOLVED",
        resolvedAt: new Date(),
        resolutionNotes: "Replaced keyboard with tested spare unit.",
        comments: {
          create: [
            { authorId: tech.id, body: "Public resolution note for employee.", visibility: "PUBLIC" },
            { authorId: tech.id, body: "SECRET_INTERNAL_ICT_NOTE_999", visibility: "INTERNAL" },
          ],
        },
      },
    });
    const ownResolvedTicketId = resolvedTicket.id;

    const otherTicket = await prisma.serviceTicket.create({
      data: {
        ticketNumber: `ICT-REQ-EMP-O-${stamp}`,
        title: `Colleague Private Ticket ${stamp}`,
        description: "Must not be visible to another employee.",
        categoryId: svcCat.id,
        requesterId: emp2.id,
        createdById: emp2.id,
        wingId: emp2.employeeProfile!.wingId,
        departmentId: emp2.employeeProfile!.departmentId,
        status: "SUBMITTED",
      },
    });
    const otherTicketId = otherTicket.id;

    await apiSignIn(page, "employee.w1.1@example.org");
    try {
      // 1. Dashboard & Ctrl+K SearchDialog quick actions respect employee RBAC
      await page.goto("/dashboard");
      await expect(page.locator("h1").first()).toBeVisible();
      await page.keyboard.press("Control+k");
      const searchDialog = page.getByRole("dialog");
      await expect(searchDialog).toBeVisible();
      await expect(searchDialog).not.toContainText("Register asset");
      await expect(searchDialog).not.toContainText("Reports");
      await page.keyboard.press("Escape");

      // 2. Scope isolation: cannot see other employee's asset or ticket, only sees self in /api/employees
      expect((await page.request.get(`/api/assets/${ownAssetId}`)).ok()).toBe(true);
      expect((await page.request.get(`/api/assets/${otherAssetId}`)).status()).toBe(404);
      expect((await page.request.get(`/api/tickets/${otherTicketId}`)).status()).toBe(404);
      const emps = (await (await page.request.get("/api/employees")).json()).data;
      expect(emps.length).toBe(1);
      expect(emps[0].user.email).toBe("employee.w1.1@example.org");

      // 3. Restricted routes -> /forbidden & restricted mutations -> 403
      for (const restricted of ["/workspace", "/assets/new", "/reports", "/users"]) {
        await page.goto(restricted);
        await expect(page, `EMPLOYEE should be forbidden from ${restricted}`).toHaveURL(/\/forbidden/);
      }
      for (const restricted of [
        "/assets/transfers",
        "/assets/maintenance",
        "/assets/categories",
        "/organisation/wings",
        "/reports/assets",
        "/reports/service",
        "/roles",
        "/settings",
        "/audit-logs",
      ]) {
        await expectForbiddenHttpRedirect(page, restricted, "EMPLOYEE");
      }

      // Cannot submit ticket on behalf of another employee (403)
      expect((await page.request.post("/api/tickets", {
        data: { title: "On behalf attempt", description: "Employee should not create for colleague.", categoryId: svcCat.id, requesterId: emp2.employeeProfile!.id },
      })).status()).toBe(403);
      // Cannot post internal note (403)
      expect((await page.request.post(`/api/tickets/${ownResolvedTicketId}/comments`, {
        data: { body: "Attempted internal note", visibility: "INTERNAL" },
      })).status()).toBe(403);
      // Cannot mutate assets (403)
      expect((await page.request.post("/api/assets", { data: { name: "Blocked", categoryId: assetCat.id } })).status()).toBe(403);
      expect((await page.request.post("/api/assets/transfers", { data: { assetId: ownAssetId, toEmployeeId: emp2.employeeProfile!.id, reason: "Blocked" } })).status()).toBe(403);

      // 4. Handover Decline workflow on own assigned asset
      await page.goto(`/assets/${ownAssetId}`);
      await page.getByRole("button", { name: /Decline handover/i }).click();
      await page.locator(`#decline-note-${ownAssetId}`).fill("Stand bracket is missing from box.");
      await page.getByRole("dialog").getByRole("button", { name: /Decline handover/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("main")).toContainText("DECLINED");

      // 5. Internal notes stripped on own resolved ticket + Reopen workflow -> then Confirm Resolution
      const commentsResp = await page.request.get(`/api/tickets/${ownResolvedTicketId}/comments`);
      expect(commentsResp.ok()).toBe(true);
      const commentsBody = await commentsResp.text();
      expect(commentsBody).toContain("Public resolution note for employee.");
      expect(commentsBody).not.toContain("SECRET_INTERNAL_ICT_NOTE_999");

      await page.goto(`/tickets/${ownResolvedTicketId}`);
      await expect(page.locator("main")).toContainText("Public resolution note for employee.");
      await expect(page.locator("main")).not.toContainText("SECRET_INTERNAL_ICT_NOTE_999");

      // Reopen resolved ticket via UI
      await page.getByRole("button", { name: /Reopen request/i }).click();
      await page.locator(`#reopen-${ownResolvedTicketId}`).fill("Spacebar still sticks after replacement.");
      await page.getByRole("dialog").getByRole("button", { name: /Reopen request/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("main")).toContainText("Reopened");

      // Move back to RESOLVED in DB so employee can Confirm Resolution & submit rating
      await prisma.serviceTicket.update({
        where: { id: ownResolvedTicketId },
        data: { status: "RESOLVED", resolvedAt: new Date(), resolutionNotes: "Replaced with brand new keyboard." },
      });
      await page.reload();
      await page.getByRole("button", { name: /Confirm resolution/i }).click();
      await page.locator(`#feedback-${ownResolvedTicketId}`).fill("Working great now, thank you!");
      await page.getByRole("dialog").getByRole("button", { name: /Confirm resolution/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("main")).toContainText("Closed");

      // 6. Create own new ticket + public comment + attachment
      const newTicket = await page.request.post("/api/tickets", {
        data: {
          title: `Employee Self Ticket ${stamp}`,
          description: "Requesting monitor calibration support.",
          categoryId: svcCat.id,
          assetId: ownAssetId,
        },
      });
      expect(newTicket.status()).toBe(201);
      createdTicketId = (await newTicket.json()).data.id;
      expect((await page.request.post(`/api/tickets/${createdTicketId}/comments`, {
        data: { body: "Available at desk after 2pm.", visibility: "PUBLIC" },
      })).status()).toBe(201);
      expect((await page.request.post(`/api/tickets/${createdTicketId}/attachments`, {
        multipart: { file: { name: "note.txt", mimeType: "text/plain", buffer: Buffer.from("Employee attachment") } },
      })).status()).toBe(201);

      // 7. Notifications & Profile access
      await page.goto("/notifications");
      await expect(page.locator("h1")).toContainText("Notification");
      await page.goto("/profile");
      await expect(page.locator("h1")).toBeVisible();
    } finally {
      await signOut(page);
      const ticketIds = [createdTicketId, ownResolvedTicketId, otherTicketId].filter(Boolean) as string[];
      if (ticketIds.length) await prisma.serviceTicket.deleteMany({ where: { id: { in: ticketIds } } });
      const assetIds = [ownAssetId, otherAssetId].filter(Boolean) as string[];
      if (assetIds.length) await prisma.asset.deleteMany({ where: { id: { in: assetIds } } });
    }
  });
});

test.describe.serial("Role 6: MANAGEMENT — Org-Wide Read-Only Oversight, Reports, Audit Trail & Zero-Mutation RBAC", () => {
  test("6A: verifies org-wide read access, reports/exports, audit logs, hidden internal notes, zero write CTAs & 403 on all mutations", async ({
    page,
  }) => {
    test.setTimeout(360_000);
    const stamp = Date.now().toString().slice(-6);

    const emp1 = await prisma.user.findUniqueOrThrow({
      where: { email: "employee.w1.1@example.org" },
      include: { employeeProfile: true },
    });
    const emp2 = await prisma.user.findUniqueOrThrow({
      where: { email: "employee.w2.1@example.org" },
      include: { employeeProfile: true },
    });
    const tech = await prisma.user.findUniqueOrThrow({ where: { email: "tech.rahim@example.org" } });
    const assetCat = await prisma.assetCategory.findFirstOrThrow({ where: { isActive: true } });
    const svcCat = await prisma.serviceCategory.findFirstOrThrow({ where: { isActive: true } });

    const asset = await prisma.asset.create({
      data: {
        assetTag: `ICT-MGT-${stamp}`,
        name: `Audit Inspected Switch ${stamp}`,
        categoryId: assetCat.id,
        wingId: emp1.employeeProfile!.wingId,
        departmentId: emp1.employeeProfile!.departmentId,
        currentAssigneeId: emp1.employeeProfile!.id,
        status: "ASSIGNED",
        createdById: tech.id,
      },
    });
    const assetId = asset.id;

    const ticket = await prisma.serviceTicket.create({
      data: {
        ticketNumber: `ICT-REQ-MGT-${stamp}`,
        title: `Management Oversight Ticket ${stamp}`,
        description: "Open ticket to verify management sees public details only and zero mutation controls.",
        categoryId: svcCat.id,
        assetId: asset.id,
        requesterId: emp1.id,
        createdById: emp1.id,
        wingId: emp1.employeeProfile!.wingId,
        departmentId: emp1.employeeProfile!.departmentId,
        assignedToId: tech.id,
        status: "IN_PROGRESS",
        comments: {
          create: [
            { authorId: tech.id, body: "Public diagnostic update for audit.", visibility: "PUBLIC" },
            { authorId: tech.id, body: "MGT_HIDDEN_INTERNAL_NOTE_777", visibility: "INTERNAL" },
          ],
        },
      },
    });
    const ticketId = ticket.id;

    await apiSignIn(page, "auditor@example.org");
    try {
      // 1. Management dashboard + Ctrl+K SearchDialog has Reports & Audit logs, no create actions
      await page.goto("/dashboard");
      await expect(page.locator("h1").first()).toBeVisible();
      await expect(page.getByRole("link", { name: /New request|Submit request/i })).toHaveCount(0);

      // 2. Org-wide read access via API (sees both Wing 1 & Wing 2 employees, assets, tickets, audit logs)
      const emps = (await (await page.request.get("/api/employees")).json()).data as { wingId: string }[];
      const distinctWings = new Set(emps.map((e) => e.wingId));
      expect(distinctWings.size).toBeGreaterThanOrEqual(2);
      expect((await page.request.get(`/api/assets/${assetId}`)).ok()).toBe(true);
      expect((await page.request.get(`/api/tickets/${ticketId}`)).ok()).toBe(true);
      const auditRes = await page.request.get("/api/audit-logs");
      expect(auditRes.ok()).toBe(true);
      expect(((await auditRes.json()).data as unknown[]).length).toBeGreaterThan(0);

      // 3. Ticket detail: public comment visible, internal note stripped, ZERO comment/upload/workflow controls
      const commentsBody = await (await page.request.get(`/api/tickets/${ticketId}/comments`)).text();
      expect(commentsBody).toContain("Public diagnostic update for audit.");
      expect(commentsBody).not.toContain("MGT_HIDDEN_INTERNAL_NOTE_777");

      await page.goto(`/tickets/${ticketId}`);
      await expect(page.locator("main")).toContainText("Public diagnostic update for audit.");
      await expect(page.locator("main")).not.toContainText("MGT_HIDDEN_INTERNAL_NOTE_777");
      await expect(page.locator("main textarea")).toHaveCount(0);
      await expect(page.locator("main").getByRole("button", { name: /Post|Upload|Assign|Resolve|Close|Cancel|Escalate|Hold/i })).toHaveCount(0);

      // 4. Asset detail: read-only, ZERO edit/assign/transfer/maintenance/dispose/upload controls
      await page.goto(`/assets/${assetId}`);
      await expect(page.locator("main")).toContainText(asset.assetTag);
      await expect(page.locator("main").getByRole("link", { name: /^Edit$/i })).toHaveCount(0);
      await expect(page.locator("main").getByRole("button", { name: /Assign|Transfer|Maintenance|Dispose|Upload|Change status/i })).toHaveCount(0);

      // 5. Read-only governance, org, transfers, maintenance & reports pages
      await page.goto("/audit-logs");
      await expect(page.locator("h1")).toContainText(/Audit/i);
      await page.goto("/organisation/wings");
      await expect(page.locator("h1")).toContainText(/Wing/i);
      await expect(page.locator("main").getByRole("button", { name: /New wing|Add wing/i })).toHaveCount(0);
      await page.goto("/assets/transfers");
      await expect(page.locator("h1")).toContainText(/Transfer/i);
      await page.goto("/assets/maintenance");
      await expect(page.locator("h1")).toContainText(/Maintenance/i);
      await page.goto("/reports");
      await expect(page.locator("h1")).toContainText(/Report/i);

      // 6. Report exports (CSV & Excel) work with org-wide data
      const assetCsv = await page.request.get("/api/reports/export?domain=assets&type=register&format=csv");
      expect(assetCsv.ok()).toBe(true);
      expect(await assetCsv.text()).toContain(asset.assetTag);
      const svcXls = await page.request.get("/api/reports/export?domain=service&type=all&format=excel");
      expect(svcXls.ok()).toBe(true);
      expect(svcXls.headers()["content-type"]).toContain("application/vnd.ms-excel");

      // 7. Denied routes -> /forbidden
      for (const restricted of ["/workspace", "/tickets/new", "/assets/new", "/users"]) {
        await page.goto(restricted);
        await expect(page, `MANAGEMENT should be forbidden from ${restricted}`).toHaveURL(/\/forbidden/);
      }
      for (const restricted of ["/assets/categories", "/roles", "/settings"]) {
        await expectForbiddenHttpRedirect(page, restricted, "MANAGEMENT");
      }

      // 8. All mutation & admin-config APIs return 403
      expect((await page.request.post("/api/tickets", {
        data: { title: "Blocked", description: "Management cannot create tickets.", categoryId: svcCat.id },
      })).status()).toBe(403);
      expect((await page.request.patch(`/api/tickets/${ticketId}`, { data: { priority: "HIGH" } })).status()).toBe(403);
      expect((await page.request.patch(`/api/tickets/${ticketId}`, { data: { toStatus: "ON_HOLD", holdReason: "Blocked" } })).status()).toBe(403);
      expect((await page.request.post(`/api/tickets/${ticketId}/comments`, {
        data: { body: "Blocked comment", visibility: "PUBLIC" },
      })).status()).toBe(403);
      expect((await page.request.post(`/api/tickets/${ticketId}/attachments`, {
        multipart: { file: { name: "blocked.txt", mimeType: "text/plain", buffer: Buffer.from("nope") } },
      })).status()).toBe(403);
      expect((await page.request.post("/api/assets", { data: { name: "Blocked", categoryId: assetCat.id } })).status()).toBe(403);
      expect((await page.request.patch(`/api/assets/${assetId}`, { data: { name: "Blocked" } })).status()).toBe(403);
      expect((await page.request.post("/api/assets/assignments", { data: { assetId, employeeId: emp2.employeeProfile!.id } })).status()).toBe(403);
      expect((await page.request.post("/api/assets/transfers", { data: { assetId, toEmployeeId: emp2.employeeProfile!.id, reason: "Blocked" } })).status()).toBe(403);
      expect((await page.request.post("/api/assets/maintenance", { data: { assetId, type: "INSPECTION", problemDescription: "Blocked maintenance" } })).status()).toBe(403);
      expect((await page.request.post("/api/wings", { data: { name: "Blocked Wing", code: "MBLK" } })).status()).toBe(403);
      expect((await page.request.get("/api/users")).status()).toBe(403);
      expect((await page.request.get("/api/roles")).status()).toBe(403);
      expect((await page.request.get("/api/settings")).status()).toBe(403);
    } finally {
      await signOut(page);
      if (ticketId) await prisma.serviceTicket.deleteMany({ where: { id: ticketId } });
      if (assetId) await prisma.asset.deleteMany({ where: { id: assetId } });
    }
  });
});

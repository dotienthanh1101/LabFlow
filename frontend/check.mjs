import { chromium } from "playwright";
import assert from "node:assert/strict";
import Excel from "exceljs";
import { mkdirSync } from "node:fs";
mkdirSync("docs/screens", { recursive: true });
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const shot = (name) =>
    page.screenshot({ path: "docs/screens/" + name + ".png" });
  for (const role of ["admin", "teacher", "student", "staff"]) {
    await page.goto("http://127.0.0.1:8010");
    await page.locator("input[type=email]").fill(role + "@lab.edu.vn");
    await page.locator("input[type=password]").fill("LabDemo@2026");
    await click("Đăng nhập");
    await page.locator(".cards").waitFor();
    await page.locator(".toast").waitFor({ state: "hidden" });
    if (role === "admin") {
      await shot("dashboard");
      await click("Báo cáo");
      const download = page.waitForEvent("download");
      await click("Excel");
      const book = new Excel.Workbook();
      await book.xlsx.readFile(await (await download).path());
      assert(book.worksheets[0].rowCount >= 20);
      await page.pdf({
        path: "docs/bao-cao-mau.pdf",
        format: "A4",
        printBackground: true,
        margin: { top: "12mm", left: "12mm", right: "12mm", bottom: "12mm" },
      });
      await click("Thiết bị");
      await shot("devices");
      await click("QR");
      await page.locator(".qr svg").first().waitFor();
      const code = await page.locator(".qr h2").innerText();
      await page
        .locator(".qr svg")
        .first()
        .evaluate(async (svg) => {
          const img = new Image();
          img.src =
            "data:image/svg+xml;charset=utf-8," +
            encodeURIComponent(new XMLSerializer().serializeToString(svg));
          await img.decode();
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = 400;
          const ctx = canvas.getContext("2d");
          const frame = () => {
            ctx.fillStyle = "white";
            ctx.fillRect(0, 0, 400, 400);
            ctx.drawImage(img, 100, 100, 200, 200);
          };
          frame();
          navigator.mediaDevices.getUserMedia = async () => {
            const stream = canvas.captureStream(10);
            const timer = setInterval(
              () => (stream.active ? frame() : clearInterval(timer)),
              100,
            );
            return stream;
          };
        });
      await click("Đóng");
      await click("Mượn trả");
      await page
        .locator("tr")
        .filter({ hasText: code })
        .getByText("Nhận trả")
        .click();
      await click("Quét QR");
      await page.waitForFunction(
        (expected) => document.querySelector("form input")?.value === expected,
        code,
      );
      console.log("QR video OK", code);
      await click("Đóng");
    }
    if (role === "student") {
      await click("Đặt phòng");
      await page.locator(".suggest").waitFor();
      await shot("booking");
      await click("Đóng");
      await page.setViewportSize({ width: 390, height: 844 });
      await shot("mobile");
      assert(await page.evaluate(() => document.body.scrollWidth <= 390));
      await page.setViewportSize({ width: 1440, height: 1000 });
    }
    for (const item of await page.locator("aside button:not(.logout)").all()) {
      await item.click();
      await page.locator("main section").first().waitFor();
    }
    console.log(role, "OK");
    await click("Đăng xuất");
    await page.locator("input[type=email]").waitFor();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

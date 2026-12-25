import { marked } from "marked";
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  const html = marked.parse(readFileSync("docs/Bao-cao.md", "utf8"));
  writeFileSync(
    "docs/Bao-cao.html",
    `<!doctype html><meta charset="utf-8"><title>LabFlow · Kỹ thuật phần mềm</title>
<style>body{font:15px/1.55 "Segoe UI",sans-serif;max-width:920px;margin:auto;color:#1c2a42}h1{font-size:36px;color:#5244cb}h2{font-size:25px;border-bottom:2px solid #dedcf8;padding-bottom:10px;color:#4437b8;break-before:page}h3{color:#484598}table{border-collapse:collapse;font-size:14px;width:100%}td,th{border:1px solid #ccd3e4;padding:7px;text-align:left}th{background:#eae9ff}img{max-height:660px;max-width:100%;display:block;margin:auto}tr,img{break-inside:avoid}code{font-size:13px} @page{size:A4;margin:17mm 16mm 20mm}</style>${html}`,
  );
  await page.goto(pathToFileURL(resolve("docs/Bao-cao.html")).href);
  if (
    await page.evaluate(() => [...document.images].some((i) => !i.naturalWidth))
  )
    throw Error("Missing image");
  await page.pdf({
    path: "docs/Bao-cao.pdf",
    preferCSSPageSize: true,
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: "<span></span>",
    footerTemplate:
      '<div style="font-size:10px;color:#52617b;width:100%;margin:0 16mm">LABFLOW &nbsp; / &nbsp; KỸ THUẬT PHẦN MỀM <span class="pageNumber" style="float:right"></span></div>',
  });
  await page.goto("http://127.0.0.1:8010");
  await page.locator("input[type=email]").fill("admin@lab.edu.vn");
  await page.locator("input[type=password]").fill("LabDemo@2026");
  await page.locator("form button").click();
  await page.locator(".cards").waitFor();
  await page.locator(".toast").waitFor({ state: "hidden" });
  const svg = await page.evaluate(() => {
    const esc = (s) =>
      s
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
    function walk(node) {
      if (node.nodeType === 3) {
        if (!node.textContent.trim()) return "";
        const range = document.createRange();
        range.selectNodeContents(node);
        const r = range.getBoundingClientRect(),
          s = getComputedStyle(node.parentElement);
        return (
          '<text x="' +
          r.x +
          '" y="' +
          (r.y + r.height * 0.79) +
          '" font-family="Segoe UI" font-size="' +
          parseFloat(s.fontSize) +
          '" font-weight="' +
          s.fontWeight +
          '" fill="' +
          s.color +
          '">' +
          esc(node.textContent) +
          "</text>"
        );
      }
      if (node.nodeType !== 1) return "";
      const s = getComputedStyle(node),
        r = node.getBoundingClientRect();
      if (s.display === "none" || !r.width || !r.height) return "";
      if (node.tagName === "svg")
        return node.outerHTML.replace(
          "<svg ",
          '<svg x="' + r.x + '" y="' + r.y + '" style="color:' + s.color + '" ',
        );
      const fill = s.backgroundColor;
      let out =
        fill === "rgba(0, 0, 0, 0)"
          ? ""
          : '<rect x="' +
            r.x +
            '" y="' +
            r.y +
            '" width="' +
            r.width +
            '" height="' +
            r.height +
            '" rx="' +
            parseFloat(s.borderRadius) +
            '" fill="' +
            fill +
            '"/>';
      if (node.classList.contains("ring"))
        out +=
          '<circle cx="' +
          (r.x + 71) +
          '" cy="' +
          (r.y + 71) +
          '" r="63" fill="none" stroke="#6558df" stroke-width="15"/>';
      if (node.tagName === "SELECT")
        return (
          out +
          '<text x="' +
          (r.x + 8) +
          '" y="' +
          (r.y + 24) +
          '" font-size="13">7 ngày qua</text>'
        );
      return out + [...node.childNodes].map(walk).join("");
    }
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="' +
      document.body.scrollHeight +
      '"><rect width="100%" height="100%" fill="#f5f7fc"/>' +
      walk(document.body) +
      "</svg>"
    );
  });
  writeFileSync("docs/Figma-Dashboard.svg", svg);
  await page.getByText("Đăng xuất").click();
} finally {
  await browser.close();
}

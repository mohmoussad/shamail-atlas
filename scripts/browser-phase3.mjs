/* global URL, console, document */
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { buildGraphAnalytics, calculateStatistics } from "../shared/dist/index.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const temp = await fs.mkdtemp(path.join(os.tmpdir(), "shamail-browser-"));
const site = path.join(temp, "site");
await fs.cp(path.join(root, "frontend", "dist"), site, { recursive: true });
const narratorIds = ["tirmidhi", "qutayba", "ishaq", "man", "malik", "zinad", "araj", "hurayra"];
const names = { tirmidhi: "الإمام الترمذي محمد بن عيسى", qutayba: "قتيبة بن سعيد الثقفي البغلاني", ishaq: "إسحاق بن موسى الأنصاري", man: "معن بن عيسى القزاز المدني", malik: "مالك بن أنس الأصبحي المدني", zinad: "أبو الزناد عبد الله بن ذكوان", araj: "عبد الرحمن بن هرمز الأعرج", hurayra: "أبو هريرة عبد الرحمن بن صخر" };
const narrators = narratorIds.map((id) => ({ id, name: names[id], fullName: "", aliases: [], generation: id === "hurayra" ? "companion" : "unknown", tabaqa: null, birthYear: null, deathYear: null, birthPlace: null, residence: [], biography: "", references: [], notes: "" }));
const chapters = [{ id: "ch1", number: 1, name: "باب الاختبار", notes: "" }];
const hadiths = [{ id: "h1", number: 1, chapterId: "ch1", text: "حديث اختباري", originalIsnadText: "إسناد اختباري أصلي", propheticRelation: "description", status: "reviewed", notes: "", source: { edition: "", page: null }, isnads: [
  { id: "i1", narrators: ["tirmidhi", "qutayba", "malik", "zinad", "araj", "hurayra"], termination: "companion", notes: "" },
  { id: "i2", narrators: ["tirmidhi", "ishaq", "man", "malik", "zinad", "araj", "hurayra"], termination: "companion", notes: "" },
] }];
const dataset = { narrators, chapters, hadiths };
const analytics = buildGraphAnalytics(dataset);
for (const [name, value] of Object.entries({ "narrators.json": narrators, "chapters.json": chapters, "hadiths.json": hadiths, "statistics.json": calculateStatistics(dataset), "graph.json": analytics.graph, "narrator-statistics.json": analytics.narrators, "chapter-statistics.json": analytics.chapters })) await fs.writeFile(path.join(site, "data", name), JSON.stringify(value));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2" };
const requests = [];
const server = http.createServer(async (req, res) => {
  requests.push(req.url);
  const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  const relative = pathname.replace(/^\/shamail-atlas\/?/, "").replace(/^\//, "") || "index.html";
  const file = path.resolve(site, relative);
  if (!file.startsWith(site + path.sep)) { res.writeHead(403).end(); return; }
  try { const bytes = await fs.readFile(file); res.setHeader("Content-Type", types[path.extname(file)] ?? "application/octet-stream"); res.end(bytes); }
  catch { res.writeHead(404).end(); }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  const port = server.address().port;
  browser = await chromium.launch({ executablePath: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const graphStarted = Date.now();
  await page.goto(`http://127.0.0.1:${port}/shamail-atlas/#/graph?mode=hadith&id=h1`);
  await page.waitForTimeout(3000);
  await page.getByText(/المعروض:/).waitFor({ timeout: 20000 });
  await page.locator("#root canvas").first().waitFor({ timeout: 20000 });
  const firstRenderMs = Date.now() - graphStarted;
  await fs.mkdir(path.join(root, "artifacts", "phase3"), { recursive: true });
  await page.screenshot({ path: path.join(root, "artifacts", "phase3", "desktop-graph.png") });
  const colored = await page.evaluate(() => [...document.querySelectorAll("#root canvas")].map((canvas) => { const ctx = canvas.getContext("2d"); if (!ctx) return null; const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data; const hits = { prophet: [], narrator: [], gold: [] }; for (let y = 0; y < canvas.height; y += 2) for (let x = 0; x < canvas.width; x += 2) { const i = (y * canvas.width + x) * 4; const [r, g, b, a] = pixels.slice(i, i + 4); if (a < 200) continue; const kind = Math.abs(r - 38) < 4 && Math.abs(g - 92) < 4 && Math.abs(b - 117) < 4 ? "prophet" : Math.abs(r - 73) < 4 && Math.abs(g - 119) < 4 && Math.abs(b - 102) < 4 ? "narrator" : Math.abs(r - 193) < 4 && Math.abs(g - 154) < 4 && Math.abs(b - 82) < 4 ? "gold" : null; if (kind) hits[kind].push([x, y]); } return { width: canvas.width, height: canvas.height, rect: canvas.getBoundingClientRect().toJSON(), hits: Object.fromEntries(Object.entries(hits).map(([key, value]) => [key, { count: value.length, minX: Math.min(...value.map((p) => p[0])), maxX: Math.max(...value.map((p) => p[0])), minY: Math.min(...value.map((p) => p[1])), maxY: Math.max(...value.map((p) => p[1])) }])) }; }));
  const canvas = colored.at(-1);
  const graphX = canvas.rect.left + (canvas.hits.gold.minX + canvas.hits.gold.maxX) / 2;
  const companionY = canvas.rect.top + canvas.hits.gold.maxY - 10;
  await page.mouse.click(graphX, companionY);
  await page.getByText("عرض صفحة الراوي").waitFor();
  await page.screenshot({ path: path.join(root, "artifacts", "phase3", "narrator-popover.png") });
  await page.getByRole("button", { name: "إغلاق التفاصيل" }).click();
  await page.mouse.click(graphX, canvas.rect.top + (canvas.hits.prophet.maxY + canvas.hits.gold.maxY) / 2);
  await page.getByText(/هذه علاقة وصف للنبي/).waitFor();
  await page.screenshot({ path: path.join(root, "artifacts", "phase3", "descriptive-popover.png") });
  await page.keyboard.press("Escape");
  await page.getByText(/هذه علاقة وصف للنبي/).waitFor({ state: "hidden" });
  await page.mouse.click(graphX, canvas.rect.top + canvas.hits.gold.maxY + 35);
  await page.getByText(/اتجاه النقل المسجل/).waitFor();
  await page.screenshot({ path: path.join(root, "artifacts", "phase3", "transmission-popover.png") });
  await page.getByRole("button", { name: "h1:i1" }).click();
  await page.getByText("إزالة تمييز الطريق").waitFor();
  await page.screenshot({ path: path.join(root, "artifacts", "phase3", "highlighted-path.png") });
  await page.getByText("إزالة تمييز الطريق").click();
  await page.mouse.click(50, 100);
  await page.getByText(/اتجاه النقل المسجل/).waitFor({ state: "hidden" });
  await page.getByText("تكبير").click();
  await page.getByText("تصغير").click();
  await page.getByText("ملاءمة").click();
  const pngDownload = page.waitForEvent("download");
  await page.getByText("تصدير PNG").click();
  if (!(await pngDownload).suggestedFilename().endsWith(".png")) throw new Error("PNG export failed");
  const jsonDownload = page.waitForEvent("download");
  await page.getByText("تصدير JSON").click();
  if (!(await jsonDownload).suggestedFilename().endsWith(".json")) throw new Error("JSON export failed");
  await page.getByRole("combobox").last().click();
  await page.getByText("h1 — i1").last().click();
  await page.getByText("إسناد اختباري أصلي").waitFor();
  await page.getByLabel("بحث عن راوٍ").fill("إسحاق");
  await page.getByText(/المعروض: 8 راوٍ\/عقدة/).waitFor();
  await page.getByLabel("بحث عن راوٍ").fill("");
  await page.getByText("إحصائيات الرواة").first().click();
  await page.getByText("الرواة الممثلون في الأسانيد: 8").waitFor();
  await page.goto(`http://127.0.0.1:${port}/shamail-atlas/#/graph?mode=chapter&id=ch1`);
  await page.getByText(/المعروض: 9 راوٍ\/عقدة/).waitFor();
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await mobile.goto(`http://127.0.0.1:${port}/shamail-atlas/#/graph`);
  await mobile.getByText("خريطة الأسانيد").first().waitFor();
  await mobile.locator("#root canvas").first().waitFor();
  await mobile.waitForTimeout(1200);
  await mobile.locator('[aria-label="رسم الأسانيد"]').scrollIntoViewIfNeeded();
  await mobile.screenshot({ path: path.join(root, "artifacts", "phase3", "mobile-graph.png") });
  await mobile.touchscreen.tap(241, 375);
  await mobile.getByText("عرض صفحة الراوي").waitFor();
  await mobile.waitForTimeout(350);
  await mobile.screenshot({ path: path.join(root, "artifacts", "phase3", "mobile-popover.png") });
  if (errors.length) throw new Error(`Browser errors: ${errors.join("; ")}`);
  const unexpected = requests.filter((url) => !url.startsWith("/shamail-atlas/") && !url.startsWith("/assets/") && !url.startsWith("/data/") && url !== "/favicon.ico");
  if (unexpected.length) throw new Error(`Unexpected request paths: ${unexpected.join(", ")}`);
  console.log(JSON.stringify({ browser: "Chromium Edge", paths: analytics.graph.paths.length, nodes: analytics.graph.nodes.length, edges: analytics.graph.edges.length, firstRenderMs, requests: requests.length, pageErrors: errors.length }));
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
  await fs.rm(temp, { recursive: true, force: true });
}

/* global URL, console */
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
const narrators = narratorIds.map((id) => ({ id, name: id, fullName: "", aliases: [], generation: id === "hurayra" ? "companion" : "unknown", tabaqa: null, birthYear: null, deathYear: null, birthPlace: null, residence: [], biography: "", references: [], notes: "" }));
const chapters = [{ id: "ch1", number: 1, name: "باب الاختبار", notes: "" }];
const hadiths = [{ id: "h1", number: 1, chapterId: "ch1", text: "حديث اختباري", originalIsnadText: "", status: "reviewed", notes: "", source: { edition: "", page: null }, isnads: [
  { id: "i1", narrators: ["tirmidhi", "qutayba", "malik", "zinad", "araj", "hurayra"], termination: "prophet", notes: "" },
  { id: "i2", narrators: ["tirmidhi", "ishaq", "man", "malik", "zinad", "araj", "hurayra"], termination: "prophet", notes: "" },
] }];
const dataset = { narrators, chapters, hadiths };
const analytics = buildGraphAnalytics(dataset);
for (const [name, value] of Object.entries({ "narrators.json": narrators, "chapters.json": chapters, "hadiths.json": hadiths, "statistics.json": calculateStatistics(dataset), "graph.json": analytics.graph, "narrator-statistics.json": analytics.narrators, "chapter-statistics.json": analytics.chapters })) await fs.writeFile(path.join(site, "data", name), JSON.stringify(value));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2" };
const requests = [];
const server = http.createServer(async (req, res) => {
  requests.push(req.url);
  const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  const relative = pathname.replace(/^\/shamail-atlas\/?/, "") || "index.html";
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
  await page.getByText("المعروض: 9 راوٍ/عقدة").waitFor({ timeout: 20000 });
  await page.locator("#root canvas").first().waitFor({ timeout: 20000 });
  const firstRenderMs = Date.now() - graphStarted;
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
  await page.getByText("tirmidhi ← qutayba").waitFor();
  await page.getByLabel("بحث عن راوٍ").fill("ishaq");
  await page.getByText("المعروض: 8 راوٍ/عقدة، 7 وصلة، 1 طريق أصلي").waitFor();
  await page.getByLabel("بحث عن راوٍ").fill("");
  await page.getByText("إحصائيات الرواة").first().click();
  await page.getByText("الرواة الممثلون في الأسانيد: 8").waitFor();
  await page.goto(`http://127.0.0.1:${port}/shamail-atlas/#/graph?mode=chapter&id=ch1`);
  await page.getByText("المعروض: 9 راوٍ/عقدة").waitFor();
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await mobile.goto(`http://127.0.0.1:${port}/shamail-atlas/#/graph`);
  await mobile.getByText("خريطة الأسانيد").first().waitFor();
  if (errors.length) throw new Error(`Browser errors: ${errors.join("; ")}`);
  const unexpected = requests.filter((url) => !url.startsWith("/shamail-atlas/") && url !== "/favicon.ico");
  if (unexpected.length) throw new Error(`Unexpected request paths: ${unexpected.join(", ")}`);
  console.log(JSON.stringify({ browser: "Chromium Edge", paths: analytics.graph.paths.length, nodes: analytics.graph.nodes.length, edges: analytics.graph.edges.length, firstRenderMs, requests: requests.length, pageErrors: errors.length }));
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
  await fs.rm(temp, { recursive: true, force: true });
}

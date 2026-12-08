import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const shapes = ["glb-4", "glb-5", "glb-6", "glb-8", "glb-9", "glb-10"];
const outDir = "theme-pieces-ui-results";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--enable-webgl", "--ignore-gpu-blocklist",
    "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
});

const report = { branch: "tools/theme-pieces-ui-verification", shapes: [], errors: [] };

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  page.on("pageerror", error => report.errors.push("pageerror: " + error.message));
  page.on("requestfailed", request => {
    if (/\.glb(?:\?|$)/i.test(request.url())) report.errors.push("GLB request failed: " + request.url());
  });

  await page.goto("http://127.0.0.1:8080/index.html", {
    waitUntil: "domcontentloaded", timeout: 90000
  });
  await page.waitForFunction(() => {
    const splash = document.querySelector("#splashScreen");
    return !splash || getComputedStyle(splash).visibility === "hidden" ||
      getComputedStyle(splash).opacity === "0";
  }, null, { timeout: 60000 });

  await page.locator('.main-nav-item[data-menu-tab="menuSettings"]').click();
  await page.locator("#openThemeSettings").click();
  await page.locator("#menuTheme.active").waitFor({ state: "visible", timeout: 30000 });
  await page.locator("#themeTabPieces").click();
  await page.locator("#themeHubPiecesPanel:not([hidden])").waitFor({ state: "visible" });
  await page.waitForFunction(() => document.querySelectorAll("#themeHubPieceChoiceGrid button").length === 16);

  const choiceCount = await page.locator("#themeHubPieceChoiceGrid button").count();
  if (choiceCount !== 16) throw new Error("Expected 16 piece choices, found " + choiceCount);

  for (const shape of shapes) {
    await page.locator('#themeTabPieces').click();
    await page.locator('#themeHubPieceChoiceGrid button[data-shape-id="' + shape + '"]').click();

    const horse = page.locator("#themeHubPieceChoiceGrid button[data-shape-id='" + shape + "'] img.piece-3d-image");
    await horse.waitFor({ state: "attached", timeout: 15000 });
    await page.waitForFunction(({ shape }) => {
      const img = document.querySelector(
        "#themeHubPieceChoiceGrid button[data-shape-id='" + shape + "'] img.piece-3d-image"
      );
      return !!img && img.classList.contains("piece-3d-ready") &&
        img.src.startsWith("data:image/png;base64,");
    }, { shape }, { timeout: 90000 });

    await page.locator("#themeTabBoard").click();
    await page.locator("#themeHubBoardPanel:not([hidden])").waitFor({ state: "visible" });

    const boardResult = await page.waitForFunction(({ shape }) => {
      const imgs = [...document.querySelectorAll("#themeHubPreviewBoard img.piece-3d-image")];
      return imgs.length === 32 && imgs.every(img =>
        img.dataset.pieceShape === shape &&
        img.classList.contains("piece-3d-ready") &&
        img.src.startsWith("data:image/png;base64,")
      ) ? { count: imgs.length, ready: imgs.filter(img => img.classList.contains("piece-3d-ready")).length } : false;
    }, { shape }, { timeout: 120000 }).then(handle => handle.jsonValue());

    await page.screenshot({ path: outDir + "/" + shape + ".png", fullPage: false });
    report.shapes.push({ shape, horsePreview: "ready", boardPieces: boardResult.count, boardReady: boardResult.ready });
    console.log("PASS " + shape + ": horse preview ready; " + boardResult.ready + "/32 board pieces ready");
  }

  report.choiceCount = choiceCount;
  report.pageErrors = report.errors;
  await writeFile(outDir + "/report.json", JSON.stringify(report, null, 2));
  console.log("UI verification passed for all " + report.shapes.length + " GLB sets.");
} catch (error) {
  report.failure = error.message;
  await writeFile(outDir + "/report.json", JSON.stringify(report, null, 2));
  throw error;
} finally {
  await browser.close();
}

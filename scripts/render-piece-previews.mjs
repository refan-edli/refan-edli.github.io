import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const shapes = ["glb-4", "glb-5", "glb-6", "glb-8", "glb-9", "glb-10"];
const types = ["k", "q", "r", "b", "n", "p"];
const sides = ["white", "black"];
const outDir = "rendered-piece-previews";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--enable-webgl", "--ignore-gpu-blocklist",
    "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
});

try {
  const page = await browser.newPage();
  const browserMessages = [];
  const failedRequests = [];
  const glbResponses = [];
  page.on("console", message => browserMessages.push(message.type() + ": " + message.text()));
  page.on("pageerror", error => browserMessages.push("pageerror: " + error.message));
  page.on("requestfailed", request => failedRequests.push(request.url() + " :: " + request.failure()?.errorText));
  page.on("response", response => {
    if (response.url().endsWith(".glb")) glbResponses.push(response.status() + " " + response.url());
  });

  await page.goto("http://127.0.0.1:8080/index.html", { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForFunction(() => !!window.ChessPieceGLB?.mount, null, { timeout: 60000 });
  // Let the wrapper's dynamic import finish before queuing the render batch.
  await page.waitForTimeout(2500);

  const rendered = await page.evaluate(async ({ shapes, types, sides }) => {
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;overflow:hidden;opacity:0.01;pointer-events:none;z-index:-1";
    document.body.appendChild(host);
    const jobs = [];
    for (const shape of shapes) for (const type of types) for (const side of sides) {
      const img = document.createElement("img");
      img.className = side;
      img.dataset.pieceShape = shape;
      img.dataset.pieceType = type;
      img.dataset.pieceSide = side;
      img.dataset.piecePriority = "high";
      host.appendChild(img);
      jobs.push({ img, shape, type, side });
    }
    for (const job of jobs) window.ChessPieceGLB.mount(job.img);
    const results = [];
    for (const job of jobs) {
      const deadline = Date.now() + 90000;
      while (!job.img.classList.contains("piece-3d-ready") &&
             !job.img.classList.contains("piece-3d-fallback") && Date.now() < deadline) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      if (!job.img.classList.contains("piece-3d-ready") ||
          !job.img.src.startsWith("data:image/png;base64,")) {
        return { failed: [job.shape, job.type, job.side].join("/"),
          className: job.img.className, src: job.img.src.slice(0,160) };
      }
      results.push({ name: [job.shape, job.type, job.side].join("-") + ".png", data: job.img.src });
    }
    return { results };
  }, { shapes, types, sides });

  if (rendered.failed) {
    console.error("Render diagnostic:", JSON.stringify({
      failed: rendered.failed, className: rendered.className, src: rendered.src,
      browserMessages, failedRequests, glbResponses
    }, null, 2));
    throw new Error("GLB render failed at " + rendered.failed);
  }
  for (const item of rendered.results) {
    await writeFile(`${outDir}/${item.name}`,
      Buffer.from(item.data.slice(item.data.indexOf(",") + 1), "base64"));
  }
  console.log(`Successfully rendered ${rendered.results.length} PNG files from the app GLB engine.`);
} finally {
  await browser.close();
}

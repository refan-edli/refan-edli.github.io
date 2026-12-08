import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const shapes = ["glb-4", "glb-5", "glb-6", "glb-8", "glb-9", "glb-10"];
const types = ["k", "q", "r", "b", "n", "p"];
const sides = ["white", "black"];
const outDir = "rendered-piece-previews";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: [
    "--no-sandbox",
    "--enable-webgl",
    "--ignore-gpu-blocklist",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader"
  ]
});

try {
  const page = await browser.newPage();
  page.on("console", message => {
    if (message.type() === "error") console.error("[browser]", message.text());
  });
  page.on("pageerror", error => console.error("[pageerror]", error.message));
  await page.goto("http://127.0.0.1:8080/index.html", { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForFunction(() => !!window.ChessPieceGLB?.mount, null, { timeout: 60000 });

  const rendered = await page.evaluate(async ({ shapes, types, sides }) => {
    const host = document.createElement("div");
    host.id = "static-preview-render-host";
    host.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;overflow:hidden;opacity:0.01;pointer-events:none;z-index:-1";
    document.body.appendChild(host);

    const jobs = [];
    for (const shape of shapes) {
      for (const type of types) {
        for (const side of sides) {
          const img = document.createElement("img");
          img.className = side;
          img.alt = "";
          img.dataset.pieceShape = shape;
          img.dataset.pieceType = type;
          img.dataset.pieceSide = side;
          img.dataset.piecePriority = "high";
          host.appendChild(img);
          jobs.push({ img, shape, type, side });
        }
      }
    }

    for (const job of jobs) window.ChessPieceGLB.mount(job.img);

    const results = [];
    for (const job of jobs) {
      const deadline = Date.now() + 90000;
      while (!job.img.classList.contains("piece-3d-ready") &&
             !job.img.classList.contains("piece-3d-fallback") &&
             Date.now() < deadline) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      if (!job.img.classList.contains("piece-3d-ready") ||
          !job.img.src.startsWith("data:image/png;base64,")) {
        throw new Error("Render gagal: " + [job.shape, job.type, job.side].join("/"));
      }
      results.push({
        name: [job.shape, job.type, job.side].join("-") + ".png",
        data: job.img.src
      });
    }
    return results;
  }, { shapes, types, sides });

  for (const item of rendered) {
    const base64 = item.data.slice(item.data.indexOf(",") + 1);
    await writeFile(`${outDir}/${item.name}`, Buffer.from(base64, "base64"));
  }

  console.log(`Berhasil merender ${rendered.length} PNG dari engine GLB aplikasi.`);
} finally {
  await browser.close();
}

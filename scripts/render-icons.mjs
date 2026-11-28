// Renders design/icon/icon-master.svg to the PWA / iOS icons in public/.
//
//   node scripts/render-icons.mjs                       # writes public/*.png + public/icon.svg
//   node scripts/render-icons.mjs --preview <dir> 60,120 # extra sizes into <dir>, public/ untouched
//
// Every PNG is a full-bleed opaque square: iOS and Android apply their own masks.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Playwright is installed globally in this environment, not as a project dependency.
async function loadChromium() {
  try {
    return (await import("playwright")).chromium;
  } catch {
    const globalRoot = execSync("npm root -g", { encoding: "utf8" }).trim();
    const require = createRequire(path.join(globalRoot, "noop.js"));
    return require("playwright").chromium;
  }
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const masterPath = path.join(root, "design/icon/icon-master.svg");
const publicDir = path.join(root, "public");

// Maskable: the mark must fit inside the central 60% of the tile.
const MASKABLE_ZONE = 0.6;

const master = await readFile(masterPath, "utf8");

async function render(page, svg, size, outPath) {
  const sized = svg.replace(/<svg([^>]*?)\swidth="\d+"\sheight="\d+"/, `<svg$1 width="${size}" height="${size}"`);
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<!doctype html><html><head><style>html,body{margin:0;padding:0;background:#000}svg{display:block}</style></head><body>${sized}</body></html>`,
  );
  await page.screenshot({ path: outPath, clip: { x: 0, y: 0, width: size, height: size }, omitBackground: false });
}

async function maskableSvg(page) {
  await page.setViewportSize({ width: 1024, height: 1024 });
  await page.setContent(`<!doctype html><html><body style="margin:0">${master}</body></html>`);
  const box = await page.evaluate(() => {
    const b = document.getElementById("mark").getBBox();
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  });
  const c = 512;
  const halfExtent = Math.max(c - box.x, box.x + box.w - c, c - box.y, box.y + box.h - c);
  // Also keep the bbox corners inside Android's 40%-radius safe circle.
  const cornerDist = Math.hypot(Math.max(c - box.x, box.x + box.w - c), Math.max(c - box.y, box.y + box.h - c));
  const margin = 24; // room for rims and the drop shadow
  const s = Math.min(1, ((1024 * MASKABLE_ZONE) / 2 - margin) / halfExtent, (1024 * 0.4 - margin) / cornerDist);
  return master.replace(
    '<g id="mark">',
    `<g id="mark" transform="translate(${c} ${c}) scale(${s.toFixed(4)}) translate(${-c} ${-c})">`,
  );
}

const args = process.argv.slice(2);
const chromium = await loadChromium();
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });

try {
  if (args[0] === "--preview") {
    const dir = path.resolve(args[1] ?? "/tmp/icon-preview");
    const sizes = (args[2] ?? "60,120").split(",").map(Number);
    await mkdir(dir, { recursive: true });
    for (const size of sizes) await render(page, master, size, path.join(dir, `icon-${size}.png`));
    await render(page, await maskableSvg(page), 512, path.join(dir, "icon-maskable-512.png"));
    console.log(`previews -> ${dir}`);
  } else {
    await render(page, master, 180, path.join(publicDir, "apple-icon.png"));
    await render(page, master, 192, path.join(publicDir, "icon-192.png"));
    await render(page, master, 512, path.join(publicDir, "icon-512.png"));
    await render(page, await maskableSvg(page), 512, path.join(publicDir, "icon-maskable-512.png"));
    await writeFile(path.join(publicDir, "icon.svg"), master);
    console.log("wrote public/apple-icon.png, icon-192.png, icon-512.png, icon-maskable-512.png, icon.svg");
  }
} finally {
  await browser.close();
}

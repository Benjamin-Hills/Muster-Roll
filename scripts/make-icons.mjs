// Draws the launcher icons with Playwright. Only needed if you want to change the artwork.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import fs from "node:fs";
const svg = (round) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192" width="192" height="192">
<rect width="192" height="192" rx="${round ? 96 : 34}" fill="#0e1319"/>
<rect x="14" y="14" width="164" height="164" rx="${round ? 82 : 24}" fill="none" stroke="#e0a526" stroke-width="3"/>
<path d="M44 140V52h20l32 46 32-46h20v88h-20V88l-32 44-32-44v52z" fill="#e0a526"/>
<rect x="44" y="150" width="104" height="6" fill="#e0a526" opacity=".6"/></svg>`;
const sizes = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
const b = await chromium.launch(); const p = await b.newPage({ deviceScaleFactor: 1 });
for (const [d, s] of Object.entries(sizes)) {
  const dir = `resources/android-icons/mipmap-${d}`; fs.mkdirSync(dir, { recursive: true });
  for (const [name, round] of [["ic_launcher", false], ["ic_launcher_round", true], ["ic_launcher_foreground", false]]) {
    await p.setViewportSize({ width: s, height: s });
    await p.setContent(`<body style="margin:0;background:transparent">${svg(round).replace('width="192" height="192"', `width="${s}" height="${s}"`)}</body>`);
    await p.screenshot({ path: `${dir}/${name}.png`, omitBackground: true });
  }
}
await b.close();

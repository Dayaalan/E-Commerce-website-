/**
 * Writes lightweight SVG product illustrations (one per category) and banner art
 * to public/images. Placeholders until real product photography is added.
 * Run: pnpm exec tsx scripts/generate-placeholders.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { categories } from "../src/config/categories";

const INK = "#0F172A", BLUE = "#2563EB", DEEP = "#1E3A8A", SKY = "#38BDF8", LINE = "#CBD5E1";

const glyphs: Record<string, string> = {
  televisions: `<rect x="250" y="330" width="700" height="420" rx="18" fill="${INK}"/><rect x="272" y="352" width="656" height="376" rx="8" fill="url(#screen)"/><rect x="560" y="750" width="80" height="50" fill="${LINE}"/><rect x="460" y="800" width="280" height="14" rx="7" fill="${LINE}"/>`,
  laptops: `<rect x="330" y="360" width="540" height="340" rx="18" fill="${INK}"/><rect x="352" y="382" width="496" height="296" rx="6" fill="url(#screen)"/><path d="M260 720h680l-40 50H300z" fill="${LINE}"/>`,
  audio: `<rect x="250" y="560" width="700" height="110" rx="55" fill="${INK}"/><circle cx="360" cy="615" r="30" fill="${DEEP}"/><circle cx="840" cy="615" r="30" fill="${DEEP}"/><rect x="740" y="330" width="170" height="210" rx="30" fill="${INK}"/><circle cx="825" cy="435" r="55" fill="${DEEP}"/>`,
  smartphones: `<rect x="470" y="260" width="260" height="520" rx="40" fill="${INK}"/><rect x="488" y="280" width="224" height="480" rx="26" fill="url(#screen)"/>`,
  refrigerators: `<rect x="430" y="200" width="340" height="760" rx="26" fill="#E2E8F0" stroke="${LINE}" stroke-width="4"/><line x1="430" y1="480" x2="770" y2="480" stroke="${LINE}" stroke-width="6"/><rect x="720" y="260" width="14" height="160" rx="7" fill="${DEEP}"/><rect x="720" y="520" width="14" height="220" rx="7" fill="${DEEP}"/>`,
  "washing-machines": `<rect x="400" y="290" width="400" height="560" rx="26" fill="#E2E8F0" stroke="${LINE}" stroke-width="4"/><circle cx="600" cy="620" r="150" fill="#fff" stroke="${LINE}" stroke-width="10"/><circle cx="600" cy="620" r="110" fill="url(#screen)"/><rect x="430" y="320" width="120" height="30" rx="10" fill="${DEEP}"/>`,
  "air-conditioners": `<rect x="240" y="420" width="720" height="210" rx="40" fill="#F8FAFC" stroke="${LINE}" stroke-width="5"/><rect x="290" y="570" width="620" height="18" rx="9" fill="${LINE}"/><circle cx="890" cy="470" r="9" fill="${SKY}"/><path d="M380 680q20 40 0 80M600 680q20 40 0 80M820 680q20 40 0 80" stroke="${SKY}" stroke-width="10" fill="none" stroke-linecap="round"/>`,
  "kitchen-appliances": `<rect x="300" y="430" width="420" height="300" rx="24" fill="#E2E8F0" stroke="${LINE}" stroke-width="4"/><rect x="330" y="470" width="280" height="220" rx="12" fill="url(#screen)"/><circle cx="665" cy="520" r="16" fill="${DEEP}"/><path d="M780 470h120l-20 260h-80z" fill="${INK}"/><rect x="770" y="730" width="140" height="40" rx="10" fill="${DEEP}"/>`,
  "fans-and-coolers": `<circle cx="600" cy="560" r="60" fill="${INK}"/><path d="M600 560 L600 280 Q650 300 640 520Z M600 560 L842 700 Q800 740 625 600Z M600 560 L358 700 Q340 640 575 600Z" fill="${DEEP}"/><rect x="590" y="160" width="20" height="340" fill="${LINE}"/>`,
  "water-purifiers": `<rect x="440" y="240" width="320" height="560" rx="36" fill="#F8FAFC" stroke="${LINE}" stroke-width="5"/><rect x="480" y="300" width="240" height="300" rx="20" fill="url(#screen)"/><rect x="560" y="640" width="80" height="60" rx="10" fill="${DEEP}"/><path d="M600 720q-20 30 0 50q20-20 0-50" fill="${SKY}"/>`,
  sofas: `<rect x="230" y="430" width="740" height="200" rx="40" fill="${DEEP}"/><rect x="200" y="520" width="800" height="170" rx="40" fill="${BLUE}"/><rect x="250" y="690" width="24" height="70" rx="6" fill="${INK}"/><rect x="926" y="690" width="24" height="70" rx="6" fill="${INK}"/>`,
  "beds-and-mattresses": `<rect x="220" y="400" width="80" height="380" rx="16" fill="${INK}"/><rect x="290" y="580" width="700" height="140" rx="18" fill="#E2E8F0"/><rect x="290" y="560" width="700" height="50" rx="20" fill="#fff" stroke="${LINE}" stroke-width="4"/><rect x="320" y="510" width="180" height="60" rx="26" fill="${SKY}"/><rect x="290" y="720" width="700" height="40" fill="${DEEP}"/>`,
  dining: `<rect x="260" y="500" width="680" height="34" rx="10" fill="${INK}"/><rect x="300" y="534" width="26" height="250" fill="${INK}"/><rect x="874" y="534" width="26" height="250" fill="${INK}"/><rect x="150" y="440" width="22" height="350" rx="8" fill="${DEEP}"/><rect x="150" y="620" width="140" height="22" rx="8" fill="${DEEP}"/><rect x="1028" y="440" width="22" height="350" rx="8" fill="${DEEP}"/><rect x="910" y="620" width="140" height="22" rx="8" fill="${DEEP}"/>`,
  storage: `<rect x="360" y="200" width="480" height="720" rx="14" fill="#E2E8F0" stroke="${LINE}" stroke-width="5"/><line x1="520" y1="200" x2="520" y2="920" stroke="${LINE}" stroke-width="5"/><line x1="680" y1="200" x2="680" y2="920" stroke="${LINE}" stroke-width="5"/><rect x="495" y="520" width="10" height="90" rx="5" fill="${DEEP}"/><rect x="535" y="520" width="10" height="90" rx="5" fill="${DEEP}"/><rect x="695" y="240" width="130" height="640" rx="6" fill="url(#screen)" opacity=".6"/>`,
  "office-furniture": `<rect x="470" y="260" width="260" height="300" rx="40" fill="${INK}"/><rect x="440" y="560" width="320" height="70" rx="30" fill="${DEEP}"/><rect x="590" y="630" width="20" height="150" fill="${INK}"/><path d="M460 820l140-40 140 40" stroke="${INK}" stroke-width="18" fill="none" stroke-linecap="round"/>`,
};

const defs = `<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#F4F7FB"/></linearGradient><linearGradient id="screen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${DEEP}"/><stop offset=".6" stop-color="${BLUE}"/><stop offset="1" stop-color="${SKY}"/></linearGradient></defs>`;

const svg = (body: string, w = 1200, h = 1200) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${defs}<rect width="${w}" height="${h}" fill="url(#bg)"/><ellipse cx="${w / 2}" cy="${h * 0.86}" rx="${w * 0.32}" ry="22" fill="#0F172A" opacity=".06"/>${body}</svg>\n`;

const root = resolve(process.cwd(), "public/images");
mkdirSync(`${root}/products`, { recursive: true });
mkdirSync(`${root}/banners`, { recursive: true });
for (const c of categories) {
  const glyph = glyphs[c.slug];
  if (!glyph) throw new Error(`No glyph for ${c.slug}`);
  writeFileSync(`${root}/products/${c.slug}.svg`, svg(glyph));
}
writeFileSync(`${root}/banners/living-room.svg`, svg(`<g transform="translate(300 0)">${glyphs.sofas}</g><g transform="translate(-180 -60) scale(.8)">${glyphs.televisions}</g>`, 1600, 900));
writeFileSync(`${root}/banners/cooling.svg`, svg(`<g transform="translate(200 -120)">${glyphs["air-conditioners"]}</g>`, 1600, 900));
console.log("Placeholders written");

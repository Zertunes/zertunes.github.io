// Turns the data into downloadable A4 PDFs: one per language, plus one per focus view.
// GitHub runs this for you on every change. To run it yourself:
//   npm install playwright && npx playwright install chromium && node tools/make-pdf.js
const path = require("path");
const fs = require("fs");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");
const buildIcons = require("./icons.js");

(async () => {
  const root = path.resolve(__dirname, "..");
  buildIcons(root);   // notice icon files that were added by hand
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const home = pathToFileURL(path.join(root, "index.html")).href;
  await page.goto(home);
  if (errors.length) throw new Error("The page did not load. Check your data files. " + errors.join("; "));
  const { languages, focuses } = await page.evaluate(() => window.SETTINGS);
  (await page.evaluate(() => window.APP.warnings)).forEach((w) => console.warn("Warning:", w));

  for (const [lang, { pdf }] of Object.entries(languages)) {
    for (const focus of ["", ...Object.keys(focuses)]) {
      await page.emulateMedia({ media: "screen" });
      await page.goto(`${home}?lang=${lang}${focus ? `&focus=${focus}` : ""}`, { waitUntil: "load" });
      await page.emulateMedia({ media: "print" });
      await page.evaluate(() => window.APP.cvReady);
      if (errors.length || !(await page.$("#cv .c-head"))) {
        throw new Error("The CV did not build. Check your data files. " + errors.join("; "));
      }
      const broken = await page.evaluate(() =>
        [...document.querySelectorAll("#cv img")].filter((i) => !i.naturalWidth).map((i) => i.getAttribute("src")));
      if (broken.length) console.warn(`Missing images (${lang}):`, broken.join(", "));
      const file = `${pdf}${focus ? "-" + focus : ""}.pdf`;
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      await page.pdf({ path: path.join(root, file), preferCSSPageSize: true, printBackground: true });
      console.log("Created", file);
    }
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

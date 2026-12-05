/* The icon library: which pictures exist in assets/icons, and how to recolour the one-colour ones.
   Used by the website, the editor and tools/icons.js. */
(function (root) {
  "use strict";
  const PAINT = /((?:fill|stroke|stop-color)\s*(?:=\s*["']|:\s*))([^;"'}<!]+)/g;
  const keep = (c) => /^(none|transparent|currentcolor|inherit|url\(.*|white|#fff(fff)?|rgb\(\s*25[2-5]\s*,\s*25[2-5]\s*,\s*25[2-5]\s*\))$/i.test(c.trim());
  // one colour (plus white / holes) = it can safely take any colour
  function isMono(svg) {
    if (svg.length > 60000 || /<(image|linearGradient|radialGradient|pattern)\b/i.test(svg)) return false;
    const colours = new Set();
    for (const m of svg.matchAll(PAINT)) if (!keep(m[2])) colours.add(m[2].replace(/\s/g, "").toLowerCase());
    return colours.size <= 1;
  }
  function recolour(svg, colour) {
    let out = svg.replace(PAINT, (m, a, c) => (keep(c) ? m : a + colour));
    if (!/<svg[^>]*\sfill\s*=/.test(out)) out = out.replace(/<svg\b/, `<svg fill="${colour}"`);
    return "data:image/svg+xml," + encodeURIComponent(out);
  }
  // files: [{ path: "apps/blender.svg", text: "<svg…" }]  ->  contents of library.js
  function write(files) {
    const entries = files.sort((a, b) => a.path.localeCompare(b.path))
      .map((f) => [f.path, f.text && isMono(f.text) ? f.text.replace(/<\?xml[^>]*>|<!--[\s\S]*?-->/g, "").trim() : ""]);
    return `/* Made automatically from the folders in assets/icons. The editor updates it; so does: node tools/icons.js */
window.ICON_LIBRARY = {\n${entries.map(([p, s]) => `  ${JSON.stringify(p)}: ${JSON.stringify(s)},`).join("\n")}\n};\n`;
  }
  const api = { isMono, recolour, write, isIcon: (name) => /\.(svg|png|jpe?g|webp|gif)$/i.test(name) };
  if (typeof module === "object" && module.exports) module.exports = api; else root.ICONLIB = api;
})(this);

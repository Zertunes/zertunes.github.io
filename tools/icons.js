// Re-reads assets/icons (all sub-folders) and rewrites assets/icons/library.js.
const fs = require("fs");
const path = require("path");
const lib = require("../js/icon-lib.js");
function build(root) {
  const base = path.join(root, "assets/icons");
  const files = [], mine = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name), rel = path.relative(base, full).split(path.sep).join("/");
      if (e.isDirectory()) walk(full);
      else if (lib.isIcon(e.name)) (rel.startsWith("private/") ? mine : files).push({ path: rel, text: /\.svg$/i.test(e.name) ? fs.readFileSync(full, "utf8") : "" });
    }
  })(base);
  fs.writeFileSync(path.join(base, "library.js"), lib.write(files));
  // icons of unpublished profiles have their own list, which Git ignores
  fs.mkdirSync(path.join(base, "private"), { recursive: true });
  fs.writeFileSync(path.join(base, "private/library.js"), lib.write(mine).replace("window.ICON_LIBRARY = {", "Object.assign(window.ICON_LIBRARY, {").replace(/\};\s*$/, "});\n"));
  return files.length + mine.length;
}
module.exports = build;
if (require.main === module) console.log(build(path.resolve(__dirname, "..")), "icons listed");

/* Editor, part 1: turning the data back into files, saving to your folder, .zip, and drafts. */
window.FILES = (function () {
  "use strict";
  const DATA = [
    ["settings.js", "SETTINGS", "SETTINGS — colours, sizes, photo, languages and focus views."],
    ["profile.js", "PROFILE", "ABOUT YOU — header, contacts, languages, extra sections."],
    ["skills.js", "SKILLS", "SKILLS AND TOOLS — defined once here, referred to by id in experience.js and projects.js."],
    ["experience.js", "EXPERIENCE", "JOBS AND SCHOOLS — sorted by \"start\", newest first."],
    ["projects.js", "PROJECTS", "PROJECTS — shown in this order. \"from\" lists ids from experience.js."],
  ];

  /* ---------- writing readable JavaScript ---------- */
  const key = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k));
  function write(v, depth = 0, lead = 0) {
    if (v === null || typeof v !== "object") return JSON.stringify(v);
    const arr = Array.isArray(v);
    const entries = arr ? v.map((x) => [null, x]) : Object.entries(v).filter(([, x]) => x !== undefined);
    if (!entries.length) return arr ? "[]" : "{}";
    const pad = "  ".repeat(depth + 1);
    const parts = entries.map(([k, x]) => (k === null ? "" : key(k) + ": ") + write(x, depth + 1, k === null ? 0 : key(k).length + 2));
    const one = arr ? `[${parts.join(", ")}]` : `{ ${parts.join(", ")} }`;
    if (depth > 0 && !one.includes("\n") && one.length + depth * 2 + lead < 108) return one;
    return `${arr ? "[" : "{"}\n${parts.map((p) => pad + p + ",").join("\n")}\n${"  ".repeat(depth)}${arr ? "]" : "}"}`;
  }
  const dataFiles = (state, id) => DATA.map(([file, name, about]) => ({
    path: `data/${id}/${file}`,
    text: `/*  ${about}\n    Edit visually: open the site with ?dev at the end of the address. Editing this file by hand works too. */\nwindow.${name} = ${write(state[name])};\n`,
  }));

  /* ---------- pictures and documents that were uploaded and are actually used ---------- */
  function used(state, assets) {
    const found = new Set();
    (function walk(v) {
      if (typeof v === "string") {
        if (assets[v]) found.add(v);
        Object.keys(assets).forEach((p) => { if (v.includes("](" + p + ")")) found.add(p); });
      } else if (v && typeof v === "object") Object.values(v).forEach(walk);
    })(state);
    return [...found];
  }
  const bytes = (dataUrl) => {
    const [head, body] = dataUrl.split(",");
    if (!/base64/.test(head)) return new TextEncoder().encode(decodeURIComponent(body));
    const bin = atob(body);
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  };
  const encode = (text) => new TextEncoder().encode(text);
  const where = (path, id) => (path.startsWith("files/") ? `data/${id}/${path}` : path);

  /* ---------- the icon library ---------- */
  // assets/icons/private/ holds icons of unpublished profiles; Git ignores it, so it has its own list
  const isPrivate = (p) => p.startsWith("private/");
  function libraryFiles(lib) {
    const text = (keys) => keys.sort().map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(lib[k])},`).join("\n");
    const mine = Object.keys(lib).filter(isPrivate);
    const head = "/* Made automatically from the folders in assets/icons. The editor updates it; so does: node tools/icons.js */\n";
    return [
      { path: "assets/icons/library.js", text: `${head}window.ICON_LIBRARY = {\n${text(Object.keys(lib).filter((k) => !isPrivate(k)))}\n};\n` },
      { path: "assets/icons/private/library.js", text: `${head}Object.assign(window.ICON_LIBRARY, {\n${text(mine)}\n});\n` },
    ];
  }
  const entry = (name, text) => (/\.svg$/i.test(name) && window.ICONLIB.isMono(text) ? text.replace(/<\?xml[^>]*>|<!--[\s\S]*?-->/g, "").trim() : "");
  async function scanIcons(dir) {
    const lib = {};
    const walk = async (d, prefix) => {
      for await (const [name, h] of d.entries()) {
        if (h.kind === "directory") await walk(h, prefix + name + "/");
        else if (window.ICONLIB.isIcon(name)) lib[prefix + name] = entry(name, /\.svg$/i.test(name) ? await (await h.getFile()).text() : "");
      }
    };
    await walk(await (await dir.getDirectoryHandle("assets")).getDirectoryHandle("icons"), "");
    return lib;
  }

  /* ---------- profiles (folders inside data/) ---------- */
  const profileFiles = (main, all) => [
    { path: "data/main.js", text: `// The profile that is published on your website (a folder inside data/).\nwindow.MAIN_PROFILE = ${JSON.stringify(main)};\n` },
    { path: "data/profiles.local.js", text: `// Other profiles on this computer only. Git ignores this file and those folders.\nwindow.LOCAL_PROFILES = ${JSON.stringify(all.filter((p) => p !== main))};\n` },
    { path: ".gitignore", text: `node_modules/\n_site/\npackage-lock.json\npdf/\n# Only the published profile (see data/main.js) is uploaded. Other people's CVs stay on your computer.\ndata/*\n!data/main.js\n!data/${main}/\n# private details such as your phone number\ndata/*/private.js\nassets/icons/private/\n` },
  ];
  async function scanProfiles(dir) {
    const out = [];
    for await (const [name, h] of (await dir.getDirectoryHandle("data")).entries()) {
      if (h.kind === "directory" && /^[a-z0-9_-]+$/i.test(name) && (await h.getFileHandle("settings.js").catch(() => null))) out.push(name);
    }
    return out.sort();
  }

  const outFiles = (state, assets, id, extra = []) => [
    // pictures first, so data never points at nothing
    ...used(state, assets).map((path) => ({ path: where(path, id), data: bytes(assets[path]) })),
    ...[...dataFiles(state, id), ...extra].map((f) => ({ path: f.path, data: encode(f.text) })),
  ];

  /* ---------- a very small .zip writer (no compression) ---------- */
  const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zip(files) {
    const parts = [], index = [];
    let at = 0;
    const record = (size, fields) => { const v = new DataView(new ArrayBuffer(size)); fields.forEach(([o, n, val]) => v[n === 4 ? "setUint32" : "setUint16"](o, val, true)); return new Uint8Array(v.buffer); };
    const now = new Date();
    const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    for (const f of files) {
      const name = new TextEncoder().encode(f.path), sum = crc(f.data), n = f.data.length;
      const common = [[0, 4, 0x04034b50], [4, 2, 20], [6, 2, 0x800], [12, 2, date], [14, 4, sum], [18, 4, n], [22, 4, n], [26, 2, name.length]];
      parts.push(record(30, common), name, f.data);
      index.push(record(46, [[0, 4, 0x02014b50], [4, 2, 20], [6, 2, 20], [8, 2, 0x800], [14, 2, date], [16, 4, sum], [20, 4, n], [24, 4, n], [28, 2, name.length], [42, 4, at]]), name);
      at += 30 + name.length + n;
    }
    const size = index.reduce((s, p) => s + p.length, 0);
    return new Blob([...parts, ...index, record(22, [[0, 4, 0x06054b50], [8, 2, files.length], [10, 2, files.length], [12, 4, size], [16, 4, at]])], { type: "application/zip" });
  }

  /* ---------- remembering the draft and the chosen folder (inside this browser) ---------- */
  const db = () => new Promise((ok, no) => {
    const r = indexedDB.open("portfolio-editor", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  async function kv(method, k, value) {
    try {
      const d = await db();
      return await new Promise((ok, no) => {
        const tx = d.transaction("kv", method === "get" ? "readonly" : "readwrite");
        const r = method === "put" ? tx.objectStore("kv").put(value, k) : tx.objectStore("kv")[method](k);
        tx.oncomplete = () => ok(r.result); tx.onerror = () => no(tx.error);
      });
    } catch (e) { return undefined; }
  }
  // one draft per website folder and profile
  const here = location.pathname.replace(/[^/]*$/, "");

  /* ---------- the website folder ---------- */
  const canPick = () => "showDirectoryPicker" in window;
  async function folder(forceNew) {
    let dir = forceNew ? null : await kv("get", "folder:" + here);
    if (dir && (await dir.requestPermission({ mode: "readwrite" })) !== "granted") dir = null;
    if (!dir) {
      dir = await window.showDirectoryPicker({ mode: "readwrite", id: "portfolio" });
      try { await dir.getFileHandle("index.html"); await dir.getDirectoryHandle("data"); }
      catch (e) { throw new Error(`"${dir.name}" is not the website folder. Pick the folder that contains index.html.`); }
      await kv("put", "folder:" + here, dir);
    }
    return dir;
  }
  async function handle(dir, path, create) {
    const parts = path.split("/");
    const name = parts.pop();
    for (const p of parts) dir = await dir.getDirectoryHandle(p, { create });
    return dir.getFileHandle(name, { create });
  }
  async function writeFile(dir, path, data) {
    const w = await (await handle(dir, path, true)).createWritable();
    await w.write(data); await w.close();
  }
  // reads the data files that are in the folder right now, to notice changes made outside the editor
  async function readData(dir, id) {
    const out = {};
    for (const [file, name] of DATA) {
      try {
        const text = await (await (await handle(dir, `data/${id}/${file}`)).getFile()).text();
        new Function("window", text)(out);
      } catch (e) { out[name] = null; }
    }
    return out;
  }

  async function readFile(dir, path) { return (await handle(dir, path)).getFile(); }
  async function saved() { const d = await kv("get", "folder:" + here); return d && (await d.queryPermission?.({ mode: "readwrite" })) === "granted" ? d : null; }

  return { names: DATA.map((d) => d[1]), write, dataFiles, outFiles, where, used, zip, encode, kv, here, canPick, folder, saved, writeFile, readFile, readData,
    entry, libraryFiles, scanIcons, profileFiles, scanProfiles };
})();

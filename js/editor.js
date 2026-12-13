/* Editor, part 2: the forms, the live preview, undo/redo, share links and layout. */
(function () {
  "use strict";
  const A = window.APP, F = window.FILES;
  const PID = window.PROFILE_ID, MAIN = window.MAIN_PROFILE;
  const locals = () => window.LOCAL_PROFILES || [];
  const $ = (id) => document.getElementById(id);
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const snapshotOf = (src) => JSON.stringify(Object.fromEntries(F.names.map((n) => [n, src[n]])));
  if (!window.SETTINGS) { document.getElementById("form").textContent = `There is no profile called "${PID}" in the data folder.`; return; }

  /* ---------- state and history ---------- */
  const fromFiles = snapshotOf(window);   // what is on disk right now
  let state = JSON.parse(fromFiles);
  let disk = fromFiles;                   // what we believe is saved
  let assets = {};                        // path -> data: URL, for uploads
  let history = [fromFiles], at = 0, lastKey = null, lastTime = 0;
  const ui = { tab: "content", open: "home", openRows: new Set(), search: "", device: "desktop", lang: window.SETTINGS.defaultLanguage, view: "panel", hash: "", reveal: "", filter: {}, selected: new Set(), last: null };
  const share = { show: new Set(), hide: new Set(), focus: new Set(), lang: "" };

  const S = () => state.SETTINGS, P = () => state.PROFILE, K = () => state.SKILLS;
  // languages: any number, one of them is the main one (Translate tab)
  const LANGS = () => Object.keys(S().languages);
  const MAIN_L = () => S().defaultLanguage;
  const has = (x) => (Array.isArray(x) ? x.length > 0 : x !== undefined && x !== null && x !== "");
  const isBi = (v) => v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length > 0 && Object.keys(v).every((k) => /^[a-z]{2,3}$/.test(k));
  const text = (v) => (isBi(v) ? (has(v[MAIN_L()]) ? v[MAIN_L()] : Object.values(v).find(has)) || "" : v || "");

  // which form was open around each change, so undo can show it
  let marks = [];
  function commit(key, before = ui.open) {
    const now = Date.now(), snap = snapshotOf(state);
    if (snap === history[at]) return;
    // typing in the same box counts as one undo step until you pause
    if (key && key === lastKey && now - lastTime < 1200 && at > 0 && at === history.length - 1) history[at] = snap;
    else { history = history.slice(0, at + 1); history.push(snap); if (history.length > 300) { history.shift(); marks.shift(); } at = history.length - 1; }
    marks.length = history.length;
    marks[at] = { before: marks[at] && key ? marks[at].before : before, after: ui.open };
    lastKey = key; lastTime = now;
    changed();
  }
  // a change that also needs the form to be redrawn
  const apply = (fn) => { const before = ui.open; fn(); lastKey = null; commit(undefined, before); draw(); };
  function travel(step) {
    const to = at + step;
    if (to < 0 || to >= history.length) return;
    const show = step < 0 ? marks[at] && marks[at].before : marks[to] && marks[to].after;
    if (show) ui.open = show;
    at = to; lastKey = null;
    state = JSON.parse(history[at]);
    draw(); changed();
  }

  let draftTimer, sendTimer;
  function changed() {
    status();
    clearTimeout(sendTimer); sendTimer = setTimeout(send, 140);
    clearTimeout(draftTimer); draftTimer = setTimeout(saveDraft, 600);
  }
  const dirty = () => history[at] !== disk;
  function status(message) {
    $("undo").disabled = at === 0;
    $("redo").disabled = at === history.length - 1;
    $("status").textContent = message || (dirty() ? "● Unsaved changes (a draft is kept in this browser)" : "All changes saved");
    $("status").className = dirty() ? "dirty" : "";
  }
  const draftKey = "draft:" + F.here + ":" + PID;
  const saveDraft = () => (dirty() ? F.kv("put", draftKey, { snap: history[at], base: disk, assets, time: Date.now() }) : F.kv("delete", draftKey));

  function notice(message, buttons = []) {
    const box = $("notice");
    box.replaceChildren(h("span", {}, message), ...buttons.map(([label, fn]) => h("button", { type: "button", onclick: () => { box.hidden = true; fn(); } }, label)),
      h("button", { type: "button", class: "quiet", "aria-label": "Close message", onclick: () => { box.hidden = true; } }, "✕"));
    box.hidden = false;
  }

  /* ---------- tiny DOM helper ---------- */
  function h(tag, attrs = {}, ...kids) {
    const el = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (v === undefined || v === null || v === false) return;
      if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "value") el.value = v;
      else if (k === "checked") el.checked = v;
      else el.setAttribute(k, v === true ? "" : v);
    });
    el.append(...kids.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false));
    return el;
  }
  const btn = (label, onclick, attrs = {}) => h("button", { type: "button", onclick, ...attrs }, label);

  /* ---------- reading and writing one value ---------- */
  const getL = (o, k, l) => { const v = o[k]; return isBi(v) ? v[l] : l === MAIN_L() ? v : undefined; };
  function put(o, k, v, keep) {
    const empty = v === "" || v === undefined || (Array.isArray(v) && !v.length);
    if (empty && !keep) delete o[k]; else o[k] = v === undefined ? "" : v;
  }
  function setL(o, k, l, v, keep) {
    const all = Object.fromEntries(LANGS().map((x) => [x, getL(o, k, x)]));
    all[l] = v;
    const main = MAIN_L(), others = LANGS().filter((x) => x !== main && has(all[x]));
    // only the main language written = a plain value, which every language then shows
    if (!others.length) return put(o, k, all[main], keep);
    const list = [main, ...others].some((x) => Array.isArray(all[x]));
    o[k] = Object.fromEntries([main, ...others].map((x) => [x, has(all[x]) ? all[x] : list ? [] : ""]));
  }
  const lines = (s) => s.split("\n").map((x) => x.trim()).filter(Boolean);
  const slug = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  const allIds = () => [...state.EXPERIENCE.map((x) => x.id), ...state.PROJECTS.map((x) => x.id), ...Object.keys(K().items), ...(P().sections || []).map((x) => x.id)];
  function freeId(wish) { const ids = new Set(allIds()); let id = wish || "item", n = 2; while (ids.has(id)) id = `${wish}-${n++}`; return id; }

  /* ---------- uploads ---------- */
  const readURL = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
  async function shrink(file) {
    if (!/image\/(jpeg|png|webp)/.test(file.type)) return file;
    const img = await createImageBitmap(file).catch(() => null);
    if (!img || img.width <= 1800) return file;
    const c = h("canvas", { width: 1600, height: Math.round(img.height * 1600 / img.width) });
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return new Promise((ok) => c.toBlob((b) => ok(b || file), file.type, 0.88));
  }
  // pictures and documents go into this profile's folder; icons into the icon library
  const iconHome = (group) => (PID === MAIN ? `assets/icons/${group}/` : `assets/icons/private/${PID}-`);
  function upload(folder, accept, done, group, multiple) {
    const one = async (file) => {
      if (file.size > 25e6) return notice("That file is over 25 MB, which is too big for a website. Use a smaller one (videos: use YouTube).");
      const url = await readURL(group ? file : await shrink(file));
      let sum = 0; for (let i = 0; i < url.length; i += 7) sum = (sum * 31 + url.charCodeAt(i)) >>> 0;
      const dot = file.name.lastIndexOf(".");
      const ext = dot > 0 ? file.name.slice(dot + 1).toLowerCase() : "bin";
      const name = `${slug(file.name.slice(0, dot > 0 ? dot : undefined)) || "file"}-${sum.toString(36).slice(0, 4)}.${ext}`;
      const path = (group ? iconHome(group) : `files/${folder}/`) + name;
      assets[path] = url;
      if (group) {
        window.ICON_LIBRARY[path.replace("assets/icons/", "")] = F.entry(name, ext === "svg" ? await file.text() : "");
        newIcons = true;
      }
      done(path);
    };
    const input = h("input", { type: "file", accept, multiple: !!multiple, onchange: async () => { for (const file of input.files) await one(file); } });
    input.click();
  }
  const shown = (path) => (path ? assets[path] || (path.startsWith("files/") ? F.where(path, PID) : path) : "");

  /* ---------- the icon library: reads the folders inside assets/icons ---------- */
  let newIcons = false;
  async function scanFolder(dir) {
    const found = await F.scanIcons(dir);
    // keep uploads that are not written yet
    Object.keys(assets).filter((p) => p.startsWith("assets/icons/")).forEach((p) => { const k = p.replace("assets/icons/", ""); found[k] = window.ICON_LIBRARY[k]; });
    const changedList = Object.keys(found).sort().join() !== Object.keys(window.ICON_LIBRARY).sort().join();
    window.ICON_LIBRARY = found;
    if (changedList) { for (const f of F.libraryFiles(found)) await F.writeFile(dir, f.path, F.encode(f.text)); send(); }
    return changedList;
  }
  async function refreshIcons(done) {
    try {
      if (F.canPick()) { await scanFolder(await F.folder()); return done(); }
      // other browsers: choose the icons folder to read it
      const pick = h("input", { type: "file", webkitdirectory: true, onchange: async () => {
        for (const file of pick.files) {
          const rel = file.webkitRelativePath.replace(/^[^/]+\//, "").replace(/^icons\//, "");
          if (window.ICONLIB.isIcon(file.name)) window.ICON_LIBRARY[rel] = F.entry(file.name, /\.svg$/i.test(file.name) ? await file.text() : "");
        }
        newIcons = true; send(); done();
      } });
      pick.click();
    } catch (e) { if (e.name !== "AbortError") notice("Could not read the folder: " + e.message); }
  }
  const iconPath = (n) => A.iconSrc(n);
  const iconName = (p) => p.split("/").pop().replace(/\.\w+$/, "");
  function allIcons() {
    const names = Object.keys(window.ICON_LIBRARY).map((k) => "assets/icons/" + k);
    return [...new Set([...names, ...Object.keys(assets).filter((p) => p.startsWith("assets/icons/"))])].sort();
  }
  function pickIcon(current, group, choose) {
    const dialog = $("dialog");
    const close = () => dialog.close();
    const paint = (q = "") => {
      const folders = {};
      allIcons().filter((p) => p.toLowerCase().includes(q)).forEach((p) => {
        const parts = p.replace("assets/icons/", "").split("/");
        (folders[parts.length > 1 ? parts.slice(0, -1).join("/") : "other"] ||= []).push(p);
      });
      const order = Object.keys(folders).sort((a, b) => (b === group) - (a === group) || a.localeCompare(b));
      body.replaceChildren(...order.map((name) => h("div", {}, h("h3", {}, name), h("div", { class: "icon-grid" }, folders[name].map((p) => {
        // short name when it is unique, so you can move the file between folders later
        const short = iconName(p), value = iconPath(short) === p ? short : p;
        return btn([h("img", { src: shown(p), alt: "" }), h("small", {}, short)], () => { close(); choose(value); }, { title: p, "aria-pressed": String(!!current && iconPath(current) === p) });
      })))), order.length ? "" : h("p", {}, "No icon matches."));
    };
    const body = h("div", { class: "dialog-body" });
    const find = h("input", { type: "search", placeholder: "Search icons…", "aria-label": "Search icons", oninput: () => paint(find.value.toLowerCase()) });
    dialog.replaceChildren(
      h("div", { class: "dialog-head" }, h("h2", {}, "Choose an icon"), btn("✕", close, { "aria-label": "Close" })),
      h("div", { class: "row" }, find,
        btn("Upload new…", () => upload("icons", ".svg,image/svg+xml,image/png,image/webp,image/jpeg", (p) => { close(); choose(p); }, group), { class: "primary" }),
        btn("Refresh from folder", () => refreshIcons(() => paint(find.value.toLowerCase())), { title: "Reads icons you copied into assets/icons yourself" })),
      h("small", {}, `Icons live in assets/icons, sorted in folders. Uploads go to “${PID === MAIN ? group : "private"}”.`),
      body);
    paint();
    dialog.showModal();
    if (F.canPick()) F.saved().then((d) => d && scanFolder(d).then((c) => c && paint(find.value.toLowerCase()))).catch(() => {});
  }
  const TINTS = [["accent", "Accent colour"], ["text", "Text colour"], ["line", "Line colour"], ["muted", "Grey"], ["original", "As in the file"]];
  // choose a theme colour, the original, or any colour
  function tintControl(value, set, first) {
    const custom = /^#/.test(value || "");
    const options = [...(first ? [["", first]] : []), ...TINTS, ["custom", "Custom…"]];
    const select = h("select", {}, options.map(([v, label]) => h("option", { value: v, selected: custom ? v === "custom" : v === (value || "") }, label)));
    const colour = h("input", { type: "color", value: custom ? value : S().colors.accent, hidden: !custom, "aria-label": "Custom colour" });
    select.addEventListener("change", () => apply(() => set(select.value === "custom" ? S().colors.accent : select.value)));
    colour.addEventListener("input", () => { set(colour.value); commit("tint-colour"); });
    return h("div", { class: "row" }, select, colour);
  }

  /* ---------- fields ---------- */
  // "view" marks what only shows on the CV or only on the website; the preview switches to it
  const badge = (view) => (view ? h("span", { class: "badge " + view }, view === "pdf" ? "CV only" : "Website only") : null);
  const box = (f, ...kids) => h("div", { class: "field", "data-view-needed": f.view, "data-field": f.k },
    f.label ? h("label", {}, f.label, " ", badge(f.view)) : null, ...kids, f.hint ? h("small", {}, f.hint) : null);
  let uid = 0, paths = null;
  // where an object lives inside the data, so a language row stays open when the form is redrawn
  function pathOf(o) {
    if (!paths) {
      paths = new Map();
      (function walk(v, p) { if (v && typeof v === "object") { paths.set(v, p); Object.entries(v).forEach(([k, x]) => walk(x, p + "/" + k)); } })(state, "");
    }
    return paths.get(o) || "?";
  }
  const langName = (l) => { const n = S().languages[l] && S().languages[l].name; return (isBi(n) ? text(n) : n) || l.toUpperCase(); };
  function input(multi, value, oninput, attrs = {}) {
    const el = h(multi ? "textarea" : "input", { ...(multi ? { rows: Math.min(14, Math.max(2, Math.ceil(String(value || "").length / 46) + String(value || "").split("\n").length - 1)) } : { type: "text" }), ...attrs, value: value || "" });
    const key = "f" + uid++;
    el.addEventListener("input", () => {
      // typing in the other language shows that language
      if (attrs["data-lang"] && attrs["data-lang"] !== ui.lang) setLang(attrs["data-lang"]);
      oninput(el.value); commit(key);
    });
    el.addEventListener("blur", () => { lastKey = null; });
    return el;
  }

  const fields = {
    text: (o, f) => box(f, input(false, o[f.k], (v) => put(o, f.k, v, f.keep), { placeholder: f.placeholder, "aria-label": f.label })),
    area: (o, f) => box(f, input(true, o[f.k], (v) => put(o, f.k, v, f.keep))),
    // the main language, plus a small meter button that opens the other languages underneath
    bi: (o, f, multi, isList) => {
      const main = MAIN_L(), others = LANGS().filter((x) => x !== main);
      const val = (l) => { const v = getL(o, f.k, l); return isList ? (v || []).join("\n") : v; };
      const field = (l, first) => input(multi, val(l), (x) => { setL(o, f.k, l, isList ? lines(x) : x, f.keep); meter(); },
        { "aria-label": `${f.label || f.k} (${langName(l)})`, "data-lang": l,
          placeholder: first ? langName(l) : [].concat(getL(o, f.k, main) || (getL(o, f.k, others.find((x) => has(getL(o, f.k, x))))) || []).join("\n") || langName(l) });
      const key = "tr:" + pathOf(o) + "." + f.k;
      const extra = h("div", { class: "bi-extra", hidden: !ui.openRows.has(key) },
        others.map((l) => h("div", { class: "bi-row" }, h("span", { class: "tag", title: langName(l) }, S().languages[l].button || l.toUpperCase()), field(l))));
      const button = h("button", { type: "button", class: "tr", "aria-expanded": String(ui.openRows.has(key)) });
      const done = () => LANGS().filter((l) => has(getL(o, f.k, l))).length;
      function meter() {
        const n = done(), all = LANGS().length;
        button.dataset.state = n >= all ? "full" : n > 1 || (n === 1 && !has(getL(o, f.k, main))) ? "part" : "none";
        button.title = all < 2 ? "Add another language in the Translate tab" : `Translated into ${Math.max(0, n - (has(getL(o, f.k, main)) ? 1 : 0))} of ${others.length} other language${others.length === 1 ? "" : "s"}. Click to ${extra.hidden ? "show" : "hide"} them.`;
        button.replaceChildren(h("span", { class: "tr-icon", "aria-hidden": "true" }, "文"), h("span", { class: "tr-bars", "aria-hidden": "true" }, LANGS().map((l) => h("i", { class: has(getL(o, f.k, l)) ? "on" : "" }))));
        button.setAttribute("aria-label", button.title);
      }
      meter();
      button.disabled = !others.length;
      button.addEventListener("click", () => {
        extra.hidden = !extra.hidden;
        extra.hidden ? ui.openRows.delete(key) : ui.openRows.add(key);
        button.setAttribute("aria-expanded", String(!extra.hidden)); meter();
        if (!extra.hidden) extra.querySelector("input, textarea")?.focus();
      });
      return box(f, h("div", { class: "bi" + (multi ? " tall" : "") }, h("div", { class: "bi-main" }, field(main, true), button), extra));
    },
    biarea: (o, f) => fields.bi(o, f, true),
    bilist: (o, f) => fields.bi(o, { ...f, hint: f.hint || "One line per bullet point." }, true, true),
    check: (o, f) => {
      const el = h("input", { type: "checkbox", checked: o[f.k] === undefined ? !!f.def : !!o[f.k] });
      el.addEventListener("change", () => {
        const set = () => { if (el.checked === !!f.def) delete o[f.k]; else o[f.k] = el.checked; };
        if (f.redraw) return apply(set);
        set(); lastKey = null; commit();
      });
      return h("div", { class: "field", "data-view-needed": f.view }, h("label", { class: "check" }, el, " " + f.label, " ", badge(f.view)), f.hint ? h("small", {}, f.hint) : null);
    },
    select: (o, f) => {
      const current = o[f.k] === undefined ? f.def : o[f.k];
      const el = h("select", {}, f.options.map(([v, label]) => h("option", { value: String(v), selected: v === current }, label)));
      el.addEventListener("change", () => {
        const v = f.options.find(([x]) => String(x) === el.value)[0];
        if (v === "") delete o[f.k]; else o[f.k] = v;
        lastKey = null; commit();
      });
      return box(f, el);
    },
    date: (o, f) => {
      const el = input(false, o[f.k], (v) => { const ok = !v || /^\d{4}(-\d\d(-\d\d)?)?$/.test(v); el.classList.toggle("bad", !ok); if (ok) put(o, f.k, v, f.keep); }, { placeholder: "2026-09 or 2026-09-15" });
      return box(f, el);
    },
    number: (o, f) => box(f, input(false, o[f.k], (v) => put(o, f.k, v === "" ? "" : Number(v.replace(",", ".")) || 0), { inputmode: "decimal", placeholder: f.placeholder })),
    youtube: (o, f) => box({ ...f, hint: "Paste the video address or its code." }, input(false, o[f.k], (v) => { const m = v.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{6,})/); o[f.k] = m ? m[1] : v.trim(); })),
    behance: (o, f) => box({ ...f, hint: "Paste the project address or its number." }, input(false, o[f.k], (v) => { const m = v.match(/gallery\/(\d+)/); put(o, f.k, m ? m[1] : v.trim()); })),
    // an address that can also be a file you upload
    url: (o, f) => box(f, h("div", { class: "row" }, input(false, o[f.k], (v) => put(o, f.k, v, f.keep), { placeholder: "https://…", "aria-label": f.label }),
      btn("Upload file", () => upload("docs", ".pdf,image/*", (p) => apply(() => { o[f.k] = p; })), { title: "Use a PDF or picture from your computer" }))),
    image: (o, f) => {
      const preview = h("img", { class: "thumb", src: shown(o[f.k]) || null, alt: "", hidden: !o[f.k] });
      return box(f, h("div", { class: "row" }, preview,
        input(false, o[f.k], (v) => { put(o, f.k, v, f.keep); preview.hidden = !v; preview.src = shown(v); }, { placeholder: "files/images/…", "aria-label": f.label }),
        btn("Upload", () => upload("images", "image/*", (p) => apply(() => { o[f.k] = p; }))),
        o[f.k] && !f.keep ? btn("✕", () => apply(() => { delete o[f.k]; }), { title: "Remove picture" }) : null));
    },
    video: (o, f) => box({ ...f, hint: "Short .mp4 or .webm files only (under 25 MB). Longer videos belong on YouTube." }, h("div", { class: "row" },
      input(false, o[f.k], (v) => { o[f.k] = v; }), btn("Upload", () => upload("videos", "video/mp4,video/webm", (p) => apply(() => { o[f.k] = p; }))))),
    icon: (o, f) => {
      const value = o[f.k] || "";
      return box(f, h("div", { class: "row" },
        btn(value ? h("img", { src: shown(iconPath(value)), alt: "" }) : "＋", () => pickIcon(value, f.group || "general", (v) => apply(() => { o[f.k] = v; })), { class: "icon-now", title: "Choose an icon", "aria-label": "Choose " + (f.label || "icon") }),
        h("span", { class: "muted" }, value ? iconName(value) : "No icon"),
        value && !f.keep ? btn("Remove", () => apply(() => { delete o[f.k]; })) : null));
    },
    tint: (o, f) => box(f, tintControl(o[f.k], (v) => put(o, f.k, v), f.first)),
    // a list of short choices that can also be created on the spot
    tags: (o, f) => {
      const chosen = o[f.k] || [];
      const add = h("input", { type: "text", placeholder: "New category…", "aria-label": "New category name" });
      const create = () => {
        const name = add.value.trim();
        if (!name) return;
        const id = freeId("tag-" + slug(name));
        apply(() => { (S().projectTags ||= []).push({ id, name }); o[f.k] = [...chosen, id]; });
      };
      add.addEventListener("keydown", (e) => { if (e.key === "Enter") create(); });
      return box(f, h("div", { class: "chips" }, (S().projectTags || []).map((x) => {
        const on = chosen.includes(x.id);
        return btn(text(x.name), () => apply(() => put(o, f.k, on ? chosen.filter((c) => c !== x.id) : [...chosen, x.id], true)), { "aria-pressed": String(on) });
      })), h("div", { class: "row new-tag" }, add, btn("Add", create), btn("Manage categories", () => open("list:tags"), { class: "quiet" })));
    },
    sliders: (o, f) => h("div", { class: "field" }, A.layout.filter((l) => l.group === f.group).map(slider)),
    // pick skills / experiences with tick boxes
    refs: (o, f) => {
      const chosen = o[f.k] || [];
      const options = f.source();
      const chips = h("div", { class: "chips" }, options.map(([id, label]) => {
        const on = chosen.includes(id);
        return btn(label, () => apply(() => { const now = on ? chosen.filter((x) => x !== id) : [...chosen, id]; put(o, f.k, now, f.keep); }), { "aria-pressed": String(on), "data-name": label.toLowerCase() });
      }));
      if (options.length <= 12) return box(f, chips);
      const id = "refs-" + f.k;
      const find = h("input", { type: "search", placeholder: "Filter…", "aria-label": "Filter " + f.label });
      find.addEventListener("input", () => chips.querySelectorAll("button").forEach((b) => { b.hidden = !b.dataset.name.includes(find.value.toLowerCase()); }));
      const det = h("details", { class: "refs", open: ui.openRows.has(id) }, h("summary", {}, chosen.length ? chosen.map((c) => (options.find(([x]) => x === c) || [c, c])[1]).join(", ") : "None chosen - click to choose"), find, chips);
      det.addEventListener("toggle", () => { det.open ? ui.openRows.add(id) : ui.openRows.delete(id); });
      return box(f, det);
    },
    // a list of small forms that can be added, moved and removed
    items: (o, f) => {
      const arr = o[f.k] || [];
      const edit = (fn) => apply(() => { const a = o[f.k] || (o[f.k] = []); fn(a); if (!a.length && !f.keep) delete o[f.k]; });
      const rows = arr.map((item, i) => row(`${f.path || f.k}.${i}`, f.title(item, i), () => (f.plain ? render(arr, [{ k: i, type: f.plain, keep: true }]) : render(item, f.fields(item))), arr.length, i, edit));
      const add = f.adders
        ? h("div", { class: "adders" }, h("span", {}, "Add:"), f.adders.map(([label, make]) => btn(label, () => { ui.openRows.add(`${f.path || f.k}.${arr.length}`); edit((a) => a.push(make())); })))
        : btn("+ Add", () => { ui.openRows.add(`${f.path || f.k}.${arr.length}`); edit((a) => a.push(f.make())); }, { class: "add" });
      return h("fieldset", {}, h("legend", {}, f.label), f.hint ? h("small", {}, f.hint) : null, rows, add);
    },
  };

  function row(id, title, content, length, i, edit) {
    const det = h("details", { class: "item", open: ui.openRows.has(id), "data-row": id }, h("summary", {}, h("span", {}, title || "(empty)"),
      h("span", { class: "tools" },
        btn("↑", (e) => { e.preventDefault(); edit((a) => a.splice(i - 1, 0, ...a.splice(i, 1))); }, { disabled: i === 0, title: "Move up" }),
        btn("↓", (e) => { e.preventDefault(); edit((a) => a.splice(i + 1, 0, ...a.splice(i, 1))); }, { disabled: i === length - 1, title: "Move down" }),
        btn("✕", (e) => { e.preventDefault(); edit((a) => a.splice(i, 1)); }, { title: "Remove (Ctrl+Z brings it back)" }))));
    const fill = () => { if (det.children.length === 1) det.append(h("div", { class: "inner" }, content())); };
    det.addEventListener("toggle", () => { if (det.open) { ui.openRows.add(id); fill(); } else ui.openRows.delete(id); });
    if (det.open) fill();
    return det;
  }
  const render = (obj, schema) => schema.map((f) => {
    if (f.type === "title") return h("h3", {}, f.label);
    if (f.type === "note") return h("small", { class: "field" }, f.label);
    if (f.type === "group") return fold(`${ui.open}/${f.label}`, f.label, () => render(f.target || obj, f.fields), f.open);
    return fields[f.type](obj, f);
  });
  // a section that opens and closes, and stays as you left it
  function fold(key, title, content, openByDefault) {
    const isOpen = ui.openRows.has(key) || (openByDefault && !ui.openRows.has("closed:" + key));
    const det = h("details", { class: "fold", open: isOpen, "data-fold": key }, h("summary", {}, title));
    const fill = () => { if (det.children.length === 1) det.append(h("div", { class: "inner" }, content())); };
    det.addEventListener("toggle", () => {
      if (det.open) { ui.openRows.add(key); ui.openRows.delete("closed:" + key); fill(); }
      else { ui.openRows.delete(key); ui.openRows.add("closed:" + key); }
    });
    if (isOpen) fill();
    return det;
  }
  function slider(l) {
    const L = () => (S().layout ||= {});
    const now = (S().layout || {})[l.key] ?? l.def;
    const num = h("input", { type: "number", min: l.min, max: l.max, step: l.step, value: now, "aria-label": l.label + " value" });
    const range = h("input", { type: "range", min: l.min, max: l.max, step: l.step, value: now, "aria-label": l.label });
    const reset = btn("↺", () => apply(() => { delete L()[l.key]; }), { title: "Back to the original", disabled: (S().layout || {})[l.key] === undefined });
    const set = (v) => { if (v === "" || Number.isNaN(Number(v))) return; if (Number(v) === l.def) delete L()[l.key]; else L()[l.key] = Number(v); reset.disabled = L()[l.key] === undefined; commit("size:" + l.key); };
    range.addEventListener("input", () => { num.value = range.value; set(range.value); });
    num.addEventListener("input", () => { range.value = num.value; set(num.value); });
    const view = l.group === "cv" ? "pdf" : l.group === "web" ? "web" : null;
    return h("div", { class: "slider", "data-view-needed": view }, h("label", {}, l.label), range, num, h("span", {}, l.unit), reset);
  }

  /* ---------- what can be edited ---------- */
  const F_ = (k, type, label, more = {}) => ({ k, type, label, ...more });
  const skillOptions = () => Object.entries(K().items).map(([id, s]) => [id, text(s.name) || id]);
  const expOptions = () => state.EXPERIENCE.map((e) => [e.id, `${text(e.org)} - ${text(e.role)}`]);
  const linkFields = () => [F_("label", "bi", "Button text", { keep: true }), F_("url", "url", "Address or file", { keep: true }),
    F_("side", "check", "Use the side colour (instead of the accent colour)")];
  const linkList = (k, label, path) => F_(k, "items", label, { path, keep: true, title: (x) => text(x.label), fields: linkFields, make: () => ({ label: "Open", url: "" }) });

  const BLOCKS = [
    ["heading", "Heading", () => ({ heading: "New heading" }), () => [F_("heading", "bi", "Heading", { keep: true })]],
    ["text", "Text", () => ({ text: "New paragraph." }), () => [F_("text", "biarea", "Text", { keep: true, hint: "**bold** and [link text](https://…) work here." })]],
    ["list", "List", () => ({ list: ["First point"] }), () => [F_("list", "bilist", "Points", { keep: true, hint: "One line per point." })]],
    ["image", "Picture", () => ({ image: "" }), () => [F_("image", "image", "Picture", { keep: true }), F_("caption", "bi", "Caption")]],
    ["gallery", "Gallery", () => ({ gallery: [] }), (path) => [F_("gallery", "items", "Pictures", { path, keep: true, plain: "image", title: (x) => String(x).split("/").pop(), make: () => "" })]],
    ["youtube", "YouTube", () => ({ youtube: "" }), () => [F_("youtube", "youtube", "YouTube video", { keep: true })]],
    ["video", "Video file", () => ({ video: "" }), () => [F_("video", "video", "Video file", { keep: true })]],
    ["links", "Buttons", () => ({ links: [{ label: "Open", url: "" }] }), (path) => [linkList("links", "Buttons", path)]],
  ];
  const kindOf = (b) => BLOCKS.find(([k]) => k in b) || BLOCKS[1];
  const pageField = (owner) => F_("page", "items", "Page content", {
    path: `page:${owner}`, hint: "Blocks shown on this item's own page, in this order.",
    title: (b) => { const [k, name] = kindOf(b); const v = b[k]; return `${name}: ${k === "heading" || k === "text" ? text(v).slice(0, 40) : k === "list" ? String([].concat(getL(b, k, "en") || [])[0] || "").slice(0, 36) : k === "links" ? (v || []).map((x) => text(x.label)).join(", ") : k === "image" ? String(v).split("/").pop() : ""}`; },
    fields: (b) => kindOf(b)[3](`page:${owner}:inner:${state.EXPERIENCE.concat(state.PROJECTS).find((x) => x.id === owner).page.indexOf(b)}`),
    adders: BLOCKS.map(([, name, make]) => [name, make]),
  });

  const G = (label, list, more = {}) => ({ type: "group", label, fields: list, ...more });
  const forms = {
    profile: () => [
      G("Name and introduction", [
        F_("name", "text", "Name", { keep: true }), F_("fullName", "text", "Full name"),
        F_("headline", "bi", "Headline (under your name)", { keep: true, view: "web" }), F_("intro", "biarea", "Introduction", { keep: true, view: "web" }),
      ], { open: true }),
      G("Photo", [F_("photo", "image", "Your photo", { keep: true }), { type: "title", label: "Framing" }, { type: "sliders", group: "photo" }], { target: S() }),
      G("Personal details", [F_("info", "items", "Personal details", { keep: true, title: (x) => `${text(x.label)}: ${text(x.text)}`, make: () => ({ icon: "location", label: "Label", text: "Text" }),
        fields: () => [F_("icon", "icon", "Icon"), F_("label", "bi", "Label", { keep: true }), F_("text", "bi", "Text", { keep: true }), F_("url", "url", "Link (optional)")] })]),
      G("Contact", [F_("contact", "items", "Contact", { keep: true, title: (x) => `${text(x.label)}: ${text(x.text)}`, make: () => ({ icon: "email", label: "Label", text: "Text", url: "" }),
        fields: () => [F_("icon", "icon", "Icon"), F_("label", "bi", "Label", { keep: true }), F_("text", "bi", "Text shown", { keep: true }), F_("url", "url", "Link", { hint: "mailto:you@mail.com · tel:+351… · https://…" })] })]),
      G("Websites", [F_("links", "items", "Websites", { keep: true, title: (x) => text(x.label), make: () => ({ icon: "website", label: "Website", url: "https://" }),
        fields: () => [F_("icon", "icon", "Icon"), F_("label", "bi", "Label", { keep: true }), F_("url", "url", "Address", { keep: true }), F_("text", "bi", "Short text for the footer (optional)", { view: "web" })] })]),
      G("Languages", [F_("languages", "items", "Languages", { keep: true, title: (x) => `${text(x.name)} (${text(x.level)})`, make: () => ({ flag: "flag-pt", level: "A1", name: "Language" }),
        fields: (x) => [F_("flag", "icon", "Flag", { group: "flags", keep: true }), F_("level", "bi", "Level", { keep: true }), F_("name", "bi", "Language", { keep: true }),
          ...(A.isNative(x) ? [{ type: "note", label: "A native language needs no certificate." }] : [
            F_("rating", "select", "Where does this level come from?", { def: "", redraw: true, options: [["", "My own rating (self-assessed)"], ["certified", "A certificate or test result"]], hint: "Shown in the small popup when someone taps or hovers the flag on the website, and on the CV if you tick the box below." }),
            ...(x.rating === "certified" ? [
              F_("proofLabel", "bi", "Certificate or test (e.g. Duolingo English Test)", { keep: true }),
              F_("proofCv", "check", "Show this on the CV (under the language chart)", { view: "pdf", def: true }),
              F_("proofUrl", "url", "Link to the proof (optional, website popup only)", { view: "web" })] : [])])] }),
        F_("languageChart", "bilist", "Language chart", { keep: true, hint: "One line each. Empty = no chart. The CV and the website show it exactly as you write it." }),
        F_("chartStyle", "select", "Language chart on the CV", { view: "pdf", def: "", options: [["", "Under the flags, in one compact line"], ["side", "Beside the flags (old look)"], ["off", "Hidden"]] })]),
      G("Small notes", [F_("gradingNote", "bilist", "Grading note", { keep: true, hint: "Empty = no note." }),
        F_("credit", "bi", "Credit line at the bottom", { view: "web", hint: "Empty = no line." })]),
      G("Icons floating around your photo", [F_("floatingIcons", "refs", "Choose the apps", { keep: true, view: "web", source: () => skillOptions().filter(([id]) => K().items[id].icon || K().items[id].short) })], { target: S() }),
    ],
    experience: (e) => [
      F_("type", "kind"),
      F_("role", "bi", A.kindOf(e) === "education" ? "Course or degree" : A.kindOf(e) === "extra" ? "Role or achievement" : "Role", { keep: true }),
      F_("org", "bi", A.kindOf(e) === "education" ? "School" : A.kindOf(e) === "extra" ? "Club, group or program" : "Company", { keep: true }),
      F_("start", "date", "Start", { keep: true }), F_("end", "date", "End (empty = present)", { keep: true }),
      F_("bullets", "bilist", "Bullet points", { keep: true, hint: "One line per bullet. Put **two stars** around important words to make them bold." }),
      F_("skills", "refs", "Tools and skills used", { keep: true, source: skillOptions }),
      G("Type, place, level and grade", [
        ...(["work", "extra"].includes(A.kindOf(e)) ? [F_("employment", "employment")] : []),
        F_("workMode", "workMode"), F_("location", "bi", "Place (city, country)", { view: "web", hint: "Only the place. Remote / on-site is the field above." }),
        F_("level", "level"), F_("grade", "grade")], { open: true }),
      G("More details", [F_("summary", "biarea", "Short introduction"), F_("address", "bi", "Address"),
        F_("addressLine", "select", "Address on the CV", { view: "pdf", def: "", options: [["", "Follow the setting in Display options"], ["inline", "Next to the company"], ["line", "On its own line"]] }),
        F_("pdf", "select", "In the PDF CV", { view: "pdf", def: "full", options: [["full", "Full, with bullet points"], ["short", "Title and dates only"], [false, "Not in the PDF"]] }),
        F_("hidden", "check", "Hide completely")]),
      G("Logos", [F_("logos", "items", "Logos", { path: `logos:${e.id}`, title: (x) => iconName(String(x.image)), make: () => ({ image: "logo-digital", width: 7 }),
        fields: () => [F_("image", "icon", "Logo", { keep: true, group: "logos" }), F_("color", "tint", "Colour", { first: "Same as the other logos", hint: "Works with one-colour SVG logos." }),
          F_("width", "number", "Width", { placeholder: "7", view: "pdf" })] }),
        F_("badge", "text", "Letters shown when there is no logo", { view: "web" })]),
      G("Website, diplomas and certificates", [F_("url", "url", "Official website"),
        F_("certificates", "items", "Diplomas and certificates", { path: `certs:${e.id}`, view: "web",
          hint: "⚠ Everything added here is public. Cover ID numbers, birth date, codes, QR codes and signatures first.",
          title: (c) => `${text(c.label) || "Certificate"} (${(c.pages || []).length || (c.url ? "link" : "empty")})`,
          make: () => ({ label: { en: "See certificate", pt: "Ver certificado" }, pages: [] }),
          fields: () => [F_("label", "bi", "Button text", { keep: true }), F_("pages", "pages", "Pictures shown in the pop-out preview"),
            F_("url", "url", "Or a link instead (used when there are no pictures)")] })], { open: !!(e.certificates || []).length }),
      G("Its own page", [pageField(e.id)], { open: !!(e.page && e.page.length) }),
    ],
    projects: (p) => [
      F_("title", "bi", "Title", { keep: true }), F_("kind", "bi", "Short description of the kind", { keep: true }), F_("date", "date", "Date", { keep: true }),
      F_("tags", "tags", "Categories", { view: "web", hint: "Visitors can filter projects by these." }),
      F_("from", "refs", "Made during (job or school)", { keep: true, source: expOptions }),
      F_("description", "biarea", "Description", { keep: true, hint: "**bold** and [link text](https://…) work here." }),
      F_("skills", "refs", "Tools and skills used", { keep: true, source: skillOptions }),
      G("Pictures and links", [F_("image", "image", "Cover picture"), F_("url", "url", "Main link"), F_("behance", "behance", "Behance preview", { view: "web" })], { open: true }),
      G("Visibility", [F_("featured", "check", "Large card on the website", { view: "web" }), F_("pdf", "check", "Show in the PDF CV", { view: "pdf" }), F_("hidden", "check", "Hide completely")]),
      G("Its own page", [pageField(p.id)], { open: !!(p.page && p.page.length) }),
    ],
    skills: (x) => [
      F_("name", "bi", "Name", { keep: true }),
      F_("app", "check", "This is an application (an app or program)", { redraw: true, hint: "Ticked: listed under Application Proficiency on the CV. Not ticked: a skill, listed under Skills." }),
      F_("category", "select", "Skill area", { options: K().categories.map((c) => [c.id, text(c.name)]), hint: "Area = the category it is filed under on the website and in the CV's Skills list. Apps and skills both have one." }),
      ...(x.app ? [F_("group", "bracket", "Bracket on the CV")] : []),
      F_("icon", "icon", "Icon", { group: "apps" }),
      F_("use", "bi", "Used for", { view: "pdf" }), F_("url", "url", "Link"),
      G("More", [F_("short", "text", "Letters shown when there is no icon"),
        F_("pdf", "check", "Show in the PDF CV", { view: "pdf", def: true }), F_("hidden", "check", "Hide completely")]),
    ],
    sections: () => [
      F_("title", "bi", "Section title", { keep: true }), F_("text", "biarea", "Text"), F_("bullets", "bilist", "Bullet points"),
      linkList("links", "Buttons", "section-links"), F_("pdf", "check", "Show in the PDF CV", { view: "pdf", def: true }), F_("hidden", "check", "Hide completely"),
    ],
  };

  /* kind of experience: four coloured choices */
  const KINDS = [["work", "💼", "Work"], ["internship", "🌱", "Internship"], ["education", "🎓", "Education"], ["extra", "⭐", "Extra-curricular"]];
  const kindInfo = (e) => KINDS.find(([k]) => k === A.kindOf(e));
  const kindBadge = (e) => h("span", { class: "kind kind-" + kindInfo(e)[0] }, kindInfo(e)[1] + " " + kindInfo(e)[2]);
  fields.kind = (o, f) => box({ label: "What is this?", hint: "Work: a job. Internship: a placement or estágio. Education: a school or course. Extra-curricular: clubs, groups, programs, awards and other achievements." },
    h("div", { class: "kinds" }, KINDS.map(([k, icon, name]) => btn(`${icon} ${name}`, () => apply(() => { o.type = k; }), { class: "kind kind-" + k, "aria-pressed": String(A.kindOf(o) === k) }))));
  const EMPLOYMENT_HELP = [
    ["full-time", "A normal job with full working hours (about 40 hours a week) and no fixed end date."],
    ["part-time", "A job with fewer hours than full-time, for example 20 hours a week."],
    ["self-employed", "You run your own business or work for yourself, not for an employer (Portugal: trabalhador independente)."],
    ["freelance", "You take separate projects for different clients and are paid per project. Like self-employed, but project by project."],
    ["contract", "A job for a fixed period or a single project, often through an agency or with an end date."],
    ["internship", "A short placement to learn on the job (estágio), often during studies; paid or unpaid."],
    ["apprenticeship", "Structured training that mixes work and study and ends in a qualification (aprendizagem)."],
    ["seasonal", "Work that only happens at a certain time of year, such as summer or holidays."],
    ["volunteer", "Unpaid work for a cause or an organisation."],
  ];
  const EQF_HELP = [
    "1 · basic general knowledge (about 6th grade)", "2 · basic education (about 9th grade)", "3 · secondary education (12th grade)",
    "4 · secondary with professional certification (e.g. a professional course)", "5 · short post-secondary course (CET, TeSP)",
    "6 · bachelor’s degree (licenciatura)", "7 · master’s degree", "8 · doctorate"];
  const helpList = (title, rows) => h("details", { class: "help" }, h("summary", {}, title), h("dl", {}, rows.map(([k, v]) => [h("dt", {}, k), h("dd", {}, v)])));
  fields.employment = (o, f) => box({ label: "Employment type", hint: "How you worked there, like on LinkedIn. The words shown on the site are in Translate > Interface texts." },
    h("select", { "aria-label": "Employment type", onchange: (e) => apply(() => { put(o, "employment", e.target.value); }) },
      h("option", { value: "" }, "Not set"), A.EMPLOYMENT.map((id) => h("option", { value: id, selected: o.employment === id }, A.builtinStrings.en["emp_" + id]))),
    helpList("What do these mean?", EMPLOYMENT_HELP));
  fields.workMode = (o, f) => box({ label: "Remote, on-site or hybrid", view: "web" },
    h("select", { "aria-label": "Work mode", onchange: (e) => apply(() => { put(o, "workMode", e.target.value); }) },
      h("option", { value: "" }, "Not set"), A.MODES.map((id) => h("option", { value: id, selected: o.workMode === id }, A.builtinStrings.en["mode_" + id]))));
  fields.level = (o, f) => {
    const own = o.level && !/^eqf\d$/.test(o.level);
    const sel = h("select", { "aria-label": "Level", onchange: (e) => apply(() => { if (e.target.value === "own") o.level = { [MAIN_L()]: "" }; else put(o, "level", e.target.value); }) },
      h("option", { value: "" }, "Not set"), EQF_HELP.map((t, i) => h("option", { value: "eqf" + (i + 1), selected: o.level === "eqf" + (i + 1) }, "EQF level " + t)),
      h("option", { value: "own", selected: !!own }, "My own words (Professional, Basic, Graduate…)"));
    return box({ label: "Level", hint: "For schools, courses and apprenticeships. “EQF” is the European scale from 1 to 8; in Portugal it is called QNQ. The words around it (“EQF level”, “QNQ nível”) are in Translate > Interface texts." },
      sel, own ? fields.bi(o, { k: "level", keep: true, label: "" }) : null);
  };
  fields.grade = (o, f) => {
    const max = h("input", { type: "text", value: o.gradeMax || "", placeholder: "20", "aria-label": "Grade out of", style: "max-width:90px" });
    max.addEventListener("input", () => { put(o, "gradeMax", max.value.trim()); commit("gmax"); });
    return box({ label: "Grade", hint: "Only the number or letter, like 18 out of 20. The word “Grade” / “Nota” is in Translate > Interface texts." },
      h("div", { class: "row" }, input(false, o.grade, (v) => put(o, "grade", v.trim()), { placeholder: "18", "aria-label": "Grade", style: "max-width:120px" }), h("span", {}, "out of"), max));
  };

  // brackets (apps only): the icon groups of the CV's application list
  fields.bracket = (o, f) => box({ label: f.label, view: "pdf", hint: "A bracket groups apps under one icon on the CV, like Adobe or Office. Only apps can have one; skill areas are separate." },
    h("div", { class: "chips brackets" }, [["", "None", ""], ...(K().brackets || []).map((b) => [b.id, text(b.name), b.icon])].map(([id, name, icon]) =>
      btn([icon ? h("img", { src: shown(iconPath(icon)), alt: "" }) : null, name], () => apply(() => { put(o, "group", id); }), { "aria-pressed": String((o.group || "") === id) })),
      btn("Edit brackets", () => open("list:brackets"), { class: "quiet" })));

  // the pictures of a certificate, one per page
  fields.pages = (o, f) => {
    const arr = o[f.k] || [];
    const edit = (fn) => apply(() => { const a = o[f.k] || (o[f.k] = []); fn(a); });
    const move = (i, by) => edit((a) => a.splice(i + by, 0, ...a.splice(i, 1)));
    return box({ ...f, hint: "Pictures only (.jpg or .png). For a PDF, save each page as a picture first." },
      h("div", { class: "pages" }, arr.map((p, i) => h("figure", {}, h("img", { src: shown(p), alt: "Page " + (i + 1) }), h("figcaption", {},
        btn("←", () => move(i, -1), { disabled: i === 0, title: "Move earlier" }), h("span", {}, String(i + 1)),
        btn("→", () => move(i, 1), { disabled: i === arr.length - 1, title: "Move later" }),
        btn("✕", () => edit((a) => a.splice(i, 1)), { title: "Remove page" }))))),
      btn("Add pictures", () => upload("certificates", "image/jpeg,image/png,image/webp", (p) => edit((a) => a.push(p)), null, true), { class: "add" }));
  };

  /* ---------- navigation: one screen at a time ---------- */
  const today = () => new Date().toISOString().slice(0, 10);
  const TYPES = {
    experience: {
      title: "Work and education", one: "entry", add: [
        ["+ Job", () => ({ id: freeId("new-job"), type: "work", start: today().slice(0, 7), end: "", pdf: "full", role: "New role", org: "Company", bullets: [], skills: [] })],
        ["+ Internship", () => ({ id: freeId("new-internship"), type: "internship", start: today().slice(0, 7), end: "", pdf: "full", role: "New internship", org: "Company", bullets: [], skills: [] })],
        ["+ School", () => ({ id: freeId("new-school"), type: "education", start: today().slice(0, 7), end: "", pdf: "full", role: "New course", org: "School", bullets: [], skills: [] })],
        ["+ Extra", () => ({ id: freeId("new-extra"), type: "extra", start: today().slice(0, 7), end: "", pdf: "full", role: "Member", org: "Club or program", bullets: [], skills: [] })]],
      arr: () => state.EXPERIENCE, set: (a) => { state.EXPERIENCE = a; }, fixedOrder: "Grouped by kind, newest first inside each group.",
      label: (e) => text(e.org), sub: (e) => `${text(e.role)} · ${e.start || "?"} – ${e.end || "present"}`,
      icon: (e) => { const l = (e.logos || [])[0]; return h("span", { class: "logo-now" }, l ? h("img", { src: shown(iconPath(l.image)), alt: "" }) : h("b", {}, (e.badge || text(e.org)).slice(0, 3))); },
      tag: (e) => kindBadge(e),
      group: (e) => { const k = A.kindOf(e); return [k, { work: "💼 Work experience", internship: "🌱 Internships", education: "🎓 Education", extra: "⭐ Extra-curricular and achievements" }[k], A.KINDS.indexOf(k)]; },
      filters: [["", "All"], ["work", "💼 Work", (e) => A.kindOf(e) === "work"], ["internship", "🌱 Internships", (e) => A.kindOf(e) === "internship"],
        ["education", "🎓 Education", (e) => A.kindOf(e) === "education"], ["extra", "⭐ Extra", (e) => A.kindOf(e) === "extra"]],
      top: () => experienceOptions(),
    },
    projects: {
      title: "Projects", one: "project", add: [["+ Project", () => ({ id: freeId("new-project"), title: "New project", date: today(), kind: "Project", from: [], tags: [], skills: [], description: "" })]],
      arr: () => state.PROJECTS, set: (a) => { state.PROJECTS = a; }, label: (p) => text(p.title),
      sub: (p) => (p.tags || []).map((id) => text(((S().projectTags || []).find((x) => x.id === id) || {}).name)).filter(Boolean).join(" · ") || text(p.kind),
      icon: (p) => p.image && h("img", { class: "thumb", src: shown(p.image), alt: "" }),
      filters: () => [["", "All"], ...(S().projectTags || []).map((x) => [x.id, text(x.name), (p) => (p.tags || []).includes(x.id)])],
      extra: () => btn("Edit categories", () => open("list:tags")),
    },
    skills: {
      title: "Apps and skills", one: "item", add: [["+ App", () => ({ name: "New app", app: true })], ["+ Skill", () => ({ name: "New skill" })]],
      // skills are kept as { id: {...} }; the order of the keys is the order on the site and CV
      arr: () => Object.entries(K().items).map(([id, v]) => ({ ...v, id })),
      set: (a) => { K().items = Object.fromEntries(a.map(({ id, ...v }) => [id, v])); },
      label: (x) => text(x.name), sub: (x) => [text((K().categories.find((c) => c.id === x.category) || {}).name), x.app && x.group ? "bracket: " + text(((K().brackets || []).find((b) => b.id === x.group) || {}).name) : ""].filter(Boolean).join(" · "),
      icon: (x) => (x.icon ? h("img", { class: "mini-icon", src: shown(iconPath(x.icon)), alt: "" }) : h("b", { class: "mini-icon" }, x.short || "•")),
      tag: (x) => h("span", { class: "kind " + (x.app ? "kind-app" : "kind-skill") }, x.app ? "▣ App" : "✎ Skill"),
      group: (x) => (x.app ? ["app", "▣ Applications (CV: Application Proficiency)", 0] : ["skill", "✎ Skills (CV: Skills)", 1]),
      filters: () => [["", "All"], ["apps", "Apps", (x) => x.app], ["other", "Skills", (x) => !x.app], ...K().categories.map((c) => [c.id, text(c.name), (x) => x.category === c.id])],
      extra: () => [btn("Edit skill areas", () => open("list:areas")), btn("Edit brackets", () => open("list:brackets"))],
      top: () => skillsOptions(),
    },
    brackets: {
      title: "Brackets (apps only)", one: "bracket", back: "list:skills", inline: true, add: [["+ Bracket", () => ({ id: freeId("bracket-new"), name: "New bracket", icon: "" })]],
      help: "A bracket is the icon that groups apps in the CV's Application Proficiency list (Adobe, Office…). It only applies to apps. Skill areas are a different thing: categories for apps and skills.",
      arr: () => K().brackets || (K().brackets = []), set: (a) => { K().brackets = a; }, label: (x) => text(x.name),
      inlineFields: () => [F_("icon", "icon", "Icon", { group: "apps" }), F_("name", "bi", "Name", { keep: true })],
      note: (x) => { const n = Object.values(K().items).filter((s) => s.app && s.group === x.id).map((s) => text(s.name)); return n.length ? "Apps in it: " + n.join(", ") : "No apps yet. Open an app and choose this bracket."; },
    },
    sections: {
      title: "Text sections", one: "section", add: [["+ Section", () => ({ id: freeId("new-section"), title: "New section", text: "Write something here." })]],
      arr: () => P().sections || [], set: (a) => { P().sections = a; }, label: (x) => text(x.title), sub: (x) => text(x.text).slice(0, 60),
    },
    focus: {
      title: "Focus views", one: "focus", back: "share", add: [["+ Focus view", () => ({ name: "New focus", headline: "What you do", skills: [] })]],
      arr: () => Object.entries(S().focuses).map(([id, v]) => ({ ...v, id })),
      set: (a) => { S().focuses = Object.fromEntries(a.map(({ id, ...v }) => [id, v])); },
      label: (x) => text(x.name), sub: (x) => text(x.headline),
    },
    tags: {
      title: "Project categories", one: "category", back: "list:projects", inline: true, add: [["+ Category", () => ({ id: freeId("tag-new"), name: "New category" })]],
      arr: () => S().projectTags || [], set: (a) => { S().projectTags = a; }, label: (x) => text(x.name),
    },
    areas: {
      title: "Skill areas", one: "area", back: "list:skills", inline: true,
      help: "A skill area is a category, like Video or Web. Apps and skills are both filed in one. They are the headings of the website's skills and the lines of the CV's Skills list.", add: [["+ Area", () => ({ id: freeId("area-new"), name: "New area" })]],
      arr: () => K().categories, set: (a) => { K().categories = a; }, label: (x) => text(x.name),
    },
  };
  const find = (type, id) => (type === "skills" ? K().items[id] : type === "focus" ? S().focuses[id] : TYPES[type] && TYPES[type].arr().find((x) => x.id === id));
  const exists = (ref) => {
    const [type, id] = ref.split(":");
    if (["home", "profile", "page"].includes(ref)) return true;
    if (type === "list") return !!TYPES[id];
    return !!find(type, id);
  };

  function open(ref, go = true, show = true, fold = "") {
    const panel = document.querySelector(".panel");
    const same = ref === ui.open && ui.tab === "content";
    scrolls[ui.tab + ":" + (ui.tab === "content" ? ui.open : "")] = panel.scrollTop;
    if (ref !== ui.open) ui.selected.clear();
    ui.open = ref; ui.tab = "content";
    if (fold) { ui.openRows.add(`${ref}/${fold}`); ui.openRows.delete(`closed:${ref}/${fold}`); }
    if (show) { ui.view = "panel"; switchView(); }
    draw();
    panel.scrollTop = same ? panel.scrollTop : scrolls["content:" + ref] || 0;
    if (fold) document.querySelector(`[data-fold="${CSS.escape(ref + "/" + fold)}"]`)?.scrollIntoView({ block: "start" });
    if (go) goTo(ref);
    if (show || go) reveal(ref); else ui.reveal = ref;
  }
  function hashFor(ref) {
    const [type, id] = ref.split(":");
    if (type === "experience") return `#exp/${id}`;
    if (type === "projects") return `#project/${id}`;
    if (type === "sections") return `#x-${id}`;
    if (type === "skills" || ref === "list:skills" || ref === "list:areas") return "#skills";
    if (ref === "list:projects" || ref === "list:tags") return "#projects";
    if (ref === "list:experience") return "#experience";
    return ref === "profile" || ref === "home" ? "#home" : "";
  }
  // move the website preview to the right page (the CV preview only scrolls)
  function goTo(ref) { const hash = hashFor(ref); if (hash && ui.device !== "pdf") { ui.hash = hash; post({ type: "go", hash }); } }
  // buttons that mean "show me this on the website" leave the CV preview if needed
  function showWeb(hash, ref) {
    ui.hash = hash; ui.reveal = ref;
    if (ui.device === "pdf") setDevice("desktop"); else { ui.view = "stage"; switchView(); fit(); post({ type: "go", hash }); reveal(ref); }
  }

  /* ---------- changing lists ---------- */
  function addItem(type, make) {
    const T = TYPES[type];
    let item = make();
    if (type === "skills") item = { category: K().categories.some((c) => c.id === ui.filter.skills) ? ui.filter.skills : K().categories[0].id, ...item, id: freeId(item.app ? "new-app" : "new-skill") };
    if (type === "focus") { let n = 1; while (S().focuses["focus" + n]) n++; item.id = "focus" + n; }
    apply(() => { T.set([...T.arr(), item]); ui.open = T.inline ? `list:${type}` : `${type}:${item.id}`; ui.selected.clear(); });
    if (!T.inline) setTimeout(() => goTo(ui.open), 250);
  }
  // forget every reference to things that no longer exist
  function forget(type, ids) {
    const drop = (o, k) => { if (o && o[k]) o[k] = o[k].filter((x) => !ids.includes(x)); };
    if (type === "skills") { [...state.EXPERIENCE, ...state.PROJECTS, ...Object.values(S().focuses)].forEach((x) => drop(x, "skills")); drop(S(), "floatingIcons"); }
    if (type === "experience") state.PROJECTS.forEach((p) => drop(p, "from"));
    if (type === "tags") state.PROJECTS.forEach((p) => drop(p, "tags"));
    if (type === "brackets") Object.values(K().items).forEach((x) => { if (ids.includes(x.group)) delete x.group; });
  }
  function removeItems(type, ids) {
    const T = TYPES[type];
    if (type === "areas") {
      const left = T.arr().filter((x) => !ids.includes(x.id));
      if (!left.length) return notice("At least one skill area is needed.");
      apply(() => { T.set(left); Object.values(K().items).forEach((s) => { if (ids.includes(s.category)) s.category = left[0].id; }); ui.selected.clear(); });
    } else apply(() => { T.set(T.arr().filter((x) => !ids.includes(x.id))); forget(type, ids); ui.selected.clear(); if (!T.inline) ui.open = `list:${type}`; });
    notice(`Removed ${ids.length} ${ids.length > 1 ? "items" : T.one}.`, [["Undo", () => travel(-1)]]);
  }
  function duplicateItems(type, ids) {
    const T = TYPES[type];
    apply(() => {
      const out = [], made = [];
      T.arr().forEach((x) => { out.push(x); if (ids.includes(x.id)) { const c = { ...clone(x), id: freeId(x.id + "-copy") }; out.push(c); made.push(c.id); } });
      T.set(out);
      if (ids.length === 1 && !ui.open.startsWith("list:")) ui.open = `${type}:${made[0]}`; else ui.selected = new Set(made);
    });
  }
  // put the chosen items (keeping their order) before position "at" of the full list
  function moveTo(type, ids, at) {
    const T = TYPES[type], arr = T.arr();
    const moving = arr.filter((x) => ids.includes(x.id));
    const before = arr.slice(0, at).filter((x) => !ids.includes(x.id)), after = arr.slice(at).filter((x) => !ids.includes(x.id));
    apply(() => T.set([...before, ...moving, ...after]));
  }

  // settings that belong to the list they are about
  const choose = (label, value, options, set, view, hint) => box({ label, view, hint }, (() => {
    const sel = h("select", { "aria-label": label }, options.map(([v, t]) => h("option", { value: v, selected: v === value }, t)));
    sel.addEventListener("change", () => { if (view) needView(view); apply(() => set(sel.value)); });
    return sel;
  })());
  function experienceOptions() {
    const D = () => (S().display ||= {});
    const side = (view) => (D()[view] ||= {});
    const split = (view) => choose(view === "web" ? "On the website" : "On the CV", A.display(view).internships, [["badge", "Inside Work, with an “Internship” label"], ["section", "In their own section"]],
      (v) => { if (v === "badge") delete side(view).internships; else side(view).internships = v; if (!Object.keys(side(view)).length) delete D()[view]; }, view === "web" ? "web" : "pdf");
    const show = (k, label) => h("label", { class: "check line-check" }, h("input", { type: "checkbox", checked: A.cvShows(k), onchange: (e) => { needView("pdf"); apply(() => { const c = (D().cvShow ||= {}); if (e.target.checked) delete c[k]; else c[k] = false; if (!Object.keys(c).length) delete D().cvShow; }); } }), " " + label);
    return fold("options:experience", "Display options (internships, what the CV shows)", () => [
      h("h3", {}, "🌱 Internships"), split("web"), split("cv"),
      h("small", {}, "Extra-curricular entries and achievements always have their own section. Show or hide any section in Page sections."),
      h("h3", {}, "Bullet points"),
      h("div", { class: "checks" }, ["web", "cv"].map((view) => h("label", { class: "check line-check" },
        h("input", { type: "checkbox", checked: A.display(view).bold !== false, onchange: (e) => { needView(view === "cv" ? "pdf" : "web"); apply(() => { if (e.target.checked) delete side(view).bold; else side(view).bold = false; if (!Object.keys(side(view)).length) delete D()[view]; }); } }),
        view === "web" ? " Show **bold** words on the website" : " Show **bold** words on the CV"))),
      h("small", {}, "Write **word** around important words in a bullet point to make them bold. Switching this off hides the bold everywhere without deleting it."),
      h("h3", {}, "Address on the CV"),
      choose("Where the address goes", A.display("cv").address || "auto", [["auto", "Automatic: short ones stay next to the company, long ones get their own line"], ["inline", "Always next to the company"], ["line", "Always on its own line"]],
        (v) => { if (v === "auto") delete side("cv").address; else side("cv").address = v; if (!Object.keys(side("cv")).length) delete D().cv; }, "pdf", "Each entry can override this under More details."),
      h("h3", {}, "On the CV, also show"),
      h("div", { class: "checks" }, show("employment", "Employment type"), show("mode", "Remote / on-site"), show("location", "Place"), show("level", "Level"), show("grade", "Grade"), show("cert", "Link to the certificate (needs your site address)")),
      btn("Open Page sections", () => open("page"), { class: "quiet" })]);
  }
  function skillsOptions() {
    return [h("div", { class: "explain" },
      h("div", {}, h("strong", {}, "Skill areas"), h("small", {}, "Categories for apps and skills, like Video or Web. Used on the website and the CV's Skills list.")),
      h("div", {}, h("strong", {}, "Brackets"), h("small", {}, "Apps only: the Adobe / Office style icon groups in the CV's Application Proficiency list."))),
    fold("options:skills", "Display options (CV applications)", () => [
      choose("Group applications by", S().cvApps || "", [["", "Brackets (Adobe, Office…)"], ["area", "Skill area, with titles"]], (v) => { if (v) S().cvApps = v; else delete S().cvApps; }, "pdf"),
      sliderFor("cvAppColumns")])];
  }
  const sliderFor = (key) => slider(A.layout.find((l) => l.key === key));

  function listScreen(type) {
    const T = TYPES[type];
    const filters = typeof T.filters === "function" ? T.filters() : T.filters;
    let items = T.arr();
    if (type === "experience") items = [...items].sort((a, b) => String(b.start).localeCompare(String(a.start)));
    // with groups, the rows are sorted into their groups (the order inside a group is kept)
    if (T.group) items = [...items].map((x, i) => [x, i]).sort((a, b) => T.group(a[0])[2] - T.group(b[0])[2] || a[1] - b[1]).map((p) => p[0]);
    const current = filters && filters.find((f) => f[0] === (ui.filter[type] || ""));
    const q = (ui.filter[type + "?"] || "").toLowerCase();
    const matches = (x) => (!current || !current[2] || current[2](x)) && (!q || `${T.label(x)} ${T.sub ? T.sub(x) : ""}`.toLowerCase().includes(q));
    const shownItems = items.filter(matches);
    [...ui.selected].forEach((id) => { if (!items.some((x) => x.id === id)) ui.selected.delete(id); });
    const chosen = items.map((x) => x.id).filter((id) => ui.selected.has(id));
    const select = (id, on, range) => {
      if (range && ui.last) {
        const ids = shownItems.map((x) => x.id), [a, b] = [ids.indexOf(ui.last), ids.indexOf(id)].sort((x, y) => x - y);
        if (a >= 0) ids.slice(a, b + 1).forEach((i) => (on ? ui.selected.add(i) : ui.selected.delete(i)));
      }
      on ? ui.selected.add(id) : ui.selected.delete(id);
      ui.last = id; draw();
    };
    const movable = !T.fixedOrder;
    const full = () => T.arr().map((x) => x.id);
    // one step up or down, jumping over rows that are filtered out
    const step = (dir) => {
      const ids = shownItems.map((x) => x.id), sel = ids.filter((id) => ui.selected.has(id));
      const edge = dir < 0 ? ids.indexOf(sel[0]) - 1 : ids.indexOf(sel[sel.length - 1]) + 1;
      let k = edge; while (ids[k] && ui.selected.has(ids[k])) k += dir;
      if (ids[k]) moveTo(type, chosen, full().indexOf(ids[k]) + (dir > 0 ? 1 : 0));
    };
    const each = (fn) => apply(() => { const arr = T.arr().map((x) => (ui.selected.has(x.id) ? fn(x) || x : x)); T.set(arr); });
    const flag = (key, value) => each((x) => { if (value === undefined) delete x[key]; else x[key] = value; });
    const menu = (label, options, run) => {
      const sel = h("select", { "aria-label": label }, h("option", { value: "" }, label), options.map(([v, t]) => h("option", { value: v }, t)));
      sel.addEventListener("change", () => run(sel.value));
      return sel;
    };
    const bulk = chosen.length ? h("div", { class: "bulk" },
      h("strong", {}, `${chosen.length} selected`),
      movable ? [btn("⤒", () => moveTo(type, chosen, 0), { title: "Move to the top" }), btn("↑", () => step(-1), { title: "Move up" }), btn("↓", () => step(1), { title: "Move down" }), btn("⤓", () => moveTo(type, chosen, full().length), { title: "Move to the bottom" })] : null,
      ["skills", "projects", "experience", "sections"].includes(type) ? menu("Change…", [
        ...(type === "experience" ? KINDS.map(([k, , n]) => ["k:" + k, "Kind: " + n]) : []),
        ...(type === "experience" ? [["full", "CV: full"], ["short", "CV: title only"], ["off", "CV: leave out"]] : [["cv", "Show in CV"], ["nocv", "Leave out of CV"]]),
        ["hide", "Hide completely"], ["unhide", "Make visible again"],
        ...(type === "skills" ? [["app", "Mark as application"], ["skill", "Mark as skill"], ...(K().brackets || []).map((b) => ["g:" + b.id, "Bracket: " + text(b.name)]), ["g:", "Bracket: none"], ...K().categories.map((c) => ["c:" + c.id, "Area: " + text(c.name)])] : []),
        ...(type === "projects" ? (S().projectTags || []).flatMap((x) => [["t+" + x.id, "Add category: " + text(x.name)], ["t-" + x.id, "Remove category: " + text(x.name)]]) : []),
      ], (v) => {
        if (v === "cv") flag("pdf", type === "projects" ? true : undefined);
        else if (v === "nocv" || v === "off") flag("pdf", false);
        else if (v === "full" || v === "short") flag("pdf", v);
        else if (v === "hide") flag("hidden", true);
        else if (v === "unhide") flag("hidden", undefined);
        else if (v === "app") flag("app", true);
        else if (v === "skill") flag("app", undefined);
        else if (v.startsWith("g:")) flag("group", v.slice(2) || undefined);
        else if (v.startsWith("k:")) flag("type", v.slice(2));
        else if (v.startsWith("c:")) flag("category", v.slice(2));
        else if (v[0] === "t") each((x) => { const id = v.slice(2), tags = (x.tags || []).filter((t) => t !== id); x.tags = v[1] === "+" ? [...tags, id] : tags; });
      }) : null,
      T.inline || type === "focus" ? null : btn("Duplicate", () => duplicateItems(type, chosen)),
      btn("Delete", () => removeItems(type, chosen), { class: "danger" }),
      btn("Clear", () => { ui.selected.clear(); draw(); }, { class: "quiet" })) : null;

    let dragged = [];
    const rows = shownItems.map((x) => {
      const tick = h("input", { type: "checkbox", checked: ui.selected.has(x.id), "aria-label": "Select " + T.label(x) });
      tick.addEventListener("click", (e) => select(x.id, tick.checked, e.shiftKey));
      const main = T.inline
        ? h("div", { class: "inline" }, T.inlineFields ? render(x, T.inlineFields(x)) : fields.bi(x, { k: "name", keep: true }), T.note ? h("small", {}, T.note(x)) : null)
        : btn([T.icon ? T.icon(x) : null, h("span", {}, h("span", { class: "title-line" }, h("strong", {}, T.label(x) || "(no name)"), T.tag ? T.tag(x) : null), h("small", {}, T.sub ? T.sub(x) : ""))], (e) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey) return select(x.id, !ui.selected.has(x.id), e.shiftKey);
          open(`${type}:${x.id}`);
        }, { class: "open" });
      const off = x.hidden ? "hidden" : x.pdf === false ? "not in CV" : "";
      const row = h("div", { class: "line" + (ui.selected.has(x.id) ? " on" : "") + (x.hidden ? " off" : ""), "data-id": x.id },
        movable ? h("span", { class: "grip", title: "Drag to move", draggable: "true" }, "⠿") : null, tick, main,
        off && !T.inline ? h("span", { class: "badge" }, off) : null);
      if (movable) {
        row.querySelector(".grip").addEventListener("dragstart", (e) => {
          dragged = ui.selected.has(x.id) ? chosen : [x.id];
          e.dataTransfer.setData("text/plain", dragged.join()); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setDragImage(row, 20, 20);
        });
        const below = (e) => { const r = row.getBoundingClientRect(); return e.clientY > r.top + r.height / 2; };
        row.addEventListener("dragover", (e) => { if (!dragged.length) return; e.preventDefault(); row.classList.toggle("drop-after", below(e)); row.classList.toggle("drop-before", !below(e)); });
        row.addEventListener("dragleave", () => row.classList.remove("drop-after", "drop-before"));
        row.addEventListener("drop", (e) => {
          e.preventDefault();
          const ids = (e.dataTransfer.getData("text/plain") || "").split(",").filter(Boolean);
          if (ids.length && !ids.includes(x.id)) moveTo(type, ids, full().indexOf(x.id) + (below(e) ? 1 : 0)); else draw();
        });
      }
      return row;
    });
    // headings between the groups
    if (T.group) { let last = null; for (let i = 0; i < shownItems.length; i++) { const [k, label] = T.group(shownItems[i]); if (k !== last) { rows.splice(i + (rows.length - shownItems.length), 0, h("h3", { class: "group-head kind-" + k }, label)); last = k; } } }
    const all = shownItems.length && shownItems.every((x) => ui.selected.has(x.id));
    const tickAll = h("input", { type: "checkbox", checked: all, onchange: () => { shownItems.forEach((x) => (all ? ui.selected.delete(x.id) : ui.selected.add(x.id))); draw(); } });
    const search = h("input", { type: "search", placeholder: "Search…", "aria-label": "Search this list", value: ui.filter[type + "?"] || "" });
    search.addEventListener("input", () => {
      ui.filter[type + "?"] = search.value; draw();
      const again = $("form").querySelector('input[type="search"]'); again.focus(); again.setSelectionRange(again.value.length, again.value.length);
    });
    return [
      crumb(T.title, T.back),
      T.help ? h("p", { class: "lead" }, T.help) : null,
      h("div", { class: "row" }, T.add.map(([label, make]) => btn(label, () => addItem(type, make), { class: "primary" })), T.extra ? T.extra() : null),
      T.top ? T.top() : null,
      T.inline ? null : search,
      filters ? h("div", { class: "chips" }, filters.map(([v, label]) => btn(label, () => { ui.filter[type] = v; draw(); }, { "aria-pressed": String((ui.filter[type] || "") === v) }))) : null,
      h("div", { class: "list-top" }, h("label", { class: "check" }, tickAll, " Select all shown"),
        h("small", {}, T.fixedOrder || "Drag ⠿ to reorder. Shift-click selects a range.")),
      bulk,
      h("div", { class: "list" }, rows.filter((r) => r.nodeName !== "H3" || true), rows.length ? null : h("p", { class: "muted" }, "Nothing here yet.")),
    ];
  }

  const crumb = (title, back = "home") => h("div", { class: "crumb" },
    btn("‹ " + (back === "share" ? "Share" : back === "home" ? "All content" : TYPES[back.split(":")[1]].title), () => {
      if (back === "share") { ui.open = "home"; ui.tab = "share"; draw(); reload(); } else open(back, false);
    }), h("h2", {}, title));

  function homeScreen() {
    const card = (ref, title, about) => btn([h("strong", {}, title), h("small", {}, about)], () => open(ref), { class: "tile" });
    const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
    const apps = Object.values(K().items).filter((x) => x.app).length;
    const kinds = (k) => state.EXPERIENCE.filter((e) => A.kindOf(e) === k).length;
    return [
      h("p", { class: "lead" }, "Choose what to edit, or click anything in the preview."),
      h("div", { class: "tiles" },
        card("page", "Page sections", "Which sections show on the website and on the CV, and in what order"),
        card("profile", "About me", "Name, photo, contacts, websites, languages"),
        card("list:experience", "Experience", `💼 ${kinds("work")} work · 🌱 ${kinds("internship")} internship · 🎓 ${kinds("education")} education · ⭐ ${kinds("extra")} extra`),
        card("list:projects", "Projects", `${count(state.PROJECTS.length, "project")} and their categories`),
        card("list:skills", "Apps and skills", `${count(apps, "app")}, ${count(Object.keys(K().items).length - apps, "skill")}, areas and brackets`),
        card("list:sections", "Text sections", count((P().sections || []).length, "section") + " you write yourself")),
    ];
  }

  /* ---------- page sections: shown or hidden on the website and on the CV, and their order ---------- */
  const SECTION_NAMES = { work: "Work experience", internships: "Internships", education: "Education", achievements: "Extra-curricular and achievements", apps: "Application Proficiency (apps)", skills: "Skills", projects: "Projects", extra: "Text sections you wrote" };
  function pageScreen() {
    const change = (fn) => apply(() => { const a = A.sectionPlan().map((x) => ({ ...x })); fn(a); S().sections = a; delete S().cvSections; });
    const count = (id) => ({ work: A.itemsOf("work", "web").length, internships: state.EXPERIENCE.filter((e) => A.kindOf(e) === "internship").length, education: state.EXPERIENCE.filter((e) => A.kindOf(e) === "education").length,
      achievements: state.EXPERIENCE.filter((e) => A.kindOf(e) === "extra").length, apps: Object.values(K().items).filter((x) => x.app).length, skills: Object.values(K().items).filter((x) => !x.app).length, projects: state.PROJECTS.length, extra: (P().sections || []).length })[id];
    const box_ = (i, view, label) => {
      const x = A.sectionPlan()[i];
      return h("label", { class: "check vis" }, h("input", { type: "checkbox", checked: x[view] !== false, disabled: view === "web" && x.id === "apps", onchange: () => { needView(view === "cv" ? "pdf" : "web"); change((a) => { if (a[i][view] === false) delete a[i][view]; else a[i][view] = false; }); } }), " " + label);
    };
    return [
      crumb("Page sections"),
      h("p", { class: "lead" }, "Tick where each section appears. The order is the same on the website and on the CV. A section with nothing in it is left out by itself."),
      h("div", { class: "line head-line" }, h("span", { class: "grow" }, ""), h("span", { class: "vis-head" }, "Website"), h("span", { class: "vis-head" }, "CV"), h("span", { class: "tools-space" })),
      A.sectionPlan().map((x, i, all) => h("div", { class: "line" + (count(x.id) === 0 ? " off" : "") },
        h("span", { class: "grow" }, h("strong", {}, SECTION_NAMES[x.id]), h("small", {}, `${count(x.id)} item${count(x.id) === 1 ? "" : "s"}${x.id === "apps" ? " · on the website, apps are inside Skills" : ""}${x.id === "internships" && A.display("web").internships !== "section" ? " · currently shown inside Work on the website" : ""}${x.id === "internships" && A.display("cv").internships !== "section" ? " · and on the CV" : ""}`)),
        box_(i, "web", ""), box_(i, "cv", ""),
        h("span", { class: "tools" },
          btn("↑", () => change((a) => a.splice(i - 1, 0, ...a.splice(i, 1))), { disabled: !i, "aria-label": `Move ${SECTION_NAMES[x.id]} up` }),
          btn("↓", () => change((a) => a.splice(i + 1, 0, ...a.splice(i, 1))), { disabled: i === all.length - 1, "aria-label": `Move ${SECTION_NAMES[x.id]} down` })))),
      h("div", { class: "row" }, btn("Internships and CV display options…", () => open("list:experience")), btn("Apps and skills options…", () => open("list:skills"))),
    ];
  }

  function rename(type, from, to) {
    to = slug(to);
    if (!to || to === from) return draw();
    if (type === "focus" ? S().focuses[to] : allIds().includes(to)) { notice(`The id "${to}" is already used.`); return draw(); }
    apply(() => {
      const swap = (a) => a && a.forEach((x, i) => { if (x === from) a[i] = to; });
      TYPES[type].set(TYPES[type].arr().map((x) => (x.id === from ? { ...x, id: to } : x)));
      if (type === "skills") { [...state.EXPERIENCE, ...state.PROJECTS, ...Object.values(S().focuses)].forEach((x) => swap(x.skills)); swap(S().floatingIcons); }
      if (type === "experience") state.PROJECTS.forEach((p) => swap(p.from));
      (S().savedLinks || []).forEach((l) => { l.query = l.query.replace(/([=,])([\w-]+)/g, (m, a, id) => a + (id === from ? to : id)); });
      ui.open = `${type}:${to}`;
    });
  }

  function itemScreen(ref) {
    const [type, id] = ref.split(":");
    let target, title, schema;
    if (ref === "profile") { target = P(); title = "About me"; schema = forms.profile(); }
    else if (type === "focus") {
      target = S().focuses[id]; title = text(target.name);
      schema = [F_("name", "bi", "Button name", { keep: true }), F_("headline", "bi", "Headline when this focus is on", { keep: true }), F_("skills", "refs", "Skills that matter for it", { keep: true, source: skillOptions })];
    } else { target = find(type, id); title = text(target.title || target.org || target.name); schema = forms[type](target); }
    // remember open rows separately for each item
    const scope = (list) => list.forEach((f) => { if (f.type === "group") scope(f.fields); else if (f.type === "items" && !f.path) f.path = `${ref}.${f.k}`; });
    scope(schema);
    if (ref === "profile") return [crumb(title), ...render(target, schema)];
    // previous / next in the same list
    const ids = (type === "experience" ? [...state.EXPERIENCE].sort((a, b) => String(b.start).localeCompare(String(a.start))) : TYPES[type].arr()).map((x) => x.id);
    const at_ = ids.indexOf(id);
    return [
      crumb(title || "(no name)", `list:${type}`),
      h("div", { class: "row item-actions" },
        btn("‹ Previous", () => open(`${type}:${ids[at_ - 1]}`), { disabled: at_ <= 0 }), btn("Next ›", () => open(`${type}:${ids[at_ + 1]}`), { disabled: at_ >= ids.length - 1 }),
        h("span", { class: "grow" }),
        ["experience", "projects"].includes(type) ? [btn("Show page", () => showWeb(hashFor(ref), ref)), btn("Show on home", () => showWeb(type === "projects" ? "#projects" : `#exp-${id}`, ref))] : null,
        type === "focus" ? null : btn("Duplicate", () => duplicateItems(type, [id])),
        btn("Delete", () => removeItems(type, [id]), { class: "danger" })),
      ...render(target, schema),
      fold(`${ref}/id`, "Short id (used in links)", () => box({ hint: "Changing it updates every connection. Links you already sent keep the old id." },
        h("input", { type: "text", value: id, onchange: (e) => rename(type, id, e.target.value), "aria-label": "id" }))),
    ];
  }

  function contentTab() {
    if (!exists(ui.open)) ui.open = "home";
    if (ui.open === "home") return homeScreen();
    if (ui.open === "page") return pageScreen();
    return ui.open.startsWith("list:") ? listScreen(ui.open.slice(5)) : itemScreen(ui.open);
  }

  /* ---------- translations: any number of languages, one of them the main one ---------- */
  function translatable() {
    const out = [];
    const add = (where, ref, o, k, label) => {
      if (!o || (typeof o[k] === "string" && /^eqf\d$/.test(o[k]))) return;
      const main = getL(o, k, MAIN_L());
      if (!has(main)) return;
      out.push({ where, ref, o, k, label, list: Array.isArray(main), plain: !isBi(o[k]) });
    };
    const p = P();
    ["headline", "intro", "languageChart", "gradingNote", "credit"].forEach((k) => add("About me", "profile", p, k, k));
    [...p.info, ...p.contact, ...p.links].forEach((x) => { add("About me", "profile", x, "label", "label"); add("About me", "profile", x, "text", "text"); });
    p.languages.forEach((x) => { add("About me", "profile", x, "level", "language level"); add("About me", "profile", x, "name", "language"); });
    const blocks = (where, ref, page) => (page || []).forEach((b) => {
      ["heading", "text", "list", "caption"].forEach((k) => add(where, ref, b, k, "page " + k));
      (b.links || []).forEach((l) => add(where, ref, l, "label", "button"));
    });
    state.EXPERIENCE.forEach((e) => { const w = text(e.org), r = "experience:" + e.id; ["role", "org", "location", "level", "summary", "bullets"].forEach((k) => add(w, r, e, k, k)); (e.certificates || []).forEach((c) => add(w, r, c, "label", "certificate button")); blocks(w, r, e.page); });
    state.PROJECTS.forEach((x) => { const w = text(x.title), r = "projects:" + x.id; ["title", "kind", "description"].forEach((k) => add(w, r, x, k, k)); blocks(w, r, x.page); });
    Object.entries(K().items).forEach(([id, s]) => { add(text(s.name), "skills:" + id, s, "name", "name"); add(text(s.name), "skills:" + id, s, "use", "used for"); });
    K().categories.forEach((c) => add("Skill areas", "list:areas", c, "name", "name"));
    (K().brackets || []).forEach((c) => add("Brackets", "list:brackets", c, "name", "name"));
    (S().projectTags || []).forEach((c) => add("Project categories", "list:tags", c, "name", "name"));
    (p.sections || []).forEach((x) => { const w = text(x.title), r = "sections:" + x.id; ["title", "text", "bullets"].forEach((k) => add(w, r, x, k, k)); (x.links || []).forEach((l) => add(w, r, l, "label", "button")); });
    Object.entries(S().focuses).forEach(([id, f]) => { add("Focus " + text(f.name), "focus:" + id, f, "name", "name"); add("Focus " + text(f.name), "focus:" + id, f, "headline", "headline"); });
    return out;
  }
  const SENTENCE = /headline|intro|summary|bullets|description|page|Chart|Note|certificate|button|credit/;
  const missingIn = (x, l) => !has(getL(x.o, x.k, l));
  // a name that is the same in every language (an app, a company) is not "waiting for translation"
  const waiting = (l) => translatable().filter((x) => missingIn(x, l) && (!x.plain || SENTENCE.test(x.label)));

  const PRESETS = [["en", "English", "EN"], ["pt", "Português", "PT"], ["fr", "Français", "FR"], ["es", "Español", "ES"], ["de", "Deutsch", "DE"], ["it", "Italiano", "IT"], ["nl", "Nederlands", "NL"],
    ["ja", "日本語", "JA"], ["zh", "中文", "ZH"], ["ru", "Русский", "RU"], ["vi", "Tiếng Việt", "VI"], ["ar", "العربية", "AR"], ["pl", "Polski", "PL"], ["sv", "Svenska", "SV"]];
  function addLanguage(code, name, button) {
    code = String(code).trim().toLowerCase();
    if (!/^[a-z]{2,3}$/.test(code)) return notice("A language code has 2 or 3 letters, like fr or es.");
    if (S().languages[code]) return notice("That language is already there.");
    const main = S().languages[MAIN_L()];
    ui.trLang = code;
    apply(() => { S().languages[code] = { name: name || code, button: button || code.toUpperCase(), pdf: (main && main.pdf ? main.pdf.replace(/[A-Za-z]+$/, "") : "pdf/CV-") + (button || code.toUpperCase()) }; });
  }
  function removeLanguage(code) {
    if (code === MAIN_L() || LANGS().length < 2) return;
    if (!confirm(`Remove “${langName(code)}”? Everything you wrote in it is deleted from your data (Undo brings it back).`)) return;
    apply(() => {
      (function walk(v, set) {
        if (!v || typeof v !== "object") return;
        if (isBi(v)) { delete v[code]; const keys = Object.keys(v); if (keys.length === 1 && keys[0] === MAIN_L() && set) set(v[MAIN_L()]); else if (!keys.length && set) set(""); return; }
        Object.entries(v).forEach(([k, x]) => walk(x, (nv) => { v[k] = nv; }));
      })(state, null);
      delete S().languages[code];
      if (S().strings) { delete S().strings[code]; if (!Object.keys(S().strings).length) delete S().strings; }
      if (ui.lang === code) ui.lang = MAIN_L();
      if (ui.trLang === code) ui.trLang = "";
    });
    langSeg(); reload();
  }
  // other main language: plain sentences were written in the old one, so they are marked as such
  function setMain(code) {
    const old = MAIN_L();
    if (code === old) return;
    apply(() => {
      translatable().filter((x) => x.plain && SENTENCE.test(x.label)).forEach((x) => { x.o[x.k] = { [old]: x.o[x.k] }; });
      S().defaultLanguage = code;
    });
    ui.lang = code; langSeg(); reload();
  }
  const UI_FIRST = ["grade", "gradeOf", "level", "eqf", "employment", "workMode", "internship", "internships", "achievements", "achievementsNav", "mode_onsite", "mode_remote", "mode_hybrid"];
  const UI_HELP = { gradeOf: "{value} and {max} are replaced by the numbers", eqf: "{n} is replaced by the level number" };
  function languagesPanel() {
    const auto = S().autoLanguage || {};
    const setAuto = (fn) => apply(() => { const a = (S().autoLanguage ||= {}); fn(a); });
    const pick = h("select", { "aria-label": "Language to add" }, h("option", { value: "" }, "Choose a language…"), PRESETS.filter(([c]) => !S().languages[c]).map(([c, n]) => h("option", { value: c }, n)), h("option", { value: "?" }, "Other…"));
    const code = h("input", { type: "text", placeholder: "code, e.g. sv", "aria-label": "Language code", hidden: true, style: "max-width:110px" });
    const name = h("input", { type: "text", placeholder: "Name, e.g. Svenska", "aria-label": "Language name", hidden: true });
    pick.addEventListener("change", () => { code.hidden = name.hidden = pick.value !== "?"; });
    return [
      h("h3", {}, "Languages"),
      h("p", { class: "lead" }, "Every text box gets a small button for each language you add here. The main language is the one you write first; the others use it until you translate."),
      LANGS().map((l) => h("div", { class: "line lang-line" },
        h("label", { class: "check", title: "Main language" }, h("input", { type: "radio", name: "main-lang", checked: l === MAIN_L(), onchange: () => setMain(l) }), " Main"),
        h("strong", { class: "grow" }, langName(l), h("small", {}, `code ${l} · site address ends ?lang=${l}`)),
        h("input", { type: "text", value: S().languages[l].button || "", "aria-label": "Button text for " + langName(l), style: "max-width:70px", oninput: (e) => { S().languages[l].button = e.target.value; commit("lb" + l); langSeg(); } }),
        btn("✕", () => removeLanguage(l), { disabled: l === MAIN_L() || LANGS().length < 2, title: l === MAIN_L() ? "The main language cannot be removed" : "Remove this language" }))),
      h("div", { class: "row" }, pick, code, name, btn("Add language", () => { if (pick.value === "?") addLanguage(code.value, name.value, code.value.toUpperCase()); else { const p = PRESETS.find(([c]) => c === pick.value); if (p) addLanguage(...p); } }, { class: "primary" })),
      h("h3", {}, "First-time visitors"),
      h("label", { class: "check" }, h("input", { type: "checkbox", checked: auto.enabled !== false, onchange: (e) => setAuto((a) => { if (e.target.checked) delete a.enabled; else a.enabled = false; }) }), " Pick the language from the visitor’s browser the first time they come"),
      h("small", {}, "A visitor whose browser is set to Portuguese (Portugal, Brazil, Angola…) sees Portuguese. Once they press a language button, that choice is remembered."),
      box({ label: "Any other visitor sees", hint: "Used when their browser language is not one of yours." }, h("select", { "aria-label": "Language for other visitors", onchange: (e) => setAuto((a) => { a.fallback = e.target.value; }) },
        LANGS().map((l) => h("option", { value: l, selected: (auto.fallback || MAIN_L()) === l }, langName(l))))),
      fold("tr:browser", "Which browser languages count for each language", () => [h("small", {}, "Normally the language code is enough (pt also matches pt-BR and pt-PT). Add more separated by commas if you need to."),
        LANGS().map((l) => box({ label: langName(l) }, input(false, (S().languages[l].match || []).join(", "), (v) => { const m = v.split(",").map((x) => x.trim()).filter(Boolean); if (m.length) S().languages[l].match = m; else delete S().languages[l].match; }, { placeholder: l })))]),
    ];
  }
  function translateTab() {
    if (!LANGS().includes(ui.trLang)) ui.trLang = LANGS().find((l) => l !== MAIN_L()) || MAIN_L();
    const cur = ui.trLang, isMain = cur === MAIN_L();
    const list = isMain ? [] : allPlain ? translatable().filter((x) => missingIn(x, cur)) : waiting(cur);
    const strings = () => (S().strings ||= {});
    const keys = [...UI_FIRST, ...Object.keys(A.builtinStrings.en).filter((k) => !UI_FIRST.includes(k))];
    const q = (ui.filter.uistr || "").toLowerCase();
    const builtin = (l, k) => (A.builtinStrings[l] || {})[k];
    const rows = keys.filter((k) => !q || (k + " " + A.builtinStrings.en[k]).toLowerCase().includes(q)).map((k) => h("div", { class: "ui-row" },
      h("small", {}, k.replace(/^emp_|^mode_/, "") + (UI_HELP[k] ? " - " + UI_HELP[k] : "")),
      input(false, (S().strings || {})[cur] && S().strings[cur][k], (v) => { const m = (strings()[cur] ||= {}); if (v) m[k] = v; else delete m[k]; if (!Object.keys(m).length) delete strings()[cur]; if (!Object.keys(S().strings).length) delete S().strings; },
        { placeholder: builtin(cur, k) || A.builtinStrings.en[k], "aria-label": k })));
    const find = h("input", { type: "search", placeholder: "Find a text…", value: ui.filter.uistr || "", "aria-label": "Find an interface text" });
    find.addEventListener("input", () => { ui.filter.uistr = find.value; draw(); const again = $("form").querySelector('[aria-label="Find an interface text"]'); again.focus(); again.setSelectionRange(again.value.length, again.value.length); });
    return [
      ...languagesPanel(),
      h("h3", {}, "Translate into"),
      h("div", { class: "chips" }, LANGS().map((l) => btn(langName(l) + (l === MAIN_L() ? " (main)" : ""), () => { ui.trLang = l; draw(); }, { "aria-pressed": String(l === cur) }))),
      isMain ? h("p", { class: "lead" }, "This is the main language: you write it directly in the boxes. Pick another language to see what is missing, or use the interface texts below.")
        : [h("p", {}, h("strong", {}, list.length ? `${list.length} without ${langName(cur)}` : "Nothing is waiting for translation 🎉")),
          h("label", { class: "check" }, h("input", { type: "checkbox", checked: allPlain, onchange: (e) => { allPlain = e.target.checked; draw(); } }), " Also show names that are usually the same in every language (apps, companies…)"),
          list.map((x) => h("div", { class: "card" },
            h("div", { class: "row between" }, h("small", {}, `${x.where} · ${x.label}`), btn("Open", () => open(x.ref))),
            h("p", { class: "source" }, [].concat(getL(x.o, x.k, MAIN_L())).join("\n")),
            input(true, "", (v) => setL(x.o, x.k, cur, x.list ? lines(v) : v, true), { placeholder: x.list ? `${langName(cur)} - one line per bullet` : langName(cur), "aria-label": `${langName(cur)} for ${x.label}` })))],
      fold("tr:interface", `Interface texts in ${langName(cur)} (buttons, section titles, “Grade”, “Level”…)`, () => [
        h("small", {}, "Words the website and CV use around your content. Empty = the built-in text (shown faded)."), find, rows], UI_open()),
    ];
  }
  const UI_open = () => false;
  let allPlain = false;

  /* ---------- share links ---------- */
  function shareQuery() {
    const q = [];
    if (share.focus.size) q.push("focus=" + [...share.focus].join(","));
    const ids = new Set([...allIds(), ...(S().projectTags || []).map((x) => x.id)]);
    ["show", "hide"].forEach((k) => { const v = [...share[k]].filter((id) => ids.has(id)); if (v.length) q.push(`${k}=${v.join(",")}`); });
    if (share.lang) q.push("lang=" + share.lang);
    return q.length ? "?" + q.join("&") : "";
  }
  const shareUrl = (query) => (S().siteUrl ? S().siteUrl.replace(/\/+$/, "") + "/" : "https://YOUR-SITE-ADDRESS/") + query;
  function loadQuery(query) {
    const q = new URLSearchParams(query);
    ["show", "hide", "focus"].forEach((k) => { share[k] = new Set((q.get(k) || "").split(",").filter(Boolean)); });
    share.lang = q.get("lang") || "";
    draw(); reload();
  }
  function shareChange() { draw(); reload(); }
  function setMode(ids, mode) {
    ids.forEach((id) => { share.show.delete(id); share.hide.delete(id); if (mode) share[mode].add(id); });
    shareChange();
  }
  const copy = (value, done) => (navigator.clipboard ? navigator.clipboard.writeText(value).then(done, () => prompt("Copy this:", value)) : prompt("Copy this:", value));

  function shareTab() {
    const modeRow = (id, label) => {
      const now = share.show.has(id) ? "show" : share.hide.has(id) ? "hide" : "";
      return h("div", { class: "mode", "data-name": label.toLowerCase() }, h("span", {}, label), h("div", { class: "seg" },
        [["", "Normal"], ["show", "★ Highlight"], ["hide", "Hide"]].map(([v, t]) => btn(t, () => setMode([id], v), { "aria-pressed": String(now === v), "data-mode": v || "normal" }))));
    };
    const group = (key, title, rows, ids) => {
      const n = ids.filter((id) => share.show.has(id) || share.hide.has(id)).length;
      const det = h("details", { open: ui.openRows.has("share:" + key) }, h("summary", {}, `${title}${n ? ` - ${n} changed` : ""}`),
        h("div", { class: "entries" }, h("div", { class: "row" }, h("small", {}, "Whole group:"), btn("Highlight all", () => setMode(ids, "show")), btn("Hide all", () => setMode(ids, "hide")), btn("Normal", () => setMode(ids, ""))), rows));
      det.addEventListener("toggle", () => { det.open ? ui.openRows.add("share:" + key) : ui.openRows.delete("share:" + key); });
      return det;
    };
    const query = shareQuery(), url = shareUrl(query);
    const saved = S().savedLinks || [];
    const name = h("input", { type: "text", placeholder: "Name, e.g. Studio X application", "aria-label": "Name for this link" });
    const search = h("input", { type: "search", placeholder: "Find an item…", "aria-label": "Find an item", value: ui.search });
    const groups = h("div", {},
      KINDS.map(([k, icon, name]) => { const es = state.EXPERIENCE.filter((e) => A.kindOf(e) === k); return es.length ? group(k, `${icon} ${name}`, es.map((e) => modeRow(e.id, text(e.org))), es.map((e) => e.id)) : null; }),
      group("projects", "Projects", state.PROJECTS.map((p) => modeRow(p.id, text(p.title))), state.PROJECTS.map((p) => p.id)),
      group("tags", "Project categories", (S().projectTags || []).map((x) => modeRow(x.id, text(x.name))), (S().projectTags || []).map((x) => x.id)),
      K().categories.map((c) => { const ids = Object.keys(K().items).filter((id) => K().items[id].category === c.id); return ids.length ? group("cat-" + c.id, "Skills: " + text(c.name), ids.map((id) => modeRow(id, text(K().items[id].name))), ids) : null; }),
      (P().sections || []).length ? group("sections", "Extra sections", P().sections.map((x) => modeRow(x.id, text(x.title))), P().sections.map((x) => x.id)) : null);
    const filter = () => {
      ui.search = search.value; const q = search.value.toLowerCase();
      groups.querySelectorAll("details").forEach((d) => {
        let any = false;
        d.querySelectorAll(".mode").forEach((m) => { m.hidden = !m.dataset.name.includes(q); any = any || !m.hidden; });
        d.hidden = !!q && !any; if (q && any) d.open = true;
      });
    };
    search.addEventListener("input", filter);
    setTimeout(filter);
    return [
      h("p", { class: "lead" }, "Make a link for one job application. Highlighted things move forward; hidden things leave both the website and the CV. The preview shows the result."),
      h("div", { class: "card link-card" },
        h("code", {}, query ? url : url + "  (nothing selected yet)"),
        h("div", { class: "row" },
          btn("Copy link", (e) => { const b = e.target; copy(url, () => { b.textContent = "Copied ✓"; }); }, { class: "primary" }),
          btn("Save this CV as PDF", () => { setDevice("pdf", true); }),
          btn("Clear", () => { share.show.clear(); share.hide.clear(); share.focus.clear(); share.lang = ""; shareChange(); })),
        h("small", {}, "Hidden items are only left out of the view; the data stays public on the site. Save your changes and publish before sending a link with new items.")),
      box({ label: "Address of your published site", hint: "Needed to build real links." }, input(false, S().siteUrl, (v) => { S().siteUrl = v; }, { placeholder: "https://zertunes.github.io", "aria-label": "Site address", onchange: () => draw() })),
      h("div", { class: "row between" }, h("h3", {}, "Ready-made focus"), btn("Edit focus views", () => open("list:focus"))),
      h("div", { class: "chips" }, Object.entries(S().focuses).map(([id, f]) => btn(text(f.name), () => { share.focus.has(id) ? share.focus.delete(id) : share.focus.add(id); shareChange(); }, { "aria-pressed": String(share.focus.has(id)) }))),
      box({ label: "Language of the link" }, h("select", { onchange: (e) => { share.lang = e.target.value; if (share.lang) { ui.lang = share.lang; langSeg(); } shareChange(); } },
        [["", "Visitor’s choice"], ...LANGS().map((l) => [l, langName(l)])].map(([v, t]) => h("option", { value: v, selected: v === share.lang }, t)))),
      h("h3", {}, "Pick by hand"), search, groups,
      h("h3", {}, "Saved links"),
      h("small", {}, "These names are saved in your site files, which are public. Avoid anything private."),
      saved.map((l, i) => h("div", { class: "card row between" }, h("div", {}, h("strong", {}, l.name), h("small", {}, l.query)),
        h("div", { class: "row" }, btn("Open", () => loadQuery(l.query)), btn("Copy", (e) => { const b = e.target; copy(shareUrl(l.query), () => { b.textContent = "✓"; }); }),
          btn("✕", () => apply(() => { S().savedLinks.splice(i, 1); }), { title: "Remove" })))),
      h("div", { class: "row" }, name, btn("Keep current link", () => {
        if (!query) return notice("Choose something first.");
        apply(() => { (S().savedLinks || (S().savedLinks = [])).push({ name: name.value.trim() || "Link " + (saved.length + 1), query }); });
      })),
    ];
  }

  /* ---------- design: colours, sizes, CV order ---------- */
  function layoutTab() {
    const colours = { side: "Side colour (header, bands)", paper: "Cards and paper", accent: "Accent (links, buttons)", text: "Text", muted: "Dates and notes", line: "Lines and photo ring" };
    const reset = (group) => btn("Reset these sizes", () => apply(() => { A.layout.filter((l) => l.group === group).forEach((l) => delete (S().layout || {})[l.key]); }), { class: "quiet" });
    const sizes = (group, keys) => A.layout.filter((l) => l.group === group && (!keys || keys.includes(l.key))).map(slider);
    const tintRow = (key, label, view) => box({ label, view }, tintControl((S().tint || {})[key] || A.tints[key], (v) => { (S().tint ||= {})[key] = v; }));
    const main = ["cvText", "cvSection", "cvEntry", "cvFit", "cvGrow"];
    return [
      fold("design:colours", "Colours", () => h("div", { class: "colours" }, Object.entries(colours).map(([k, label]) => {
        const picker = h("input", { type: "color", value: S().colors[k], "aria-label": label });
        const code = h("input", { type: "text", value: S().colors[k], "aria-label": label + " code" });
        picker.addEventListener("input", () => { S().colors[k] = picker.value; code.value = picker.value; commit("colour:" + k); });
        code.addEventListener("change", () => { if (/^#[0-9a-f]{6}$/i.test(code.value)) apply(() => { S().colors[k] = code.value.toLowerCase(); }); else code.value = S().colors[k]; });
        return h("div", {}, picker, h("span", {}, label), code);
      })), true),
      fold("design:tints", "Logo and icon colours", () => [
        tintRow("cvLogos", "Work and school logos", "pdf"), tintRow("webLogos", "Work and school logos", "web"),
        tintRow("cvIcons", "Contact icons", "pdf"), tintRow("webIcons", "Contact icons", "web"),
        h("small", {}, "Only one-colour SVG icons change. Each logo can also have its own colour (in that job or school).")]),
      h("p", { class: "lead" }, "Which sections show, and their order, moved to Content > Page sections. ", btn("Open it", () => { ui.tab = "content"; open("page"); }, { class: "quiet" })),
      fold("design:cv", "CV spacing", () => [sizes("cv", main), fold("design:cv-more", "Header and fine tuning", () => A.layout.filter((l) => l.group === "cv" && !main.includes(l.key)).map(slider)), reset("cv")]),
      fold("design:web", "Website sizes", () => [sizes("web"), reset("web")]),
      fold("design:photo", "Photo framing", () => sizes("photo")),
    ];
  }

  /* ---------- draw the panel ---------- */
  const scrolls = {};   // where each screen was scrolled to, so coming back puts you in the same place
  const TABS = [["content", "Content", contentTab], ["layout", "Design", layoutTab], ["share", "Share", shareTab], ["translate", "Translate", translateTab]];
  function draw() {
    // the helpers in core.js read window.*, so they are pointed at the data being edited
    Object.assign(window, state); A.build();
    const panel = document.querySelector(".panel"), y = panel.scrollTop;
    const todo = LANGS().filter((l) => l !== MAIN_L()).reduce((n, l) => n + translatable().filter((x) => missingIn(x, l) && !x.plain).length, 0);
    $("tabs").replaceChildren(...TABS.map(([id, label]) => btn(label + (id === "translate" && todo ? ` (${todo})` : ""), () => {
      const was = ui.tab;
      if (was === id) return;   // already here: stay exactly where you are
      scrolls[was + ":" + (was === "content" ? ui.open : "")] = panel.scrollTop;
      ui.tab = id; draw(); panel.scrollTop = scrolls[id + ":" + (id === "content" ? ui.open : "")] || 0;
      if (was === "share" || id === "share") reload();
    }, { "aria-pressed": String(ui.tab === id) })));
    paths = null;
    $("form").replaceChildren(h("div", {}, TABS.find((t) => t[0] === ui.tab)[2]()));
    panel.scrollTop = y;
    status();
  }

  /* ---------- preview ---------- */
  const frame = $("frame");
  let ready = false;
  const post = (m) => { if (ready) frame.contentWindow.postMessage(m, "*"); };
  const send = () => post({ type: "data", data: { ...clone(state), ICON_LIBRARY: window.ICON_LIBRARY }, assets });
  let visit = 0;
  function reload() {
    ready = false;
    const q = new URLSearchParams(ui.tab === "share" ? shareQuery() : "");
    q.set("preview", ++visit);   // a new number every time, so the preview always really reloads
    q.set("lang", (ui.tab === "share" && share.lang) || ui.lang);
    if (PID !== MAIN) q.set("profile", PID);
    if (ui.device === "pdf") q.set("view", "cv");
    frame.src = `index.html?${q.toString().replace(/%2C/g, ",")}${ui.device === "pdf" || ui.tab === "share" ? "" : ui.hash}`;
  }
  function hint(message) { $("hint").textContent = message || ""; $("hint").hidden = !message; }
  // scroll the preview to what is being edited
  function reveal(ref) { ui.reveal = ref; hint(); post({ type: "reveal", ref }); }
  function needView(view) {
    if (view === "pdf" && ui.device !== "pdf") setDevice("pdf", false, true);
    else if (view === "web" && ui.device === "pdf") setDevice("desktop", false, true);
  }
  function setLang(lang) { ui.lang = lang; langSeg(); reload(); }
  let printNext = false;
  addEventListener("message", (e) => {
    if (e.source !== frame.contentWindow) return;
    const m = e.data || {};
    if (m.type === "ready") {
      ready = true;
      send();
      post({ type: "picking", on: $("picking").checked && ui.tab !== "share" });
      if (ui.hash && ui.device !== "pdf" && ui.tab !== "share") post({ type: "go", hash: ui.hash });
      if (ui.reveal && ui.tab === "content") setTimeout(() => post({ type: "reveal", ref: ui.reveal }), 250);
      if (printNext) { printNext = false; setTimeout(() => post({ type: "print" }), 600); }
    } else if (m.type === "shown") {
      if (!m.found && ui.device === "pdf") hint("This is not shown in the PDF CV (see its visibility settings).");
    } else if (m.type === "hash") ui.hash = m.hash;
    else if (m.type === "lang") setLang(m.lang);
    else if (m.type === "pick") {
      const [main, block] = String(m.ref).split("#");
      // "profile:Contact" = the About me form with that part already open
      if (main.startsWith("profile:")) return open("profile", false, false, main.slice(8));
      const target = main === "categories" ? "list:areas" : main === "tags" ? "list:tags" : main;
      if (!exists(target)) return;
      const [type, id] = target.split(":");
      if (block !== undefined) { ui.openRows.add(`${target}/Its own page`); ui.openRows.add(`page:${id}.${block}`); }
      const onPage = ui.hash === hashFor(target);
      open(target, !onPage && block === undefined && ["experience", "projects"].includes(type), false);
      if (block !== undefined) document.querySelector(`[data-row="page:${id}.${block}"]`)?.scrollIntoView({ block: "center" });
    } else if (m.type === "key") shortcut(m.key, m.shift);
  });
  function fit() {
    const area = $("box"), w = area.clientWidth, h_ = area.clientHeight;
    const width = ui.device === "phone" ? 390 : ui.device === "pdf" ? 840 : 1280;
    const scale = Math.min(1, w / width, ui.device === "phone" ? h_ / 780 : 1);
    Object.assign(frame.style, { width: width + "px", height: h_ / scale + "px", transform: `scale(${scale})`, left: Math.max(0, (w - width * scale) / 2) + "px" });
  }
  function setDevice(d, print, stay) {
    ui.device = d; printNext = !!print; hint();
    document.querySelectorAll("[data-device]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.device === d)));
    if (!stay) { ui.view = "stage"; switchView(); }
    fit(); reload();
  }
  function langSeg() {
    $("plang").replaceChildren(...Object.entries(S().languages).map(([k, v]) => btn(v.button, () => setLang(k), { "aria-pressed": String(ui.lang === k) })));
  }
  function switchView() {
    document.body.dataset.view = ui.view;
    document.querySelectorAll("[data-view]").forEach((b) => { if (b.tagName === "BUTTON") b.setAttribute("aria-pressed", String(b.dataset.view === ui.view)); });
  }

  /* ---------- saving ---------- */
  let saving = false;
  async function save() {
    if (saving) return;
    document.activeElement?.blur();
    if (!F.canPick()) return notice("This browser cannot write into folders (Chrome and Edge can). Download the .zip and extract it over your website folder.", [["Download .zip", download]]);
    saving = true;
    try {
      const dir = await F.folder();
      const now = await F.readData(dir, PID);
      const found = snapshotOf(now), snap = history[at];
      const same = (a, b) => a === b || sorted(a) === sorted(b);
      if (F.names.some((n) => now[n]) && !same(found, disk) && !same(found, snap) &&
        !confirm(`The files in "${dir.name}" are different from what this editor loaded (they were changed by hand, or this is another copy).\n\nSave anyway and replace them? Cancel keeps the files as they are.`)) return status();
      status("Saving…");
      for (const f of F.outFiles(JSON.parse(snap), assets, PID, newIcons ? F.libraryFiles(window.ICON_LIBRARY) : [])) await F.writeFile(dir, f.path, f.data);
      disk = snap;
      await saveDraft();
      status();
      notice(`Saved into the folder "${dir.name}". To publish, upload (commit and push) the changes to GitHub.`, [["Use another folder next time", () => F.kv("delete", "folder:" + F.here)]]);
    } catch (e) {
      if (e.name !== "AbortError") notice("Could not save: " + e.message, [["Choose folder again", async () => { await F.kv("delete", "folder:" + F.here); save(); }], ["Download .zip", download]]);
      status();
    } finally { saving = false; }
  }
  const sorted = (json) => JSON.stringify(JSON.parse(json), (k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));
  function saveZip(files, name) {
    const a = h("a", { href: URL.createObjectURL(F.zip(files)), download: name });
    document.body.append(a); a.click(); a.remove();
  }
  function download() {
    saveZip(F.outFiles(state, assets, PID, newIcons ? F.libraryFiles(window.ICON_LIBRARY) : []), "website-changes.zip");
    notice("Extract the .zip over your website folder (replace the files). Changes stay marked as unsaved here until you reload.");
  }

  /* ---------- buttons and keys ---------- */
  function shortcut(key, shift) {
    if (key === "s") save();
    else if (key === "y" || (key === "z" && shift)) travel(1);
    else if (key === "z") travel(-1);
  }
  addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && ["z", "y", "s"].includes(k)) { e.preventDefault(); shortcut(k, e.shiftKey); }
  });
  $("undo").onclick = () => travel(-1);
  $("redo").onclick = () => travel(1);
  $("save").onclick = save;
  $("zip").onclick = download;
  $("gohome").onclick = () => { ui.hash = "#home"; ui.reveal = ""; if (ui.device === "pdf") setDevice("desktop"); else post({ type: "go", hash: "#home" }); };
  // touching a CV-only or website-only setting shows the matching preview
  // (listening on the panel, before the field's own handler redraws it)
  ["input", "change"].forEach((type) => $("form").addEventListener(type, (e) => {
    const el = e.target.closest("[data-view-needed]");
    if (el) needView(el.dataset.viewNeeded);
  }, true));
  $("picking").onchange = () => post({ type: "picking", on: $("picking").checked });
  document.querySelectorAll("[data-device]").forEach((b) => { b.onclick = () => setDevice(b.dataset.device); });
  document.querySelectorAll(".mobile-switch button").forEach((b) => { b.onclick = () => { ui.view = b.dataset.view; switchView(); fit(); }; });
  $("resize").addEventListener("pointerdown", (e) => {
    const bar = e.target; bar.setPointerCapture(e.pointerId); document.body.classList.add("resizing");
    const move_ = (ev) => { document.documentElement.style.setProperty("--panel", Math.max(340, Math.min(innerWidth - 340, ev.clientX)) + "px"); fit(); };
    bar.addEventListener("pointermove", move_);
    bar.addEventListener("pointerup", () => { bar.removeEventListener("pointermove", move_); document.body.classList.remove("resizing"); }, { once: true });
  });
  addEventListener("resize", fit);
  addEventListener("beforeunload", (e) => { if (dirty() && !leaving) { saveDraft(); e.preventDefault(); e.returnValue = ""; } });

  /* ---------- profiles: one folder in data/ per person ---------- */
  const goProfile = (id) => { saveDraft().then(() => { leaving = true; location.href = "edit.html" + (id === MAIN ? "" : "?profile=" + id); }); };
  let leaving = false;
  const profileList = () => [...new Set([MAIN, ...locals(), PID])];
  function profileBar() {
    const select = h("select", { "aria-label": "Profile" }, profileList().map((p) => h("option", { value: p, selected: p === PID }, p + (p === MAIN ? " (published)" : ""))),
      h("option", { value: "+" }, "Manage profiles…"));
    select.addEventListener("change", () => { if (select.value === "+") { select.value = PID; profilesDialog(); } else goProfile(select.value); });
    $("profiles").replaceChildren(...(window.PROFILE_LOCAL ? [select] : []));
  }
  // write the small files that say which profile is published and which others exist
  async function writeProfiles(dir, main, all) { for (const f of F.profileFiles(main, all)) await F.writeFile(dir, f.path, F.encode(f.text)); }
  function profilesDialog() {
    const dialog = $("dialog");
    const close = () => dialog.close();
    const name = h("input", { type: "text", placeholder: "Name of the new profile, e.g. maria", "aria-label": "New profile name" });
    const from = h("select", { "aria-label": "Start from" }, h("option", { value: "blank" }, "Start empty (keeps the list of apps and skills)"), h("option", { value: "copy" }, `Copy everything from “${PID}”`));
    const guard = async (fn) => { try { await fn(); } catch (e) { if (e.name !== "AbortError") notice("That did not work: " + e.message); } };
    const find_ = () => guard(async () => {
      const dir = await F.folder(), found = await F.scanProfiles(dir);
      await writeProfiles(dir, MAIN, found);
      window.LOCAL_PROFILES = found.filter((p) => p !== MAIN);
      profileBar(); close(); notice(`Found: ${found.join(", ")}.`);
    });
    const create = () => guard(async () => {
      const id = slug(name.value);
      if (!id) return name.focus();
      if (profileList().includes(id)) return notice(`A profile called "${id}" already exists.`);
      const data = from.value === "copy" ? clone(state) : blankProfile(name.value.trim());
      data.SETTINGS.languages = Object.fromEntries(Object.entries(data.SETTINGS.languages).map(([k, v]) => [k, { ...v, pdf: `pdf/${id}-CV-${v.button}` }]));
      const extra = {};
      if (F.canPick()) {
        const dir = await F.folder();
        if ((await F.scanProfiles(dir)).includes(id)) return notice(`The folder data/${id} already exists. Use “Find profiles”.`);
        // copy the pictures and documents too
        const mine = new Set();
        JSON.stringify(data, (k, v) => { if (typeof v === "string" && v.startsWith("files/")) mine.add(v); return v; });
        for (const p of mine) extra[p] = assets[p] || (await F.readFile(dir, F.where(p, PID)).then(readURL).catch(() => null));
        Object.keys(extra).forEach((p) => extra[p] || delete extra[p]);
        for (const f of F.outFiles(data, { ...assets, ...extra }, id)) await F.writeFile(dir, f.path, f.data);
        await writeProfiles(dir, MAIN, [...profileList(), id]);
        close(); goProfile(id);
      } else {
        saveZip([...F.outFiles(data, assets, id), ...F.profileFiles(MAIN, [...profileList(), id]).map((f) => ({ path: f.path, data: F.encode(f.text) }))], `new-profile-${id}.zip`);
        close(); notice("Extract the .zip over your website folder, then reload the editor and pick the profile at the top." + (from.value === "copy" ? ` Pictures are not included: copy data/${PID}/files into data/${id}.` : ""));
      }
    });
    const publish = () => guard(async () => {
      if (!confirm(`Publish “${PID}” instead of “${MAIN}”?\nThe next upload to GitHub will contain “${PID}” only.`)) return;
      if (!F.canPick()) return notice(`In data/main.js write "${PID}", and in .gitignore change the line !data/${MAIN}/ to !data/${PID}/.`);
      await writeProfiles(await F.folder(), PID, profileList());
      leaving = true; location.reload();
    });
    dialog.replaceChildren(
      h("div", { class: "dialog-head" }, h("h2", {}, "Profiles"), btn("✕", close, { "aria-label": "Close" })),
      h("p", { class: "lead" }, "Each person has a folder in data/ with their own text, photo, colours and layout. Only the published one is uploaded to GitHub; the others stay on this computer."),
      h("div", { class: "dialog-body" },
        profileList().map((p) => h("div", { class: "line" }, h("strong", { class: "grow" }, p), p === MAIN ? h("span", { class: "badge" }, "published") : null, p === PID ? h("span", { class: "badge" }, "open now") : btn("Open", () => goProfile(p)))),
        PID !== MAIN ? btn(`Publish “${PID}” instead`, publish) : null,
        h("h3", {}, "New profile"), name, from, btn("Create", create, { class: "primary" }),
        h("h3", {}, "Copied a folder into data/ yourself?"), btn("Find profiles", find_, { disabled: !F.canPick(), title: F.canPick() ? "" : "Needs Chrome or Edge" })));
    dialog.showModal();
  }
  function blankProfile(name) {
    const base = clone(state);
    base.SETTINGS = { ...base.SETTINGS, photo: "", layout: {}, savedLinks: [], focuses: {}, floatingIcons: [], siteUrl: "" };
    base.PROFILE = { name, fullName: name, headline: "What you do", intro: "A short introduction.", info: [{ icon: "location", label: { en: "Home", pt: "Habitação" }, text: "City" }],
      contact: [{ icon: "email", label: "Email", text: "name@example.com", url: "mailto:name@example.com" }], links: [],
      languages: [{ flag: "flag-pt", level: "A1", name: { en: "Portuguese", pt: "Português" } }], languageChart: base.PROFILE.languageChart, gradingNote: [], credit: base.PROFILE.credit };
    base.EXPERIENCE = []; base.PROJECTS = [];
    return base;
  }

  /* ---------- start ---------- */
  async function start() {
    switchView(); profileBar(); langSeg(); draw(); fit(); reload();
    if (F.canPick()) F.saved().then((d) => d && scanFolder(d)).catch(() => {});
    const d = await F.kv("get", draftKey);
    if (!d || d.snap === fromFiles) { if (d) F.kv("delete", draftKey); return; }
    const restore = () => {
      assets = { ...d.assets, ...assets };
      Object.keys(d.assets).filter((p) => p.startsWith("assets/icons/")).forEach((p) => {
        const k = p.replace("assets/icons/", ""), body = d.assets[p].split(",")[1];
        window.ICON_LIBRARY[k] ??= F.entry(k, /svg/.test(k) ? new TextDecoder().decode(Uint8Array.from(atob(body), (c) => c.charCodeAt(0))) : "");
        newIcons = true;
      });
      history = history.slice(0, at + 1); history.push(d.snap); at = history.length - 1;
      state = JSON.parse(d.snap); lastKey = null; draw(); changed();
    };
    if (d.base === fromFiles && at === 0) { restore(); notice("Your unsaved changes from last time are back.", [["Throw them away", () => travel(-1)]]); }
    else notice("There is an unsaved draft, but the files have changed since it was made.", [["Use the draft", restore], ["Throw the draft away", () => F.kv("delete", draftKey)]]);
  }
  start();
})();

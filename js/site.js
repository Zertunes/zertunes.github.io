/* The website: header, portfolio sections, project pages and skill pages. */
(function () {
  "use strict";
  const A = window.APP;
  if (!A || !A.profile) return;
  const { ui, t, esc, src, rich, list, img, link } = A;
  let S, P;
  const $ = (id) => document.getElementById(id);
  const preview = A.params.has("preview");
  // ?dev opens the visual editor
  if (A.params.has("dev")) { location.replace("edit.html" + location.hash); return; }
  document.documentElement.lang = A.lang;

  /* simple line icons for the interface */
  const paths = {
    home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
    experience: "M4 8h16v12H4zM9 8V5h6v3M4 13h16",
    education: "M2 9l10-5 10 5-10 5zM6 12v5c3 3 9 3 12 0v-5M22 9v6",
    skills: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
    projects: "M3 6h7l2 3h9v11H3z",
    contact: "M3 5h18v14H3zM3 6l9 7 9-7",
    download: "M12 3v12M7 11l5 5 5-5M4 21h16",
    menu: "M4 7h16M4 12h16M4 17h16",
    close: "M6 6l12 12M18 6L6 18",
    arrow: "M5 12h14M13 6l6 6-6 6",
    globe: "M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
    award: "M12 3a6 6 0 100 12 6 6 0 000-12zM8.5 14L7 22l5-3 5 3-1.5-8",
    internships: "M4 20h4v-5h4v-5h4V5h4v15H4z",
    achievements: "M12 3l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.3 6.8 19l1-5.8L3.6 9.1l5.8-.8z",
    search: "M11 4a7 7 0 100 14 7 7 0 000-14zM16.5 16.5L21 21",
  };
  const ico = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[n]}"/></svg>`;

  const icon = (n, cls) => img(n, cls, "", A.tint("webIcons"));
  const logoURL = (l) => A.iconURL(l.image, l.color || A.tint("webLogos"));
  const skillIcon = (id) => {
    const s = A.skills[id];
    return s.icon ? img(s.icon, "sk-ico") : s.short ? `<b class="mono">${esc(s.short)}</b>` : "";
  };
  const chip = (id) => `<a class="chip${A.focusSkills.has(id) ? " hot" : ""}" href="#skill/${id}">${skillIcon(id)}<span>${esc(A.skills[id].name)}</span></a>`;
  // matching skills first
  const chips = (ids) => `<div class="chips">${list([...ids].sort((a, b) => A.focusSkills.has(b) - A.focusSkills.has(a)), chip)}</div>`;

  // [id on the page, name in the menu, icon]; filled by home() with the sections that have something to show
  let sections = [];

  /* ---------- header / menu ---------- */
  const langButtons = () => `<div class="lang" role="group" aria-label="Language">${list(Object.entries(S.languages), ([k, v]) =>
    `<button type="button" data-lang="${k}" aria-pressed="${k === A.lang}">${esc(v.button)}</button>`)}</div>`;
  const navLinks = () => list(sections, ([id, name, icon]) => `<a href="#${id}" data-nav="${id}" title="${esc(name)}">${ico(icon || id)}<span>${esc(name)}</span></a>`);
  const dlButton = () => `<button type="button" class="btn primary dl">${ico("download")}<span>${esc(ui.download)}</span></button>`;

  function header() {
    $("nav").innerHTML = `<div class="dock">
      <a class="brand" href="#home" aria-label="${esc(P.name)}"><img src="${src(S.photo)}" alt=""><span>${esc(P.name)}</span></a>
      <nav class="links" aria-label="Menu">${navLinks()}</nav>
      <div class="tools">${langButtons()}${dlButton()}
        <button type="button" class="burger" aria-expanded="false" aria-controls="drawer" aria-label="${esc(ui.menu)}">${ico("menu")}</button></div>
    </div>
    <div class="drawer" id="drawer" role="dialog" aria-modal="true" aria-label="Menu" hidden>
      <button type="button" class="drawer-close" aria-label="${esc(ui.close)}">${ico("close")}</button>
      <nav>${navLinks()}</nav>
      <div class="drawer-foot">${langButtons()}${dlButton()}</div>
    </div>`;
  }

  // The bar fits itself to the space: names + icons, then icons only (a name shows on hover and for the current section), then the menu button.
  function fitDock() {
    const dock = document.querySelector(".dock");
    if (!dock) return;
    const links = [...dock.querySelectorAll(".links a")];
    dock.classList.remove("icons", "collapsed", "probe");
    dock.classList.add("measuring");
    const fits = () => dock.scrollWidth <= dock.clientWidth + 1;   // while measuring, the dock has extra padding (see css), which leaves a little room to spare
    let mode = "";
    if (!fits()) {
      // icons only, with room kept for the longest name (it shows when that section is current)
      const longest = links.reduce((a, b) => (b.textContent.length > a.textContent.length ? b : a), links[0]);
      dock.classList.add("icons"); longest?.classList.add("probe");
      mode = fits() ? "icons" : "collapsed";
      longest?.classList.remove("probe");
    }
    dock.classList.remove("measuring", "icons", "collapsed");
    if (mode) dock.classList.add(mode);
  }

  function menu(open) {
    const drawer = $("drawer"), burger = document.querySelector(".burger");
    if (!drawer || drawer.hidden === !open) return;
    drawer.hidden = !open;
    burger.setAttribute("aria-expanded", open);
    document.body.classList.toggle("locked", open);
    [$("main"), $("contact"), document.querySelector(".dock")].forEach((el) => { el.inert = open; });
    (open ? drawer.querySelector(".drawer-close") : burger).focus({ preventScroll: true });
  }

  function go(changes) {
    const u = new URL(location.href);
    Object.entries(changes).forEach(([k, v]) => (v ? u.searchParams.set(k, v) : u.searchParams.delete(k)));
    location.href = u.href.replace(/%2C/g, ",");
  }

  /* ---------- download ---------- */
  // GitHub builds one PDF per language and per focus. Custom links use the print window.
  let pdf = null, pdfReady = false;
  function findPdf() {
    pdf = A.custom || preview || window.PROFILE_ID !== window.MAIN_PROFILE ? null : `${S.languages[A.lang].pdf}${A.focusIds[0] ? "-" + A.focusIds[0] : ""}.pdf`;
    pdfReady = false;
    if (pdf && location.protocol.startsWith("http")) {
      fetch(pdf, { method: "HEAD", cache: "no-store" })
        .then((r) => { pdfReady = r.ok && (r.headers.get("content-type") || "").includes("pdf"); }).catch(() => {});
    }
  }
  async function download() {
    menu(false);
    if (!pdfReady) { await A.cvReady; return window.print(); }
    const a = document.createElement("a");
    a.href = pdf; a.download = pdf.split("/").pop();
    document.body.append(a); a.click(); a.remove();
  }

  /* ---------- home ---------- */
  function hero() {
    const headline = A.focusIds.length ? A.focusIds.map((f) => t(S.focuses[f].headline)).join(" · ") : t(P.headline);
    return `<section class="hero" id="top" data-edit="profile">
      <div class="wrap hero-grid">
        <div class="hero-text">
          <p class="kicker" data-edit="profile:Personal details">${icon("location", "ico")}${esc((P.info.find((i) => i.icon === "location") || {}).text || "")}</p>
          <h1>${esc(P.name)}</h1>
          <p class="headline">${esc(headline)}</p>
          <p class="intro">${esc(P.intro)}</p>
          <div class="cta"><a class="btn primary" href="#projects">${esc(ui.seeProjects)}${ico("arrow")}</a>
            <a class="btn" href="#contact">${esc(ui.getInTouch)}</a></div>
          <ul class="socials">${list([...P.links.map((l) => ({ ...l, edit: "Websites" })), ...P.contact.map((l) => ({ ...l, edit: "Contact" }))], (l) =>
            `<li data-edit="profile:${l.edit}"><a href="${src(l.url)}"${/^http/.test(l.url) ? ' target="_blank" rel="noopener"' : ""} aria-label="${esc(l.label)}" title="${esc(l.label)}">${icon(l.icon)}</a></li>`)}</ul>
        </div>
        <div class="portrait">
          <div class="face"><img src="${src(S.photo)}" alt="${esc(P.name)}"></div>
          ${list(S.floatingIcons.filter((i) => A.skills[i]), (i) => `<a class="orbit" href="#skill/${i}" tabindex="-1" aria-label="${esc(A.skills[i].name)}">${skillIcon(i)}</a>`)}
        </div>
      </div>
    </section>
    <div class="wrap about">
      <div class="card langs" data-edit="profile:Languages"><h3 class="langs-title">${esc(ui.langsHeading)}</h3>
        <ul>${list(P.languages, (l, i) => `<li><button type="button" class="lang-chip" data-lang-info="${i}" aria-expanded="false">${img(l.flag, "flag")}<strong>${esc(l.name)}</strong><span>${esc(l.level)}</span></button></li>`)}</ul>
        <p class="legend">${list(t(P.languageChart).slice(1), (x) => `<span>${esc(x)}</span>`)}</p>
        <div class="lang-pop" role="status" aria-live="polite" hidden></div></div>
      <ul class="facts">${list(P.info, (f) => `<li data-edit="profile:Personal details">${icon(f.icon, "ico")}<span>${esc(f.label)}: <strong>${esc(f.text)}</strong></span></li>`)}</ul>
      ${focusBar()}
    </div>`;
  }

  function focusBar() {
    const names = A.focusIds.map((f) => t(S.focuses[f].name));
    A.picked.forEach((id) => names.push(t((A.expById[id] && A.expById[id].org) || (A.projects.find((p) => p.id === id) || {}).title)));
    A.pickedSkills.forEach((id) => names.push(t(A.skills[id].name)));
    const choices = Object.entries(S.focuses || {});
    if (!choices.length && !A.focused) return "";   // nothing to choose from: no bar at all
    return `<div class="focus" id="focus" data-edit="list:focus">
      ${choices.length ? `<span class="focus-label">${esc(ui.focusLabel)}</span>
      <div class="focus-options">
        <button type="button" data-focus="" aria-pressed="${!A.focused}">${esc(ui.everything)}</button>
        ${list(choices, ([k, f]) => `<button type="button" data-focus="${k}" aria-pressed="${A.focusIds.includes(k)}">${esc(f.name)}</button>`)}
      </div>` : ""}
      ${A.focused ? `<p class="focus-now">${esc(ui.showing)}: <strong>${names.map(esc).join(", ")}</strong>
        <button type="button" class="copy">${esc(ui.copy)}</button></p>` : ""}
    </div>`;
  }

  const logos = (e) => `<div class="logo-box">${e.logos
    ? list(e.logos, (l) => `<img src="${logoURL(l)}" alt="" style="width:${(Number(l.width) || 7) * (e.logos.length > 1 ? 11 : 13)}px">`)
    : `<span class="badge">${esc(e.badge || t(e.org).slice(0, 2))}</span>`}</div>`;

  const mini = (p) => `<a class="mini" href="#project/${esc(p.id)}">${cover(p)}<span>${esc(p.title)}</span></a>`;
  const cover = (p) => (p.image ? `<img class="cover" src="${src(p.image)}" alt="" loading="lazy">`
    : `<span class="cover blank" aria-hidden="true">${list(p.skills.slice(0, 3), skillIcon) || ico("projects")}</span>`);

  // one button per certificate: pictures open in a pop-out, a plain address opens as a link
  const certButtons = (e, cls = "") => list(A.certs(e), (c, i) => {
    const inner = ico("award") + esc(t(c.label) || ui.certificate);
    return c.pages.length ? `<button type="button" class="${cls || "cert-open"}" data-cert="${esc(e.id)}:${i}" aria-haspopup="dialog">${inner}</button>` : link(c.url, inner, cls);
  });
  // what a flag means: the level is my own rating, unless a certificate or test result is added to that language in the editor
  let langOpen = null;
  function langPop(i, pin) {
    const box = document.querySelector(".lang-pop"), chips = [...document.querySelectorAll(".lang-chip")];
    if (!box) return;
    chips.forEach((c) => c.setAttribute("aria-expanded", "false"));
    if (i == null) { box.hidden = true; langOpen = null; return; }
    const l = P.languages[i], chip = chips[i];
    if (!l || !chip) return;
    const proof = A.proofOf(l);
    const native = A.isNative(l);
    box.innerHTML = `<strong>${esc(l.name)} · ${esc(l.level)}</strong><span>${esc(native ? ui.langNative : proof ? ui.langProof.replace("{label}", t(proof.label) || "") : ui.langSelf)}</span>${proof && proof.url ? link(proof.url, esc(ui.langProofOpen) + ico("arrow")) : ""}`;
    box.hidden = false; chip.setAttribute("aria-expanded", "true"); langOpen = { i, pinned: !!pin };
    const card = box.parentElement.getBoundingClientRect(), c = chip.getBoundingClientRect();
    const half = box.offsetWidth / 2, mid = c.left + c.width / 2 - card.left;
    box.style.left = Math.max(half + 8, Math.min(card.width - half - 8, mid)) + "px";
    box.style.top = c.bottom - card.top + 8 + "px";   // right under the flag that was tapped
  }
  document.addEventListener("click", (ev) => {
    if (document.body.classList.contains("picking")) return;
    const b = ev.target.closest("[data-lang-info]");
    if (b) { const i = Number(b.dataset.langInfo); langPop(langOpen && langOpen.i === i && langOpen.pinned ? null : i, true); }
    else if (!ev.target.closest(".lang-pop")) langPop(null);
  });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") langPop(null); });
  document.addEventListener("mouseover", (ev) => {
    if (!matchMedia("(hover: hover)").matches || (langOpen && langOpen.pinned)) return;
    const b = ev.target.closest("[data-lang-info]");
    if (b) langPop(Number(b.dataset.langInfo), false); else if (langOpen && !ev.target.closest(".lang-pop")) langPop(null);
  });
  let viewer;
  function openCert(key) {
    const [id, i] = key.split(":");
    const e = A.expById[id], c = e && A.certs(e)[Number(i)];
    if (!c) return;
    if (!viewer) {
      viewer = document.createElement("dialog");
      viewer.className = "cert-view";
      viewer.addEventListener("click", (ev) => { if (ev.target === viewer || ev.target.closest(".cert-close")) viewer.close(); });
      viewer.addEventListener("contextmenu", (ev) => ev.preventDefault());
      viewer.addEventListener("dragstart", (ev) => ev.preventDefault());
      viewer.addEventListener("close", () => document.documentElement.classList.remove("viewing"));
      document.body.append(viewer);
    }
    const title = t(c.label) || ui.certificate;
    viewer.setAttribute("aria-label", title);
    viewer.innerHTML = `<div class="cert-box">
        <header><div><h2>${esc(title)}</h2><p>${esc(t(e.org))}</p></div><button type="button" class="cert-close" aria-label="${esc(ui.close2)}">✕</button></header>
        <div class="cert-pages" tabindex="0">${list(c.pages, (p, n) => `<img src="${src(p)}" alt="${esc(title)} ${n + 1}/${c.pages.length}" draggable="false">`)}</div>
        <footer>${esc(ui.certNote)}</footer></div>`;
    viewer.showModal();
    document.documentElement.classList.add("viewing");
    viewer.querySelector(".cert-pages").scrollTop = 0;
  }
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-cert]");
    if (b && !document.body.classList.contains("picking")) openCert(b.dataset.cert);
  });

  // small labels under a job or school: Internship · Part-time · Remote · EQF level 4 · Grade: 20/20
  const metaChips = (e, inWork) => [
    A.kindOf(e) === "internship" && inWork ? `<span class="kind">${esc(ui.internship)}</span>` : "",
    ...[A.employmentText(e), A.modeText(e), A.levelText(e), A.gradeText(e)].map((x) => (x ? `<span>${esc(x)}</span>` : "")),
  ].join("");
  // which part of the page an item is in (an internship is in Work unless it has its own section)
  const domOf = (e) => ({ work: "experience", education: "education", extra: "achievements", internship: A.display("web").internships === "section" ? "internships" : "experience" })[A.kindOf(e)];

  function card(e, section) {
    const rel = A.relevant(e), made = A.projectsFrom(e.id);
    const body = `
      ${e.summary ? `<p>${A.bullet(e.summary, "web")}</p>` : ""}
      ${e.bullets ? `<ul class="bullets">${list(t(e.bullets), (b) => `<li>${A.bullet(b, "web")}</li>`)}</ul>` : ""}
      <h4>${esc(ui.used)}</h4>${chips(e.skills)}
      ${made.length ? `<h4>${esc(ui.fromThis)}</h4><div class="minis">${list(made, mini)}</div>` : ""}`;
    return `<article class="exp card${A.focused ? (rel ? " match" : " rest") : ""}" id="exp-${esc(e.id)}" data-edit="experience:${esc(e.id)}">
      ${logos(e)}
      <div class="exp-body">
        <p class="when"><span>${esc(A.range(e, true))}</span>${metaChips(e, section === "work")}${A.focused && rel ? `<span class="tag">${esc(ui.relevant)}</span>` : ""}</p>
        <h3><a href="#exp/${esc(e.id)}">${esc(e.role)}</a></h3>
        <p class="org">${link(e.url, esc(e.org))}${e.location ? `<span> · ${esc(e.location)}</span>` : ""}</p>
        ${e.address ? `<p class="address">${esc(e.address)}</p>` : ""}
        ${rel ? body : `<details><summary>${esc(ui.details)}</summary>${body}</details>`}
        <p class="open"><a href="#exp/${esc(e.id)}">${esc(ui.details2)}${ico("arrow")}</a>${certButtons(e)}</p>
      </div>
    </article>`;
  }

  const head = (n, title) => `<div class="sec-head wrap"><span>${n}</span><h2>${esc(title)}</h2></div>`;

  function timeline(section, n, title) {
    const items = A.itemsOf(section, "web");
    if (!items.length) return "";
    const graded = items.some((e) => e.grade);
    const legend = graded && (t(P.gradingNote) || []).length // explains the grades, right under the section title
      ? `<p class="legend grading wrap" data-edit="profile:Small notes">${list(t(P.gradingNote), (x) => `<span>${esc(x)}</span>`)}</p>` : "";
    return `<section class="block" id="${section === "work" ? "experience" : section}">${head(n, title)}${legend}
      <div class="wrap stack">${list(items, (e) => card(e, section))}</div></section>`;
  }

  function skillsSection(n) {
    const cats = A.categories.map((c) => ({ ...c, ids: Object.keys(A.skills).filter((id) => A.skills[id].category === c.id) })).filter((c) => c.ids.length);
    if (!cats.length) return "";
    const hot = (c) => c.ids.filter((id) => A.focusSkills.has(id)).length;
    if (A.focused) cats.sort((a, b) => hot(b) - hot(a));
    // filter buttons only appear when there is something to filter
    const all = Object.values(A.skills);
    const withApps = all.some((s) => s.app) && all.some((s) => !s.app), withAreas = cats.length > 1;
    const filters = withApps || withAreas ? `<div class="filters" role="group" data-edit="list:areas">
          <button type="button" data-cat="" aria-pressed="true">${esc(ui.all)}</button>
          ${withAreas ? list(cats, (c) => `<button type="button" data-cat="${esc(c.id)}" aria-pressed="false">${esc(c.name)}</button>`) : ""}
          ${withApps ? `<button type="button" class="apps-only" aria-pressed="false">${esc(ui.appsOnly)}</button>` : ""}
        </div>` : "";
    return `<section class="block" id="skills">${head(n, ui.skills)}
      <div class="wrap skill-tools">
        <label class="search">${ico("search")}<input type="search" id="skill-search" placeholder="${esc(ui.search)}" aria-label="${esc(ui.search)}"></label>
        ${filters}
      </div>
      <div class="wrap skill-grid">${list(cats, (c) => `
      <div class="card skill-cat${A.focused && hot(c) ? " match" : ""}" data-cat="${esc(c.id)}"><h3>${esc(c.name)}</h3><ul>${list(
        [...c.ids].sort((a, b) => A.focusSkills.has(b) - A.focusSkills.has(a)), (id) => {
          const s = A.skills[id], u = A.usage(id), n = u.experience.length + u.projects.length;
          const words = [s.name, s.use, c.name].flatMap((v) => (v && typeof v === "object" ? Object.values(v) : [v || ""])).join(" ");
          return `<li data-app="${s.app ? 1 : ""}" data-words="${esc(words)}" data-edit="skills:${esc(id)}"><a href="#skill/${esc(id)}" class="${A.focusSkills.has(id) ? "hot" : ""}">${skillIcon(id) || '<span class="dot"></span>'}<span>${esc(s.name)}</span>${n ? `<small title="${esc(ui.where)}">${n}</small>` : ""}</a></li>`;
        })}</ul></div>`)}</div>
      <p class="wrap no-results" hidden>${esc(ui.noResults)}</p></section>`;
  }

  const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  function filterSkills() {
    const q = plain($("skill-search").value.trim());
    const cat = document.querySelector('[data-cat][aria-pressed="true"]')?.dataset.cat || "";
    const apps = document.querySelector(".apps-only")?.getAttribute("aria-pressed") === "true";
    let any = false;
    document.querySelectorAll(".skill-cat").forEach((c) => {
      let n = 0;
      c.querySelectorAll("li").forEach((li) => {
        li.hidden = !((!cat || c.dataset.cat === cat) && (!apps || li.dataset.app) && (!q || plain(li.dataset.words).includes(q)));
        if (!li.hidden) n++;
      });
      c.hidden = !n; any = any || !!n;
    });
    document.querySelector(".no-results").hidden = any;
  }

  const tagsOf = (p) => p.tags.map((id) => A.tags.find((x) => x.id === id));
  const tagList = (p) => (p.tags.length ? `<div class="tags">${list(tagsOf(p), (x) => `<span>${esc(x.name)}</span>`)}</div>` : "");
  const origin = (p) => (p.from || []).map((id) => A.expById[id] && t(A.expById[id].org)).filter(Boolean);
  const tile = (p) => `<article data-edit="projects:${esc(p.id)}" class="proj card${p.featured && !A.focused ? " big" : ""}${A.focused ? (A.relevant(p) ? " match" : " rest") : ""}" data-tags="${esc(p.tags.join(" "))}">
    <a href="#project/${esc(p.id)}">${cover(p)}
      <div><p class="when"><span>${esc(p.kind)}</span>${p.date ? `<span>${esc(p.date.slice(0, 4))}</span>` : ""}</p>
      <h3>${esc(p.title)}</h3><p class="origin">${origin(p).map(esc).join(" · ")}</p>${tagList(p)}</div></a></article>`;

  function projectsSection(n) {
    if (!A.projects.length) return "";
    const used = A.tags.filter((x) => A.projects.some((p) => p.tags.includes(x.id)));
    const matching = A.rankedProjects.filter(A.relevant), rest = A.rankedProjects.filter((p) => !A.relevant(p));
    return `<section class="block" id="projects">${head(n, ui.projects)}<div class="wrap">
      ${used.length ? `<div class="filters" role="group" data-edit="tags">
        <button type="button" data-filter="" aria-pressed="true">${esc(ui.all)}</button>
        ${list(used, (x) => `<button type="button" data-filter="${esc(x.id)}" aria-pressed="false">${esc(x.name)}</button>`)}
      </div>` : ""}
      <div class="proj-grid">${list(matching, tile)}</div>
      ${rest.length ? `${matching.length ? `<h3 class="sub">${esc(ui.other)}</h3>` : ""}<div class="proj-grid">${list(rest, tile)}</div>` : ""}
    </div></section>`;
  }

  const extras = () => list((P.sections || []).filter((x) => !x.hidden), (x) => `
    <section class="block" id="x-${esc(x.id)}" data-edit="sections:${esc(x.id)}">${head("+", t(x.title))}<div class="wrap"><div class="card text-card">
      ${t(x.text) ? `<p>${rich(x.text)}</p>` : ""}<ul class="bullets">${list(t(x.bullets) || [], (b) => `<li>${rich(b)}</li>`)}</ul>
      ${x.links && x.links.length ? buttons(x.links) : ""}</div></div></section>`);

  function home() {
    // every section that is switched on and has something in it, in the chosen order
    const make = {
      work: (n) => timeline("work", n, ui.experience), internships: (n) => timeline("internships", n, ui.internships),
      education: (n) => timeline("education", n, ui.education), achievements: (n) => timeline("achievements", n, ui.achievements),
      skills: skillsSection, projects: projectsSection, extra: () => extras(),
    };
    const names = { work: ui.experience, internships: ui.internships, education: ui.education, achievements: ui.achievementsNav, skills: ui.skills, projects: ui.projects };
    const icons = { work: "experience", internships: "internships", education: "education", achievements: "achievements", skills: "skills", projects: "projects" };
    sections = [["home", ui.home, "home"]];
    let n = 0, body = "";
    A.sectionsFor("web").forEach(({ id }) => {
      if (!make[id]) return;
      const html = make[id](String(n + 1).padStart(2, "0"));
      if (!html) return;
      if (id !== "extra") { n++; sections.push([id === "work" ? "experience" : id, names[id], icons[id]]); }
      body += html;
    });
    sections.push(["contact", ui.contactNav, "contact"]);
    $("home").innerHTML = hero() + body;
    // the contact area: each box is its own thing to click in the editor
    $("contact").innerHTML = `<div class="wrap foot">
      <h2>${esc(ui.contactTitle)}</h2>
      <ul>${list([...P.contact.map((l) => ({ ...l, edit: "Contact" })), ...P.links.map((l) => ({ ...l, edit: "Websites" }))], (l) => `<li data-edit="profile:${l.edit}">${link(l.url, `${icon(l.icon)}<span><small>${esc(l.label)}</small>${esc(t(l.text) || String(l.url).replace(/^https:\/\/(www\.)?/, ""))}</span>`, "foot-box")}</li>`)}</ul>
      ${dlButton()}
      ${t(P.credit) ? `<p class="credit" data-edit="profile:Small notes">${esc(P.credit)}</p>` : ""}</div>`;
  }

  /* ---------- project and skill pages ---------- */
  const buttons = (links) => `<p class="cta">${list(links, (l) => link(l.url, esc(l.label), l.side ? "btn side" : "btn primary"))}</p>`;
  const blocks = (b) => {
    if (b.heading) return `<h2>${esc(b.heading)}</h2>`;
    if (b.text) return `<p>${rich(b.text)}</p>`;
    if (b.list) return `<ul>${list(t(b.list) || [], (x) => `<li>${rich(x)}</li>`)}</ul>`;
    if (b.image) return `<figure><img src="${src(b.image)}" alt="${esc(b.caption)}" loading="lazy">${b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : ""}</figure>`;
    if (b.gallery) return `<div class="gallery">${list(b.gallery, (g) => `<a href="${src(g)}" target="_blank"><img src="${src(g)}" alt="" loading="lazy"></a>`)}</div>`;
    if (b.youtube) return `<iframe class="video" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(b.youtube)}" title="Video" allow="fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe>`;
    if (b.video) return `<video class="video" src="${src(b.video)}" controls preload="metadata"></video>`;
    if (b.links) return buttons(b.links);
    return "";
  };
  // in the editor preview each block can be clicked on its own
  const pageBlocks = (x, kind) => list(x.page, (b, i) => (preview ? `<div data-edit="${kind}:${esc(x.id)}#${i}">${blocks(b) || "<p>…</p>"}</div>` : blocks(b)));
  const expLink = (e) => `<a class="rel" href="#exp/${esc(e.id)}">${e.logos ? `<img src="${logoURL(e.logos[e.logos.length - 1])}" alt="">` : `<span class="badge">${esc(e.badge || "")}</span>`}<span><strong>${esc(e.org)}</strong><small>${esc(e.role)}</small></span></a>`;

  function projectPage(p) {
    const from = (p.from || []).map((id) => A.expById[id]).filter(Boolean);
    const near = A.projects.filter((x) => x !== p)
      .map((x) => [x, x.tags.filter((s) => p.tags.includes(s)).length + x.skills.filter((s) => p.skills.includes(s)).length * 2 + (x.from || []).filter((f) => (p.from || []).includes(f)).length])
      .filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([x]) => x);
    return `<div class="detail-hero" data-edit="projects:${esc(p.id)}"><div class="wrap"><a class="back" href="#projects">← ${esc(ui.back)}</a>
        <p class="when"><span>${esc(p.kind)}</span>${p.date ? `<span>${esc(A.fmtDate(p.date))}</span>` : ""}</p><h1>${esc(p.title)}</h1>${tagList(p)}</div></div>
      <div class="wrap detail" data-edit="projects:${esc(p.id)}">
        <div class="content">
          ${p.image ? `<img class="lead" src="${src(p.image)}" alt="${esc(p.title)}">` : ""}
          <p class="lede">${rich(p.description)}</p>
          ${pageBlocks(p, "projects")}
          ${p.behance ? `<h2>${esc(ui.behance)}</h2><div class="behance"><iframe src="https://www.behance.net/embed/project/${encodeURIComponent(p.behance)}?ilo0=1" title="Behance: ${esc(p.title)}" allowfullscreen loading="lazy"></iframe></div>` : ""}
          ${p.url ? `<p class="cta">${link(p.url, esc(p.behance ? ui.viewOn : ui.site), "btn primary")}</p>` : ""}
        </div>
        <aside>
          ${from.length ? `<div class="card"><h4>${esc(ui.connected)}</h4>${list(from, expLink)}</div>` : ""}
          ${p.skills.length ? `<div class="card"><h4>${esc(ui.used)}</h4>${chips(p.skills)}</div>` : ""}
        </aside>
      </div>
      ${near.length ? `<div class="wrap related"><h2>${esc(ui.moreProjects)}</h2><div class="proj-grid">${list(near, (x) => tile(x))}</div></div>` : ""}`;
  }

  function expPage(e) {
    const made = A.projectsFrom(e.id);
    return `<div class="detail-hero" data-edit="experience:${esc(e.id)}"><div class="wrap"><a class="back" href="#exp-${esc(e.id)}">← ${esc(ui.back)}</a>
        <p class="when"><span>${esc(A.range(e))}</span>${metaChips(e, A.display("web").internships !== "section")}</p><h1>${esc(e.role)}</h1>
        <p class="org">${esc(e.org)}${e.location ? `<span> · ${esc(e.location)}</span>` : ""}</p></div></div>
      <div class="wrap detail" data-edit="experience:${esc(e.id)}">
        <div class="content">
          ${e.summary ? `<p class="lede">${A.bullet(e.summary, "web")}</p>` : ""}
          ${e.bullets ? `<ul class="bullets">${list(t(e.bullets), (b) => `<li>${A.bullet(b, "web")}</li>`)}</ul>` : ""}
          ${pageBlocks(e, "experience")}
          ${made.length ? `<h2>${esc(ui.fromThis)}</h2><div class="proj-grid">${list(made, tile)}</div>` : ""}
        </div>
        <aside>
          ${(() => {
            // the white part under the logo only exists when there is something to put in it
            const inner = [e.address ? `<p class="address">${esc(e.address)}</p>` : "", e.url ? link(e.url, ico("globe") + esc(ui.website), "btn primary") : "", certButtons(e, "btn side")].join("").trim();
            return `<div class="card org-card">${logos(e)}${inner ? `<div>${inner}</div>` : ""}</div>`;
          })()}
          ${e.skills.length ? `<div class="card"><h4>${esc(ui.used)}</h4>${chips(e.skills)}</div>` : ""}
        </aside>
      </div>`;
  }

  function skillPage(id) {
    const s = A.skills[id], u = A.usage(id);
    return `<div class="detail-hero"><div class="wrap"><a class="back" href="#skills">← ${esc(ui.back)}</a>
        <div class="skill-title">${skillIcon(id)}<h1>${esc(s.name)}</h1></div>
        ${s.url ? `<p>${link(s.url, esc(ui.site))}</p>` : ""}</div></div>
      <div class="wrap skill-use">
        ${u.experience.length || u.projects.length ? "" : `<p>${esc(ui.none)}</p>`}
        ${u.experience.length ? `<h2>${esc(ui.where)}</h2><div class="rels">${list(u.experience, expLink)}</div>` : ""}
        ${u.projects.length ? `<h2>${esc(ui.projects)}</h2><div class="proj-grid">${list(u.projects, tile)}</div>` : ""}
      </div>`;
  }

  const jump = (y) => scrollTo({ top: y, behavior: "instant" });
  let homeScroll = 0, returnTo = "";
  const reveal = (id) => {
    const el = $(id === "home" ? "top" : id);
    if (!el) return;
    el.querySelector("details")?.setAttribute("open", "");
    el.scrollIntoView();
  };

  function route(keep) {
    viewer?.close();
    const homeView = $("home"), pageView = $("page");
    const hash = decodeURIComponent(location.hash.slice(1));
    const [kind, id] = hash.split("/");
    const project = kind === "project" && A.projects.find((p) => p.id === id);
    const certTarget = kind === "cert" && A.expById[String(id).split(":")[0]];   // link from the PDF: opens the page of that job or school with its certificate
    const exp = (kind === "exp" && A.expById[id]) || certTarget;
    const skill = kind === "skill" && A.skills[id];
    const html = project ? projectPage(project) : exp ? expPage(exp) : skill ? skillPage(id) : "";
    const wasPage = !pageView.hidden;
    if (html && !wasPage) { homeScroll = scrollY; returnTo = kind === "skill" ? "skills" : kind === "project" ? "projects" : `exp-${id}`; }
    pageView.innerHTML = html;
    pageView.hidden = !html;
    homeView.hidden = !!html;
    const name = t(P.name), what = project ? t(project.title) : exp ? t(exp.org) : skill ? t(skill.name) : "";
    document.title = html ? `${what} - ${name}` : `${name} - Portfolio`;
    if (certTarget) setTimeout(() => openCert(id), 60);
    if (keep === true) return spy();
    if (html) jump(0);
    else if (wasPage && homeScroll && hash === returnTo) jump(homeScroll);
    else if (hash) reveal(hash);
    spy();
  }

  function spy() {
    const pageOpen = !$("page").hidden;
    let current = "home";
    if (pageOpen) {
      const kind = location.hash.slice(1).split("/")[0];
      const e = kind === "exp" && A.expById[location.hash.split("/")[1]];
      current = kind === "skill" ? "skills" : e ? domOf(e) : "projects";
    } else {
      sections.slice(1).forEach(([id]) => { const el = $(id); if (el && el.getBoundingClientRect().top < innerHeight * 0.4) current = id; });
      if (scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 4) current = "contact";
    }
    document.querySelectorAll("[data-nav]").forEach((a) => {
      const on = a.dataset.nav === current;
      a.classList.toggle("active", on);
      on ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
    });
    $("nav").classList.toggle("scrolled", scrollY > 20);
    // your name appears in the header once the big one has scrolled away
    const big = document.querySelector(".hero h1");
    $("nav").classList.toggle("named", pageOpen || !big || big.getBoundingClientRect().bottom < 80);
  }

  /* ---------- clicks (set up once, works after every redraw) ---------- */
  document.addEventListener("click", (e) => {
    const hit = (sel) => e.target.closest(sel);
    let b;
    if (hit(".burger")) menu(true);
    else if (hit(".drawer-close") || hit(".drawer a")) menu(false);
    else if (hit(".dl")) download();
    else if ((b = hit("[data-lang]"))) {
      // in the editor, the editor changes language so that unsaved work stays on screen
      if (preview && parent !== window) parent.postMessage({ type: "lang", lang: b.dataset.lang }, "*");
      else { A.store.set("cv-lang", b.dataset.lang); go({ lang: b.dataset.lang }); }
    }
    else if ((b = hit("[data-focus]"))) {
      const f = b.dataset.focus;
      const next = f ? (A.focusIds.includes(f) ? A.focusIds.filter((x) => x !== f) : [...A.focusIds, f]) : [];
      go(f ? { focus: next.join(",") } : { focus: "", show: "", hide: "", highlight: "" });
    } else if ((b = hit(".copy"))) {
      const url = location.href.split("#")[0];
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => { b.textContent = ui.copied; }, () => prompt(ui.copy, url));
      else prompt(ui.copy, url);
    } else if ((b = hit("[data-filter]"))) {
      document.querySelectorAll("[data-filter]").forEach((x) => x.setAttribute("aria-pressed", x === b));
      const f = b.dataset.filter;
      document.querySelectorAll("#projects .proj").forEach((p) => { p.hidden = !!f && !p.dataset.tags.split(" ").includes(f); });
      document.querySelectorAll("#projects .sub").forEach((h) => { h.hidden = !h.nextElementSibling.querySelector(".proj:not([hidden])"); });
      $("projects").classList.toggle("filtering", !!f);
    } else if ((b = hit("button[data-cat]"))) {
      document.querySelectorAll("button[data-cat]").forEach((x) => x.setAttribute("aria-pressed", x === b));
      filterSkills();
    } else if ((b = hit(".apps-only"))) {
      b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true");
      filterSkills();
    }
  });
  document.addEventListener("input", (e) => { if (e.target.id === "skill-search") filterSkills(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape") menu(false); });
  matchMedia("(min-width: 960px)").addEventListener("change", (e) => { if (e.matches) menu(false); });

  /* ---------- mouse effects (only with a mouse, and only if motion is welcome) ---------- */
  if (matchMedia("(hover: hover) and (pointer: fine)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const set = (el, o) => Object.entries(o).forEach(([k, v]) => el.style.setProperty(k, v));
    document.addEventListener("pointermove", (e) => {
      // light that follows the pointer + icons drifting around the photo
      const hero = e.target.closest(".hero");
      if (hero) {
        const r = hero.getBoundingClientRect();
        set(hero, { "--mx": `${e.clientX - r.left}px`, "--my": `${e.clientY - r.top}px`,
          "--px": ((e.clientX - r.left) / r.width - 0.5).toFixed(3), "--py": ((e.clientY - r.top) / r.height - 0.5).toFixed(3) });
      }
      // header icons grow as the pointer gets close
      const inBar = e.target.closest(".dock");
      document.querySelectorAll(".dock .links a").forEach((a) => {
        const r = a.getBoundingClientRect();
        set(a, { "--near": inBar ? Math.max(0, 1 - Math.abs(e.clientX - (r.left + r.width / 2)) / 110).toFixed(3) : 0 });
      });
      // project cards lean toward the pointer
      const c = e.target.closest(".proj");
      if (c) {
        const r = c.getBoundingClientRect();
        set(c, { "--rx": ((0.5 - (e.clientY - r.top) / r.height) * 4).toFixed(2) + "deg", "--ry": (((e.clientX - r.left) / r.width - 0.5) * 4).toFixed(2) + "deg" });
      }
    });
    document.addEventListener("pointerout", (e) => {
      const c = e.target.closest(".proj");
      if (c && !c.contains(e.relatedTarget)) set(c, { "--rx": "0deg", "--ry": "0deg" });
    });
  }

  /* ---------- draw everything ---------- */
  function zoomCV() {
    document.documentElement.style.setProperty("--zoom", Math.min(1.5, (document.documentElement.clientWidth - 24) / 794).toFixed(3));
  }
  function render(keep) {
    const y = scrollY;
    S = A.S; P = A.profile;
    A.theme();
    home(); header(); fitDock(); findPdf(); route(keep);
    A.renderCV();
    if (keep === true) jump(y);
  }
  A.render = render;
  addEventListener("resize", fitDock);
  if (window.ResizeObserver) new ResizeObserver(() => { clearTimeout(window.__fd); window.__fd = setTimeout(fitDock, 60); }).observe(document.documentElement);
  document.fonts?.ready.then(fitDock);
  if (A.params.get("view") === "cv") { document.body.classList.add("cv-view"); zoomCV(); addEventListener("resize", zoomCV); }
  addEventListener("hashchange", () => { route(); if (preview && parent !== window) parent.postMessage({ type: "hash", hash: location.hash }, "*"); });
  addEventListener("scroll", spy, { passive: true });
  history.scrollRestoration = "manual";
  // the print window suggests a file name from the page title
  let title = "";
  addEventListener("beforeprint", () => { title = document.title; document.title = `${t(P.name)} - CV ${A.lang.toUpperCase()}`; });
  addEventListener("afterprint", () => { document.title = title; });
  render();
  if (A.warnings.length && location.protocol === "file:") {
    const w = document.createElement("pre");
    w.className = "error-box";
    w.textContent = A.warnings.join("\n");
    document.body.prepend(w);
  }
  // images change the page height, so jump to the #part again once everything has loaded
  addEventListener("load", () => { if (location.hash && $("page").hidden) reveal(location.hash.slice(1)); });

  /* ---------- live preview inside the editor ---------- */
  if (preview && parent !== window) {
    addEventListener("message", (e) => {
      // only the editor, served from the same place, may send data
      // (pages opened straight from a folder have no comparable address, so only the sender is checked there)
      if (e.source !== parent || (location.protocol !== "file:" && e.origin !== location.origin)) return;
      const m = e.data || {};
      if (m.type === "data") {
        Object.assign(window, m.data);
        A.assets = m.assets || {};
        A.build(); render(true);
      } else if (m.type === "go") {
        if (location.hash === m.hash) route(); else location.hash = m.hash;
      } else if (m.type === "picking") document.body.classList.toggle("picking", m.on);
      else if (m.type === "print") A.cvReady.then(() => print());
      else if (m.type === "reveal") show(m.ref);
    });
    // undo / redo / save keys work while the preview has the keyboard too
    addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && ["z", "y", "s"].includes(k)) {
        e.preventDefault();
        parent.postMessage({ type: "key", key: k, shift: e.shiftKey }, "*");
      }
    });
    document.addEventListener("click", (e) => {
      if (e.target.closest(".back")) return;   // "Back" always goes back, even when click-to-edit is on
      const el = e.target.closest("[data-edit]");
      if (document.body.classList.contains("picking") && el) {
        // while "click to edit" is on, a click opens the form instead of following links
        e.preventDefault(); e.stopPropagation();
        return parent.postMessage({ type: "pick", ref: el.dataset.edit }, "*");
      }
      // outside links would replace the preview, so they open in a new tab
      const a = e.target.closest("a[href^='http']");
      if (a) a.target = "_blank";
    }, true);
    // scrolls to the thing being edited and flashes it; tells the editor if it is not in this view
    let showRun = 0;
    async function show(ref) {
      const mine = ++showRun;
      const cv = document.body.classList.contains("cv-view");
      if (cv) await A.cvReady;
      if (mine !== showRun) return;
      const found = [...document.querySelectorAll(`${cv ? "#cv " : "#main "}[data-edit]${cv ? "" : ", #contact [data-edit]"}`)]
        .filter((el) => el.dataset.edit === ref && el.offsetParent !== null);
      if (found[0]) {
        found[0].querySelector("details")?.setAttribute("open", "");
        if (ref !== "profile") found[0].scrollIntoView({ block: "center", behavior: "smooth" });
        else scrollTo({ top: 0, behavior: "smooth" });
        found.slice(0, 3).forEach((el) => { el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); });
      }
      parent.postMessage({ type: "shown", ref, found: !!found[0] }, "*");
    }
    parent.postMessage({ type: "ready" }, "*");
  }
})();

/* The A4 CV (what the PDF looks like), built from the same data as the website. */
(function () {
  "use strict";
  const A = window.APP;
  const { ui, t, esc, src, rich, list, img, link } = A;
  const icon = (n) => img(n, "c-ico", "", A.tint("cvIcons"));
  let P;

  const fact = (f, edit) => `<li data-edit="profile:${edit}">${icon(f.icon)}<span>${esc(f.label)}: ${f.url ? link(f.url, esc(f.text)) : esc(f.text)}</span></li>`;
  // languages sit in equal columns: up to 7 in one row, then balanced rows (10 languages = 2 rows of 5)
  const langCols = () => { const n = Math.max(1, P.languages.length), max = Math.max(3, Number(A.layout?.cvLangMax) || 7); return Math.ceil(n / Math.ceil(n / max)); };
  // the chart: under the flags in one compact line (default), beside them (the old look) or hidden. Every word of it is yours: the lines are written in the editor.
  const chart = () => {
    const lines = t(P.languageChart) || [], mode = P.chartStyle || "below";
    if (!P.languages.length || mode === "off") return "";
    const main = !lines.length ? "" : mode === "side" ? `<p class="c-chart">${list(lines, (x) => `<span>${esc(x)}</span>`)}</p>`
      : `<p class="c-chart c-chart-below c-fit">${list(lines, (x) => `<span>${esc(x)}</span>`)}</p>`;
    // languages backed by a certificate or test (the tick box "Show this on the CV" of each language)
    const proven = P.languages.map((l) => ({ l, p: A.proofOf(l) })).filter((x) => x.p && x.p.cv);
    return main + (proven.length ? `<p class="c-chart c-chart-below c-proof c-fit">${list(proven, ({ l, p }) => `<span>✓ ${esc(l.name)}: ${esc(p.label)}</span>`)}</p>` : "");
  };
  const header = () => `<header class="c-head${P.links.length ? "" : " c-no-links"}" data-edit="profile">
    <div class="c-photo"><img src="${src(A.S.photo)}" alt="${esc(P.name)}"></div>
    <div class="c-identity">
      <h1>${esc(P.name)}</h1>
      <ul class="c-facts">${list(P.info, (f) => fact(f, "Personal details"))}</ul>
      <ul class="c-facts c-contact">${list(P.contact.map((c) => ({ ...c, ...window.PRIVATE?.contact?.[c.icon] })), (f) => fact(f, "Contact"))}</ul>
    </div>
    <div class="c-extra">
      <div class="c-lang-row">
        <ul class="c-languages" data-edit="profile:Languages" style="--c-lang-cols:${langCols()}">${list(P.languages, (l) => `<li>${img(l.flag, "c-flag")}<span class="c-level">${esc(l.level)}</span><span class="c-lname">${esc(l.name)}</span></li>`)}</ul>
        ${chart()}
      </div>
      ${P.links.length ? `<ul class="c-facts c-links">${list(P.links, (l) => `<li data-edit="profile:Websites">${icon(l.icon)}<span>${esc(l.label)}: ${link(l.url, esc(l.url))}</span></li>`)}</ul>` : ""}
    </div>
  </header>`;


  // after the company: Part-time · Remote · Lisbon  (what shows is chosen in the editor: Experience > Display options)
  const metaLine = (e) => [
    A.cvShows("employment") ? esc(A.employmentText(e)) : "", A.cvShows("mode") ? esc(A.modeText(e)) : "",
    A.cvShows("location") && !e.address && e.location ? esc(e.location) : "",
  ].filter(Boolean).join(" · ");
  // a link to the certificate: pictures live on the website (they open in the pop-out there), plain addresses are linked directly
  const certLinks = (e) => {
    if (!A.cvShows("cert")) return "";
    const site = A.S.siteUrl ? A.S.siteUrl.replace(/\/+$/, "") + "/" : "";
    return A.certs(e).map((c, i) => {
      const url = c.pages.length ? (site ? `${site}#cert/${encodeURIComponent(e.id)}:${i}` : "") : c.url;
      return url ? ` <span class="c-meta">·</span> ${link(url, esc(t(c.label) || ui.certLink) + " ↗", "c-cert")}` : "";
    }).join("");
  };
  const pill = (x) => (x ? `<span class="c-pill">${esc(x)}</span>` : "");
  function entry(e, i, items, badge) {
    if (e.pdf === false && !(A.focused && A.relevant(e))) return "";
    // In a focus view the relevant ones are written out in full, the others shortened.
    const full = A.focused ? A.relevant(e) : e.pdf !== "short";
    const note = i === 0 && items.some((x) => x.grade) && (t(P.gradingNote) || []).length
      ? `<p class="c-note">${list(t(P.gradingNote), (x) => `<span>${esc(x)}</span>`)}</p>` : "";
    const pills = [A.cvShows("level") ? pill(A.levelText(e)) : "", A.cvShows("grade") ? pill(A.gradePill(e)) : ""].join("");
    const meta = metaLine(e);
    const inline = full && e.address && A.addressInline(e);
    const own = full && e.address && !inline;
    const tag = badge && A.kindOf(e) === "internship" ? `<span class="c-pill c-tag">${esc(ui.internship)}</span> ` : "";
    return `<div class="c-entry${full ? "" : " c-short"}" data-edit="experience:${esc(e.id)}">
      <div class="c-side">${note}${full ? `<div class="c-logos">${list(e.logos, (l) =>
        link(e.url, `<img src="${A.iconURL(l.image, l.color || A.tint("cvLogos"))}" alt="" style="width:${Number(l.width) || 7}em">`))}</div>` : ""}</div>
      <div class="c-body">
        <h3>${esc(e.role)} - ${pills ? pills + " " : ""}<span class="c-date">[${esc(A.range(e))}]</span></h3>
        <p class="c-place">${tag}${link(e.url, esc(e.org))}${inline ? ` - <span class="c-address">${esc(e.address)}</span>` : ""}${meta ? ` <span class="c-meta">· ${meta}</span>` : ""}${full ? certLinks(e) : ""}</p>
        ${own ? `<p class="c-address c-address-line">${esc(e.address)}</p>` : ""}
        ${full && e.summary ? `<p class="c-text">${A.bullet(e.summary, "cv")}</p>` : ""}
        ${full ? `<ul class="c-bullets">${list(t(e.bullets) || [], (b) => `<li>${A.bullet(b, "cv")}</li>`)}</ul>` : ""}
      </div>
    </div>`;
  }
  const group = (section) => {
    const items = A.itemsOf(section, "cv");
    return items.map((e, i) => entry(e, i, items, section === "work")).filter(Boolean);
  };

  // every app can be hidden from the CV, grouped under a bracket (Adobe, Office… chosen in the editor) or listed on its own.
  // Groups are never split: they are dealt into equal columns, and there are never more columns than groups.
  function apps() {
    const all = Object.entries(A.skills).filter(([, s]) => s.app && s.pdf !== false);
    if (!all.length) return [];
    const li = ([id, s]) => `<li class="${A.focusSkills.has(id) ? "c-hot" : ""}" data-edit="skills:${esc(id)}">${link(s.url, `${
      s.icon ? img(s.icon, "c-app-ico") : `<b class="c-mono">${esc(s.short || t(s.name).slice(0, 2))}</b>`}<span>${esc(s.name)}${t(s.use) ? ` <em>- (${esc(s.use)})</em>` : ""}</span>`)}</li>`;
    let groups;   // [{ html, weight }]
    if (A.S.cvApps === "area") {
      groups = A.categories.map((c) => ({ c, items: all.filter(([, s]) => s.category === c.id) })).filter((g) => g.items.length)
        .map((g) => ({ weight: g.items.length + 1.5, html: `<div class="c-app-group c-area" data-edit="list:areas"><h4>${esc(g.c.name)}</h4><ul>${list(g.items, li)}</ul></div>` }));
    } else {
      const mine = A.brackets.map((b) => ({ b, items: all.filter(([, s]) => s.group === b.id) })).filter((g) => g.items.length);
      const loose = all.filter(([, s]) => !mine.some((g) => g.b.id === s.group));
      groups = [...mine.map((g) => ({ weight: g.items.length + 0.5, html: `<div class="c-app-group c-bracketed" data-edit="list:brackets"><div class="c-group-icon">${g.b.icon ? img(g.b.icon, "c-app-ico") : `<b class="c-mono">${esc(t(g.b.name).slice(0, 2))}</b>`}</div><ul>${list(g.items, li)}</ul></div>` })),
        ...loose.map((x) => ({ weight: 1, html: `<ul class="c-app-group c-loose">${li(x)}</ul>` }))];
    }
    const n = Math.max(1, Math.min(Number(A.size("cvAppColumns")) || 2, groups.length));
    // best way to cut the list in order into n parts of similar height
    const total = groups.reduce((a, g) => a + g.weight, 0);
    let best = null;
    const tryCuts = (cuts) => {
      const parts = [], edges = [0, ...cuts, groups.length];
      for (let i = 0; i < edges.length - 1; i++) parts.push(groups.slice(edges[i], edges[i + 1]));
      const tall = Math.max(...parts.map((p) => p.reduce((a, g) => a + g.weight, 0)));
      if (!best || tall < best.tall - 1e-9) best = { tall, parts };
    };
    if (n === 1) tryCuts([]);
    else if (n === 2) for (let a = 1; a < groups.length; a++) tryCuts([a]);
    else for (let a = 1; a < groups.length; a++) for (let b = a + 1; b < groups.length; b++) tryCuts([a, b]);
    const parts = best ? best.parts : [groups];
    return [`<div class="c-entry"><div class="c-side"></div><div class="c-body c-apps" style="--c-cols:${parts.length}">${parts.map((p) => `<div class="c-col">${p.map((g) => g.html).join("")}</div>`).join("")}</div></div>`];
  }

  // every skill that is not an application, one line per area
  function skills() {
    const rows = A.categories.map((c) => {
      const items = Object.entries(A.skills).filter(([, s]) => !s.app && s.pdf !== false && s.category === c.id);
      return items.length ? `<p class="c-skill-row" data-edit="categories"><b>${esc(c.name)}:</b> ${items.map(([id, s]) =>
        `<span class="${A.focusSkills.has(id) ? "c-hot" : ""}" data-edit="skills:${esc(id)}">${esc(s.name)}</span>`).join(", ")}</p>` : "";
    }).join("");
    return rows ? [`<div class="c-entry"><div class="c-side"></div><div class="c-body">${rows}</div></div>`] : [];
  }

  function projects() {
    const main = A.focused ? A.rankedProjects.filter(A.relevant).slice(0, 2) : A.projects.filter((p) => p.pdf);
    return main.map((p) => `<div class="c-project${p.image ? "" : " c-no-image"}" data-edit="projects:${esc(p.id)}">
      ${p.image ? link(p.url, `<img src="${src(p.image)}" alt="">`, "c-thumb") : ""}
      <div class="c-body">
        <h3>${link(p.url, esc(p.title))} - <span class="c-detail">${esc(p.kind)}</span> ${p.date ? `<span class="c-date">[${esc(A.fmtDate(p.date))}]</span>` : ""}</h3>
        <p class="c-text">${rich(p.description)}</p>
      </div></div>`);
  }

  // extra sections you add yourself (profile.sections)
  const extra = (x) => (x.hidden || x.pdf === false ? [] : [`<div class="c-entry" data-edit="sections:${esc(x.id)}"><div class="c-side"></div><div class="c-body">
    ${t(x.text) ? `<p class="c-text">${rich(x.text)}</p>` : ""}<ul class="c-bullets">${list(t(x.bullets) || [], (b) => `<li>${rich(b)}</li>`)}</ul></div></div>`]);

  /* ---------- real A4 pages: nothing is cut in half and every page is painted fully ---------- */
  const node = (html) => { const d = document.createElement("template"); d.innerHTML = html.trim(); return d.content.firstElementChild; };
  const PAGE = 841 * 96 / 72;

  function paginate(cv, sections) {
    cv.innerHTML = "";
    let inner;
    const newPage = () => {
      const page = node('<div class="c-pg"><div class="c-pg-in"></div></div>');
      cv.append(page);
      inner = page.firstChild;
    };
    const fits = () => inner.offsetHeight <= PAGE - 6;
    const alone = () => inner.children.length <= 1 && (!inner.firstElementChild || inner.firstElementChild.querySelectorAll(":scope > .c-entry, :scope > .c-project").length <= 1);
    newPage();
    inner.append(node(header()));
    sections.forEach((s) => s.blocks.forEach((html, i) => {
      const add = () => {
        let box = inner.lastElementChild;
        const made = !box || box.dataset.id !== s.id;
        if (made) {
          box = node(`<section class="c-section${i ? " c-cont" : ""}">${i ? "" : `<h2>${esc(s.title)}</h2><div class="c-rule"></div>`}</section>`);
          box.dataset.id = s.id;
          inner.append(box);
        }
        const el = node(html);
        box.append(el);
        return { el, box, made };
      };
      let a = add();
      if (fits()) return;
      if (!(inner.parentElement === cv.firstElementChild ? false : alone())) {
        a.el.remove();
        if (a.made) a.box.remove();
        newPage();
        a = add();
      }
      // a single block taller than a page is scaled down so nothing disappears
      if (!fits()) a.el.style.zoom = Math.max(0.5, (PAGE - 10 - (inner.offsetHeight - a.el.offsetHeight)) / a.el.offsetHeight);
    }));
    inner.append(node('<div class="c-end-rule"></div>'));
    if (!fits()) inner.lastElementChild.remove();
    return cv.children.length;
  }

  let run = 0;
  async function draw() {
    const mine = ++run;
    P = A.profile;
    const cv = document.getElementById("cv");
    // order and visibility are chosen in the editor (Content > Page sections)
    const make = {
      work: () => [{ id: "work", title: ui.work, blocks: group("work") }],
      internships: () => [{ id: "internships", title: ui.internships, blocks: group("internships") }],
      education: () => [{ id: "education", title: ui.education, blocks: group("education") }],
      achievements: () => [{ id: "achievements", title: ui.achievements, blocks: group("achievements") }],
      extra: () => (P.sections || []).map((x) => ({ id: "x-" + x.id, title: t(x.title), blocks: extra(x) })),
      apps: () => [{ id: "apps", title: ui.apps, blocks: apps() }],
      skills: () => [{ id: "skills", title: ui.skillsTitle, blocks: skills() }],
      projects: () => [{ id: "projects", title: ui.projects, blocks: projects() }],
    };
    // empty sections are left out
    const sections = A.sectionsFor("cv").flatMap((x) => make[x.id]()).filter((x) => x.blocks.length);
    // load fonts and pictures first, because they decide where pages break
    const probe = document.createElement("div");
    probe.innerHTML = header() + sections.map((s) => s.blocks.join("")).join("");
    await Promise.all([
      ...["400", "600", "700", "italic 400"].map((w) => document.fonts.load(`${w} 12px "CV Sans"`).catch(() => {})),
      ...[...probe.querySelectorAll("img")].map((i) => i.decode().catch(() => {})),
    ]);
    if (mine !== run) return;
    cv.classList.add("measuring");
    const base = A.size("cvText");
    const at = async (scale) => {
      cv.style.fontSize = base * scale + "pt";
      paginate(cv, sections);
      await Promise.all([...cv.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
      return paginate(cv, sections);
    };
    let best = 1, pages = await at(1);
    for (let s = 0.98; pages > 1 && s >= 1 - A.size("cvFit") / 100 - 0.001; s -= 0.02) {
      const n = await at(s);
      if (n < pages) { pages = n; best = s; break; }
    }
    // a short CV can use the empty space with bigger text
    if (pages === 1 && best === 1) {
      for (let s = 1 + A.size("cvGrow") / 100; s > 1.001; s -= 0.02) if ((await at(s)) === 1) { best = s; break; }
    }
    await at(best);
    fitLines(cv);
    cv.classList.remove("measuring");
  }
  // one-line captions (the chart, the certificates) get a little smaller when the room is tight, instead of wrapping
  function fitLines(root) {
    root.querySelectorAll(".c-fit").forEach((el) => {
      el.style.fontSize = "";
      let fs = parseFloat(getComputedStyle(el).fontSize);
      const need = () => [...el.children].reduce((w, c) => w + c.getBoundingClientRect().width, 0) + (parseFloat(getComputedStyle(el).columnGap) || 0) * (el.children.length - 1);
      while (need() > el.clientWidth + 0.5 && fs > 4.5) { fs -= 0.25; el.style.fontSize = fs + "px"; }
    });
  }
  A.renderCV = () => { A.cvReady = draw(); return A.cvReady; };
})();

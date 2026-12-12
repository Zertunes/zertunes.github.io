/* Shared logic: reads data/*.js, links skills <-> experiences <-> projects. */
window.APP = (function () {
  "use strict";
  let S = window.SETTINGS || { languages: {}, defaultLanguage: "en", colors: {} };   // missing profile: no crash
  const A = { assets: {} };   // assets: files uploaded in the editor but not saved yet
  const params = new URLSearchParams(location.search);
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private window */ } },
  };
  // First visit: the browser's language decides (editor: Translate tab > Languages). A choice made with the buttons is remembered and wins.
  const auto = () => {
    const a = S.autoLanguage || {};
    if (a.enabled === false) return null;
    const wanted = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""]).map((x) => String(x).toLowerCase());
    for (const w of wanted) {
      const hit = Object.entries(S.languages).find(([code, l]) => (l.match && l.match.length ? l.match : [code]).some((m) => w === m.toLowerCase() || w.startsWith(m.toLowerCase() + "-")));
      if (hit) return hit[0];
    }
    return a.fallback && S.languages[a.fallback] ? a.fallback : null;
  };
  const lang = [params.get("lang"), store.get("cv-lang"), auto(), S.defaultLanguage].find((l) => l && S.languages[l]);

  // { en: ..., pt: ..., fr: ... } -> the current language. A plain value is in the main language and shown everywhere.
  const mainLang = () => S.defaultLanguage;
  const filled = (x) => (Array.isArray(x) ? x.length > 0 : x !== undefined && x !== null && x !== "");
  const isText = (v) => v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length > 0 && Object.keys(v).every((k) => /^[a-z]{2,3}$/.test(k));
  const t = (v) => {
    if (!isText(v)) return v ?? "";
    if (filled(v[lang])) return v[lang];
    if (filled(v[mainLang()])) return v[mainLang()];
    return Object.values(v).find(filled) ?? "";
  };
  const esc = (s) => String(t(s)).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const bad = /^\s*(javascript|data|vbscript):/i;
  const safeUrl = (u) => (bad.test(t(u)) ? "#" : esc(u));
  const rich = (s) => esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(((?:[^()]|\([^()]*\))+)\)/g,
      (m, a, u) => (bad.test(u) ? a : `<a href="${u}" target="_blank" rel="noopener">${a}</a>`));
  const list = (a, fn) => (a || []).map(fn).join("");
  // icons are found by name in whichever folder of assets/icons they are
  const iconSrc = (n) => {
    if (n.includes("/")) return n;
    const found = Object.keys(window.ICON_LIBRARY || {}).find((p) => { const file = p.split("/").pop(); return file === n || file.replace(/\.\w+$/, "") === n; });
    return "assets/icons/" + (found || `general/${n.includes(".") ? n : n + ".svg"}`);
  };
  // "files/…" belongs to the current profile's folder
  const real = (path) => (String(path).startsWith("files/") ? `data/${window.PROFILE_ID}/${path}` : path);
  const src = (path) => A.assets[t(path)] || safeUrl(real(t(path)));   // address to use in src="" / href=""
  /* one-colour SVG icons can be shown in any colour: tint is "accent", "text", "line", "muted", "#rrggbb" or "original" */
  const tinted = (path, tint) => {
    const colour = tint && tint !== "original" ? S.colors[tint] || (/^#[0-9a-f]{6}$/i.test(tint) ? tint : null) : null;
    if (!colour) return null;
    let svg = (window.ICON_LIBRARY || {})[path.replace(/^assets\/icons\//, "")];
    const up = A.assets[path];
    if (up && up.startsWith("data:image/svg+xml")) {
      const body = up.slice(up.indexOf(",") + 1);
      const text = /;base64,/.test(up) ? new TextDecoder().decode(Uint8Array.from(atob(body), (c) => c.charCodeAt(0))) : decodeURIComponent(body);
      svg = window.ICONLIB.isMono(text) ? text : "";
    }
    return svg ? window.ICONLIB.recolour(svg, colour) : null;
  };
  const iconURL = (n, tint) => { const path = iconSrc(n); return tinted(path, tint) || src(path); };
  const img = (n, cls = "", alt = "", tint = "") => (n ? `<img class="${cls}" src="${iconURL(n, tint)}" alt="${esc(alt)}">` : "");
  // colours chosen for logos and small icons, on the CV and on the website
  const tints = { cvLogos: "accent", webLogos: "accent", cvIcons: "original", webIcons: "original" };
  const tint = (k) => (S.tint || {})[k] || tints[k];
  const link = (url, inner, cls = "") => {
    if (!url) return `<span class="${cls}">${inner}</span>`;
    const out = /^https?:|\.pdf$/i.test(t(url)) ? ' target="_blank" rel="noopener"' : "";
    return `<a class="${cls}" href="${src(url)}"${out}>${inner}</a>`;
  };

  const strings = {
    en: { home: "Home", experience: "Experience", education: "Education", skills: "Skills", projects: "Projects", contactNav: "Contact",
      download: "Download CV", print: "Save as PDF", menu: "Open menu", close: "Close menu", close2: "Close", back: "Back", present: "Present",
      seeProjects: "See projects", getInTouch: "Get in touch", fromThis: "Projects from this", used: "Tools and skills",
      connected: "Connected to", personal: "Personal project", all: "All", viewOn: "View on Behance", behance: "Behance preview",
      where: "Where I used it", none: "Learned on my own — no listed experience or project yet.", site: "Official website",
      focusLabel: "Show what matters for", everything: "Everything", showing: "Highlighting", copy: "Copy this link", copied: "Link copied",
      relevant: "Relevant", more: "More projects", details: "Show details", other: "More projects", otherSkills: "More tools and skills",
      contactTitle: "Let’s work together", website: "Official website", certificate: "See certificate", certNote: "Preview copy. Private details are covered.", details2: "Open page", search: "Search tools and skills…", appsOnly: "Apps only", noResults: "Nothing matches that search.", work: "Work Experience", apps: "Application Proficiency", skillsTitle: "Skills", moreProjects: "More projects", online: "Portfolio",
      grade: "Grade",
      langsHeading: "Languages and my level in each", langSelf: "Self-assessed level (CEFR scale). Not an official certificate.", langProof: "Confirmed by: {label}",
      langProofOpen: "See proof", selfNote: "Self-assessed levels", certLink: "Certificate", langNative: "Native language",
      internships: "Internships", achievements: "Extra-curricular & achievements", achievementsNav: "Extras", internship: "Internship",
      level: "Level", eqf: "EQF level {n}", gradeOf: "{value}/{max}", gradeShort: "{value} Grade", employment: "Employment type", workMode: "Work mode",
      "emp_full-time": "Full-time", "emp_part-time": "Part-time", "emp_self-employed": "Self-employed", emp_freelance: "Freelance", emp_contract: "Contract",
      emp_internship: "Internship", emp_apprenticeship: "Apprenticeship", emp_seasonal: "Seasonal", emp_volunteer: "Volunteer",
      mode_onsite: "On-site", mode_remote: "Remote", mode_hybrid: "Hybrid", skillsAll: "All tools and skills",
      notFound: "That page doesn’t exist.", languagesTitle: "Languages" },
    pt: { home: "Início", experience: "Experiência", education: "Educação", skills: "Competências", projects: "Projetos", contactNav: "Contacto",
      download: "Descarregar CV", print: "Guardar em PDF", menu: "Abrir menu", close: "Fechar menu", close2: "Fechar", back: "Voltar", present: "Presente",
      seeProjects: "Ver projetos", getInTouch: "Falar comigo", fromThis: "Projetos daqui", used: "Ferramentas e competências",
      connected: "Ligado a", personal: "Projeto pessoal", all: "Todos", viewOn: "Ver no Behance", behance: "Pré-visualização do Behance",
      where: "Onde usei", none: "Aprendido por conta própria — ainda sem experiência ou projeto listado.", site: "Site oficial",
      focusLabel: "Mostrar o que importa para", everything: "Tudo", showing: "Em destaque", copy: "Copiar este link", copied: "Link copiado",
      relevant: "Relevante", more: "Mais projetos", details: "Ver detalhes", other: "Mais projetos", otherSkills: "Mais ferramentas e competências",
      contactTitle: "Vamos trabalhar juntos", website: "Site oficial", certificate: "Ver certificado", certNote: "Cópia de pré-visualização. Os dados privados estão ocultados.", details2: "Abrir página", search: "Procurar ferramentas e competências…", appsOnly: "Só aplicações", noResults: "Nada corresponde à pesquisa.", work: "Experiência Profissional", apps: "Aptidão nas Aplicações", skillsTitle: "Competências", moreProjects: "Mais projetos", online: "Portefólio",
      grade: "Nota",
      langsHeading: "Idiomas e o meu nível em cada um", langSelf: "Nível autoavaliado (escala QECR). Não é um certificado oficial.", langProof: "Confirmado por: {label}",
      langProofOpen: "Ver comprovativo", selfNote: "Níveis autoavaliados", certLink: "Certificado", langNative: "Língua materna",
      internships: "Estágios", achievements: "Extracurriculares e conquistas", achievementsNav: "Extras", internship: "Estágio",
      level: "Nível", eqf: "QNQ nível {n}", gradeOf: "{value}/{max}", gradeShort: "{value} Nota", employment: "Tipo de emprego", workMode: "Modo de trabalho",
      "emp_full-time": "Tempo inteiro", "emp_part-time": "Part-time", "emp_self-employed": "Trabalhador independente", emp_freelance: "Freelance", emp_contract: "Contrato",
      emp_internship: "Estágio", emp_apprenticeship: "Aprendizagem", emp_seasonal: "Sazonal", emp_volunteer: "Voluntariado",
      mode_onsite: "Presencial", mode_remote: "Remoto", mode_hybrid: "Híbrido", skillsAll: "Todas as ferramentas e competências",
      notFound: "Essa página não existe.", languagesTitle: "Línguas" },
  };
  // the texts of the interface: built-in English, then the built-in text of this language, then what you wrote in the Translate tab
  const ui = {};
  const refreshUI = () => {
    Object.keys(ui).forEach((k) => delete ui[k]);
    const mine = (S && S.strings) || {};
    Object.assign(ui, strings.en, strings[lang] || {}, mine[lang] || {});
  };
  refreshUI();

  /* ---------- sizes you can change (editor: Layout tab) ---------- */
  const layout = [
    // key, CSS variable, unit, default, min, max, step, label
    ["web", "webWidth", "--w-width", "px", 1160, 800, 1600, 20, "Page width"],
    ["web", "webText", "--w-text", "px", 17, 14, 22, 0.5, "Text size"],
    ["web", "webName", "--w-name", "px", 83, 40, 130, 1, "Name size"],
    ["web", "webPhoto", "--w-photo", "px", 400, 220, 560, 10, "Photo area size"],
    ["web", "webHeroTop", "--w-hero-top", "px", 130, 80, 240, 5, "Header top space"],
    ["web", "webHeroBottom", "--w-hero-bottom", "px", 120, 60, 240, 5, "Header bottom space"],
    ["web", "webSection", "--w-section", "px", 88, 24, 180, 4, "Space between sections"],
    ["web", "webCards", "--w-cards", "px", 22, 6, 60, 2, "Space between cards"],
    ["web", "webRadius", "--w-radius", "px", 22, 0, 40, 1, "Corner roundness"],
    ["web", "webLogos", "--w-logos", "px", 260, 140, 420, 10, "Logo column width"],
    ["web", "webFlag", "--w-flag", "px", 46, 24, 90, 2, "Flag size"],
    ["web", "webFlagGap", "--w-flag-gap", "px", 44, 8, 110, 2, "Space between languages"],
    ["cv", "cvText", "--c-text", "pt", 9, 7, 11, 0.1, "Text size"],
    ["photo", "photoZoom", "--photo-zoom", "", 1, 1, 3, 0.02, "Zoom"],
    ["photo", "photoX", "--photo-x", "%", 50, 0, 100, 1, "Move left / right"],
    ["photo", "photoY", "--photo-y", "%", 50, 0, 100, 1, "Move up / down"],
    ["cv", "cvColumn", "--c-column", "", 16.92, 12, 22, 0.1, "Left column width"],
    ["cv", "cvPhoto", "--c-photo", "", 11.1, 6, 15, 0.1, "Photo size"],
    ["cv", "cvPhotoX", "--c-photo-x", "", 2.35, 0, 8, 0.1, "Photo: from the left"],
    ["cv", "cvPhotoY", "--c-photo-y", "", 1.55, 0, 6, 0.05, "Photo: from the top"],
    ["cv", "cvHeadHeight", "--c-head", "", 13.46, 9, 22, 0.1, "Header minimum height"],
    ["cv", "cvIdentity", "--c-identity", "", 13.6, 9, 24, 0.1, "Name column width"],
    ["cv", "cvFlag", "--c-flag", "", 2.65, 1.4, 4.5, 0.05, "Flag size"],
    ["cv", "cvFlagGap", "--c-flag-gap", "", 0, 0, 4, 0.1, "Extra space between languages"],
    ["cv", "cvLinksX", "--c-links-x", "", 0, -10, 10, 0.2, "Links: move sideways"],
    ["cv", "cvSection", "--c-section", "", 0.55, 0, 3, 0.05, "Space between sections"],
    ["cv", "cvEntry", "--c-entry", "", 0.75, 0, 3, 0.05, "Space between entries"],
    ["cv", "cvLogoShift", "--c-logo-shift", "", 3.8, 0, 8, 0.1, "Logos: move right"],
    ["cv", "cvProject", "--c-project", "", 21, 8, 30, 0.5, "Project picture width"],
    ["cv", "cvFit", "", "%", 8, 0, 20, 1, "Shrink up to … to save a page"],
    ["cv", "cvGrow", "", "%", 0, 0, 30, 1, "Grow up to … to fill one page"],
    ["cv", "cvAppColumns", "--c-app-cols", "", 2, 1, 3, 1, "Columns of applications"],
  ].map(([group, key, css, unit, def, min, max, step, label]) => ({ group, key, css, unit, def, min, max, step, label }));
  const size = (key) => { const l = layout.find((x) => x.key === key); const v = Number((S.layout || {})[key]); return (S.layout || {})[key] != null && !Number.isNaN(v) ? v : l.def; };
  const theme = () => {
    const root = document.documentElement.style;
    Object.entries(S.colors).forEach(([k, v]) => root.setProperty("--" + k, v));
    layout.filter((l) => l.css).forEach((l) => root.setProperty(l.css, size(l.key) + l.unit));
  };

  /* ---------- page sections: one list decides the order, and what shows on the website and on the CV ---------- */
  // id, shown on the website, shown on the CV
  const SECTION_IDS = ["work", "internships", "education", "achievements", "apps", "skills", "projects", "extra"];
  const sectionPlan = () => {
    const saved = (S.sections || (S.cvSections || []).map((x) => ({ id: x.id, cv: x.hidden ? false : undefined }))).filter((x) => SECTION_IDS.includes(x.id));
    const out = [];
    saved.forEach((x) => { if (!out.some((y) => y.id === x.id)) out.push({ ...x }); });
    // sections added by a newer version go right after the one that comes before them by default
    SECTION_IDS.forEach((id, i) => {
      if (out.some((x) => x.id === id)) return;
      let at = 0;
      for (let k = i - 1; k >= 0; k--) { const p = out.findIndex((x) => x.id === SECTION_IDS[k]); if (p >= 0) { at = p + 1; break; } }
      out.splice(at, 0, { id });
    });
    return out;
  };
  // the sections of one view ("web" or "cv") that are switched on, in order
  const sectionsFor = (view) => sectionPlan().filter((x) => x[view] !== false && !(view === "web" && x.id === "apps"));
  const cvSections = () => sectionPlan().map((x) => ({ id: x.id, hidden: x.cv === false }));

  /* ---------- kinds of experience, employment types, remote / on-site ---------- */
  const KINDS = ["work", "internship", "education", "extra"];
  const EMPLOYMENT = ["full-time", "part-time", "self-employed", "freelance", "contract", "internship", "apprenticeship", "seasonal", "volunteer"];
  const MODES = ["onsite", "remote", "hybrid"];
  // a native language needs no certificate: it is simply yours
  const isNative = (l) => { const v = l && l.level; return (v && typeof v === "object" ? Object.values(v) : [v]).some((x) => /^(native|nativo|nativa|mother tongue|l[ií]ngua materna)$/i.test(String(x || "").trim())); };
  // a language whose level is backed by a certificate or test (never a native one)
  const proofOf = (l) => (l && l.rating === "certified" && !isNative(l) && (t(l.proofLabel) || l.proofUrl) ? { label: l.proofLabel, url: l.proofUrl, cv: l.proofCv !== false } : null);
  const kindOf = (e) => (KINDS.includes(e.type) ? e.type : "work");
  // "badge" = internships stay in the work list with a small label, "section" = their own section
  const display = (view) => ({ internships: "badge", achievements: "section", ...((S.display || {})[view] || {}) });
  const cvShows = (k) => ((S.display || {}).cvShow || {})[k] !== false;
  const itemsOf = (section, view) => {
    const all = A.experience || [];
    const split = display(view).internships === "section";
    if (section === "work") return all.filter((e) => kindOf(e) === "work" || (kindOf(e) === "internship" && !split));
    if (section === "internships") return split ? all.filter((e) => kindOf(e) === "internship") : [];
    if (section === "education") return all.filter((e) => kindOf(e) === "education");
    if (section === "achievements") return all.filter((e) => kindOf(e) === "extra");
    return [];
  };
  const fill = (text, o) => String(text).replace(/\{(\w+)\}/g, (m, k) => (o[k] ?? m));
  // "EQF level 4" / "QNQ nível 4", or your own words
  const levelText = (e) => {
    const l = e.level;
    if (!l) return "";
    const m = typeof l === "string" && l.match(/^eqf(\d)$/);
    return m ? fill(ui.eqf, { n: m[1] }) : String(t(l));
  };
  const gradeText = (e) => (e.grade ? `${ui.grade}: ${e.gradeMax ? fill(ui.gradeOf, { value: e.grade, max: e.gradeMax }) : e.grade}` : "");
  // short form for the pill on the CV: "20/20 Grade"
  const gradePill = (e) => (e.grade ? fill(ui.gradeShort, { value: e.gradeMax ? fill(ui.gradeOf, { value: e.grade, max: e.gradeMax }) : e.grade }) : "");
  // **bold** in bullet points can be switched off per view (editor: Experience > Display options)
  const bullet = (text, view) => rich(display(view).bold === false ? String(text).replace(/\*\*(.+?)\*\*/g, "$1") : text);
  // where the address goes on the CV: own line, same line as the company, or automatic (short ones stay on the line)
  const addressInline = (e) => { const m = e.addressLine || display("cv").address || "auto"; return m === "inline" || (m === "auto" && String(t(e.address)).length <= 28); };
  const employmentText = (e) => (e.employment && kindOf(e) !== "internship" ? ui["emp_" + e.employment] || "" : "");
  const modeText = (e) => (e.workMode ? ui["mode_" + e.workMode] || "" : "");

  // diplomas and certificates of a job or school: pictures shown in a pop-out, or a link
  const certs = (e) => [...(e.certificates || []), ...(e.certificate ? [e.certificate] : [])]
    .map((c) => ({ label: c.label, url: c.url, pages: (c.pages || []).filter(Boolean) })).filter((c) => c.url || c.pages.length);

  const csv = (k) => (params.get(k) || "").split(",").map((s) => s.trim()).filter(Boolean);

  /* ---------- dates ---------- */
  const fmtDate = (d, short) => {
    if (!d) return "";
    const [y, m, day] = d.split("-");
    if (!m) return y;
    if (short) return new Intl.DateTimeFormat({ pt: "pt-PT", en: "en-GB" }[lang] || lang, { month: "short", year: "numeric", timeZone: "UTC" })
      .format(Date.UTC(+y, +m - 1, 1));
    return day ? `${day}/${m}/${y}` : `${m}/${y}`;
  };
  const range = (e, short) => (e.start && e.start === e.end ? fmtDate(e.start, short) : `${fmtDate(e.start, short)}${e.start ? " – " : ""}${e.end ? fmtDate(e.end, short) : ui.present}`);

  /* ---------- data and the links between it (re-run whenever the data changes) ---------- */
  function build() {
    S = window.SETTINGS;
    refreshUI();
    // ?hide=a,b removes items from this link;  ?show=a,b highlights them
    const hidden = new Set(csv("hide"));
    // project categories
    const tags = (S.projectTags || []).filter((x) => !hidden.has(x.id));
    const profile = { ...window.PROFILE, sections: (window.PROFILE.sections || []).filter((x) => !x.hidden && !hidden.has(x.id)) };
    const skills = Object.fromEntries(Object.entries(window.SKILLS.items).filter(([id, s]) => !s.hidden && !hidden.has(id)));
    const usable = (x) => !x.hidden && !hidden.has(x.id);
    const warnings = [];
    const ids = new Set();
    const rawExp = window.EXPERIENCE.filter(usable), rawProj = window.PROJECTS.filter(usable);
    const allExpIds = new Set(window.EXPERIENCE.map((e) => e.id));
    const clean = (x) => {
      if (ids.has(x.id)) warnings.push(`The id "${x.id}" is used twice.`);
      ids.add(x.id);
      (x.skills || []).forEach((s) => { if (!window.SKILLS.items[s]) warnings.push(`"${x.id}" uses the skill "${s}", which is not in skills.js.`); });
      (x.from || []).forEach((f) => { if (!allExpIds.has(f)) warnings.push(`"${x.id}" comes from "${f}", which is not in experience.js.`); });
      return { ...x, skills: (x.skills || []).filter((s) => skills[s]) };
    };
    const experience = rawExp.map(clean).sort((a, b) => String(b.start).localeCompare(String(a.start)));
    const projects = rawProj.map(clean).map((p) => ({ ...p, tags: (p.tags || []).filter((id) => tags.some((x) => x.id === id)) }));
    const expById = Object.fromEntries(experience.map((e) => [e.id, e]));

    const projectsFrom = (id) => projects.filter((p) => (p.from || []).includes(id));
    // an experience also "has" the skills of the projects that came out of it
    const skillsOf = (e) => [...new Set([...e.skills, ...projectsFrom(e.id).flatMap((p) => p.skills)])];
    const usage = (id) => ({
      experience: experience.filter((e) => skillsOf(e).includes(id)),
      projects: projects.filter((p) => p.skills.includes(id)),
    });

    const focusIds = csv("focus").filter((f) => S.focuses[f]);
    const show = [...csv("show"), ...csv("highlight")];
    const pickedTags = show.filter((id) => tags.some((x) => x.id === id));
    const picked = show.filter((id) => ids.has(id));
    const pickedSkills = show.filter((id) => skills[id]);
    const focusSkills = new Set([...focusIds.flatMap((f) => S.focuses[f].skills), ...pickedSkills]);
    const focused = focusIds.length > 0 || picked.length > 0 || pickedSkills.length > 0 || pickedTags.length > 0;
    // how well an item matches; 0 = not highlighted
    const score = (x) => (picked.includes(x.id) ? 100 : 0) + (x.tags || []).filter((id) => pickedTags.includes(id)).length * 50 + x.skills.filter((s) => focusSkills.has(s)).length;
    const relevant = (x) => !focused || score(x) > 0;
    const rankedProjects = focused ? [...projects].sort((a, b) => score(b) - score(a)) : projects;
    const custom = hidden.size > 0 || show.length > 0 || focusIds.length > 1;

    // brackets: the named icon groups of the CV's application list (apps only)
    const brackets = window.SKILLS.brackets || [{ id: "adobe", name: "Adobe", icon: "adobe" }, { id: "office", name: "Office", icon: "office" }];
    Object.assign(A, { brackets, S, profile, skills, categories: window.SKILLS.categories, experience, projects, rankedProjects, expById,
      projectsFrom, skillsOf, usage, tags, pickedTags, focusIds, focusSkills, picked, pickedSkills, focused, custom, score, relevant, warnings });
  }

  Object.assign(A, { params, store, lang, ui, t, esc, safeUrl, src, real, rich, list, iconSrc, iconURL, tinted, tint, tints, img, link, layout, size, theme, fmtDate, range, build, cvSections, certs,
    isNative, proofOf, SECTION_IDS, sectionPlan, sectionsFor, KINDS, EMPLOYMENT, MODES, kindOf, display, cvShows, itemsOf, levelText, gradeText, gradePill, bullet, addressInline, employmentText, modeText,
    refreshUI, isText, mainLang, filled, builtinStrings: strings });
  if (S && window.PROFILE) build();
  // the browser tab shows the profile photo
  const tabIcon = document.querySelector('link[rel="icon"]');
  if (tabIcon && S.photo) tabIcon.href = src(S.photo);
  return A;
})();

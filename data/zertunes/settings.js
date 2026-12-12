/*  SETTINGS — colours, sizes, photo, languages and focus views.
    Edit visually: open the site with ?dev at the end of the address. Editing this file by hand works too. */
window.SETTINGS = {
  colors: {
    side: "#c7eaff",
    paper: "#ffffff",
    accent: "#0c56a5",
    text: "#1b2430",
    muted: "#667085",
    line: "#111111",
  },
  photo: "files/images/zertunes.jpg",
  defaultLanguage: "en",
  siteUrl: "https://zertunes.github.io",
  layout: { cvAppColumns: 3, photoY: 14 },
  languages: {
    en: { name: "English", button: "EN", pdf: "pdf/Sergio-Antunes-CV-EN" },
    pt: { name: "Português", button: "PT", match: ["pt"], pdf: "pdf/Sergio-Antunes-CV-PT" },
  },
  floatingIcons: ["premiere", "blender", "godot", "illustrator", "audition", "aftereffects"],
  focuses: {
    web: {
      name: { en: "Web", pt: "Web" },
      headline: { en: "Web: WordPress, Django, HTML & CSS", pt: "Web: WordPress, Django, HTML e CSS" },
      skills: ["wordpress", "django", "python", "html", "css", "javascript", "php", "seo", "vscode"],
    },
    video: {
      name: { en: "Video", pt: "Vídeo" },
      headline: {
        en: "Video: recording, editing and studio work",
        pt: "Vídeo: gravação, edição e estúdio",
      },
      skills: ["premiere", "aftereffects", "davinci", "videoediting", "videorec", "studio", "lighting"],
    },
    design: {
      name: { en: "Design", pt: "Design" },
      headline: { en: "Design: vector, image and branding work", pt: "Design: vetorial, imagem e marcas" },
      skills: ["illustrator", "photoshop", "indesign", "inkscape", "logo", "drawing", "paintnet"],
    },
    animation: {
      name: { en: "3D & Animation", pt: "3D e Animação" },
      headline: { en: "3D and 2D animation", pt: "Animação 3D e 2D" },
      skills: ["blender", "animate", "krita", "animation"],
    },
    audio: {
      name: { en: "Audio", pt: "Áudio" },
      headline: { en: "Audio: recording, editing and music", pt: "Áudio: gravação, edição e música" },
      skills: [
        "audition",
        "audacity",
        "ableton",
        "audiorec",
        "audioediting",
        "audiodesign",
        "podcasting",
        "theory",
        "singing",
        "piano",
      ],
    },
    games: {
      name: { en: "Game Dev", pt: "Jogos" },
      headline: { en: "Game development with Godot", pt: "Desenvolvimento de jogos com Godot" },
      skills: ["godot", "unity", "clickteam"],
    },
  },
  projectTags: [
    { id: "tag-personal", name: { en: "Personal", pt: "Pessoal" } },
    { id: "tag-school", name: { en: "School", pt: "Escola" } },
    { id: "tag-internship", name: { en: "Internship", pt: "Estágio" } },
    { id: "tag-professional", name: { en: "Professional", pt: "Profissional" } },
    { id: "tag-multimedia", name: { en: "Multimedia", pt: "Multimédia" } },
    { id: "tag-games", name: { en: "Games", pt: "Jogos" } },
    { id: "tag-video", name: { en: "Video", pt: "Vídeo" } },
    { id: "tag-photo", name: { en: "Photography", pt: "Fotografia" } },
    { id: "tag-animation", name: { en: "Animation", pt: "Animação" } },
    { id: "tag-design", name: "Design" },
  ],
  autoLanguage: { enabled: true, fallback: "en" },
  display: { web: { internships: "section" }, cv: { internships: "section" } },
};

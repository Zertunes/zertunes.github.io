# My CV website

One set of files makes the website and the A4 PDF CV, in English and Portuguese.
You edit it all in a visual editor. No code needed.

## Edit it

1. Unzip this folder somewhere permanent.
2. Double-click `edit.html` (or add `?dev` to the address of `index.html`).
3. Pick what to change on the left, or click it in the preview. The preview follows what you edit.
4. Press **Save to folder** (Ctrl+S) and, the first time, pick this folder.

Saving straight into the folder works in **Chrome and Edge** on a computer. In other browsers use
**Download .zip** and extract it over the folder.

| Tab | What it does |
|---|---|
| Content | About me, work and education, projects, apps and skills, extra sections. |
| Design | Colours, logo and icon colours, CV section order, app grouping, sizes, photo position. |
| Share | Links and PDFs that highlight or hide things, ready-made focus views, your site address. |
| Translate | Every text that has no Portuguese yet. |

- **One screen at a time:** the path at the top takes you back. *Previous* and *Next* step through items.
- **Several at once:** in any list, tick boxes (Shift+click ticks a range), then move, drag by ⠿,
  duplicate, delete or use **Change…**. Search and the filter buttons narrow the list.
- Marks such as *CV only* or *Website only* switch the preview to where you can see the change.
- **Undo / redo:** Ctrl+Z and Ctrl+Shift+Z (or Ctrl+Y). On a Mac use Cmd.
- Unsaved work is kept as a draft in that browser and comes back next time.
- English is the main text. Leave Portuguese empty and the English is shown.
- In text boxes, `**bold**` and `[words](https://address)` work.

## Experience: kinds, employment type, remote, grade and level
Open **Content > Experience**. Every entry has a **kind**: 💼 Work, 🌱 Internship, 🎓 Education or ⭐ Extra-curricular (clubs, programs, awards).
- **Internships**: under *Display options* choose, separately for the website and the CV, to show them inside Work with an "Internship" label or in their own section.
- **Employment type** (like LinkedIn): Full-time, Part-time, Self-employed, Freelance, Contract, Internship, Apprenticeship, Seasonal, Volunteer. The editor explains each one under "What do these mean?".
- **Remote / on-site / hybrid** is its own field. The place (city) stays in "Place".
- **Grade** is a number (and "out of"). **Level** is an EQF level 1-8 (QNQ in Portugal) or your own words.
- The words ("Grade", "Nota", "Part-time", "Remote"...) are in **Translate > Interface texts**, not in Design.

## Page sections
**Content > Page sections** decides which sections appear on the website and on the CV, and their order. Empty sections disappear by themselves.

## Apps, skill areas and brackets
- **Skill areas** are categories for apps *and* skills (Video, Web...).
- **Brackets** are for apps only: the Adobe / Office style icon groups in the CV's Application Proficiency list. Add, rename and choose their icon in *Apps and skills > Edit brackets*.
- "Group applications by" and "Columns of applications" are in *Apps and skills > Display options*.

## Languages
**Translate > Languages**: add as many languages as you like, choose the main one, and decide what first-time visitors see. A first-time visitor whose browser is Portuguese (Portugal, Brazil, Angola...) gets Portuguese, everybody else the language you pick; after they press a language button their choice is remembered.
Every text box has a small translation button: black = only the main language, light blue = some languages, blue = all. Click it to open the other languages under the box.

## Common jobs

- **New job or course:** Work and education → + Add.
- **New project:** Projects → + Add. Choose its **Categories** (or type a new one), pick "Made during",
  and add blocks under *Page content* to build its page.
- **Rename, add or reorder project categories:** Projects → Edit categories.
- **New app:** Apps and skills → + Add, choose its icon, mark it as an application.
  Apps go under *Application Proficiency* on the CV; everything else goes under *Skills*.
- **CV too long or too empty:** Design → sizes (shrink to save a page, or grow to fill one),
  reorder or hide sections, or set older entries to *Title and dates only*.

## Icons and logos

They live in `assets/icons/`, in `apps`, `flags`, `logos` and `general`.
The icon button in any form shows them by folder, with search and **Upload new…**.

Added a file to a folder by hand? Press **Refresh from folder** in that window (or run
`node tools/icons.js`), then save. One-colour `.svg` icons can be recoloured: all together in
**Design**, or one logo at a time under *Logos → Colour*. Multi-colour pictures stay as they are.

## Diplomas and certificates

Work and education → open the job or school → *Website, diplomas and certificates*.
**Add pictures** (one per page). Visitors get a pop-out preview.

**Everything there is public.** Before adding a picture, cover ID numbers, birth date, document codes,
QR codes, registry numbers and signatures. Cover them in the picture itself: a black box drawn
inside a PDF can leave the hidden content in the file. The pop-out discourages saving, but anyone
who can see a picture can copy it.

## Hiding private details on diplomas (safe preview)
Double-click `tools/safe-preview.html` (it opens in your browser, nothing is uploaded). Drop a PDF, drag black boxes over private details or type a word to hide everywhere, then save the pictures. Put them in `data/<profile>/files/certificates/` and add them in the editor. `tools/safe-preview.py` does the same from the command line.

## Private details (phone number)

Everything the website uses is public, so the phone number is not in it: visitors see **On request**,
which opens an email to you.

Your real number is in `data/<name>/private.js`. It appears **only on the CV, only on your computer**
(open `index.html` from your folder, then **Download CV** and *Save as PDF*; or run `node tools/make-pdf.js`).
Git ignores that file, and the CV that GitHub builds says *On request*. To change the number, edit that
file in any text editor. Never type it into the editor's contact fields. Keep your own backup of it.

## Several people

Each person has a folder in `data/` with their own text, photo, colours and layout.
Use the list at the top of the editor to switch, or **Manage profiles…** to create one.

- The **published** profile is named in `data/main.js` (now `zertunes`). Only that one goes online.
- Others stay on your computer. `.gitignore` keeps their folders, and icons uploaded for them
  (`assets/icons/private/`), out of GitHub. Icons already in the four normal folders are published.
- To preview one without the editor: `index.html?profile=tien`. To make its PDF, open that and use
  **Download CV**, then *Save as PDF*, margins *None*, *Background graphics* on.
- Back up those folders yourself: GitHub does not have them.

## Publish it (free)

1. Create a GitHub account. Your username becomes your address.
2. Make a **public** repository called `YOURUSERNAME.github.io`.
3. In it: **Settings → Pages → Source: GitHub Actions**.
4. Use [GitHub Desktop](https://desktop.github.com): clone the repository, copy these files into it
   (including the hidden `.github` folder and `.gitignore`), **Commit**, **Push**.
5. Wait for the green tick under the **Actions** tab.
6. Put your address in **Share → Address of your published site**.

> **Do not drag the files into the GitHub website.** That ignores `.gitignore` and would upload other
> people's folders. Check that GitHub Desktop lists only your own folder under `data/` before committing.

**Updating an older copy of this site:** delete everything in the repository folder first (keep the
hidden `.git` folder), then copy the new files in. Old files such as `data/profile.js` and
`assets/images/` are no longer used.

**From then on:** edit → Save to folder (pick the cloned folder) → Commit → Push.
GitHub rebuilds the PDFs and publishes. It takes a few minutes.

## Share links

| Address ending | Result |
|---|---|
| `?show=poor-jared,webit,videoediting` | Highlights those |
| `?hide=conservatory,premiere` | Leaves those out of the website and CV |
| `?show=tag-games` | Highlights a project category |
| `?focus=video` or `?focus=web,design` | A ready-made focus |
| `?lang=pt` | Starts in Portuguese |

Join them with `&`. The **Share** tab builds these for you.
Hidden things are only hidden from view: the data is still in the public files.

One focus (or none) downloads a ready-made PDF. Custom links open the print window instead:
choose *Save as PDF*, margins *None*, *Background graphics* on.

## Files

| Folder | Contents |
|---|---|
| `data/<name>/` | One person: text (written by the editor), photo, project pictures, certificates in `files/` |
| `assets/` | Icons and fonts |
| `css/`, `js/` | Design and behaviour |
| `edit.html` | The editor. It is also online, but visitors cannot change your site with it. |
| `tools/`, `.github/` | PDF builder and automatic publishing |

To build PDFs on your own computer (optional):

    npm install playwright
    npx playwright install chromium
    node tools/make-pdf.js

## If something breaks
- A red "typo" box means a data file was edited by hand and has a missing comma or quote.
- On GitHub, every old version is in the commit history, so you can always go back.

Fonts: Source Sans 3 and Poppins (SIL Open Font License, see `assets/fonts/`).

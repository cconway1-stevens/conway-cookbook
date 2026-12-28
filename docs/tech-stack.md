# Tech stack and operations

Every tool, library, language and format the cookbook uses, and how to run, check, build and deploy it.

Back to the [docs index](README.md).

---

## Software

### Languages

| Language | Used for |
| --- | --- |
| [Astro](https://docs.astro.build/) component syntax (`.astro`) | Pages, layouts and components: HTML with a TypeScript "front matter" block that runs at build time |
| TypeScript (`.ts`), strict mode | Build-time libraries in `src/lib/` and browser scripts in `src/scripts/` |
| JavaScript modules (`.mjs`) | Code shared by the site and the command-line scripts (`narration.mjs`, `ingredient-links.mjs`, `nutrition-*.mjs`) |
| Python 3 (standard library only) | `scripts/import-recipe.py` |
| CSS | Global styles, themes, animations; scoped `<style>` blocks in `.astro` files |
| YAML | GitHub Actions workflows |
| JSON, Markdown | Content and settings |

### Frameworks and libraries

Versions are those in `package-lock.json` as of December 2026.

| Package | Version | Role |
| --- | --- | --- |
| [`astro`](https://astro.build/) | 7.4 | Static site generator, content collections, routing, bundling (with [Vite](https://vite.dev/) 8 inside) |
| `astro/zod` ([Zod](https://zod.dev/) 4) | bundled | Schemas for recipes, menus and `cookbook.json` |
| [`@astrojs/markdown-remark`](https://docs.astro.build/en/guides/markdown-content/) | 7.3 | Markdown processing, with the custom `rehype-sections` plugin |
| [`sharp`](https://sharp.pixelplumbing.com/) | 0.35 | Resizes and re-encodes images at build time |
| [`accessible-web-widget`](https://github.com/ifrederico/accessible-web-widget) | 1.7.0 (pinned) | Reading-help panel, loaded on demand |
| `@fontsource/*` | 5.3 | Self-hosted fonts: Oleo Script, Zilla Slab, Courier Prime, Libre Caslon Text and Display, Homemade Apple, and for reading help Atkinson Hyperlegible, Lexend, OpenDyslexic |
| [`kokoro-js`](https://www.npmjs.com/package/kokoro-js) (dev) | 1.2 | Open text-to-speech model used to record narration in CI |
| `@astrojs/check`, `typescript` (dev) | 0.9, 5.9 | Type checking with `npm run check` |

The site's own scripts and fonts are served from the site itself. The reading-help widget is bundled too, but its library carries two outside addresses: default font files on `accessibleweb.pages.dev` (the site supplies its own reading fonts instead) and the axe-core checker on `cdn.jsdelivr.net`, which it only fetches when its developer tools are switched on. Video embeds load from YouTube or Vimeo only when a visitor presses play.

### Services and platforms

| Service | Role |
| --- | --- |
| GitHub | Source control, pull request review, web editing and uploads |
| GitHub Actions | Builds, deploys, nutrition, narration, import, menu drafts, Lighthouse |
| GitHub Pages | Hosting at `cconway1-stevens.github.io/conway-cookbook/` |
| [Spoonacular Food API](https://spoonacular.com/food-api) | Nutrition analysis, CI only, key in the `SPOONACULAR_API_KEY` secret |
| [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci) 0.15.1 | Performance and accessibility audit on pull requests (`lighthouserc.cjs`) |
| `ffmpeg` | Encodes narration clips to MP3 in CI |
| Schema.org | Recipe vocabulary for import and for the JSON-LD on each page |
| OvenSource ChefStudio, Institute of Culinary Education | Linked lessons and classes |

### GitHub Actions used

`actions/checkout@v6`, `actions/setup-node@v6` (Node 24, npm cache), `actions/configure-pages@v5`, `actions/cache@v4` (narration clips), `actions/upload-artifact@v4` and `actions/download-artifact@v4` (drafts and reports), `actions/upload-pages-artifact@v4`, `actions/deploy-pages@v4`.

### Browser features

Web Storage, IndexedDB, Web Speech (synthesis and recognition, on-device first), Media Session, Clipboard, `<dialog>`, View Transitions, `prefers-reduced-motion`, responsive images (`srcset`). Each is optional: when a browser lacks one, the related control stays hidden or falls back.

---

## Documentation formats

| Format | Where |
| --- | --- |
| Markdown | `README.md`, everything in `docs/` |
| [arc42](https://arc42.org/overview) template | `docs/architecture.md` |
| [C4 model](https://c4model.com/) diagrams | Context, container and component views in `docs/architecture.md` |
| [Mermaid](https://mermaid.js.org/) | Flowcharts, sequence diagrams and class diagrams, rendered by GitHub |
| Text wireframes | `docs/pages.md` |
| Architecture decision records (short form) | Section 9 of `docs/architecture.md` |
| Code comments | Most files open with a one-line comment saying what they do |

---

## Run it on your computer

You need [Node.js 24](https://nodejs.org/) and npm. Git is needed to clone the repository.

```bash
git clone https://github.com/cconway1-stevens/conway-cookbook.git
cd conway-cookbook
npm ci
npm run dev
```

Open the address Astro prints (usually `http://localhost:4321/`). Pages reload as you edit.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with live reload |
| `npm run build` | Builds the whole site into `dist/` and validates every recipe and menu |
| `npm run preview` | Serves the built `dist/` folder (the `.claude/launch.json` preview uses port 4321) |
| `npm run check` | Type-checks `.astro` and `.ts` files |
| `npm run narrate` | Records missing narration clips into `public/audio/` (needs `ffmpeg` and downloads the voice model) |
| `npm run narrate -- --list` | Prints the narration script without recording |
| `node --experimental-strip-types --test scripts/test-voice.mjs` | Runs the voice controller tests |

Without recorded clips, cook mode uses a voice on your device, so narration is optional for local work.

To build for a sub-path the way GitHub Pages does:

```bash
PAGES_ORIGIN=https://cconway1-stevens.github.io PAGES_BASE=/conway-cookbook npm run build
```

### Check a change before opening a pull request

1. `npm run build` passes. It fails with a plain message for a bad recipe, menu, setting, image path, media file or Academy link.
2. `npm run check` reports no type errors.
3. Open the pages you touched with `npm run preview`, including on a narrow window.
4. If you changed a field, a page, an endpoint or a workflow, update the matching file in `docs/`.

The pull request then runs the Lighthouse audit automatically.

---

## Deploy

```mermaid
flowchart LR
    pr["Pull request"] -->|"ui-audit.yml"| lh["Lighthouse report"]
    pr -->|"merge"| main["main"]
    main -->|"pages.yml"| deploy["Build + deploy to Pages"]
    main -->|"recipes changed:<br/>nutrition.yml"| nut["Save nutrition,<br/>commit to main"]
    nut -->|"gh workflow run pages.yml"| deploy
```

- **Automatic:** every push to `main` deploys. When recipes change, the nutrition workflow then commits any new snapshots and starts one more deploy.
- **By hand:** run "Deploy cookbook to GitHub Pages" or "Save recipe nutrition" from the Actions tab.
- **Your own copy:** fork the repository, set `repo` in `src/data/cookbook.json` to your fork, choose **GitHub Actions** under **Settings → Pages**, and add a `SPOONACULAR_API_KEY` secret if you want nutrition.

### When something goes wrong

| Symptom | Likely cause | What to do |
| --- | --- | --- |
| Build fails naming a recipe file | A field doesn't match the schema | Fix the field named in the message |
| A recipe shows "An estimate … is unavailable" | Ingredients or servings changed since nutrition was saved, or the run hasn't finished | Wait for "Save recipe nutrition", or run it by hand |
| Nutrition run stops with an HTTP error | Spoonacular quota or key | Run it again after the quota resets; finished recipes are kept |
| Cook mode uses a device voice | Narration wasn't recorded for this text | Check the "Record recipe narration" step in the deploy log; it's allowed to fail |
| Import fails | The site blocks the request or has no Recipe data | Add the recipe by hand from `recipe-template.json` |
| A gallery photo doesn't show | HEIC format or a file that can't be opened | Save it again as JPEG |

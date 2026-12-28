# Architecture of the Conway Cookbook

This document follows the [arc42](https://arc42.org/overview) template. Its twelve sections are kept in arc42's order, and the structure diagrams use the levels of the [C4 model](https://c4model.com/): system context, containers, and components. Diagrams are [Mermaid](https://mermaid.js.org/) and render on GitHub.

Related documents: [data flow](data-flow.md), [data model](data-model.md), [API and URL reference](api.md), [pages and wireframes](pages.md), [tech stack and operations](tech-stack.md).

---

## 1. Introduction and goals

The Conway Cookbook is a family recipe box published as a static website on GitHub Pages. It keeps family recipes, their stories, photos and notes in one place, and adds tools for cooking from them: search, cook mode with read-aloud and timers, a menu builder with a shopping list, unit conversion, and nutrition estimates.

### Main features

| Feature | Where it lives |
| --- | --- |
| Recipe box with search and filters by meal, cuisine, tag and time | `src/pages/recipes/index.astro` |
| Recipe pages with ingredient hover, ingredient checklist, gallery, notes, print, nutrition label | `src/pages/recipes/[...id].astro` |
| Cook mode: one step at a time, recorded or on-device voice, voice commands, timers | `src/components/CookMode.astro`, `src/scripts/cook.ts` |
| Menu builder with printable table menu, share link and combined shopping list | `src/pages/menu.astro`, `src/scripts/menu.ts` |
| Published menu library | `src/pages/menus/` |
| Nutrition Facts estimated from ingredients, with automatic checks | `src/lib/nutrition.ts`, `scripts/save-nutrition.mjs` |
| Two themes, reading help, reduced motion | `src/themes/`, `src/scripts/reading-help.ts`, `src/motion.css` |
| Contributor workflows: import a recipe from a URL, publish a menu | `.github/workflows/` |

### Quality goals

| Priority | Goal | What it means here |
| --- | --- | --- |
| 1 | Privacy | No accounts, no analytics, no server. Visitor data stays in the visitor's browser. |
| 2 | Accessibility | Works by keyboard and screen reader, honours reduced motion, offers reading help and read-aloud. |
| 3 | Easy to contribute | A recipe is one JSON or Markdown file. Mistakes stop the build with a plain message. |
| 4 | Low cost and low upkeep | Free hosting on GitHub Pages. No database or backend to maintain. |
| 5 | Works on a phone in the kitchen | Fast static pages, large touch targets, hands-free cook mode. |

### Stakeholders

| Who | What they need from this document |
| --- | --- |
| Family members reading and cooking | A plain explanation of what the site does and where their data goes ([docs/README.md](README.md)) |
| Contributors adding recipes and menus | The file formats and the review workflow ([data model](data-model.md), main [README](../README.md)) |
| Developers changing the code | Structure, data flow, build and deploy |
| Maintainer (Cameron Conway) | The whole picture, risks, and decisions |

---

## 2. Constraints

| Constraint | Consequence |
| --- | --- |
| Hosted on GitHub Pages | Only static files. No server-side code at request time, no database. Every page and endpoint is generated at build time. |
| Served under a sub-path (`/conway-cookbook/`) | All links go through `base` from `src/lib/recipes.ts`, set by the `PAGES_BASE` environment variable. |
| Content is public | The repository and every committed photo are public. Draft branches are public too. |
| Write access controls publishing | Only people with write access can merge recipes, run the import and menu workflows, or upload media. |
| Node.js 24 | Used in all workflows. The build also runs on Node 22. |
| Spoonacular API quota | Nutrition is calculated once per change of ingredients and saved, never fetched by visitors. |
| No paid services or tracking | The voice is recorded with an open model (Kokoro) during deploy; speech recognition stays in the browser. |

---

## 3. Context and scope

### C4 level 1: system context

```mermaid
flowchart TB
    visitor(["Family member or visitor<br/>reads, cooks, plans menus"])
    contributor(["Contributor with write access<br/>adds recipes, photos, menus"])

    subgraph sys ["Conway Cookbook"]
        site["Static website<br/>on GitHub Pages"]
    end

    github["GitHub<br/>repository, Actions, Pages"]
    spoon["Spoonacular API<br/>nutrition analysis"]
    source["Other recipe websites<br/>Schema.org Recipe data"]
    video["YouTube and Vimeo<br/>embedded videos"]
    chef["OvenSource ChefStudio and ICE<br/>linked cooking lessons"]
    pinterest["Pinterest<br/>Save button"]

    visitor -->|"HTTPS, browses"| site
    contributor -->|"edits files, runs workflows,<br/>reviews pull requests"| github
    github -->|"builds and deploys"| site
    github -->|"POST ingredients<br/>(nutrition workflow)"| spoon
    github -->|"GET recipe page<br/>(import workflow)"| source
    visitor -.->|"only when a video is played"| video
    visitor -.->|"links"| chef
    visitor -.->|"share link"| pinterest
```

### Business context

| Neighbour | Input to the cookbook | Output from the cookbook |
| --- | --- | --- |
| Visitor | Clicks, searches, menu choices, notes, photos (kept locally) | HTML pages, JSON, images, audio |
| Contributor | Recipe and menu files, photos, workflow inputs | Draft branches, pull requests, build errors |
| Spoonacular | Nutrient amounts per ingredient | Ingredient lines and servings |
| Recipe websites | Schema.org Recipe JSON-LD | An HTTPS GET with the `ConwayCookbookRecipeImporter/1.0` user agent |
| YouTube and Vimeo | Video players | Only loaded after the visitor presses play |

### Technical context

- Visitors reach the site over HTTPS at `https://cconway1-stevens.github.io/conway-cookbook/`.
- The only network calls the site makes from the browser are for its own files (for example `dish-data/<id>.json` in the menu builder), the AccessibleWeb Widget (bundled with the site; its library can fetch the axe-core checker from `cdn.jsdelivr.net` only in its developer mode), and video embeds the visitor chooses to load.
- Calls to Spoonacular and to other recipe sites happen only inside GitHub Actions.

---

## 4. Solution strategy

| Goal | Approach |
| --- | --- |
| No server, free hosting | [Astro](https://astro.build/) static site generation. Every route, including JSON and image endpoints, is pre-rendered by `getStaticPaths`. |
| Easy content editing | Astro [content collections](https://docs.astro.build/en/guides/content-collections/): one file per recipe or menu, validated by a Zod schema in `src/content.config.ts`. Site-wide settings in one file, `src/data/cookbook.json`, validated in `src/lib/cookbook.ts`. |
| Review before publishing | Contributions arrive as branches and pull requests. Workflows create draft branches and never push to `main`. |
| Privacy | Browser features use `localStorage`, `sessionStorage` and IndexedDB only. No cookies, no analytics. |
| Expensive or slow work done once | Nutrition is fetched in CI and committed as JSON snapshots keyed by a fingerprint. Narration is recorded in CI and cached. Images are resized at build time with `sharp`. |
| Progressive enhancement | Pages work as plain HTML. Buttons that need JavaScript start `hidden` and are revealed by scripts. |
| Accessible by default | Semantic HTML, ARIA tabs and dialogs, reduced-motion support, reading help from the AccessibleWeb Widget, read-aloud. |

---

## 5. Building block view

### C4 level 2: containers

```mermaid
flowchart TB
    subgraph repo ["GitHub repository: cconway1-stevens/conway-cookbook"]
        content[("Content<br/>src/content/recipes/*.json|md<br/>src/content/menus/*.json")]
        config[("Site settings<br/>src/data/cookbook.json")]
        nutri[("Nutrition snapshots<br/>src/data/nutrition/*.json")]
        media[("Media<br/>public/images, src/media/{id}/")]
        code["Astro source<br/>src/pages, components, lib, scripts"]
        tools["Maintenance scripts<br/>scripts/*.mjs, import-recipe.py"]
    end

    subgraph ci ["GitHub Actions"]
        build["Astro build<br/>Node 24"]
        narr["Narration recorder<br/>Kokoro + ffmpeg"]
        nwf["Nutrition saver"]
        imp["Recipe importer"]
        pub["Menu draft publisher"]
        audit["Lighthouse UI audit"]
    end

    pages["GitHub Pages<br/>static files in dist/"]

    subgraph browser ["Visitor's browser"]
        html["Pre-rendered HTML + CSS"]
        js["Client scripts<br/>src/scripts/*.ts"]
        store[("localStorage, sessionStorage,<br/>IndexedDB")]
        speech["Web Speech API<br/>synthesis and recognition"]
    end

    content --> build
    config --> build
    nutri --> build
    media --> build
    code --> build
    narr -->|"public/audio/*.mp3"| build
    build -->|"dist/"| pages
    pages --> html
    html --> js
    js <--> store
    js <--> speech
    nwf -->|"commits snapshots"| nutri
    imp -->|"draft branch"| content
    pub -->|"draft branch"| content
```

| Container | Technology | Responsibility |
| --- | --- | --- |
| Content | JSON and Markdown files | The recipes and published menus |
| Site settings | `src/data/cookbook.json` | Title, cover, courses, meals, menu sections and papers, themes, narration phrases |
| Nutrition snapshots | JSON, one per recipe | Saved Spoonacular results, used at build time only |
| Media | JPEG, WebP, AVIF, SVG, MP4, PDF | Cover photos, gallery files, Cooking Academy clips |
| Astro source | Astro, TypeScript, CSS | Pages, components, build-time libraries, browser scripts |
| Astro build | Astro 7, sharp | Turns content into `dist/`: HTML, JSON, resized images |
| GitHub Pages | Static hosting | Serves `dist/` |
| Client scripts | TypeScript bundled by Vite | Search, cook mode, menu builder, gallery, settings |
| Browser storage | Web Storage, IndexedDB | Everything a visitor saves |

### C4 level 3: components of the Astro source

```mermaid
flowchart LR
    subgraph lib ["Build-time libraries: src/lib"]
        cookbook["cookbook.ts<br/>loads and checks cookbook.json"]
        recipes["recipes.ts<br/>queries, URLs, index entries,<br/>cook data"]
        menus["menus.ts<br/>menus grouped by course"]
        narration["narration.mjs<br/>lines to speak, clip names"]
        links["ingredient-links.mjs<br/>matches ingredients in steps"]
        nutrition["nutrition.ts<br/>label rows, checks"]
        weight["ingredient-weight.ts<br/>grams, allergens"]
        grocery["grocery.ts<br/>combined shopping list"]
        media["media.ts<br/>gallery items, photo keys"]
        academy["academy.ts<br/>technique lessons"]
        menulink["menu-link.ts<br/>share-link encoding"]
    end

    subgraph pages ["Routes: src/pages"]
        P["*.astro pages"]
        E["*.json.ts and *.webp.ts<br/>endpoints"]
    end

    subgraph comps ["Components: src/components"]
        C["SiteHeader, RecipeCard, CookMode,<br/>RecipeExtras, VoicePanel, ..."]
    end

    subgraph scripts ["Browser scripts: src/scripts"]
        S["cook, menu, gallery, voice,<br/>converter, to-cook, ..."]
    end

    config[("content.config.ts<br/>Zod schemas")] --> recipes
    cookbook --> config
    recipes --> P
    recipes --> E
    menus --> P
    nutrition --> P
    media --> C
    media --> E
    academy --> P
    narration --> recipes
    links --> recipes
    weight --> nutrition
    P --> C
    C --> S
    grocery --> S
    menulink --> S
    menulink --> P
    links --> S
```

### Folder map

| Folder or file | Contents |
| --- | --- |
| `src/pages/` | One file per route. `[id]` and `[...id]` are dynamic routes filled by `getStaticPaths`. `.json.ts` and `.webp.ts` files are endpoints. |
| `src/components/` | Reusable Astro components (header, cards, cook mode, gallery, voice panel, timers, converter) |
| `src/layouts/Cookbook.astro` | The shared page shell: fonts, theme bootstrap, header, footer, toast, reading-help button |
| `src/lib/` | Build-time logic, also imported by some browser scripts (`grocery.ts`, `menu-link.ts`, `ingredient-links.mjs`) |
| `src/scripts/` | Browser-only TypeScript, loaded by `<script>` tags in pages and components |
| `src/content/` | Recipes (`recipes/`, with demo recipes in `recipes/samples/`) and menus (`menus/`) |
| `src/data/` | `cookbook.json` site settings and `nutrition/` snapshots |
| `src/media/<recipe-id>/` | Gallery files for each recipe |
| `src/themes/` | One CSS file per theme, named after the theme `id` |
| `src/*.css` | Global styles: `style.css`, `catalog.css`, `hero.css`, `craft.css`, `motion.css` |
| `public/` | Files copied as-is: cover images, Cooking Academy videos, recorded audio (`public/audio/`, not committed) |
| `scripts/` | Command-line tools run by workflows |
| `.github/workflows/` | CI: deploy, nutrition, import, menu publishing, UI audit |

---

## 6. Runtime view

The main scenarios are drawn as sequence diagrams in [data flow](data-flow.md):

- [Building and deploying the site](data-flow.md#1-from-recipe-file-to-web-page)
- [Opening and reading a recipe](data-flow.md#sequence-opening-a-recipe)
- [Cooking in cook mode with voice](data-flow.md#sequence-cook-mode-with-voice)
- [Building a menu and a shopping list](data-flow.md#sequence-building-a-menu-and-shopping-list)
- [Sharing and publishing a menu](data-flow.md#5-publishing-a-menu)
- [Saving nutrition](data-flow.md#2-nutrition)
- [Importing a recipe from a URL](data-flow.md#4-importing-a-recipe-from-a-url)

---

## 7. Deployment view

```mermaid
flowchart LR
    dev["Developer laptop<br/>npm run dev :4321"]
    gh["GitHub repo<br/>main branch"]
    subgraph actions ["GitHub Actions runner: ubuntu-latest"]
        direction TB
        a1["checkout, setup-node 24"]
        a2["restore narration cache"]
        a3["npm ci, npm run narrate<br/>(may fail without stopping)"]
        a4["npm ci --omit=dev<br/>npm run build"]
        a5["upload-pages-artifact"]
        a6["deploy-pages"]
        a1 --> a2 --> a3 --> a4 --> a5 --> a6
    end
    cdn["GitHub Pages CDN<br/>cconway1-stevens.github.io/conway-cookbook/"]
    phone["Visitor's browser"]

    dev -->|"pull request, merge"| gh
    gh -->|"push to main"| actions
    a6 --> cdn
    cdn --> phone
```

| Environment | How it runs |
| --- | --- |
| Local development | `npm run dev` (Astro dev server). `npm run preview` serves a production build on port 4321. |
| Pull requests | `ui-audit.yml` builds the site and runs Lighthouse CI on the home page, a recipe page and the menu builder. |
| Production | `pages.yml` on every push to `main`, or when run by hand. It sets `PAGES_ORIGIN` and `PAGES_BASE` from GitHub Pages. |

---

## 8. Crosscutting concepts

### Content validation

Every recipe and menu file is parsed by the Zod schemas in `src/content.config.ts` during the build. Site settings are checked by `src/lib/cookbook.ts`. A wrong course, a missing image, an unknown recipe in a menu, an unknown Academy lesson or a media file that isn't in the folder stops the build with a message that names the file and the problem.

### URLs and the base path

`base` and `recipeUrl()` in `src/lib/recipes.ts`, and `menuUrl()` in `src/lib/menus.ts`, build every internal link, so the site works both at `/` locally and at `/conway-cookbook/` on Pages. A recipe's ID is its filename without the folder, so moving a file out of `samples/` keeps its URL.

### Privacy

- No cookies, no analytics, no accounts.
- Visitor data is kept in the browser. The full list of keys is in [data model](data-model.md#browser-storage).
- Gallery photos are published only as resized WebP copies, which drops hidden metadata such as GPS. Originals in `src/media/` are still public in the repository.
- Video embeds use `youtube-nocookie.com` and Vimeo's `dnt=1`, and only load when pressed.
- Speech recognition prefers on-device processing. Browser-provided recognition, which may send audio to a speech service, is used only after the visitor opts in.

### Accessibility

- Semantic landmarks, a skip link, ARIA tabs on recipe pages and in the menu builder, native `<dialog>` for cook mode, printing and confirmations.
- Reading help panel from the [AccessibleWeb Widget](https://github.com/ifrederico/accessible-web-widget), loaded only when opened.
- Animations respect `prefers-reduced-motion` and the site's own pause-motion setting (`calm()` in `src/scripts/motion.ts`). See [micro-interactions](micro-interactions.md).
- Read-aloud in cook mode, with recorded clips or a voice on the device.

### Progressive enhancement

Interactive controls are rendered with `hidden` and shown by their script. Without JavaScript, every recipe is still readable and printable, and every link works.

### Theming

Themes are listed in `cookbook.json` and each has `src/themes/<id>.css`. An inline script in the layout applies the saved theme before the page paints, to avoid a flash.

### Error handling

Build-time problems throw errors with plain messages. In the browser, every storage call is wrapped in `try`, so features keep working in memory when storage is blocked. Narration recording and its cache are allowed to fail without stopping a deploy.

---

## 9. Architecture decisions

Each is written as a short decision record: the context, the decision, and the consequence.

| # | Decision | Why | Consequence |
| --- | --- | --- | --- |
| ADR-1 | Use Astro to generate a static site | Free hosting, fast pages, no server to run | Everything visitors can request must be known at build time |
| ADR-2 | Store recipes as one file each in a content collection | Easy to edit on GitHub, validated by schema, reviewable in pull requests | Adding a field means updating `content.config.ts` and the docs |
| ADR-3 | Keep visitor data in the browser only | Privacy, no accounts, no backend | Data doesn't sync between devices; clearing site data removes it |
| ADR-4 | Calculate nutrition in CI and commit snapshots | API quota and key stay out of the browser; pages load fast | Labels update only after the nutrition workflow runs |
| ADR-5 | Record narration in CI with Kokoro | Natural voice with no paid service | Deploys take longer; cook mode falls back to device voices if recording fails |
| ADR-6 | Contributions go through draft branches and pull requests | Nothing is published without review | Contributors need write access to the repository |
| ADR-7 | Share menus in the URL fragment (`#m=`) | No server needed to share a menu | Long menus make long links; the fragment never reaches the server |
| ADR-8 | Resize gallery photos at build time | Smaller downloads and stripped metadata | Builds take longer as the gallery grows |

---

## 10. Quality requirements

| Scenario | Expected result | How it is checked |
| --- | --- | --- |
| A contributor adds a recipe with a course that doesn't exist | The build fails and names the file and the valid courses | Zod schema in `content.config.ts` |
| A visitor opens a recipe on a phone over mobile data | The page shows quickly, with resized images | Lighthouse CI on pull requests |
| A visitor uses only the keyboard | Every control can be reached and used | Native controls, ARIA tab patterns |
| A visitor has reduced motion turned on | Decorative animation stops | `motion.css`, `calm()` |
| Storage is blocked | Features still work for the session, with a message where it matters | `try` around every storage call |
| Spoonacular quota runs out mid-run | Finished results are saved and the run stops | `save-nutrition.mjs` and the workflow's save step |
| Narration recording fails | The site still deploys; cook mode uses a device voice | `continue-on-error` in `pages.yml` |

---

## 11. Risks and technical debt

| Risk or debt | Impact | Suggestion |
| --- | --- | --- |
| No automated unit tests beyond `scripts/test-voice.mjs` | Changes to parsing (grocery, ingredient links, nutrition) can break silently | Add Node test files for `src/lib/*` |
| `npm run check` (astro check) isn't run in CI | Type errors reach `main` | Add it to `ui-audit.yml` |
| Large page files (`recipes/[...id].astro`, `recipes/index.astro`, `scripts/menu.ts`) | Harder to change safely | Split inline scripts into `src/scripts/` modules |
| Ingredient matching and unit parsing rely on regular expressions | Unusual wording may be mismatched | Keep the hints (`group`, `nutritionAs`, `shoppingMeasures`) documented |
| Committed original media are public | Personal photos are visible in the repo | Keep the README's warning; review uploads |
| Browser data is per device | A menu built on a laptop isn't on a phone | Share links cover the common case |

---

## 12. Glossary

| Term | Meaning |
| --- | --- |
| Recipe ID | The recipe's filename without extension, used in its URL (`/recipes/<id>/`) |
| Sample recipe | A demo recipe in `src/content/recipes/samples/`, listed after family recipes |
| Course | A recipe category from `cookbook.json` (Breakfast, Soups & Salads, Mains, Sides & Starters, Sauces & Condiments, Desserts, Drinks) |
| Meal | Breakfast, Lunch, Dinner or Dessert, used for filters |
| Menu section | Where a dish goes on a table menu: To start, The main dish, On the side, Something sweet, To drink |
| Paper | The look of a printed table menu: Diner, Trattoria or Garden |
| Drawer | A course section in the recipe box page |
| To cook | A visitor's saved list of recipes they want to make |
| Cook mode | The full-screen, step-by-step cooking view |
| Clip | A recorded MP3 of one spoken line, named by a hash of the voice and text |
| Snapshot | A saved nutrition result in `src/data/nutrition/`, valid while its fingerprint matches |
| Fingerprint | SHA-256 of the ingredient lines and servings sent for nutrition |
| `nutritionAs` | Recipe field that says what to count for nutrition instead of a line as written |
| `shoppingMeasures` | Recipe field with exact quantities that can be added across dishes |
| Share link | A menu builder link with the menu encoded after `#m=` |
| Draft branch | A branch made by a workflow for review, named `recipe-draft-…` or `menu-draft-…` |
| C4 model | A way of drawing software at four zoom levels: context, containers, components, code |
| arc42 | A twelve-section template for architecture documentation, used for this file |

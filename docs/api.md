# API and URL reference

The cookbook has no server, so its "API" is a set of files that are generated at build time and served by GitHub Pages, plus the GitHub workflows contributors run, plus a few outside services used only in CI. All paths below are relative to the site's base, `https://cconway1-stevens.github.io/conway-cookbook/` (or `/` when running locally).

Back to the [docs index](README.md). Data shapes are in the [data model](data-model.md).

```mermaid
flowchart LR
    subgraph site ["Served by GitHub Pages (read-only, GET)"]
        H["HTML pages"]
        J["JSON: cookbook.json,<br/>dish-data/{id}.json"]
        I["Images: thumbs, card-images, media"]
        A["Audio: audio/{hash}.mp3"]
    end
    subgraph gh ["GitHub (needs write access)"]
        W1["Import recipe from URL"]
        W2["Publish a menu draft"]
        W3["Save recipe nutrition"]
        W4["Deploy to GitHub Pages"]
    end
    subgraph ext ["Outside services (CI only)"]
        SP["Spoonacular /recipes/analyze"]
        RS["Recipe websites"]
    end
    W3 --> SP
    W1 --> RS
```

---

## Pages

| Path | Source | What it is |
| --- | --- | --- |
| `/` | `src/pages/index.astro` | Home: cover, Rolodex of recipes, meals and cuisines, latest cards, menu invitation |
| `/recipes/` | `src/pages/recipes/index.astro` | The recipe box: search, filters, drawers by course |
| `/recipes/{id}/` | `src/pages/recipes/[...id].astro` | One recipe, with Recipe, Nutrition and Details tabs |
| `/recipes/categories/{slug}/` | `src/pages/recipes/categories/[category].astro` | Recipes in one course or meal; also `appetizers`, `sides`, `breads` as aliases for Sides & Starters |
| `/recipes/add/` | `src/pages/recipes/add.astro` | How contributors add a recipe, with links to GitHub |
| `/recipes/ryan-seacrest-sausage-balls/` | `src/pages/recipes/ryan-seacrest-sausage-balls.astro` | Redirect to `/recipes/sausage-balls/` for an old link |
| `/menu/` | `src/pages/menu.astro` | Menu builder |
| `/menus/` | `src/pages/menus/index.astro` | Menu library |
| `/menus/{id}/` | `src/pages/menus/[id].astro` | One published menu |
| `/academy/` | `src/pages/academy.astro` | Cooking Academy: links to ChefStudio guides and ICE classes |
| `/nutrition/` | `src/pages/nutrition.astro` | How nutrition is calculated, with the checks for every recipe |
| `/settings/` | `src/pages/settings.astro` | Units, theme, reading help, voice |
| `/privacy/` | `src/pages/privacy.astro` | Privacy and cookies |
| `/404.html` | `src/pages/404.astro` | Not-found page, with a random joke |

Details and wireframes for each are in [pages and wireframes](pages.md).

### Recipe box query parameters

`/recipes/` reads and writes its filters in the query string, so a filtered view can be bookmarked or shared. The home page and recipe tags link here with these parameters.

| Parameter | Values | Example |
| --- | --- | --- |
| `q` | Free text, matched against title, description, course, meals, cuisines, tags, author and ingredients | `?q=garlic` |
| `meal` | One meal | `?meal=Dinner` |
| `cuisine` | Repeatable | `?cuisine=Italian&cuisine=American` |
| `tag` | Repeatable | `?tag=Make%20ahead` |
| `ready` | Maximum minutes: `20`, `30`, `60`, `90` | `?ready=30` |
| `sort` | `quick` or `az` (default is by course) | `?sort=quick` |
| `layout` | `compact` | `?layout=compact` |
| `view` | `to-cook` shows only saved recipes | `?view=to-cook` |

The header search box submits `q` to `/recipes/`.

### Recipe page anchors

| Anchor | Opens |
| --- | --- |
| `#recipe`, `#ingredients`, `#directions` | The Recipe tab |
| `#nutrition` | The Nutrition tab |
| `#details` | The Details tab (gallery, notes, technique help) |

### Menu builder fragment

`/menu/#m={payload}` opens a shared menu. The payload format is in [data model](data-model.md#menu-share-link-format). Published menu pages link to the builder this way with "Use in builder".

---

## JSON endpoints

### `GET /cookbook.json`

The whole cookbook as one index, rebuilt on every deploy. Source: `src/pages/cookbook.json.ts`. The nutrition workflow reads this file from `dist/`.

```json
{
  "title": "The Conway Cookbook",
  "meals": ["Breakfast", "Lunch", "Dinner", "Dessert"],
  "courses": ["Breakfast", "Soups & Salads", "Mains", "…"],
  "recipes": [
    {
      "id": "sausage-balls",
      "url": "/recipes/sausage-balls/",
      "sample": false,
      "title": "Sausage Balls",
      "description": "Three-ingredient breakfast bites of sausage, sharp cheddar, and biscuit mix, …",
      "category": "Breakfast",
      "meal": ["Breakfast"],
      "cuisine": ["American"],
      "tags": ["Make ahead", "Christmas", "Family favorite"],
      "time": "About 45 minutes",
      "minutes": 45,
      "servings": "About 12",
      "image": "/images/ryan-seacrest-sausage-balls.webp",
      "date": "2026-11-22",
      "ingredients": [{ "name": "", "items": ["2 pounds raw breakfast sausage, …"] }],
      "steps": [{ "title": "…", "text": "…", "lines": ["…"] }]
    }
  ]
}
```

Recipes come family first, then newest first. Each entry has every recipe field from the schema; optional fields appear only when set.

### `GET /dish-data/{id}.json`

One recipe's ingredient lines, for the menu builder's shopping list. Source: `src/pages/dish-data/[id].json.ts`.

```json
{
  "lines": ["2 pounds raw breakfast sausage, such as Jimmy Dean", "4 cups medium cheddar, freshly shredded from the block", "1½ cups Bisquick baking mix"],
  "measures": []
}
```

`measures` is the recipe's `shoppingMeasures`, or an empty list.

---

## Image and media endpoints

All are made at build time with [sharp](https://sharp.pixelplumbing.com/). Re-encoding drops hidden metadata.

| Path | Source | Output |
| --- | --- | --- |
| `/thumbs/{id}.jpg` | `src/pages/thumbs/[id].jpg.ts` | 128 × 128 JPEG of the recipe's cover photo, used as the rotating browser tab icon |
| `/card-images/{id}/360.webp`, `/card-images/{id}/720.webp` | `src/pages/card-images/[id]/[width].webp.ts` | 3:2 WebP crops for cards and the recipe header `srcset` |
| `/media/{id}/{key}-small.webp`, `/media/{id}/{key}-big.webp` | `src/pages/media/[id]/[name].webp.ts` | Gallery photos fitted within 560 px and 1600 px. `key` is a hash of the file name and contents, so a replaced photo gets a new address. |
| `/images/*` | `public/images/` | Original cover images, copied as they are |
| `/academy/*.mp4` | `public/academy/` | Short technique clips |
| `/audio/{hash}.mp3` | `public/audio/`, recorded by `scripts/narrate.mjs` | One spoken line each. `hash` is the first 14 hex digits of SHA-1 of `voice|spoken text`. |

Gallery video, audio and PDF files in `src/media/{id}/` are bundled by Vite under `/_astro/` with hashed names.

---

## Structured data for other sites

Every recipe page includes [Schema.org `Recipe`](https://schema.org/Recipe) JSON-LD with the name, description, yield, total time, category, cuisine, ingredients, steps and image. Search engines and recipe apps can read it. The Save on Pinterest link on each recipe opens `https://www.pinterest.com/pin/create/button/` with the page URL, image and description.

---

## GitHub workflows

These are the contributor-facing "write API". They are run from the Actions tab and need write access.

| Workflow | File | Trigger | Inputs | Result |
| --- | --- | --- | --- | --- |
| Import recipe from URL | `import-recipe.yml` | Run by hand on `main` | `recipe_url` (HTTPS), `category` (a course), `permission_to_share` (must be true) | A `recipe-draft-{run}-{attempt}` branch and a link to open a pull request |
| Publish a menu draft | `publish-menu.yml` | Run by hand on `main` | `share_url` (from Copy share link), `description` (1 to 160 characters) | A `menu-draft-{run}-{attempt}` branch and a link to open a pull request |
| Create cookbook review branch | `create-review-branch.yml` | Called by the two above | `kind` (`recipes` or `menus`), `file` | Commits the validated file to a new branch; refuses to overwrite an existing file |
| Save recipe nutrition | `nutrition.yml` | Push to `main` touching `src/content/recipes/**`, or by hand | Secret `SPOONACULAR_API_KEY` | Commits new snapshots to `main`, then starts a deploy |
| Deploy cookbook to GitHub Pages | `pages.yml` | Push to `main`, or by hand | none | Records narration, builds and deploys |
| Cookbook UI audit | `ui-audit.yml` | Every pull request | none | Lighthouse CI report as the `cookbook-route-audits` artifact |

Both draft workflows validate their file with a full `npm run build` before any branch is made, so an invalid recipe or menu never reaches a branch.

---

## Command-line scripts

| Command | What it does |
| --- | --- |
| `python3 scripts/import-recipe.py --url URL --category COURSE` | Fetches a public HTTPS page, finds its Schema.org Recipe, writes `src/content/recipes/{id}.json`, and prints the path. Refuses private network addresses, pages over 5 MB, more than 5 redirects, and existing files. |
| `node scripts/draft-menu.mjs --url SHARE_LINK --description TEXT` | Decodes a share link and writes `src/content/menus/{id}.json` |
| `node scripts/save-nutrition.mjs` | Needs `dist/cookbook.json` and `SPOONACULAR_API_KEY`. Fetches nutrition for recipes whose snapshot is missing or out of date, about one request a second. |
| `npm run narrate` | Records missing clips into `public/audio/` with Kokoro. Needs `ffmpeg`. |
| `npm run narrate -- --list` | Prints every line that would be recorded |
| `node --experimental-strip-types --test scripts/test-voice.mjs` | Tests the voice controller with mocked speech APIs |

---

## Outside services

| Service | Used by | Request | When |
| --- | --- | --- | --- |
| [Spoonacular](https://spoonacular.com/food-api) | `save-nutrition.mjs` | `POST https://api.spoonacular.com/recipes/analyze?includeNutrition=true` with `x-api-key`, body `{ title, servings, ingredients }` | In the nutrition workflow only |
| Recipe websites | `import-recipe.py` | `GET` the page, user agent `ConwayCookbookRecipeImporter/1.0` | In the import workflow only |
| Hugging Face (Kokoro model download) | `narrate.mjs` via `kokoro-js` | Model files | In the deploy, when clips are missing |
| YouTube (`youtube-nocookie.com`) and Vimeo | Recipe galleries | Embedded player | Only after a visitor presses play |
| OvenSource ChefStudio, ICE | Cooking Academy, Technique help | Plain links | When a visitor follows one |
| GitHub Pages | Hosting | Logs visitor IP addresses for security | Every visit |

### Browser APIs the site uses

| API | Used for |
| --- | --- |
| Web Storage (`localStorage`, `sessionStorage`) | Preferences, saved menus and lists, progress |
| IndexedDB | A visitor's own gallery photos and videos |
| `speechSynthesis` | Reading aloud with a device voice |
| `SpeechRecognition` (on-device first) | Voice commands in cook mode |
| Media Session | Lock-screen controls during cook mode |
| Clipboard | Copy share link, copy shopping list, copy notes |
| `<dialog>` | Cook mode, print options, confirmations |
| View Transitions | Theme change animation in Settings |
| `fetch` | `dish-data/{id}.json` in the menu builder |

# How information moves through the cookbook

This document traces each path data takes, from the files in the repository to the visitor's screen, and back from the visitor into their own browser. Flowcharts show the pipelines; sequence diagrams show what happens, in order, when someone uses a feature.

Back to the [docs index](README.md). Field-by-field formats are in the [data model](data-model.md).

---

## 1. From recipe file to web page

This is the main pipeline. It runs on every push to `main` (`.github/workflows/pages.yml`) and locally with `npm run build`.

```mermaid
flowchart TB
    subgraph inputs ["Inputs in the repository"]
        R["src/content/recipes/**/*.json|md"]
        M["src/content/menus/*.json"]
        B["src/data/cookbook.json"]
        N["src/data/nutrition/*.json"]
        G["src/media/{id}/*"]
        I["public/images/*"]
        A["public/audio/*.mp3<br/>(recorded in CI)"]
    end

    B --> CB["lib/cookbook.ts<br/>validate settings"]
    CB --> CC["content.config.ts<br/>Zod schemas"]
    R --> CC
    M --> CC
    CC -->|"getCollection()"| LR["lib/recipes.ts<br/>allRecipes(): family first,<br/>then newest"]
    CC --> LM["lib/menus.ts<br/>allMenus()"]
    LR --> LM

    LR --> PAGES["Astro pages<br/>getStaticPaths()"]
    LM --> PAGES
    N --> NUT["lib/nutrition.ts<br/>nutritionFor()"]
    NUT --> PAGES
    G --> MED["lib/media.ts<br/>mediaFor()"]
    MED --> PAGES
    A --> CD["recipes.ts cookData()<br/>links clips that exist"]
    CD --> PAGES

    PAGES --> HTML["dist/**/index.html"]
    LR --> JSON["dist/cookbook.json<br/>dist/dish-data/{id}.json"]
    I --> SH["sharp: resize at build"]
    G --> SH
    SH --> IMG["dist/thumbs, card-images,<br/>media/*.webp"]
    HTML --> DEPLOY["upload-pages-artifact<br/>deploy-pages"]
    JSON --> DEPLOY
    IMG --> DEPLOY
```

What happens to a recipe on the way:

1. **Validation.** `content.config.ts` checks every field. A `category` that is a meal (like `Dinner`) is filed under `courseForMeal` (Mains), and the meal is added to `meal`.
2. **Ingredients and steps.** `narration.mjs` reads them from JSON fields, or from `## Ingredients` and numbered `## Directions` in Markdown, into one shape used by the page, search, cook mode and narration.
3. **Ingredient links.** `ingredient-links.mjs` finds each ingredient name mentioned in a step and works out which ingredient line it means, so hovering shows the right amount.
4. **Nutrition.** `nutritionFor()` recomputes the fingerprint of the ingredient lines and servings. Only if it matches the saved snapshot does the page get a label.
5. **Media.** `mediaFor()` lists the gallery: entries from the recipe's `media` field first, then any other files in `src/media/<id>/`.
6. **Output.** The recipe page, its Schema.org JSON-LD, its entry in `cookbook.json`, its `dish-data` file and its resized images.

---

## 2. Nutrition

Nutrition is never fetched by a visitor. It is worked out in CI and saved in the repository.

```mermaid
flowchart TB
    push["Push to main that changes<br/>src/content/recipes/**<br/>(or run by hand)"] --> wf["nutrition.yml"]
    wf --> b["npm run build<br/>writes dist/cookbook.json"]
    b --> s["scripts/save-nutrition.mjs"]
    s --> loop{"For each recipe:<br/>snapshot fingerprint and version<br/>still match?"}
    loop -->|"yes"| skip["skip"]
    loop -->|"no"| api["POST api.spoonacular.com<br/>/recipes/analyze<br/>title, servings, ingredient lines"]
    api -->|"HTTP error or quota"| stop["stop, keep what's done"]
    api -->|"ok"| sum["add up nutrients<br/>per ingredient"]
    sum --> file["write src/data/nutrition/{id}.json"]
    file --> loop
    skip --> loop
    stop --> commit
    loop -->|"all done"| commit["commit 'Save calculated recipe nutrition'<br/>push to main"]
    commit --> redeploy["gh workflow run pages.yml"]
```

At build time, `lib/nutrition.ts`:

- divides the batch totals by the number of servings (for a range like "6 to 8" it uses 8),
- rounds to FDA label rules and computes % Daily Value,
- estimates an ingredient statement and allergens from the recipe text (`ingredient-weight.ts`),
- runs three checks: calories against protein, carbs and fat; the label against the sum of its ingredients; and each ingredient against typical calories for its weight.

The `nutrition/` page shows the method and the results of those checks for every recipe.

---

## 3. Narration (read-aloud voice)

```mermaid
flowchart LR
    src["Recipe files +<br/>cookbook.json narration phrases"] --> script["narration.mjs script()<br/>every line to speak"]
    script --> name["clipName()<br/>sha1 of voice + spoken text"]
    name --> have{"public/audio/{hash}.mp3<br/>already cached?"}
    have -->|"yes"| keep["keep"]
    have -->|"no"| kokoro["Kokoro TTS + ffmpeg<br/>scripts/narrate.mjs"]
    kokoro --> mp3["public/audio/{hash}.mp3"]
    keep --> build["build: cookData() adds<br/>audio URL where a clip exists"]
    mp3 --> build
    build --> cook["Cook mode plays the clip,<br/>or a device voice if none"]
```

Because the clip name is a hash of the words, any edit to a step makes a new clip, and old clips are never played for new text. The cache key in `pages.yml` covers the recipes, `narration.mjs` and `cookbook.json`. Recording is allowed to fail.

---

## 4. Importing a recipe from a URL

```mermaid
sequenceDiagram
    actor C as Contributor
    participant GH as GitHub Actions
    participant PY as import-recipe.py
    participant Site as Recipe website
    participant Rev as create-review-branch.yml

    C->>GH: Run "Import recipe from URL" on main<br/>(URL, course, permission to share)
    GH->>GH: Check default branch and permission box
    GH->>PY: --url --category
    PY->>PY: Require HTTPS, resolve host,<br/>refuse private addresses
    PY->>Site: GET page (max 5 MB, 5 redirects, 30 s)
    Site-->>PY: HTML
    PY->>PY: Find application/ld+json Recipe,<br/>convert to cookbook JSON
    PY-->>GH: src/content/recipes/{id}.json
    GH->>GH: npm run build (validates the new file)
    GH->>Rev: upload file as artifact, call reusable workflow
    Rev->>Rev: commit to recipe-draft-{run}-{attempt}
    Rev-->>C: Run summary: "Review draft and open a pull request"
    C->>GH: Review, edit, open PR, merge
    Note over GH: Merge to main triggers pages.yml<br/>and nutrition.yml
```

Photos are never imported. If a site blocks the request or has no Recipe data, the run fails and the recipe can be added by hand.

---

## 5. Publishing a menu

A menu built in the browser can be shared by link, and published to the library by someone with write access.

```mermaid
sequenceDiagram
    actor V as Visitor
    participant MB as Menu builder (browser)
    actor C as Contributor
    participant GH as publish-menu.yml
    participant DM as draft-menu.mjs
    participant Rev as create-review-branch.yml

    V->>MB: Add dishes, name the menu
    MB->>MB: Save to localStorage "conway-menu"
    V->>MB: Copy share link
    MB-->>V: https://…/menu/#m=&lt;base64url JSON&gt;
    V->>C: Sends the link
    C->>GH: Run "Publish a menu draft"<br/>(share link, description)
    GH->>DM: --url --description
    DM->>DM: Decode #m=, check title, items
    DM-->>GH: src/content/menus/{slug}.json
    GH->>GH: npm run build (unknown recipe IDs fail)
    GH->>Rev: menus, file
    Rev-->>C: menu-draft-… branch + compare link
    C->>GH: Open PR and merge
```

---

## 6. What the visitor's browser does

Everything below happens on the visitor's device. None of it is sent to a server.

```mermaid
flowchart LR
    subgraph page ["A page"]
        L["layout: theme bootstrap"]
        RB["recipe box filters"]
        RP["recipe page"]
        CM["cook mode"]
        MB["menu builder"]
        ST["settings"]
    end
    subgraph store ["Browser storage"]
        LS[("localStorage")]
        SS[("sessionStorage")]
        IDB[("IndexedDB<br/>conway-cookbook / media")]
    end
    L -->|"conway-theme"| LS
    ST -->|"conway-theme, conway-voice,<br/>cookbook-ingredient-units"| LS
    RB -->|"URL query only"| URL["?q=&meal=&cuisine=…"]
    RP -->|"conway-to-cook,<br/>conway-notes-{id}"| LS
    RP -->|"cookbook:gathered:{path}"| SS
    RP -->|"gallery uploads"| IDB
    CM -->|"conway-cook-{id}"| LS
    MB -->|"conway-menu, shop-view"| LS
    MB -->|"fetch dish-data/{id}.json"| SITE["same site"]
```

---

## Sequence: opening a recipe

```mermaid
sequenceDiagram
    actor V as Visitor
    participant B as Browser
    participant P as GitHub Pages
    participant S as Page scripts

    V->>B: Open /recipes/apple-crumble-pie/
    B->>P: GET index.html
    P-->>B: Pre-rendered HTML with JSON-LD,<br/>ingredient links (#ing-data), cook data (#cook-data)
    B->>B: Inline script applies saved theme
    B->>P: GET CSS, JS bundles, card-images/…/720.webp
    B->>S: Run site.ts, ingredient-hover.ts, gallery.ts, cook.ts…
    S->>S: Reveal buttons hidden for no-JS
    S->>B: Restore ingredient ticks from sessionStorage
    S->>B: Read gallery uploads from IndexedDB, notes from localStorage
    V->>S: Hover "cinnamon" in a step
    S-->>V: Amount and which part of the recipe
    V->>S: Press Nutrition tab
    S-->>V: Shows #nutrition panel (pre-rendered)
```

## Sequence: cook mode with voice

```mermaid
sequenceDiagram
    actor V as Visitor
    participant CM as cook.ts
    participant VO as voice.ts
    participant AU as Audio element
    participant SY as speechSynthesis
    participant SR as SpeechRecognition

    V->>CM: Start cooking
    CM->>CM: Read #cook-data, restore page and ticks<br/>from conway-cook-{id}
    CM->>VO: speak(line)
    alt a recorded clip exists and is chosen
        VO->>AU: play /audio/{hash}.mp3
    else
        VO->>SY: SpeechSynthesisUtterance(line.say)
    end
    V->>CM: Turn on listening
    CM->>VO: listen(mode)
    alt on-device recognition available
        VO->>SR: start with processLocally = true
    else visitor opted in to browser recognition
        VO->>SR: start (may use a remote service)
    end
    SR-->>VO: "next step"
    VO-->>CM: heard text
    CM->>CM: next(), save progress
    CM->>VO: speak(next step)
    Note over CM: A step that names a time ("25 minutes")<br/>gets a Start timer button (kitchen-timers.ts)
```

Voice commands understood in cook mode include "next", "back", "repeat", "stop", "check", "done", "ingredients" and "timer".

## Sequence: building a menu and shopping list

```mermaid
sequenceDiagram
    actor V as Visitor
    participant MB as menu.ts
    participant MS as menu-store.ts
    participant P as GitHub Pages
    participant G as grocery.ts

    V->>MB: Open /menu/
    MB->>MB: If URL has #m=, decode a shared menu
    MB->>MS: load() from localStorage "conway-menu"
    V->>MB: Add a dish (or "Suggest a menu")
    MB->>MS: save(menu)
    V->>MB: Open Shopping list tab
    loop each dish, cached per page view
        MB->>P: GET dish-data/{id}.json
        P-->>MB: { lines, measures }
    end
    alt Grocery list view
        MB->>G: groceryList(dishes)
        G-->>MB: lines combined by food and unit,<br/>grouped by store aisle
    else By recipe view
        MB->>MB: add up lines that have shoppingMeasures<br/>under "Measured ingredients",<br/>list the rest under each dish
    end
    MB-->>V: List, with Print and Copy
```

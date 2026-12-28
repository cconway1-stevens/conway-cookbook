# Data model and file formats

This document describes every kind of data the cookbook keeps: the files in the repository, what the build makes from them, and what a visitor's browser stores. The source of truth for recipes and menus is the Zod schema in [`src/content.config.ts`](../src/content.config.ts); for site settings it is [`src/lib/cookbook.ts`](../src/lib/cookbook.ts).

Back to the [docs index](README.md).

---

## Class diagram: content

```mermaid
classDiagram
    direction LR

    class Cookbook {
        <<cookbook.json>>
        +string title
        +string tagline
        +string description
        +string footer
        +Cover cover
        +string repo
        +string branch
        +string[] meals
        +Course[] courses
        +string courseForMeal
        +MenuSettings menu
        +Theme[] themes
        +Narration narration
    }
    class Cover {
        +string small
        +string large
        +string image
        +string imageAlt
    }
    class Course {
        +string name
        +string menu
        +string art
        +string meal
    }
    class MenuSettings {
        +string title
        +MenuSection[] sections
        +Paper[] papers
    }
    class MenuSection {
        +string id
        +string label
    }
    class Paper {
        +string id
        +string label
    }
    class Theme {
        +string id
        +string name
        +string blurb
        +string bar
    }
    class Narration {
        +string voice
        +string gather
        +string unchecked
        +string timer
        +string finished
        +string sample
    }

    class Recipe {
        <<recipe file>>
        +string id
        +string title
        +string description
        +string category
        +string menuSection
        +string[] meal
        +string[] cuisine
        +string[] tags
        +Date date
        +string author
        +string time
        +int minutes
        +string servings
        +string difficulty
        +string image
        +string imageAlt
        +Source source
        +string story
        +IngredientGroup[] ingredients
        +ShoppingMeasure[] shoppingMeasures
        +Step[] steps
        +map notes
        +FamilyNote[] familyNotes
        +MediaEntry[] media
        +string[] academyLinks
        +map nutritionAs
        +string nutritionNote
    }
    class IngredientGroup {
        +string group
        +string[] items
        +string[] aka
    }
    class Step {
        +string title
        +string text
        +string why
        +string group
    }
    class ShoppingMeasure {
        +string line
        +string ingredient
        +string unit
        +number quantity
    }
    class FamilyNote {
        +string text
        +string by
        +Date date
    }
    class MediaEntry {
        +string file
        +string url
        +string caption
        +string by
    }
    class Source {
        +string name
        +URL url
    }

    class Menu {
        <<menu file>>
        +string id
        +string title
        +string description
        +string note
        +string paper
        +boolean blurbs
        +MenuItem[] items
    }
    class MenuItem {
        +string id
        +string section
    }

    class NutritionSnapshot {
        <<nutrition file>>
        +string fingerprint
        +int version
        +Nutrient[] rows
        +Nutrient[] more
        +CaloricBreakdown caloricBreakdown
        +IngredientCalories[] ingredients
        +Source[] sources
        +string assumptions
    }
    class Nutrient {
        +string name
        +number amount
        +string unit
    }

    Cookbook *-- Cover
    Cookbook *-- "1..*" Course
    Cookbook *-- MenuSettings
    MenuSettings *-- "1..*" MenuSection
    MenuSettings *-- "1..*" Paper
    Cookbook *-- "1..*" Theme
    Cookbook *-- Narration

    Recipe *-- "0..*" IngredientGroup
    Recipe *-- "0..*" Step
    Recipe *-- "0..*" ShoppingMeasure
    Recipe *-- "0..*" FamilyNote
    Recipe *-- "0..*" MediaEntry
    Recipe *-- "0..1" Source
    Recipe --> Course : category
    Recipe --> MenuSection : menuSection
    Recipe ..> NutritionSnapshot : same id, matching fingerprint

    Menu *-- "1..60" MenuItem
    MenuItem --> Recipe : id
    MenuItem --> MenuSection : section
    Menu --> Paper : paper
    Course --> MenuSection : menu
    NutritionSnapshot *-- "1..*" Nutrient
```

### How the pieces relate

Limits from the schema: a menu `title` is up to 60 characters, `description` up to 160, `note` up to 120, and `items` holds 1 to 60 dishes. `branch` defaults to `main` and `blurbs` to `true`. An `IndexEntry` in `cookbook.json` also carries every other recipe field, with `date` as `YYYY-MM-DD` and `image` as a full path. A `MediaItem`'s `kind` is one of photo, video, audio, file, embed or link, and a nutrition `Check`'s `status` is pass, flag or skip.

- A **recipe's ID is its filename**, without folder or extension. `src/content/recipes/samples/greek-salad.json` has the ID `greek-salad` and the URL `/recipes/greek-salad/`.
- A recipe's `category` must be a **course** name, or a **meal** name. A meal such as `Dinner` is filed under `courseForMeal` (Mains) and added to `meal`.
- Each course points to a **menu section**, which decides where its dishes go on a table menu unless the recipe sets `menuSection` or the menu item sets `section`.
- A **menu item** refers to a recipe by ID. An unknown ID stops the build. The same recipe can't appear twice in one menu.
- A **nutrition snapshot** has the recipe's ID as its filename and is used only while its `fingerprint` matches the recipe's current ingredients and servings.
- Each **theme** needs a stylesheet at `src/themes/<id>.css`.

---

## Recipe fields

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `title` | text | yes | |
| `description` | text | yes | Shown on cards and in search |
| `category` | course or meal | yes | Must match `cookbook.json` |
| `menuSection` | section id | no | Overrides the course's menu section |
| `meal` | list of meals | no | Filters on the home page and recipe box |
| `cuisine` | list of text | no | "Kitchen" filter |
| `tags` | list of text | no | Tag filter, most-used first |
| `date` | date | no | Newer recipes sort first |
| `author` | text | no | "From the kitchen of …" |
| `time` | text | yes | Shown as written, such as "45 minutes" |
| `minutes` | whole number | no | Needed for the "Ready in" filter |
| `servings` | text | yes | Also used to divide nutrition |
| `difficulty` | text | no | |
| `image`, `imageAlt` | path under `public/`, text | no | The file must exist |
| `source` | `{ name, url }` | no | Credit for imported recipes |
| `story` | text | no | "The story" on the page |
| `ingredients` | list of lines, or `{ group, items, aka? }` | JSON recipes | `aka` lists other names for the group |
| `steps` | list of text, or `{ title?, text, why?, group? }` | JSON recipes | `why` opens from a "Why?" button; `group` picks which group an ingredient name refers to |
| `shoppingMeasures` | list of `{ line, ingredient, unit, quantity }` | no | Exact amounts that can be added across dishes in the shopping list |
| `notes` | `{ "Title": "text" }` | no | Extra sections such as "Make ahead" |
| `familyNotes` | list of text or `{ text, by?, date? }` | no | Published notes from family |
| `media` | list of `{ file, caption?, by? }` or `{ url, caption?, by? }` | no | Gallery order and captions; files live in `src/media/<id>/` |
| `academyLinks` | list of lesson or module IDs | no | Curates "Technique help"; `[]` hides it; unknown IDs fail the build |
| `nutritionAs` | `{ "ingredient line": "what to count" }` | no | `""` leaves a line out; `" + "` joins several foods |
| `nutritionNote` | text | no | Explanation shown with the estimate |

A JSON recipe needs both `ingredients` and `steps`. A Markdown recipe puts them in the body instead, as `## Ingredients` (optionally with `###` groups) and a numbered list under `## Directions`. The starting point for a new recipe is [`recipe-template.json`](../recipe-template.json).

---

## Class diagram: what the build derives

These shapes are computed in `src/lib/` and either rendered into pages or published as JSON.

```mermaid
classDiagram
    direction LR
    class IndexEntry {
        <<cookbook.json entry>>
        +string id
        +string url
        +boolean sample
        +string date
        +string image
        +Group[] ingredients
        +Direction[] steps
    }
    class DishData {
        <<dish-data file>>
        +string[] lines
        +ShoppingMeasure[] measures
    }
    class CookData {
        <<cook-data in page>>
        +string id
        +string title
        +CookGroup[] groups
        +CookStep[] steps
        +map phrases
        +boolean recorded
    }
    class Clip {
        +string text
        +string say
        +string audio
    }
    class MediaItem {
        +string kind
        +string src
        +string thumb
        +string caption
        +string by
        +string alt
    }
    class NutritionView {
        +string serving
        +Row[] rows
        +Row[] more
        +CalorieSource[] calorieSources
        +Check[] checks
        +string statement
        +string[] allergens
    }
    class Check {
        +string name
        +string status
        +string detail
    }
    class GroceryItem {
        +string key
        +Amount[] amounts
        +string aisle
        +string[] recipes
    }
    CookData *-- Clip
    NutritionView *-- Check
```

---

## File formats

| Format | Where | Read by | Written by |
| --- | --- | --- | --- |
| JSON recipe | `src/content/recipes/**/*.json` | Astro content loader | People, `import-recipe.py` |
| Markdown recipe with YAML front matter | `src/content/recipes/**/*.md` | Astro content loader, `rehype-sections.mjs` | People |
| JSON menu | `src/content/menus/*.json` | Astro content loader | People, `draft-menu.mjs` |
| JSON site settings | `src/data/cookbook.json` | `lib/cookbook.ts`, `narration.mjs` | People |
| JSON nutrition snapshot | `src/data/nutrition/*.json` | `lib/nutrition.ts` | `save-nutrition.mjs` |
| JPEG, WebP, AVIF, SVG images | `public/images/` | Pages, `sharp` | People |
| Gallery photos (JPEG, PNG, WebP, AVIF) | `src/media/<id>/` | `lib/media.ts`, `sharp` | People, GitHub upload |
| Gallery video, audio, PDF, GIF (MP4, M4V, WebM, MOV, MP3, M4A, WAV, OGG) | `src/media/<id>/` | `lib/media.ts` via Vite | People |
| MP4 lesson clips | `public/academy/` | Cooking Academy links | People |
| MP3 narration clips | `public/audio/` (not committed) | `recipes.ts cookData()` | `narrate.mjs` in CI |
| Schema.org Recipe JSON-LD | in each recipe page | Search engines, Pinterest | `recipes/[...id].astro` |
| HTML, CSS, JS bundles | `dist/` | Browsers | `astro build` |
| WebP and JPEG derivatives | `dist/thumbs`, `dist/card-images`, `dist/media` | Browsers | Image endpoints with `sharp` |
| Menu share payload | URL fragment `#m=` | `menu.ts`, `draft-menu.mjs` | `encodeMenu()` |
| YAML workflows | `.github/workflows/` | GitHub Actions | People |

HEIC photos are not supported by most browsers; the build warns and skips them.

---

## Browser storage

Nothing below leaves the visitor's device. Clearing site data for `cconway1-stevens.github.io` removes it (and data for other sites on that host).

| Key | Storage | Holds | Set by |
| --- | --- | --- | --- |
| `conway-theme` | localStorage | Chosen theme ID | Settings, applied by the layout before paint |
| `conway-voice` | localStorage | `{ auto, rate, voice }` read-aloud preferences | `voice.ts` |
| `cookbook-ingredient-units` | localStorage | Preferred measurement system | `converter.ts` |
| `accweb` | localStorage | Reading-help settings | AccessibleWeb Widget |
| `conway-to-cook` | localStorage | List of recipe IDs saved "to cook" | `to-cook.ts` |
| `conway-menu` | localStorage | The working menu `{ title, note, paper, blurbs, items, version }` | `menu-store.ts` |
| `shop-view` | localStorage | `recipe` or `grocery` shopping list view | `menu.ts` |
| `conway-cook-<recipe id>` | localStorage | Cook mode page and ticked lines | `cook.ts` |
| `conway-notes-<recipe id>` | localStorage | The visitor's own notes on a recipe | `gallery.ts` |
| `cookbook:gathered:<path>` | sessionStorage | Ingredient checklist ticks, reset when the list changes | Recipe page |
| `conway-last-404` | sessionStorage | Which joke the 404 page showed last | 404 page |
| `conway-cookbook` database, `media` store | IndexedDB | Photos, video and audio the visitor added to a recipe, indexed by `recipe` | `gallery.ts` |

### Menu share link format

```
https://cconway1-stevens.github.io/conway-cookbook/menu/#m=<payload>
```

`<payload>` is the menu as JSON, `{ title, note, paper, blurbs, items: [{ id, section? }], version: 1 }`, encoded as UTF-8 and then base64url without padding (`src/lib/menu-link.ts`). Because it is in the fragment, the menu is never sent to the server.

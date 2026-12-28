# Pages and wireframes

This document lists every page of the cookbook: what it is for, where its code lives, and a wireframe of its layout on a desktop screen. Wireframes are low-detail sketches drawn in text, so they show the order and grouping of parts, not exact styling. On a phone, columns stack top to bottom in the same order.

Back to the [docs index](README.md). Addresses and query parameters are in the [API and URL reference](api.md).

## Site map

```mermaid
flowchart TB
    home["Home /"]
    box["Recipe box /recipes/"]
    rec["Recipe /recipes/{id}/"]
    cat["Category /recipes/categories/{slug}/"]
    add["Add a recipe /recipes/add/"]
    acad["Cooking Academy /academy/"]
    mb["Menu builder /menu/"]
    lib["Menu library /menus/"]
    menu["Published menu /menus/{id}/"]
    set["Settings /settings/"]
    nut["How nutrition works /nutrition/"]
    priv["Privacy /privacy/"]
    nf["404"]
    cook[["Cook mode dialog"]]
    gh(["GitHub: workflows, files"])

    home --> box
    home --> mb
    home --> rec
    box --> rec
    cat --> rec
    rec --> cook
    rec -->|"Add to menu"| mb
    rec --> nut
    lib --> menu
    menu -->|"Use in builder"| mb
    menu --> rec
    mb --> lib
    mb -->|"Publish"| gh
    add --> gh
    rec -.->|"upload or edit"| gh
```

Every page shares the layout in `src/layouts/Cookbook.astro`: the header, the footer, the floating reading-help button, and a toast area for short messages.

```
+----------------------------------------------------------------------------+
| [Skip to content]                                                          |
| The Conway Cookbook   Recipes v   Menu v   Settings        [Search recipes]|
|                       (Recipe Box, Cooking Academy, Add Recipe)            |
|                       (Menu Builder, Menu Library)                         |
+----------------------------------------------------------------------------+
|                                                                            |
|                          ... page content ...                              |
|                                                                            |
+----------------------------------------------------------------------------+
| The Conway Cookbook                 Privacy & cookies | How nutrition works|
| Recipes worth keeping.              Made by Cameron Conway                 |
|                                     How this site works | GitHub           |
+----------------------------------------------------------------------------+
                                                            (O) reading help
```

---

## Home `/`

**Purpose:** welcome visitors, show the cover and a few recipes, and point to the recipe box and menu builder.
**Source:** `src/pages/index.astro`, `components/CookbookHero.astro`, `components/RecipeRolodex.astro`, `components/RecipeCard.astro`. **Scripts:** `scripts/randomizer.ts` (flip the Rolodex), `scripts/site.ts` ("Pull a card for me", save buttons).

```
+----------------------------------------------------------------------------+
|  +-------------------------------+   +----------------------------------+  |
|  |  The Conway                   |   |  From the recipe box  [Flip]     |  |
|  |  COOKBOOK                     |   |  [Breakfast][Dinner][Desserts]   |  |
|  |  A place for the recipes...   |   |   .------------------------.     |  |
|  |  [Find a recipe] [Build menu] |   |   |  Rolodex recipe card   |     |  |
|  +-------------------------------+   |   '------------------------'     |  |
|                                      +----------------------------------+  |
|                                                                            |
|  Find it by the meal                                                       |
|  | Breakfast  n cards | Lunch  n cards | Dinner  n cards | Dessert  n cards| |
|  Or by the kitchen:  (American) (Italian) (Mexican) ...                    |
|                                                                            |
|  From the recipe box            [Pull a card for me] [Open the whole box]  |
|  +----------+ +----------+ +----------+                                    |
|  | photo    | | photo    | | photo    |   six newest family recipes        |
|  | Title    | | Title    | | Title    |                                    |
|  +----------+ +----------+ +----------+                                    |
|                                                                            |
|  +----------------------------------------------+  +-------------------+  |
|  | Put a menu together                          |  | Sunday Supper     |  |
|  | Pick dishes, choose a paper, print it...     |  |  Soup             |  |
|  | [Build a menu]                               |  |  Chicken          |  |
|  +----------------------------------------------+  +-------------------+  |
+----------------------------------------------------------------------------+
```

---

## Recipe box `/recipes/`

**Purpose:** find any recipe by searching or filtering, or browse by course.
**Source:** `src/pages/recipes/index.astro` (its filtering script is inline), `components/RecipeSections.astro`, `components/RecipeCard.astro`, `src/catalog.css`. **State:** filters live in the URL query; "To cook" uses `conway-to-cook`.

```
+----------------------------------------------------------------------------+
|  The recipe box                                  [To cook] [Deal a card]   |
|  +----------------------------------------------------------------------+  |
|  | [ Find a dish or ingredient ...          ]  [= Filters]              |  |
|  |   Filters panel: Meal (Any|Breakfast|...)  Ready in (<=20|<=30|...)  |  |
|  |                  Cuisine [ ] [ ]   Tags [ ] [ ] (+ more)             |  |
|  |                  [Clear filters]                     [Show recipes]  |  |
|  | Breakfast 3 | Soups & Salads 4 | Mains 6 | Sides 5 | Desserts 8 ...  |  |  <- sticky
|  +----------------------------------------------------------------------+  |
|  n recipes           Sort [By category v]  [Compact view]   [Clear all]    |
|  (Applied: Dinner x) (Italian x)                                           |
|                                                                            |
|  == Breakfast ==========================================================   |
|  +----------+ +----------+ +----------+                                    |
|  | card     | | card     | | card     |                                    |
|  +----------+ +----------+ +----------+                                    |
|  == Mains ==============================================================   |
|  +----------+ +----------+ ...                                             |
|                                                                            |
|  (No card for that yet. Remove a filter...)         <- when nothing matches|
+----------------------------------------------------------------------------+
   Dialog "Your card": random recipe  [Open recipe] [Deal again] [Close]
```

---

## Recipe `/recipes/{id}/`

**Purpose:** read, save, print and cook one recipe.
**Source:** `src/pages/recipes/[...id].astro`. **Components:** `UnitChoice`, `Converter`, `Parts` (linked ingredient words), `Spot` (art when there's no photo), `RecipeExtras` (gallery and notes), `CookMode`, `KitchenTimers`, `VoicePanel`, `RecipeCard`. **Scripts:** `ingredient-hover.ts`, `converter.ts`, `gallery.ts`, `cook.ts`, `kitchen-timers.ts`, `voice.ts`, `to-cook.ts`, plus the inline tab, checklist and print script. **Data in the page:** Schema.org JSON-LD, `#ing-data` (ingredient links), `#cook-data` (cook mode lines and clips).

```
+----------------------------------------------------------------------------+
|  < Back to the recipe box                                                  |
|  +----------------------------------------------------------------------+  |
|  | [Mains]  <- card tab                                                 |  |
|  | Lemon Herb Chicken                         +----------------------+  |  |
|  | Short description                          |                      |  |  |
|  | From the kitchen of ...                    |   recipe photo       |  |  |
|  | Time | Serves | Difficulty                 |   (or spot art)      |  |  |
|  | [Start cooking] [Read recipe]              |                      |  |  |
|  | > Save, print & share                      +----------------------+  |  |
|  |     [Print recipe] [To cook] [Add to menu]                           |  |
|  |     (Dinner) (Italian) (Make ahead)   [Save on Pinterest]            |  |
|  |----------------------------------------------------------------------|  |
|  |  [ Recipe ]  Nutrition   Details          <- tabs                    |  |
|  |  Ingredients | Directions v | Convert units                          |  |
|  |  +------------------------+  +------------------------------------+  |  |
|  |  | Ingredients  [US|Metric]| | Directions          6 steps        |  |  |
|  |  | 3 of 9 gathered         | | (1) Heat the oven to 425°F ...      |  |  |
|  |  | For the chicken         | |     hover "garlic" -> 2 cloves      |  |  |
|  |  | [x] 2 lb chicken thighs | |     [Why?]                          |  |  |
|  |  | [ ] 2 garlic cloves     | | (2) ...                             |  |  |
|  |  +------------------------+  +------------------------------------+  |  |
|  +----------------------------------------------------------------------+  |
|  Goes well with:  [card] [card] [card]                                     |
+----------------------------------------------------------------------------+
```

**Nutrition tab** (`#nutrition`), drawn like the side of a cereal box:

```
+-----------------------------------------------------------+
| THE CONWAY COOKBOOK  .  Lemon Herb Chicken                |
| +---------------------------+  +-----------------------+  |
| | Nutrition Facts           |  | INGREDIENTS: chicken, |  |
| | 1 of 6 servings           |  | olive oil, ...        |  |
| | Calories           410    |  | CONTAINS: milk        |  |
| | Total Fat 22 g      28%   |  | |||| ||| || barcode   |  |
| | ...                       |  +-----------------------+  |
| +---------------------------+                             |
| Where the calories come from: [=====chicken====|oil|..]   |
| Vitamins & minerals per serving                           |
| About this estimate: checks (pass / flag), notes          |
+-----------------------------------------------------------+
```

**Details tab** (`#details`):

```
+-----------------------------------------------------------+
| > Technique help (ChefStudio lessons)                     |
| Adapted from <source>.                                    |
| Photos and video                 [Add photos or video]    |
|  [photo] [photo] [video] [Load video from youtube...]     |
|  [Save the cleaned photos to this device]                 |
| Notes                                                     |
|  Make ahead: ...    The story: ...    Family notes        |
|  My notes [ textarea ......... ]  Kept in this browser    |
+-----------------------------------------------------------+
```

**Cook mode** (a full-screen `<dialog>` opened by Start cooking):

```
+----------------------------------------------------------------------------+
| Lemon Herb Chicken                      [(O)] [Voice] [Close]              |
| [==========------------------]  step 3 of 8                                |
|                                                                            |
|   Step 3. Brown the chicken.                                               |
|   [ ] Lay the thighs skin side down ...                                    |
|   [ ] Cook 8 minutes until golden.          [Start 8-minute timer]         |
|   [Why?]                                                                   |
|                                                                            |
|   Kitchen timer: Duration [  ] Unit [Minutes v] [Start timer]              |
|   (mic: listening on this device)                                          |
|                                                                            |
|   [Back]                 [Read aloud]                   [Next step]        |
+----------------------------------------------------------------------------+
   Voice panel: recorded voice or device voice, speed, auto-read, listening
   Timer tray: running timers, stays visible after cook mode closes
```

---

## Category `/recipes/categories/{slug}/`

**Purpose:** keep older links to a course or meal working. **Source:** `src/pages/recipes/categories/[category].astro`.

```
+--------------------------------------------------------------+
|  Desserts                          [Search the whole box]    |
|  +----------+ +----------+ +----------+                      |
|  | card     | | card     | | card     |                      |
|  +----------+ +----------+ +----------+                      |
+--------------------------------------------------------------+
```

---

## Add a recipe `/recipes/add/`

**Purpose:** send contributors to the right place on GitHub. **Source:** `src/pages/recipes/add.astro`.

```
+--------------------------------------------------------------+
|  Add a recipe                                                |
|  Contributors can add a recipe through GitHub...             |
|  +--------------------------------------------------------+  |
|  | Write a recipe                                         |  |
|  | [Open recipe template] [Create recipe file]            |  |
|  +--------------------------------------------------------+  |
|  +--------------------------------------------------------+  |
|  | Import from a recipe URL                               |  |
|  | [Open recipe importer]  Read the contributor guide     |  |
|  +--------------------------------------------------------+  |
|  Back to the Recipe Box                                      |
+--------------------------------------------------------------+
```

---

## Menu builder `/menu/`

**Purpose:** plan a meal from the recipe box, print a table menu, share it, and make a shopping list.
**Source:** `src/pages/menu.astro`. **Scripts:** `scripts/menu.ts`, `scripts/menu-store.ts`, `lib/grocery.ts`, `lib/menu-link.ts`. **State:** `conway-menu`, `shop-view`; shared menus come in through `#m=`. **Network:** `dish-data/{id}.json` for the shopping list.

```
+----------------------------------------------------------------------------+
|  Build a menu                                   Browse published menus     |
|  (Someone shared this menu with you. [Keep it as my menu] [Go back])       |
|  [ Menu ]  Dishes   Print & share   Shopping list        <- tabs           |
|  +----------------------------------------------------------------------+  |
|  | [Add a dish]  Suggest a menu  Clear menu                              |  |
|  | Drag dishes or use the arrows to reorder them.                       |  |
|  |  +---------------------------------------------------------------+   |  |
|  |  |  Menu name [ Sunday Supper        ]                           |   |  |
|  |  |                    SUNDAY SUPPER                              |   |  |
|  |  |                    Sunday at six                              |   |  |
|  |  |  To start                                                     |   |  |
|  |  |    Creamy Tomato Soup            [^][v][x]                    |   |  |
|  |  |  The main dish                                                |   |  |
|  |  |    Lemon Herb Chicken            [^][v][x]                    |   |  |
|  |  |  Something sweet                                              |   |  |
|  |  |    Apple Crumble Pie             [^][v][x]                    |   |  |
|  |  +---------------------------------------------------------------+   |  |
|  +----------------------------------------------------------------------+  |
+----------------------------------------------------------------------------+

 Dishes tab:          [Find a dish] [Any meal v]   Mains: Title ... [Add]
 Print & share tab:   Line underneath [   ]  Paper (Diner|Trattoria|Garden)
                      Show descriptions [o]  [Print table menu]
                      Share this menu [Copy share link]
                      > Publish to the menu library (GitHub workflow link)
 Shopping list tab:   [By recipe | Grocery list]
                      Produce: [ ] 3 garlic cloves (Soup, Chicken) ...
                      [Print list] [Copy list]
```

---

## Menu library `/menus/`

**Purpose:** list the published menus. **Source:** `src/pages/menus/index.astro`, `lib/menus.ts`.

```
+--------------------------------------------------------------+
|  Menu library                            [Build a menu]      |
|  Browse complete meals from the cookbook...                  |
|  |+----------------------------------------------------+     |
|  || Slow Saturday Breakfast                            |     |
|  || description ...                         n dishes   |     |
|  |+----------------------------------------------------+     |
|  || Sunday Supper                                      |     |
|  || description ...                         n dishes   |     |
|  |+----------------------------------------------------+     |
+--------------------------------------------------------------+
```

---

## Published menu `/menus/{id}/`

**Purpose:** show one menu by course, with links to each recipe. **Source:** `src/pages/menus/[id].astro`.

```
+--------------------------------------------------------------+
|  < Back to the menu library                                  |
|  +--------------------------------------------------------+  |
|  |                     Sunday Supper                      |  |
|  |       Bake the pie ahead and let it cool...            |  |
|  |       description                                      |  |
|  |       [Use in builder]  [Print menu]                   |  |
|  |  To start                                              |  |
|  |    Creamy Tomato Soup     short description            |  |
|  |  The main dish                                         |  |
|  |    Lemon Herb Chicken     short description            |  |
|  |  Something sweet                                       |  |
|  |    Apple Crumble Pie      short description            |  |
|  +--------------------------------------------------------+  |
+--------------------------------------------------------------+
```

---

## Cooking Academy `/academy/`

**Purpose:** point to free technique lessons. **Source:** `src/pages/academy.astro`, `lib/academy.ts`. The same lessons are matched to recipes as "Technique help".

```
+--------------------------------------------------------------+
|  +--------------------------------------------------------+  |
|  | Cooking Academy                                        |  |
|  | Build your kitchen skills with free guides...          |  |
|  | [Start with Kitchen Fundamentals]                      |  |
|  +--------------------------------------------------------+  |
|  ChefStudio guides                                           |
|  +--------------+ +--------------+ +--------------+          |
|  | Kitchen      | | Knife Skills | | Fresh Pasta  |  ...     |
|  | Fundamentals | | 10 steps .   | | Masterclass  |  (10)    |
|  | 10 steps .   | | Beginner     | | 11 steps .   |          |
|  | Beginner     | |              | | All levels   |          |
|  +--------------+ +--------------+ +--------------+          |
|  Visit the ChefStudio lesson library                         |
|  +--------------------------------------------------------+  |
|  | Live classes: ICE free online classes                  |  |
|  +--------------------------------------------------------+  |
+--------------------------------------------------------------+
```

---

## How nutrition works `/nutrition/`

**Purpose:** explain how labels are calculated and show the automatic checks for every recipe. **Source:** `src/pages/nutrition.astro`, `lib/nutrition.ts`.

```
+--------------------------------------------------------------+
|  The Nutrition Facts on our recipes                          |
|  How nutrition is calculated                                 |
|  lede ...                                                    |
|  [The six steps][Worked example][USDA][Adjust][Rounding]...  |
|  The six steps: (1) Read (2) Match (3) Count (4) Add ...     |
|  Worked example: [sausage | cheddar | Bisquick] = total      |
|  How USDA does it: cooking yield, retention, alcohol bars    |
|  What we adjust: recipe -> line -> what is counted           |
|  Rounding table                                              |
|  How accurate? / checks for every recipe (pass, flag, skip)  |
+--------------------------------------------------------------+
```

---

## Settings `/settings/`

**Purpose:** choose units, theme, reading help and voice. **Source:** `src/pages/settings.astro`, `components/UnitChoice.astro`, `components/Converter.astro`, `components/VoicePanel.astro`. **State:** `conway-theme`, `cookbook-ingredient-units`, `conway-voice`, `accweb`.

```
+--------------------------------------------------------------+
|  Settings                                                    |
|  +--------------------------------------------------------+  |
|  | Kitchen measurements  (US | Metric)  Open converter    |  |
|  +--------------------------------------------------------+  |
|  +--------------------------------------------------------+  |
|  | Look   ( ) Blue Plate [preview]  ( ) Heirloom [preview]|  |
|  +--------------------------------------------------------+  |
|  +--------------------------------------------------------+  |
|  | Easier to read            [Open reading help]          |  |
|  +--------------------------------------------------------+  |
|  +--------------------------------------------------------+  |
|  | Reading voice   voice list, speed, [Preview]           |  |
|  +--------------------------------------------------------+  |
|  These choices are saved in this browser only.               |
+--------------------------------------------------------------+
```

---

## Privacy `/privacy/` and Not found `404`

**Privacy** (`src/pages/privacy.astro`) is a single column of text: what stays in the browser, who receives data, and how to ask questions.

**Not found** (`src/pages/404.astro`) shows a random food joke and photo, never the same one twice in a row in a session.

```
+--------------------------------------------------------------+
|  404 . Page not found                 +------------------+   |
|  This page crumbled.                  |                  |   |
|  All that's left are a few crumbs...  |   food photo     |   |
|  [Browse recipes]  Cookbook home      |                  |   |
|                                       +------------------+   |
+--------------------------------------------------------------+
```

---

## Redirect `/recipes/ryan-seacrest-sausage-balls/`

A tiny page with a meta refresh to `/recipes/sausage-balls/`, kept so an older shared link still works.

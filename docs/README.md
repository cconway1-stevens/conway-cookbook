# How the Conway Cookbook works

This folder explains how the cookbook website is built, from the recipe files to the pages you see in the browser. It has two parts: a short tour for anyone in the family, and a full technical guide for developers.

## The short version, for the family

The cookbook is a website made of plain pages. There is no account to sign in to and no server that stores anything about you.

1. **Every recipe is a small text file.** Each one lives in the [`src/content/recipes/`](../src/content/recipes/) folder on GitHub. It lists the title, the ingredients, the steps, and any family notes. A photo sits in a folder next to it.
2. **GitHub turns the files into the website.** Whenever a change is saved to the main copy of the files, GitHub runs a program called Astro. Astro reads every recipe and writes out a finished web page for each one, plus the recipe box, the menus, and the search. Then GitHub Pages puts those pages online at [cconway1-stevens.github.io/conway-cookbook](https://cconway1-stevens.github.io/conway-cookbook/).
3. **Your browser does the rest.** Searching the recipe box, ticking off ingredients, building a menu, cook mode timers and read-aloud all happen on your own phone or computer. What you save (your menu, your "to cook" list, your notes and photos) stays in that browser and is never sent anywhere.
4. **A few helpers run behind the scenes.** When a recipe changes, a GitHub robot asks a nutrition service called Spoonacular to estimate the Nutrition Facts and saves the answer. When the site is published, another robot records the read-aloud voice for cook mode. A third can copy a recipe from another website, as a draft for someone to check before it goes in the book.
5. **Nothing goes live without a review.** New recipes and menus arrive as a draft change on GitHub. They only appear on the site once someone with access merges them.

```mermaid
flowchart LR
    A["Recipe files<br/>on GitHub"] -->|"saved to main"| B["GitHub builds<br/>the pages"]
    B --> C["GitHub Pages<br/>puts them online"]
    C --> D["Your phone or<br/>computer"]
    D -->|"menus, notes,<br/>photos you add"| E[("Saved in<br/>your browser only")]
```

## The full guide, for developers

The guide follows **[arc42](https://arc42.org/overview)**, a widely used template for documenting software architecture, with diagrams drawn in the **[C4 model](https://c4model.com/)** style (context, containers, components). Every diagram is written in [Mermaid](https://mermaid.js.org/), so GitHub draws it right on the page and anyone can edit it as text.

| Document | What it covers |
| --- | --- |
| [Architecture (arc42)](architecture.md) | Goals, constraints, C4 context, container and component diagrams, deployment, key decisions, quality goals, risks, and a glossary |
| [Data flow](data-flow.md) | How information moves: from recipe file to page, nutrition, narration, importing, publishing menus, and sequence diagrams for the main things visitors do |
| [Data model](data-model.md) | Class diagrams for recipes, menus, site settings and nutrition, every file format, and everything kept in the browser |
| [API and URL reference](api.md) | Every page address, the JSON and image endpoints, query and share-link formats, the GitHub workflows, and the outside services |
| [Pages and wireframes](pages.md) | Each page of the site, what it is for, the parts on it, and a wireframe of its layout |
| [Tech stack and operations](tech-stack.md) | Every tool, library and file format, the folder layout, and how to run, test, build and deploy |
| [Micro-interactions](micro-interactions.md) | The design notes for the small animations, written earlier |

### Where to start

- **New to the code:** read [Architecture](architecture.md) sections 1 to 5, then [Tech stack](tech-stack.md) to get it running.
- **Adding a recipe or menu:** the main [README](../README.md#add-a-recipe) has the steps; [Data model](data-model.md) has every field.
- **Changing a page:** find it in [Pages and wireframes](pages.md), which names the source file and scripts behind each one.
- **Debugging nutrition, narration or the importer:** see [Data flow](data-flow.md).

### Keeping these docs current

These documents describe the code as of December 2026. When you add a page, a field, an endpoint or a workflow, update the matching document in the same pull request. The diagrams are text, so they change like any other file.

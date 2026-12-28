# Cookbook print audit

## Scope and architecture

The print entry points are the recipe card (optional photo, family notes/story,
extra explanations, and Nutrition Facts), the menu builder's table menu, its
shopping list in both per-recipe and grocery-aisle views, and the published
menu pages. Native browser printing uses the same print stylesheet. No PDF
generation service, external account, or runtime pagination library is used.

- `src/print.css` is the shared Letter-sized print layer. The compact format
  uses 12 pt sans-serif body text; large print uses at least 18 pt body text,
  20 pt subheads and 22–24 pt headings, black text and white paper, a single
  column and extra pages rather than reduced font size.
- `PrintOptions.astro` and `src/scripts/print.ts` share format and content
  choices. Only the format preference is remembered in this tab's session
  storage; nothing is transmitted. Browser print preview can save a PDF.
- Ingredients, directions, allergen warnings, safety instructions and recipe
  notes are always printed. Source attribution remains visible. Extra Why
  explanations are optional only when the exact text has been reviewed as
  explanatory; unfamiliar or changed text is printed by default. This preserves
  the sausage's 160°F instruction and other safety tips.
- The page flow no longer forces nutrition to a separate sheet. The optional
  label retains values, estimate qualifications and source attribution, with
  no decorative package barcode or duplicate ingredient statement.
- Shopping print builds a temporary static semantic article from the actual
  selected list. It keeps ingredient names, amounts, source recipe details
  and checked/unchecked state. Screen checkboxes remain unchanged, then the
  temporary document is removed after print preview. This avoids browser PDF
  tagging omissions for dynamic checkbox labels and hidden tabs.
- Before print, ingredient conversion controls become plain text, headings are
  normalized to real document headings, and large-print ingredient headings
  are grouped with the first item. The original screen elements are restored
  after preview. Published menus share the same clean print design; standard
  menu print optionally retains the selected paper colors.

## Reproduce the audit

Build the site first. Install the browser driver only in a QA environment,
not as a production dependency. Use your installed Chrome/Chromium binary
or a Playwright-installed browser.

```sh
npm ci
npm run build
# With Playwright installed in a separate temporary QA directory:
PLAYWRIGHT_MODULE=/path/to/node_modules/playwright/index.mjs \
CHROME_PATH=/path/to/chrome \
PRINT_OUTPUT_DIR=/path/to/print-audit \
node scripts/test-print-layouts.mjs
# Omit CHROME_PATH if using a Playwright-installed browser.
# Set PRINT_NO_SANDBOX=1 only for an isolated runner that requires it.
python scripts/audit-print-pdfs.py /path/to/print-audit
```

The harness exercises the actual print buttons on every recipe, standard and
large, both shopping-list views and published menu pages. It also exercises
optional recipe content, decorative menu paper, native print and the mobile
print dialog. The Chrome DevTools PDF output requests Letter, tags and outline.
Speech APIs are mocked only for this isolated test; no microphone is captured.

The Python audit (Poppler `pdfinfo`/`pdftotext` and PyMuPDF required) checks
page geometry, tag presence, ingredient text and group headings, direction
titles, safety temperatures, recipe note headings, large-print font metrics,
shopping text/state and page-bound text boxes. Sparse final pages and possible
text-box intersections are review diagnostics rather than reasons to remove
essential content. No PDF artifacts are committed.

## Baseline and verified improvements

Representative actual Chromium PDF page counts before and after the shared
print design:

| Printout | Before | Draft |
| --- | ---: | ---: |
| Fresh lemonade | 1 | 1 |
| Mom's French toast | 1 | 2 |
| Apple crumble pie | 2 | 2 |
| Apple pie with image and nutrition | 4 | 3 |
| Shrimp jambalaya | 1 | 2 |
| Jambalaya with image and nutrition | 4 | 3 |
| Builder table menu | 1 | 1 |
| Shopping list by recipe | 4 | 2 |
| Grocery list by aisle | 5 | 3 |
| Published Sunday Supper | 1 | 1 |

The earlier short French toast and jambalaya prints omitted substantive notes;
preserving those notes can add a page. The old jambalaya extras print had an
isolated seasoning fragment and a forced new nutrition page. The rebuilt
layout retains the complete ingredients and notes, flows nutrition naturally,
and removes duplicated decorative content. The grocery list's prior crowded
columns were replaced with a readable checklist and real tagged list
structure. Large Sunday Supper was reflowed to one high-contrast page; the
Sweet Potato Chorizo Breakfast Bake's large-print ingredient heading was
verified together with the opening items, not isolated at the page bottom.

The final portable harness generated **91 actual tagged Letter PDFs**:
38 recipe pages in both formats, both published menus and builder menu,
both shopping views in both formats, optional recipe content, decorative menu,
and native print; the mobile print dialog fit 320/390/430 CSS-pixel viewports.
The aggregate text/geometry audit reported **zero errors**, no clipped text
boxes or detected overlaps, and actual large-print minimum text size **18.0 pt**.
All 64 grocery rows and all 105 by-recipe list rows matched their own semantic
tagged list items in both print formats (including checked state). Eight
short-final-page diagnostics contain real remaining instructions/notes;
seven are large-print outputs and one is an ordinary spaghetti recipe.
These are intentionally retained instead of shrinking text. The final
semantic shopping output was also inspected with `pdfinfo -struct-text`: it
contains H1/H2 and list-item text and quantities, not just a nominal
“Tagged: yes” flag. The 18 pt large-print text metric and the recipe-only
160°F cooking warning were verified from the actual PDFs.

## Accessibility limitations

This is an accessible HTML and large-print design informed by document
heading, reading-order, and large-print guidance. It is **not a claim of ADA,
PDF/UA or WCAG certification**. Chromium's tagged PDF exporter can produce
structure warnings depending on the PDF parser, and browser/printer export
behavior varies. Reader testing with real assistive technology and physical
printouts remains necessary for formal accessibility validation. Avoid
shrinking a large-print document simply to fit one page.

### Final combined cookbook verification

The combined nutrition + print source (including the final grayscale/Arial overrides) was rebuilt and processed independently: **91 actual tagged US Letter PDFs; 0 automated content, tag, page-size or minimum-font errors; 0 clipping; 0 text-overlap diagnostics.** Large-print minimum measured font size was 18.0 pt; the 38 × 2 recipe modes, menu and shopping variants, optional extras and native print all rendered. The mobile print dialog fit 320, 390 and 430 px. Ten short continuation pages were visually inspected: all contained real instructions, source attribution, notes or shopping rows (7 large-print, 3 standard). They are not blank pages. Additional pages are intentional when preserving readable font size and required content. A physical printer, Safari native PDF tagging and assistive-technology reading order remain device-dependent.

# Cookbook print design and accessibility

## Research and decision

Use a single native CSS paged-media print layer and shared format/preferences controls, rather than multiple content-specific print engines. The site is static and its menu and shopping list are generated in the browser, so a server-side renderer would introduce network/backend requirements or duplicate live state. Use open-source Playwright/Chromium plus Poppler to generate and inspect actual PDFs in regression tests.

| Approach | Fit |
| --- | --- |
| Native CSS print media, page size, break-inside/after and widows/orphans | Best fit: browser prints the existing semantic HTML and dynamic on-device state. Requires pagination QA across formats; paper size and system print settings vary. |
| Paged.js | Open-source DOM pagination and print preview, helpful for long books and advanced running headers. Adds a DOM-transforming JavaScript polyfill; the cookbook mostly needs correct basic fragmentation and less spacing, not these advanced features. Keep as fallback if measured print results warrant it. |
| Vivliostyle | Open-source browser and CLI typesetting, strong for books, EPUB and PDF. Extra runtime or build infrastructure is not justified for personalized short printouts. |
| WeasyPrint | Open-source HTML/CSS PDF generation, useful for static exported content; not directly suited to browser-generated dynamic shopping lists without serializing state or adding a service. |
| Playwright | Development-only Chromium print tests with tagged and outline options, plus repeatable PDF outputs and screenshot inspections. Not required by visitors. |
| veraPDF | Open-source PDF/UA machine-verifiable validation if downloadable conforming PDFs become a separate product goal; machine checks alone cannot prove reading order or full accessibility. |

## Print modes and accessibility targets

- Regular: US Letter, practical margins and readable text, use continuous flow and let long content flow across pages. Keep headings with the next content, avoid splitting short list items or steps, don't keep a giant section together or force a full page for optional nutrition.
- Large print: single-column, at least 18-point sans-serif text, bold clear headings, black type on white, avoid decorative background or italics, no color-only information. Larger page count is expected and should not be suppressed through shrink-to-fit.
- Retain semantic heading hierarchy, list structure, table semantics, accessible descriptions and the source order (ingredients before directions), even on printed PDF. Preserve food safety and allergy warnings. Provide meaningful choices before print and retain the existing browser print fallback.
- Browser Save as PDF and printer output vary, particularly Safari and OS print settings. Tagged output from Chromium is an accessibility aid, not a guarantee of PDF/UA or ADA compliance. Confirm reading order and headings with a PDF viewer or screen reader before making a conformance claim.

## Evidence and QA

- Inventory recipe print (photo, notes, nutrition options), builder menu, grocery and by-recipe shopping list, published menus; also exercise native Cmd/Ctrl+P where applicable.
- Produce US Letter PDFs in compact and large-print modes using the real entry point, not just screen layout screenshots. Check page counts, no clipped or missing text, step order, allergen warnings, selectable text, tagged structure and representative page breaks. Visually inspect short, long and photo/notes/nutrition recipes plus sparse and dense menu/shopping examples. Avoid forcing every printout onto one sheet.
- Compare against baseline page counts and inspect actual printed pages. Keep print style/controls shared so design adjustments flow to every print type.
- Actual tagged export, screen-reader experience and margins depend on the user's browser and printer; label the large-print option accurately, not as blanket legal compliance.

## Primary references

- [MDN: printing](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Media_queries/Printing), [paged media](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Paged_media), [break-inside](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/break-inside).
- [Paged.js project](https://pagedjs.org/en/about/), [Vivliostyle documentation](https://vivliostyle.org/docs/user-guide/index.html), [WeasyPrint project](https://weasyprint.org/).
- [American Printing House for the Blind large-print guidance](https://www.aph.org/resources/large-print-guidelines/) recommends 18-point or larger and sans-serif fonts; [Library of Congress NLS large-print guide](https://www.loc.gov/nls/services-and-resources/informational-publications/large-print-materials/).
- [W3C PDF reading order](https://www.w3.org/WAI/WCAG22/Techniques/pdf/PDF3.html) and [PDF heading tags](https://www.w3.org/WAI/WCAG21/Techniques/pdf/PDF9.html).
- [Playwright page.pdf API](https://playwright.dev/docs/api/class-page#page-pdf), [veraPDF validation](https://docs.verapdf.org/validation/).

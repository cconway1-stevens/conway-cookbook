# Cookbook release checks

This is a technical checklist, not a legal opinion or a legal-compliance certificate. Review practices again before enabling accounts, analytics, marketing, a contact form, payments, uploads to a server, new external media or services, or collecting health-related information.

## Data flow review

- GitHub Pages serves static HTML/assets. The host logs visitor IP addresses for security. See [GitHub Pages data collection](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection) and [GitHub privacy](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).
- Browser preferences, menu, notes, cooking/academy progress and saved recipes live in browser storage; local gallery files/captions live in IndexedDB. Reading help's v1.7.0 dependency can fall back to a functional preference cookie (`accweb`, 365 days) when local storage fails; requests to the host can include that cookie. The allergy filter uses session storage and is omitted from URLs/share payloads. Never move medical preferences to server analytics/storage. Search queries may appear in the URL and browser history.
- Share links encode menu data in the fragment; not encryption. GitHub submissions (including drafts and history) are public. Audio/video metadata differs from cleaned/resized still photos.
- Microphone listening is optional. On-device recognition when possible; explicitly enabled browser speech recognition can use a remote browser service. No cookbook audio/transcript upload or storage. Cook mode read-aloud uses local voices or recordings; the separate reading-help dependency may fall back to browser-selected remote text-to-speech. Local readable font URLs override the widget's remote defaults; its optional remote audit engine requires explicit developer-mode enablement (not set here). External media is click-to-load.
- No visitor analytics, advertising trackers, user accounts or cookbook-operated visitor database in the reviewed source. Re-verify actual browser requests (including accessibility widget and enabled features) after changes. Do not mistake a static source audit for complete runtime coverage.

## Before publishing

- Verify provenance of recipe steps, source credits, photos, drawings, recordings and scanned clippings. Attribution does not grant reproduction rights. Obtain permission where necessary, especially for identifiable people and minors; never publish originals containing private details. A public repository is not a general open-source license. See [US Copyright Office](https://www.copyright.gov/help/faq/faq-protect.html) and [GitHub repository licensing](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository).
- Nutrition estimates: use appropriately licensed independent recipe inputs. [USDA FoodData Central](https://fdc.nal.usda.gov/api-guide/) is CC0/public-domain and requests credit. Download its datasets or perform build-only requests using a private secret, not a static client key. Record food IDs, dataset revision, ingredient grams, cooking adjustments and calculation basis. Missing nutrient values remain unknown, and any ingredient change must invalidate the fingerprint until re-reviewed. Never assume a commercial API permits persistent publication or that saved source labels prove provenance. [FDA nutrition guidance](https://www.fda.gov/food/nutrition-facts-label/whats-nutrition-facts-label) and [allergen guidance](https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/food-allergies) inform approximate labels and user warnings; this is not regulated packaged-food certification. Cross-contact and brand-specific subingredients cannot be guaranteed.
- Use a real thermometer and storage guidance; check food-safety directions. See [FoodSafety.gov](https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures).
- Keep footer privacy, use/safety, nutrition and accessibility links visible and usable in both themes and narrow layouts. Make sure public issue pages warn users against sharing sensitive details. Choose and monitor a private project contact before soliciting any personal information.
- Keep the static site HTTPS-only; do not put secrets or private material into repo branches/history. Repository access settings, 2FA, secret scanning, dependency advisories, and backup/incident handling should be reviewed by the maintainer.
- Don't imply that a preference widget or automated score guarantees accessibility. Manually exercise keyboard focus, dialogs, labels, zoom/reflow, contrast, and mobile VoiceOver/Safari at meaningful viewport widths. See [DOJ web accessibility guidance](https://www.ada.gov/web-guidance/) and [W3C evaluation tools](https://www.w3.org/WAI/test-evaluate/tools/selecting/).

## Repeatable open-source checks

```sh
npm ci --omit=dev
npm run build
node scripts/audit-policies.mjs
node --test scripts/test-allergens.mjs
npm audit --omit=dev --audit-level=high
npx --yes --package=@lhci/cli@0.15.1 lhci autorun
```

The regular PR workflow runs these checks. Static policy checks fail if a built page loses a key policy link or starts markup-based remote resource requests. Lighthouse samples the home, recipe, menu, privacy and safety pages, including automated accessibility rules; warnings must be reviewed, not treated as legal clearance. npm audit reports known dependency vulnerabilities; review and fix applicable advisories rather than applying blind force upgrades. The build publishes installed dependency license texts in `dist/licenses/third-party-notices.txt`. Missing license text warnings require manual license review, especially for assets actually delivered to visitors. Dependency license metadata is not itself legal compliance.

## Scope and escalation

Check [New Jersey P.L. 2023 c.266](https://pub.njleg.state.nj.us/Bills/2022/PL23/266_.HTM), including applicability thresholds, and amendments [P.L. 2026 c.25](https://pub.njleg.state.nj.us/Bills/2026/AL26/25_.HTM), including a prohibition on sensitive-data sales regardless of audience count. See [FTC guidance on data handling](https://www.ftc.gov/business-guidance/resources/protecting-personal-information-guide-business), [COPPA](https://www.ftc.gov/business-guidance/resources/childrens-online-privacy-protection-rule-six-step-compliance-plan-your-business), and [GDPR Article 3](https://eur-lex.europa.eu/eli/reg/2016/679/oj). Applicability depends on operator, audience, actual data processing, purpose and scale; review with counsel before expanding features. Do not claim to be exempt from all privacy or accessibility laws merely because the cookbook is small or static. Keep data collection minimal and notices aligned with reality.

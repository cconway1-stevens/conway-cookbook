# Cookbook micro-interaction map

The goal is a physical, calm recipe box: animation should clarify where a control originated, what was selected, or whether an action actually completed. The 10 reference techniques are mapped onto existing features rather than added everywhere. No new motion dependency or network service is required.

| Reference | Cookbook surface | Implementation / decision |
|---|---|---|
| Toggle squash | Settings switches, recipe-box filter chips, add/save controls | Retain native state; add restrained press feedback, respecting reduced motion. |
| Hold to confirm | Menu builder: Clear menu; home Rolodex | Clear dishes uses an accessible native confirmation dialog with a cancel default and existing Undo. No mandatory timed gesture. Home already supports holding to flip cards, with tap as an equivalent. |
| Magnetic button | Header search submit icon | Attract the icon a few pixels only on fine-pointer desktop hover; the actual hit target never moves. Touch and keyboard retain standard behavior. |
| Tap pill glide | Menu builder tabs, shopping list view toggle, recipe/nutrition tabs, home Rolodex filters | Lightweight travelling accent follows the current semantic selected state; existing selected fills and accessible labels remain independent. |
| Skeleton handoff | Shopping list, where recipe ingredient JSON is actually fetched | Delay decorative placeholders until a real wait; clean handoff when all requests resolve; cached or empty lists do not pretend to load. Existing static recipe pages do not need skeletons. |
| Button to progress | Copy menu link / copy shopping list; reading help | Pending and completed clipboard labels, real browser action and accessible feedback; a reading-help spinner uses its existing busy state. Real shopping-list fetch progress is counted recipe by recipe. |
| Origin-aware menu | Site header dropdowns, recipe-box filter panel, save/print/share area | The panel appears from its triggering summary, including when mobile navigation is aligned to a parent. Native disclosure/focus behavior is unchanged. |
| Search expand | Header and recipe-box search | Expand only at a spacious desktop width; on mobile preserve layout, clear focus styling and full-size hit areas. |
| Velocity tilt | Menu builder dish drag | Very small bounded tilt follows horizontal motion during actual native drag; no scroll-driven or device-sensor motion. Keyboard move arrows remain equivalent. |
| Liquid heart | Save to cook list on recipe cards and recipe details | Preserve the real browser-local selection and pressed state; fill the outline briefly on save. Keep the text label; no fake success state. |

## Accessibility and verification

All new motion respects system reduced motion. JavaScript motion additionally checks the cookbook's Pause motion setting, and styles explicitly cover that class. Static semantics and colors do not depend on an animation. The menu-clear action retains Undo and offers a standard untimed keyboard/touch confirmation. Shopping list status announces useful events, not every decorative placeholder. Mobile layouts retain existing hit areas, and print removes decorative controls.

Research: [W3C WCAG animation from interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions), [W3C pointer cancellation](https://www.w3.org/WAI/WCAG22/Understanding/pointer-cancellation), [W3C input modalities](https://www.w3.org/WAI/WCAG22/Understanding/input-modalities.html), [MDN reduced motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40media/prefers-reduced-motion), [MDN transitions](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Transitions), [MDN transform origin](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/transform-origin), [MDN CSS performance](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Performance/CSS).

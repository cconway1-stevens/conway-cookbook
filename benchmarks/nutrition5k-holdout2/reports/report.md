# Nutrition5k measured holdout 2

Selected 100 additional IDs from 5,006 rows, >=3 distinct positive component IDs. Excluded all prior 100 IDs and any detected same-plate group; conservative graph joins scans within 600s at same cafe when two or more shared IDs and one component set is subset of other or Jaccard >=0.8. Disjoint groups within new cohort; previous 100 cover 92 detected groups, 2,417 eligible new rows. SHA-rank holdout2:dish ID, first one per group. This may overblock different meals and cannot prove no undocumented same-plate relation. Freeze SHA  a716fdb529f3163c805d08059d721cb6bafbf5764a073e274868a2b97da97f02. No cases swapped. 27 novel names; old accepted/conditional/unknown decisions frozen, only novel name sources assigned. 860 positive component occurrences, 361 high-confidence generic, 383 provisional proxies and 116 unmapped.

| Mode | Dishes | Available / 400 | Strict ±5% | Practical |
|---|---:|---:|---:|---:|
| Higher-confidence generic | 2 | 8 | 6 | 8 |
| Complete conditional incl higher-confidence | 34 | 136 | 88 (64.7%) | 98 (72.1%) |
| Conditional-only | 32 | 128 | 82 (64.1%) | 90 (70.3%) |

Two higher-confidence dishes both fruit: pears/grapes/mandarin oranges (fat 0.553 vs 0.494g relative fail) and pineapple/lemon/orange (fat 0.241 vs 0.221g relative fail); every other field passes strict. Practical floor max(5%, 2 kcal or 0.5g). Not a cooking-method or multi-meal confidence validation. 392 withheld high confidence and 264 withheld generic; each unavailability includes reason. Five selected cafe2 rows have invalid macro totals and explicitly held before scoring, all 400 fields retained. Across entire source every ingredient-level value is weight × reference coefficient to floating precision, so the new measured holdout remains shared USDA lineage, not independent lab evidence. 

Most frequent unmapped component occurrences: mixed greens 12, wheat berry 12, cheese pizza 8, beef 7, fish 7, squash 7, berries 5, roasted potatoes 5, pork 5, country rice 4. Exact composite ingredients and product IDs needed. Per-field results include known subtotal separated from valid complete scenario estimates, input grams and exact USDA FDC IDs.

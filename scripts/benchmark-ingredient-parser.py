#!/usr/bin/env python3
"""Optional diagnostic. In isolated venv install ingredient-parser-nlp==2.11.0.

Use reviewed benchmark mappings as a comparison, not training targets. No external requests or production updates.
"""
import json,pathlib
from ingredient_parser import parse_ingredient, __version__
root=pathlib.Path(__file__).resolve().parent
fixture=json.loads((root/'fixtures/usda-benchmark.json').read_text())
creators=json.loads((root/'../src/data/creator-nutrition.json').read_text())
print('Ingredient Parser',__version__)
quantified=matches=0
for recipe,review in fixture['recipes'].items():
    for item in review['items']:
        parsed=parse_ingredient(item['line'],foundation_foods=True)
        expected={c['fdc'] for c in item.get('components',[])}
        found={f.fdc_id for f in parsed.foundation_foods}
        if expected: quantified+=1;matches+=bool(expected & found)
        print(json.dumps(dict(recipe=recipe,line=item['line'],expected=sorted(expected),matches=[{'fdc':f.fdc_id,'name':f.text,'confidence':f.confidence} for f in parsed.foundation_foods],amounts=[a.text for a in parsed.amount])))
print(f'{matches}/{quantified} quantified reference lines match a reviewed FDC ID exactly; different IDs require human review, not automatic rejection.')
count=unmatched=unmeasured=0
for recipe,review in creators.items():
    for line in review['lines']:
        v=parse_ingredient(line,foundation_foods=True)
        count+=1; unmatched+=not bool(v.foundation_foods); unmeasured+=not bool(v.amount)
        print(json.dumps(dict(recipe=recipe,line=line,amounts=[a.text for a in v.amount],matches=[{'fdc':f.fdc_id,'name':f.text,'confidence':f.confidence} for f in v.foundation_foods])))
print(f'{count} creator lines: {unmatched} unmatched; {unmeasured} with no measured amount. These diagnostic suggestions never alter creator macros.')

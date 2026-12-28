#!/usr/bin/env python3
"""Verify source-backed ingredient fixture against pinned official USDA downloads.
Manufacturer facts are separately transcribed and linked, not an FDC assertion.
"""
import pathlib,json,csv,io,zipfile,hashlib,urllib.request
root=pathlib.Path(__file__).resolve().parent
d=json.loads((root.parent/'src/data/ingredient-nutrient-sources.json').read_text())
sources=[
('USDA SR Legacy','https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip','b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0'),
('Foundation','https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_foundation_food_json_2026-10-29.zip','dd414cc9f1a132626bad354ef6655972c78b44aff14f16114dc899708663c579'),
('FNDDS','https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_survey_food_json_2024-10-31.zip','dfb06ae7ddc397ccd570b91c14b75438ab2ba39f64f22d321f61d4a52a77f3eb')]
ids={'1018':'Alcohol','1008':'Calories','1003':'Protein','1004':'Fat','1005':'Carbohydrates','1093':'Sodium','1079':'Fiber','1258':'Saturated Fat','1257':'Trans Fat','1253':'Cholesterol','2000':'Sugar','1235':'Added Sugar','1114':'Vitamin D','1087':'Calcium','1089':'Iron','1092':'Potassium'}
def normalized(ns):
 energy=next((k for k in ('2048','2047','1008') if k in ns),None)
 n={v:ns[k] for k,v in ids.items() if k in ns}
 if energy:n['Calories']=ns[energy]
 return n
def check(f,actual):
 expected=dict(f['nutrients'])
 if f.get('addedSugarProvenance') and 'Added Sugar' not in actual:expected.pop('Added Sugar',None)
 assert all(k in actual and abs(actual[k]-v)<1e-8 for k,v in expected.items()),(f['fdcId'],expected,actual)
for kind,url,sha in sources:
 b=urllib.request.urlopen(url,timeout=60).read();assert hashlib.sha256(b).hexdigest()==sha
 z=zipfile.ZipFile(io.BytesIO(b));matches={str(v['fdcId']):(k,v) for k,v in d['foods'].items() if v['type']==kind}
 if kind=='USDA SR Legacy':
  def rows(n):return csv.DictReader(io.TextIOWrapper(z.open(next(x for x in z.namelist() if x.endswith('/'+n+'.csv'))),encoding='utf-8-sig'))
  actual={i:{} for i in matches};conflict=set()
  for x in rows('food_nutrient'):
   i,k=x['fdc_id'],x['nutrient_id']
   if i not in actual or not x['amount']:continue
   val=float(x['amount'])
   if k in actual[i] and actual[i][k]!=val:conflict.add((i,k))
   actual[i][k]=val
  for i,k in conflict:actual[i].pop(k,None)
  for x in rows('food'):
   if x['fdc_id'] in matches:assert x['description']==matches[x['fdc_id']][1]['description']
  for i,(_,f) in matches.items():check(f,normalized(actual[i]))
  p={x['id']:x for x in rows('food_portion')}
  for i,v in d['portions'].items():
   if str(v['id']) in matches:
    assert i in p and p[i]['fdc_id']==str(v['id']) and float(p[i]['gram_weight'])==v['grams'],i
 else:
  raw=json.loads(z.read(next(n for n in z.namelist() if n.endswith('.json'))))
  found={str(x['fdcId']):x for x in next(iter(raw.values())) if str(x['fdcId']) in matches}
  assert set(found)==set(matches)
  for id,(alias,f) in matches.items():
   x=found[id];assert f['description']==x['description'];ns={str(n['nutrient']['id']):n.get('amount') for n in x['foodNutrients'] if n.get('amount') is not None};check(f,normalized(ns))
   # FNDDS yogurt cup alias retains exact record ID in its description.
   for p,v in d['portions'].items():
    if str(v['id'])==alias:
     assert any(q.get('gramWeight')==v['grams'] and str(q.get('id')) in v['description'] for q in x.get('foodPortions',[])),p
 print(kind,len(matches),'source records verified')
print('Manufacturer label facts require manual package-version review:',sum(v['type']=='Manufacturer nutrition label' for v in d['foods'].values()))

#!/usr/bin/env python3
"""Re-extract the candidate nutrient records from pinned public USDA files. No API keys."""
import json,io,zipfile,urllib.request,hashlib,pathlib,csv
root=pathlib.Path(__file__).resolve().parent
f=json.loads((root/'fixtures/usda-upgrade-benchmark.json').read_text())
names={'1003':'Protein','1004':'Fat','1005':'Carbohydrates','1093':'Sodium','1079':'Fiber','1258':'Saturated Fat'}
for s in f['upgradeSources']:
 data=urllib.request.urlopen(s['url'],timeout=60).read()
 assert hashlib.sha256(data).hexdigest()==s['hash'],s['type']
 z=zipfile.ZipFile(io.BytesIO(data));raw=json.loads(z.read(next(n for n in z.namelist() if n.endswith('.json'))));rows=next(iter(raw.values()))
 ids={int(i):x for i,x in f['foods'].items() if x.get('provenance',{}).get('type')==s['type']}
 seen=set()
 for row in rows:
  id=row['fdcId']
  if id not in ids:continue
  seen.add(id);ns={str(n['nutrient']['id']):n.get('amount') for n in row['foodNutrients']}
  energy=next(n for n in ['2048','2047','1008'] if ns.get(n) is not None)
  actual={v:ns[k] for k,v in names.items() if ns.get(k) is not None};actual['Calories']=ns[energy]
  assert actual==ids[id]['nutrients'], (id,actual,ids[id]['nutrients'])
  assert row['description']==ids[id]['description']
  assert int(energy)==ids[id]['provenance']['energyNutrient']
 assert seen==set(ids)
 print(s['type'],len(ids),'candidate records verified')
# Verify sweetened shredded coconut from same SR Legacy public archive.
url=f['source'];b=urllib.request.urlopen(url,timeout=60).read();assert hashlib.sha256(b).hexdigest()==f['archiveSHA256'];z=zipfile.ZipFile(io.BytesIO(b))
def rows(n):
 p=next(x for x in z.namelist() if x.endswith('/'+n+'.csv'));return csv.DictReader(io.TextIOWrapper(z.open(p),encoding='utf-8-sig'))
name=next(x['description'] for x in rows('food') if x['fdc_id']=='168586');assert name==f['foods']['168586']['description']
actual={};ns={**names,'1008':'Calories'}
for x in rows('food_nutrient'):
 if x['fdc_id']=='168586' and x['nutrient_id'] in ns and x['amount']:actual[ns[x['nutrient_id']]]=float(x['amount'])
assert actual==f['foods']['168586']['nutrients'];print('SR Legacy sweetened shredded coconut verified')

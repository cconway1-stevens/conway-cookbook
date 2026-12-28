#!/usr/bin/env python3
"""Offline FDC candidate suggestions and exact reviewed record extraction from a local USDA archive.
Search results are suggestions only; choose and review an explicit food ID/portion before adding data.
"""
import argparse,zipfile,json,csv,io,hashlib
p=argparse.ArgumentParser();p.add_argument('archive');p.add_argument('query',nargs='*');p.add_argument('--id',type=int,help='Extract one exact FDC food record and its official portion weights as JSON');a=p.parse_args()
terms=[x.lower() for x in a.query]
with open(a.archive,'rb') as f:b=f.read()
sha=hashlib.sha256(b).hexdigest();z=zipfile.ZipFile(io.BytesIO(b))
names={'1008':'Calories','1003':'Protein','1004':'Fat','1005':'Carbohydrates','1093':'Sodium','1079':'Fiber','1258':'Saturated Fat','1257':'Trans Fat','1253':'Cholesterol','2000':'Sugar','1235':'Added Sugar','1114':'Vitamin D','1087':'Calcium','1089':'Iron','1092':'Potassium'}
def csvrows(n):
 path=next(x for x in z.namelist() if x.endswith('/'+n+'.csv'));return csv.DictReader(io.TextIOWrapper(z.open(path),encoding='utf-8-sig'))
is_csv=any(n.endswith('/food.csv') for n in z.namelist())
if is_csv:
 rows=list(csvrows('food'));items=[(r['fdc_id'],r['description'],r['data_type']) for r in rows]
else:
 raw=json.loads(z.read(next(n for n in z.namelist() if n.endswith('.json'))));kind=next(iter(raw));rows=raw[kind];items=[(r['fdcId'],r['description'],kind) for r in rows]
if a.id:
 item=next((x for x in items if int(x[0])==a.id),None)
 if item is None:raise SystemExit('Food ID not in archive.')
 nutrients={};portions={};energy_id='1008'
 if is_csv:
  raw_values={};conflict=set()
  for r in csvrows('food_nutrient'):
   if int(r['fdc_id'])!=a.id or not r['amount']:continue
   k=r['nutrient_id'];v=float(r['amount'])
   if k in raw_values and raw_values[k]!=v:conflict.add(k)
   raw_values[k]=v
  for k in conflict:raw_values.pop(k,None)
  energy_id=next((k for k in ['2048','2047','1008'] if k in raw_values),None)
  nutrients={v:raw_values[k] for k,v in names.items() if k in raw_values}
  if energy_id:nutrients['Calories']=raw_values[energy_id]
  for r in csvrows('food_portion'):
   if int(r['fdc_id'])==a.id and r['gram_weight']:portions[r['id']]={'id':a.id,'grams':float(r['gram_weight']),'description':r['modifier'] or r['portion_description'],'amount':float(r['amount'] or 1)}
 else:
  row=next(r for r in rows if r['fdcId']==a.id)
  raw_values={};conflict=set()
  for n in row['foodNutrients']:
   if n.get('amount') is None:continue
   k=str(n['nutrient']['id']);v=n['amount']
   if k in raw_values and raw_values[k]!=v:conflict.add(k)
   raw_values[k]=v
  for k in conflict:raw_values.pop(k,None)
  energy_id=next((k for k in ['2048','2047','1008'] if k in raw_values),None)
  nutrients={v:raw_values[k] for k,v in names.items() if k in raw_values}
  if energy_id:nutrients['Calories']=raw_values[energy_id]
  for r in row.get('foodPortions',[]):
   if r.get('gramWeight'):portions[str(r['id'])]={'id':a.id,'grams':r['gramWeight'],'description':r.get('portionDescription') or r.get('modifier') or 'see source record','amount':r.get('amount') or 1}
 record={'description':item[1],'type':item[2],'basisGrams':100,'fdcId':a.id,'source':f'https://fdc.nal.usda.gov/food-details/{a.id}/nutrients','archiveSHA256':sha,'energyNutrient':energy_id,'nutrients':nutrients}
 print(json.dumps({'foods':{str(a.id):record},'portions':portions},indent=2))
else:
 if not terms:raise SystemExit('Supply search terms or --id')
 print('Archive SHA256:',sha)
 def rank(d):return sum(t in d.lower() for t in terms)
 for id,d,t in sorted(items,key=lambda x:(-rank(x[1]),x[1]))[:30]:
  if rank(d)>0:print(id,t,d)
 print('Suggestions only: review raw/cooked state, food identity, brand, edible weight and portion record before adding a mapping. Use --id to extract a selected record.')

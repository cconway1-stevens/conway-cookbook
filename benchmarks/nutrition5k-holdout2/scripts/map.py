import base64,gzip
import csv,io,json,zipfile,sys,hashlib
from pathlib import Path
B=Path(__file__).resolve().parents[1]
Z=Path(sys.argv[1])
z=zipfile.ZipFile(Z)
def rd(n):return csv.DictReader(io.TextIOWrapper(z.open(next(x for x in z.namelist() if x.endswith('/'+n))),encoding='utf8'))
# Higher confidence single-ingredient identity, generic cultivar/form as noted.
# No source reference nutrient values used. All weights are measured source masses.
old=json.loads(gzip.decompress(base64.b64decode((B.parent/'nutrition5k/fixtures/mapping-frozen.json.gz.b64').read_bytes())))['identityMap']
accepted=dict(old['accepted']);generic=dict(old['conditional'])
# New names only, independent source ID lookup; no prior unknown promoted.
accepted.update({'tomatillo':168566,'jicama':170073,'nopales':168571,'honey':169640,'mangos':169910,'figs':173021,'celery':169988})
generic.update({'bulgur':170287,'potato chips':169677,'celery root':170400,'tuna':172006,'brisket':168665,'mashed potatoes':168555,'ground turkey':171506,'eggs':173424,'chayote squash':170402,'parsnips':170417,'bagels':174899,'cream cheese':173418,'couscous':169700,'turkey':171481,'tatsoi':169256})
# Tatsoi is not mustard greens; no equivalent selected.
generic.pop('tatsoi')
nutrient={'1008':'Calories','1004':'Fat','1005':'Carbohydrates','1003':'Protein'}
ids={str(x) for x in list(accepted.values())+list(generic.values())}
foods={r['fdc_id']:{'description':r['description'],'nutrients':{}} for r in rd('food.csv') if r['fdc_id'] in ids};assert set(foods)==ids
for r in rd('food_nutrient.csv'):
 if r['fdc_id'] in foods and r['nutrient_id'] in nutrient and r['amount']:foods[r['fdc_id']]['nutrients'][nutrient[r['nutrient_id']]]=float(r['amount'])
UNIT={'Calories':'kcal','Fat':'g','Carbohydrates':'g','Protein':'g'}
recipes={}
for r in json.load(open(B/'fixtures/predeclared.json')):
 items=[]
 for i,x in enumerate(r['items']):
  if x['grams']<=0:continue
  name=x['name'];line=f"{i+1}: {name or '[unnamed ingredient]'} ({x['grams']} g)"
  if name in accepted: item=dict(line=line,components=[dict(fdc=accepted[name],mass={'amount':x['grams'],'unit':'g'})],tier='higher confidence generic identity')
  elif name in generic: item=dict(line=line,components=[dict(fdc=generic[name],mass={'amount':x['grams'],'unit':'g'})],tier='conditional proxy',why='Food identity, cultivar, cooked/raw state, edible preparation or formulation not fully specified; mapped to explicit generic SR record for scenario only.')
  else:item=dict(line=line,excluded='No sufficiently identified SR Legacy ingredient: name is blank, composite, ambiguous brand, or preparation unspecified.',mask=list(UNIT),tier='unmapped')
  items.append(item)
 recipes[r['id']]=dict(yieldText='1',portionCount=1,yield_='1',items=items,source=r['source'],assumptions='Finite measured serving grams. Accept higher confidence generic food identities and show conditional proxies separately. No exact manufacturer/formulation or cooked method is implied.')
out={'dataset':'SR Legacy April 2018','source':'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip','sha256':hashlib.sha256(Z.read_bytes()).hexdigest(),'units':UNIT,'foods':foods,'portions':{},'recipes':recipes,'identityMap':{'accepted':accepted,'conditional':generic}}
# use exact shared adapter schema
for r in recipes.values():r['yield']='1';del r['yield_'];del r['yieldText']
json.dump(out,open(B/'fixtures/mapping-frozen.json','w'),indent=2)

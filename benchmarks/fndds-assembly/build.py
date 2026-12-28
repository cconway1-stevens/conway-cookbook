#!/usr/bin/env python3
"""USDA FNDDS 2021–23 same-source assembly benchmark fixture (not independent accuracy)."""
import collections, concurrent.futures, hashlib, io, json, pathlib, urllib.parse, urllib.request
import openpyxl
BASE='https://www.ars.usda.gov/ARSUserFiles/80400530/apps/'
FILES=['FNDDS Ingredients','Ingredient Nutrient Values','FNDDS Nutrient Values']
OUT=pathlib.Path(__file__).resolve().parent
EXPECTED={'FNDDS Ingredients':'0281173c2b4ecf758994d55038d3ec66c7752bade5219e796343205408557781','Ingredient Nutrient Values':'aa923adcc585121990886dff7048bae3c50e66392f29e94ef9f588c7071b842b','FNDDS Nutrient Values':'518ea282df6e9dc949cbcfff0e95d458ae479ce7b19244fd36e66457939ea77a'}
SEED='conway-fndds-assembly-v1'
# Selection declared before scores: all ≥2 positive-weight components, no moisture/
# retention adjustment, all direct ingredient codes in Ingredient Nutrient Values,
# complete values for the core and label nutrients below. Category-round-robin
# over sorted WWEIA category IDs, per-category deterministic SHA256 rank.
METRICS={'Calories':(208,4,'kcal'),'Protein':(203,5,'g'),'Carbohydrates':(205,6,'g'),'Sugar':(269,7,'g'),'Fiber':(291,8,'g'),'Total Fat':(204,9,'g'),'Saturated Fat':(606,10,'g'),'Cholesterol':(601,13,'mg'),'Vitamin D':(328,33,'mcg'),'Calcium':(301,37,'mg'),'Iron':(303,40,'mg'),'Potassium':(306,44,'mg'),'Sodium':(307,45,'mg')}
def load(name):
    url=BASE+urllib.parse.quote('2021-2023 FNDDS At A Glance - '+name+'.xlsx'); path=OUT/(name+'.xlsx')
    if not path.exists(): path.write_bytes(urllib.request.urlopen(url,timeout=120).read())
    b=path.read_bytes(); h=hashlib.sha256(b).hexdigest(); assert h==EXPECTED[name], f'Dataset changed: {name} {h}'; w=openpyxl.load_workbook(io.BytesIO(b),read_only=True,data_only=True); rows=iter(w.worksheets[0].values); next(rows); header=next(rows); print(name,h,header,flush=True); return {'url':url,'sha256':h},list(rows)
with concurrent.futures.ThreadPoolExecutor(3) as ex: vals=list(ex.map(load,FILES))
sources={k:v[0] for k,v in zip(FILES,vals)}
recipes=collections.defaultdict(list); nutrients=collections.defaultdict(dict); refs={}; foodmeta={}; n_codes={k[0]:name for name,k in METRICS.items()}
for r in vals[0][1]:
    if r[0] is not None: recipes[r[0]].append(r)
for r in vals[1][1]:
    if r[2] in n_codes and isinstance(r[4],(int,float)):
        name=n_codes[r[2]]; nutrients[r[0]][name]={'value':r[4],'description':r[3],'source':r[5],'fdc':r[6],'derivation':r[7]}
        foodmeta[r[0]]=r[1]
for r in vals[2][1]:
    if r[0] is not None: refs[r[0]]=r
eligible=collections.defaultdict(list); excluded=collections.Counter()
for code, rows in recipes.items():
    if len(rows)<2: excluded['single ingredient']+=1;continue
    if any(not isinstance(r[7],(int,float)) or r[7]<=0 for r in rows): excluded['nonpositive/unknown weight']+=1;continue
    if any(r[8]!=0 or r[9]!=0 for r in rows): excluded['retention or moisture adjustment']+=1;continue
    if any(r[5] not in nutrients or set(nutrients[r[5]])!=set(METRICS) for r in rows): excluded['non-direct ingredient or missing nutrient']+=1;continue
    if code not in refs or any(not isinstance(refs[code][m[1]],(int,float)) for m in METRICS.values()): excluded['reference incomplete']+=1;continue
    eligible[rows[0][2]].append(code)
for codes in eligible.values(): codes.sort(key=lambda c:hashlib.sha256(f'{SEED}:{c}'.encode()).hexdigest())
selected=[]
while len(selected)<100:
    before=len(selected)
    for cat in sorted(eligible):
        if eligible[cat] and len(selected)<100: selected.append(eligible[cat].pop(0))
    if len(selected)==before: raise RuntimeError('fewer than 100')
foods={}; fixture=[]
for code in selected:
    rows=recipes[code]; total=sum(r[7] for r in rows); items=[]
    for r in rows:
        ing=r[5]; n=nutrients[ing]; foods[str(ing)]={'description':foodmeta[ing],'nutrients':{k:v['value'] for k,v in n.items()},'sourceDetails':n,'basisGrams':100}; items.append({'line':f'{r[7]} g {r[6]}','components':[{'fdc':ing,'mass':{'amount':r[7]*100/total,'unit':'g'}}],'originalGrams':r[7]})
    fixture.append({'id':str(code),'description':rows[0][1],'category':rows[0][3],'categoryId':rows[0][2],'yield':'100 g edible portion','originalWeight':total,'review':{'yield':'100 g edible portion','portionCount':1,'items':items,'assumptions':'Official FNDDS zero moisture and retention codes; normalize ingredient weight total to 100g.'},'reference':{k:refs[code][v[1]] for k,v in METRICS.items()}})
result={'version':SEED,'sourceType':'same-source assembly only','sources':sources,'sourceDocumentation':'https://www.ars.usda.gov/ARSUserFiles/80400530/pdf/fndds/2021_2023_Contents_of_Datasets.pdf','selection':{'totalFoods':len(recipes),'eligibleCount':len(selected)+sum(map(len,eligible.values())),'excluded':dict(excluded),'selectedCodes':selected},'data':{'units':{k:v[2] for k,v in METRICS.items()},'foods':foods,'portions':{}},'fixtures':fixture}
(OUT/'fixture.json').write_text(json.dumps(result,indent=2)+'\n');print('selection',result['selection'],flush=True)

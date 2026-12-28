#!/usr/bin/env python3
"""USDA FNDDS 2021–23 same-source assembly benchmark fixture (not independent accuracy)."""
import collections, concurrent.futures, hashlib, io, json, pathlib, re, urllib.parse, urllib.request
import openpyxl
BASE='https://www.ars.usda.gov/ARSUserFiles/80400530/apps/'
FILES=['FNDDS Ingredients','Ingredient Nutrient Values','FNDDS Nutrient Values']
OUT=pathlib.Path(__file__).resolve().parent
EXPECTED={'FNDDS Ingredients':'0281173c2b4ecf758994d55038d3ec66c7752bade5219e796343205408557781','Ingredient Nutrient Values':'aa923adcc585121990886dff7048bae3c50e66392f29e94ef9f588c7071b842b','FNDDS Nutrient Values':'518ea282df6e9dc949cbcfff0e95d458ae479ce7b19244fd36e66457939ea77a'}
SEED='conway-fndds-mixed-v1'
ORIGINAL_CODES=[11121100, 11100000, 11115400, 11120000, 11519050, 11513802, 11513803, 11514100, 11541130, 14410600, 14204020, 11432000, 11434010, 11350010, 21102140, 21500310, 22706010, 23101000, 25170420, 24152231, 24198683, 24202600, 26100100, 32102000, 21602010, 22600200, 25221950, 41206030, 43107000, 42203200, 27460510, 27460710, 27450130, 41203030, 75145000, 58165410, 58148113, 58126150, 27350050, 58151420, 27416300, 58105120, 58106602, 27517000, 27560710, 27540139, 34002130, 14640008, 42301015, 27550510, 27580050, 27520500, 41901010, 28340120, 58407030, 56205004, 56204005, 51301510, 51184210, 51180030, 52215000, 52104200, 55200050, 57103100, 57132000, 71202000, 54401090, 54403005, 54408105, 54338000, 54202020, 53729000, 53365000, 53239050, 51161050, 91731000, 91745000, 11461200, 63430150, 63101150, 63107010, 63123000, 63135170, 63200100, 61122330, 63109015, 62101050, 63103110, 63137010, 63141170, 74101000, 73102212, 73407050, 72201212, 72125212, 75114000, 72119212, 75205022, 75117020, 75216112]
MIXED_CATEGORIES={3002,3004,3006,3102,3104,3202,3204,3206,3208,3402,3404,3406,3502,3504,3506,3602,3702,3703,3704,3706,3720,3722,3730,3740,3742,3744,3804,3806,3808}
ANCILLARY=re.compile(r'^(water\b|oil\b|fats?\b|shortening\b|butter\b|margarine\b|salt\b|sugars?\b|syrups?\b|honey\b|spices?\b|leavening agents?\b|baking (powder|soda)\b|lard\b|drippings\b)',re.I)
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
    if rows[0][2] not in MIXED_CATEGORIES: excluded['outside official mixed dishes categories']+=1;continue
    if code in ORIGINAL_CODES: excluded['original cohort code']+=1;continue
    if len({r[5] for r in rows})<3: excluded['fewer than three distinct ingredients']+=1;continue
    if any(not isinstance(r[7],(int,float)) or r[7]<=0 for r in rows): excluded['nonpositive/unknown weight']+=1;continue
    total_weight=sum(r[7] for r in rows)
    substantive={r[5] for r in rows if r[7]>=.05*total_weight and not ANCILLARY.search(r[6])}
    if len(substantive)<2: excluded['fewer than two substantive ingredients']+=1;continue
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
    if len(selected)==before: break
foods={}; fixture=[]
for code in selected:
    rows=recipes[code]; total=sum(r[7] for r in rows); items=[]
    for r in rows:
        ing=r[5]; n=nutrients[ing]; foods[str(ing)]={'description':foodmeta[ing],'nutrients':{k:v['value'] for k,v in n.items()},'sourceDetails':n,'basisGrams':100}; items.append({'line':f'{r[7]} g {r[6]}','components':[{'fdc':ing,'mass':{'amount':r[7]*100/total,'unit':'g'}}],'originalGrams':r[7]})
    fixture.append({'id':str(code),'description':rows[0][1],'category':rows[0][3],'categoryId':rows[0][2],'yield':'100 g edible portion','originalWeight':total,'review':{'yield':'100 g edible portion','portionCount':1,'items':items,'assumptions':'Official FNDDS zero moisture and retention codes; normalize ingredient weight total to 100g.'},'reference':{k:refs[code][v[1]] for k,v in METRICS.items()}})
result={'version':SEED,'sourceType':'same-source mixed dish assembly only','categoryDocumentation':'https://www.ars.usda.gov/ARSUserFiles/80400530/pdf/2123/Food_Categories_August%202021-August%202023.pdf','sources':sources,'sourceDocumentation':'https://www.ars.usda.gov/ARSUserFiles/80400530/pdf/fndds/2021_2023_Contents_of_Datasets.pdf','selection':{'totalFoods':len(recipes),'eligibleCount':len(selected)+sum(map(len,eligible.values())),'excluded':dict(excluded),'selectedCodes':selected,'originalCodesExcluded':ORIGINAL_CODES,'mixedCategories':sorted(MIXED_CATEGORIES),'substantiveRule': 'at least two distinct non-ancillary ingredients each at least 5% of input mass; ancillary regex '+ANCILLARY.pattern},'data':{'units':{k:v[2] for k,v in METRICS.items()},'foods':foods,'portions':{}},'fixtures':fixture}
(OUT/'fixture.json').write_text(json.dumps(result,indent=2)+'\n');print('selection',result['selection'],flush=True)

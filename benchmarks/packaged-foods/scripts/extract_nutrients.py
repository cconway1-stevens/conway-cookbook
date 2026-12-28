import zipfile,csv,io,json,collections,os,hashlib
USDA=os.environ.get('USDA_BRANDED_ZIP','/tmp/conway-branded-2025-12.zip'); WORK=os.environ.get('BENCHMARK_WORK','/tmp'); zz=zipfile.ZipFile(USDA)
def rows(z,name):return csv.reader(io.TextIOWrapper(z.open(next(x for x in z.namelist() if x.endswith(name))),encoding='utf8'))
cs=json.load(open(os.path.join(WORK,'conway-label-candidates.json'))); print('total candidates',len(cs),flush=True)
# fixed rank established prior to nutrient inspection, eligibility requires 4 key macros present and sodium present (actual label nutrients).
cs=cs[:500];index={r['fdc_id']:r for r in cs}
for r in cs:r['nutrients']={}
keys={'1008':'Calories','1003':'Protein','1004':'Fat','1005':'Carbohydrates','1093':'Sodium','1079':'Fiber','1258':'Saturated Fat','1257':'Trans Fat','1253':'Cholesterol','2000':'Sugar','1235':'Added Sugar','1114':'Vitamin D','1087':'Calcium','1089':'Iron','1092':'Potassium'}
r=rows(zz,'/food_nutrient.csv');head=next(r)
for line in r:
 if line[1] in index and line[2] in keys and line[3]:
  x=index[line[1]]['nutrients'];k=keys[line[2]];v=float(line[3]);
  if k in x and x[k]!=v: x[k]=None
  else:x[k]=v
print('finished nutrient scan',flush=True)
r=rows(zz,'/food.csv');head=next(r)
for line in r:
 if line[0] in index: index[line[0]]['description']=line[2];index[line[0]]['publication_date']=line[4]
selected=[x for x in cs if all(x['nutrients'].get(k) is not None for k in ['Calories','Protein','Fat','Carbohydrates','Sodium'])][:100]; print('selected',len(selected),flush=True)
# For each exact UPC+serving+ingredients candidate, extract unverified comparator values, preserving nulls.
on=zipfile.ZipFile(os.environ.get('OPEN_NUTRITION_ZIP','/tmp/open-nutrition-byte-probe')); ids={x['open_id']:x for x in selected}; rr=csv.DictReader(io.TextIOWrapper(on.open('opennutrition_foods.tsv'),encoding='utf8'),delimiter='\t');nkeys={'Calories':'calories','Protein':'protein','Fat':'total_fat','Carbohydrates':'carbohydrates','Sodium':'sodium','Fiber':'dietary_fiber','Saturated Fat':'saturated_fats','Trans Fat':'trans_fats','Cholesterol':'cholesterol','Sugar':'total_sugars','Added Sugar':'added_sugars','Vitamin D':'vitamin_d','Calcium':'calcium','Iron':'iron','Potassium':'potassium'}
for i in rr:
 if i['id'] in ids:
  n=json.loads(i['nutrition_100g']);ids[i['id']]['open_nutrients']={k:n.get(v) for k,v in nkeys.items()};
json.dump({'source':'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_branded_food_csv_2025-12-18.zip','sha256':'6fa0d2f0ba94b059a7f45089ad03835b44ce4cc8369be0efcbe16672b8563d58','comparator':'https://www.opennutrition.app/download','selection':'exact UPC, same serving grams, normalized ingredient text exact, newest qualifying US FDC record, stable preassigned rank; first 100 complete core macro+Na rows','rows':selected},open(os.path.join(WORK,'conway-branded-holdout.json'),'w'),indent=2)

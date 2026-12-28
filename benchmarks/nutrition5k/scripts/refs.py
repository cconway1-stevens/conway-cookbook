import json,csv,sys,hashlib,math
from pathlib import Path
B=Path(__file__).resolve().parents[1];src=Path(sys.argv[1]) if len(sys.argv)>1 else B/'source'
selected=json.load(open(B/'fixtures/predeclared.json'))
assert (B/'fixtures/mapping-frozen.json').exists()
ref={}; all_rows=0; all_sum=[0]*5; max_error=[0]*5; maxima_metadata=[0]*4; ingredients=0; metadata_missing=set(); nonpositive=[]
# Ingredient metadata is used ONLY to check source reference lineage, after the prediction map was frozen.
meta={}
for r in csv.reader(open(src/'ingredients_metadata.csv')):
 try:meta[f'ingr_{int(r[1]):010d}']=list(map(float,r[2:6]))
 except ValueError:continue
print('ingredient metadata numeric rows',len(meta))
for file in sorted(src.glob('dish_metadata_cafe*.csv')):
 for i,r in enumerate(csv.reader(open(file))):
  vals=list(map(float,r[1:6])); summed=[sum(float(r[k+t]) for k in range(6,len(r),7)) for t in [3,2,4,5,6]]
  for j,(a,b) in enumerate(zip(vals,summed)):
   e=abs(a-b); max_error[j]=max(max_error[j],e);all_sum[j]+=e<1e-4
  for k in range(6,len(r),7):
   ident=r[k];grams=float(r[k+2]);nut=list(map(float,r[k+3:k+7]));ingredients+=1
   if ident not in meta:metadata_missing.add(ident);continue
   for j in range(4):maxima_metadata[j]=max(maxima_metadata[j],abs(grams*meta[ident][j]-nut[j]))
  all_rows+=1
  if r[0] in {s['id'] for s in selected}:ref[r[0]]={'source':file.name,'row':i+1,'reference':dict(zip(['Calories','Fat','Carbohydrates','Protein'],[vals[0],vals[2],vals[3],vals[4]])),'mass':vals[1],'ingredientSum':dict(zip(['Calories','mass','Fat','Carbohydrates','Protein'],summed))}
print('all rows',all_rows,'exact to 0.0001',all_sum,'max absolute errors',max_error,'ingredient metadata max absolute errors',maxima_metadata,'ingredient occurrences',ingredients,'unknown ingredient IDs',len(metadata_missing))
assert len(ref)==100
json.dump(ref,open(B/'fixtures/references.json','w'),indent=2)

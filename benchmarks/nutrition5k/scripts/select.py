import csv,json,hashlib,sys
from pathlib import Path
B=Path(__file__).resolve().parents[1]
src=Path(sys.argv[1]) if len(sys.argv)>1 else B/'source'
rows=[]
for file in sorted(src.glob('dish_metadata_cafe*.csv')):
 for i,r in enumerate(csv.reader(open(file))):
  assert (len(r)-6)%7==0
  items=[dict(ingredient_id=r[k],name=r[k+1],grams=float(r[k+2])) for k in range(6,len(r),7)]
  if len({x['ingredient_id'] for x in items if x['grams']>0})>=3:
   rows.append(dict(id=r[0],source=file.name,row=i+1,items=items))
rows.sort(key=lambda r:hashlib.sha256(r['id'].encode()).hexdigest())
selected=rows[:100]
assert len({r['id'] for r in selected})==100
print('eligible',len(rows),'selected',len(selected))
json.dump(selected,open(B/'fixtures/predeclared.json','w'),indent=2)
from collections import Counter
names=Counter(x['name'] for r in selected for x in r['items'] if x['grams']>0)
print('unique names',len(names))
for n,c in names.most_common(): print(n,c)

import base64,gzip
import json,hashlib,csv,sys
from pathlib import Path
B=Path(__file__).resolve().parents[1]
prev=json.load(open(B.parent/'nutrition5k/fixtures/predeclared.json'));prior={r['id'] for r in prev}
rows=[]
for file in sorted((B/'source').glob('dish_metadata_cafe*.csv')):
 for i,r in enumerate(csv.reader(open(file))):
  assert (len(r)-6)%7==0
  items=[dict(ingredient_id=r[k],name=r[k+1],grams=float(r[k+2])) for k in range(6,len(r),7)]
  rows.append(dict(id=r[0],source=file.name,row=i+1,items=items))
# Conservative near-time same-plate grouping by shared subset ingredients.
rows.sort(key=lambda r:(r['source'],int(r['id'].split('_')[1])))
sets=[{x['ingredient_id'] for x in r['items'] if x['grams']>0} for r in rows]
parents=list(range(len(rows)))
def root(i):
 while parents[i]!=i:parents[i]=parents[parents[i]];i=parents[i]
 return i
def union(i,j):
 a,b=root(i),root(j)
 if a!=b:parents[b]=a
for i,r in enumerate(rows):
 t=int(r['id'].split('_')[1])
 for j in range(i-1,-1,-1):
  if rows[j]['source']!=r['source'] or t-int(rows[j]['id'].split('_')[1])>600:break
  a,b=sets[i],sets[j]
  # 2+ shared, and subset or near-equivalent ingredient sets. May overblock independent same meal, but avoids detectable overlap.
  if len(a&b)>=2 and (a<=b or b<=a or len(a&b)/len(a|b)>=.8):union(i,j)
groups={root(i) for i,r in enumerate(rows) if r['id'] in prior}
eligible=[(i,r) for i,r in enumerate(rows) if len(sets[i])>=3 and r['id'] not in prior and root(i) not in groups]
eligible.sort(key=lambda ir:hashlib.sha256(('holdout2:'+ir[1]['id']).encode()).hexdigest())
seen=set();out=[]
for i,r in eligible:
 g=root(i)
 if g in seen:continue
 seen.add(g)
 out.append(r|{'detectedPlateGroup':rows[g]['id']})
 if len(out)==100:break
assert len(out)==100 and not ({r['id'] for r in out}&prior)
print('all',len(rows),'prior groups',len(groups),'eligible non-overlap',len(eligible),'selected',len(out))
json.dump(out,open(B/'fixtures/predeclared.json','w'),indent=2)
oldmap=json.loads(gzip.decompress(base64.b64decode((B.parent/'nutrition5k/fixtures/mapping-frozen.json.gz.b64').read_bytes())))['identityMap']
known=set(oldmap['accepted'])|set(oldmap['conditional'])
# Previously unmapped names also remain frozen: never resolve using first cohort scores.
seenold={x['name'] for r in prev for x in r['items']}
from collections import Counter
novel=Counter(x['name'] for r in out for x in r['items'] if x['grams']>0 and x['name'] not in seenold)
print('new names',len(novel));print(novel)

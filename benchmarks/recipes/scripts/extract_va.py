import re,json,hashlib,os
from pathlib import Path
WORK=Path(os.environ.get("BENCHMARK_WORK","."))
s=open(WORK/'va-cookbook.txt').read().split('\f');rows=[]
for i,p in enumerate(s):
 if 'Nutrition Facts Per Serving:' not in p:continue
 ls=p.splitlines();prep=next((k for k,l in enumerate(ls) if 'Prep:' in l),None); title=' '.join(l.strip() for l in ls[:prep] if l.strip());y=re.search(r'Yield:\s*(\d+)\s*([^|\n]+)\|\s*Serving Size:\s*([^\n]+)',p,re.I)
 m=re.search(r'Nutrition Facts Per Serving:\s*Calories:\s*([\d.]+)\s*\|\s*Total Fat:\s*([\d.]+)\s*g\s*\|\s*Saturated Fat:\s*([\d.]+)\s*g\s*Sodium:\s*([\d.]+)\s*mg\s*\|\s*Total Carbohydrate:\s*([\d.]+)\s*g\s*\|\s*Dietary Fiber:\s*([\d.]+)\s*g\s*\|\s*Protein:\s*([\d.]+)\s*g',p,re.S)
 if not y or not m: print('missing',i+1,title,bool(y),bool(m));continue
 hi=next((k for k,l in enumerate(ls) if l.strip().startswith('Ingredients')),None)
 if hi is None:print('missing header',i+1);continue
 h=ls[hi];column=h.index('Directions') if 'Directions' in h else None
 raw=[]
 for l in ls[hi+1:]:
  if l.strip().startswith(('Directions','Recipe Notes','Nutrition Facts Per Serving')):break
  if column:
   # right column begins at header offset, some paragraphs start one character earlier
   l=l[:column].rstrip()
  if l.strip():raw.append(l.strip())
 # next-line wrap merge when no numeric beginning (or alternative line). preserve source line fragments independently.
 merged=[]
 for l in raw:
  if re.match(r'^(?:\d|[¼½¾⅓⅔⅛⅜⅝⅞⅙⅚])',l) or not merged or l.lower().startswith(('nonstick cooking spray','cooking spray','salt and pepper','black pepper','salt,','water,','water as needed','ice cubes')):merged.append(l)
  else: merged[-1]+=' '+l
 note=bool(re.search(r'\b(?:optional|to taste|as needed|or |e\.g\.|any kind|choice of)\b',' '.join(merged),re.I))
 rows.append({'id':f'va-pdf-{i+1}','source_url':f'https://nutrition.va.gov/NUTRITION/docs/UpdatedPatientEd/HealthyCookingatHome_March2021.pdf#page={i+1}','pdf_page':i+1,'title':title,'servings':int(y[1]),'yield':y[1]+' '+y[2].strip(),'serving':y[3].strip(),'ingredient_fragments':raw,'ingredients_rough':merged,'ambiguity_flag':note,'reference':dict(zip(['Calories','Fat','Saturated Fat','Sodium','Carbohydrates','Fiber','Protein'],map(float,m.groups())))})
print('parsed',len(rows),'ambiguities',sum(r['ambiguity_flag'] for r in rows));rows=sorted(rows,key=lambda r:hashlib.sha256(('conway-recipe-holdout-2026-12-'+r['id']).encode()).hexdigest());json.dump({'source':'VA Healthy Cooking at Home March 2021','sha256':'1f0d01f9dee19117a359153a4758f89e053961a91ae0980e4412c1c1ff475c6c','method':'PDF text extraction. Stable SHA-256 rank by page independent of nutrient values. Candidate data; verify raw fragments visually and manually resolve quantities/ingredient identity before scoring. Nutrition analysis methodology unspecified.','all_rows_count':len(rows),'recipes':rows[:100]},open(WORK/'va-100-reference.json','w'),indent=2)

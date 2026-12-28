import os,glob,re,json,subprocess,unicodedata,fitz
from pathlib import Path
base=Path(__file__).resolve().parent.parent/'src/content/recipes'
recipes={p.stem:json.load(open(p)) for p in base.rglob('*.json')}
import sys
if len(sys.argv)!=2: raise SystemExit('Usage: python scripts/audit-print-pdfs.py DIRECTORY')
folder=Path(sys.argv[1]).resolve()
def norm(x):
 x=unicodedata.normalize('NFKC',x).lower()
 # Tagged Chromium text may join line-wrapped words (e.g. 15ounces).
 x=re.sub(r'(?<=\d)(?=[a-z])',' ',x)
 for a,b in [('tablespoons','tbsp'),('tablespoon','tbsp'),('teaspoons','tsp'),('teaspoon','tsp'),('ounces','oz'),('ounce','oz'),('pounds','lb'),('pound','lb'),('grams','g'),('gram','g'),('fluid oz','fl oz')]:
  x=re.sub(r'\b'+a+r'\b',b,x)
 return re.sub(r'[^\w\d°⁄]+','',x,flags=re.UNICODE)
rows=[]; errors=[]; flags=[]
for file in sorted(folder.glob('*.pdf')):
 doc=fitz.open(file); info=subprocess.check_output(['pdfinfo',str(file)],text=True,stderr=subprocess.DEVNULL)
 text=subprocess.check_output(['pdftotext',str(file),'-'],text=True,stderr=subprocess.DEVNULL)
 layout=subprocess.check_output(['pdftotext','-layout',str(file),'-'],text=True,stderr=subprocess.DEVNULL)
 structure=subprocess.check_output(['pdfinfo','-struct-text',str(file)],text=True,stderr=subprocess.DEVNULL)
 normal=[norm(text),norm(layout),norm(' '.join(p.get_text() for p in doc)),norm(structure)]
 name=file.stem; large='-large' in name
 rid=name.removeprefix('native-').removesuffix('-extras').removesuffix('-standard').removesuffix('-large')
 counts=[len(p.strip()) for p in text.split('\f') if p.strip()]
 tagged=bool(re.search(r'^Tagged:\s+yes',info,re.M)); letter=all(abs(p.rect.width-612)<2 and abs(p.rect.height-792)<2 for p in doc)
 missing=[]; overlaps=[]; clipped=[]; sizes=[]
 for i,p in enumerate(doc):
  # Real span boxes: overlapping independent text or clipping is flagged for visual review.
  spans=[span for block in p.get_text('dict')['blocks'] if block['type']==0 for line in block['lines'] for span in line['spans'] if span['text'].strip()]
  for a in spans:
   x0,y0,x1,y1=a['bbox'];sizes.append(a['size'])
   if x0<-.5 or y0<-.5 or x1>p.rect.width+.5 or y1>p.rect.height+.5:clipped.append([i+1,a['text'][:60],a['bbox']])
  for j,a in enumerate(spans):
   ax0,ay0,ax1,ay1=a['bbox'];aa=max(0,ax1-ax0)*max(0,ay1-ay0)
   for b in spans[j+1:]:
    bx0,by0,bx1,by1=b['bbox'];ba=max(0,bx1-bx0)*max(0,by1-by0)
    ix=max(0,min(ax1,bx1)-max(ax0,bx0));iy=max(0,min(ay1,by1)-max(ay0,by0))
    if ix>3 and iy>3 and min(aa,ba)>0 and ix*iy/min(aa,ba)>.18 and a['text']!=b['text']:
     overlaps.append([i+1,a['text'][:45],b['text'][:45],round(ix*iy/min(aa,ba),2)])
 if rid in recipes:
  d=recipes[rid]
  def has(x):return any(norm(x) in n for n in normal)
  for x in [d['title'],'Allergen information','Ingredients','Directions']:
   if not has(x):missing.append('heading:'+x)
  for g in d.get('ingredients',[]):
   if isinstance(g,dict) and g.get('group') and not has(g['group']):missing.append('ingredient group:'+g['group'])
   for line in ([g] if isinstance(g,str) else g['items']):
    if not has(line): missing.append('ingredient:'+line)
  for step in d.get('steps',[]):
   if isinstance(step,dict):
    if step.get('title') and not has(step['title']):missing.append('step:'+step['title'])
    lines=step.get('text','')
    # Safety temperatures in instructions, plus the known safety-only Why instruction.
    if rid=='sausage-balls' and step.get('title')=='Bake':lines+=' '+step.get('why','')
    for temp in re.findall(r'\d+\s*°\s*[CF]',lines):
     if not has(temp):missing.append('temperature:'+temp)
  for title in d.get('notes',{}):
   if not has(title):missing.append('note:'+title)
  if 'extras' in name and not has('Nutrition Facts'):missing.append('nutrition label')
 else:
  expected='Shopping list' if name.startswith('shop') else ('Family Supper' if name.startswith('menu-') else 'Sunday Supper' if 'sunday-supper' in name else 'Slow Saturday Breakfast')
  if not any(norm(expected) in n for n in normal):missing.append('heading:'+expected)
  if name.startswith('shop'):
   if 'H2 (block)' not in structure or 'LI (block)' not in structure: missing.append('shopping heading/list tags')
   expectedPath=folder/(name+'-expected.json')
   if expectedPath.exists():
    # Compare each ingredient's own parts together inside a tagged list item.
    # DOM textContent can concatenate adjacent spans ("12 ouncesCameron").
    tagged_rows=[];current=None;indent=0
    for line in structure.splitlines():
     item=re.match(r'^(\s*)LI \(block\)',line)
     if item:
      if current is not None: tagged_rows.append(norm(' '.join(current)))
      current=[];indent=len(item.group(1));continue
     if current is not None:
      if len(line)-len(line.lstrip())<=indent and line.strip():
       tagged_rows.append(norm(' '.join(current)));current=None
      else:
       text_part=re.match(r'^\s*"(.*)"\s*$',line)
       if text_part: current.append(text_part.group(1))
    if current is not None: tagged_rows.append(norm(' '.join(current)))
    for parts in json.load(open(expectedPath)):
     if isinstance(parts,str): parts=[parts]
     if not any(all(norm(part) in row for part in parts) for row in tagged_rows): missing.append('shopping row: '+' | '.join(parts))
    if '☑' not in text: missing.append('checked item state')
 if not tagged or not letter or missing or clipped or (large and sizes and min(sizes)<17.5):errors.append({name:{'tagged':tagged,'letter':letter,'missing':missing,'clipped':clipped,'large_min_font':round(min(sizes),2) if large and sizes else None}})
 sparse=[(i+1,c) for i,c in enumerate(counts) if len(doc)>1 and c<250]
 if sparse or overlaps or (large and sizes and min(sizes)<17.5):flags.append({name:{'sparse':sparse,'overlaps':overlaps[:4],'large_min_size':round(min(sizes),2) if large and sizes else None}})
 rows.append(dict(name=name,pages=len(doc),tagged=tagged,letter=letter,chars=counts,minimumTextSize=round(min(sizes),2) if sizes else None,missing=missing,clipped=clipped,overlaps=overlaps[:10]))
 doc.close()
result={'pdf_count':len(rows),'errors':errors,'flags':flags,'rows':rows}
(folder/'qa-summary.json').write_text(json.dumps(result,indent=2,ensure_ascii=False))
print(json.dumps({'count':len(rows),'errors':errors,'flagged_count':len(flags),'flags':flags[:25]},ensure_ascii=False,indent=2))

if errors: raise SystemExit(1)

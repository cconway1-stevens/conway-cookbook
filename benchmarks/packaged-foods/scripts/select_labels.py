import zipfile,csv,io,json,hashlib,re,collections,random,time,os
ON=os.environ.get('OPEN_NUTRITION_ZIP','/tmp/open-nutrition-byte-probe'); USDA=os.environ.get('USDA_BRANDED_ZIP','/tmp/conway-branded-2025-12.zip'); WORK=os.environ.get('BENCHMARK_WORK','/tmp')
def rows(z,name): return csv.DictReader(io.TextIOWrapper(z.open(next(x for x in z.namelist() if x.endswith(name))),encoding='utf8'),delimiter='\t' if name.endswith('.tsv') else ',')
def code(s):return s.strip().lstrip('0') if s and s.strip().isdigit() else ''
def ingredients(s):return re.sub(r'[^a-z0-9]+','',s.lower())
ond=collections.defaultdict(list);on=zipfile.ZipFile(ON);zz=zipfile.ZipFile(USDA);ct=collections.Counter()
for r in rows(on,'opennutrition_foods.tsv'):
 if r['type']!='grocery' or not code(r['ean_13']):continue
 ct['ON_has_upc']+=1
 try:s=json.loads(r['serving'] or '{}')['metric']; unit=s['unit']; q=float(s['quantity']); ing=ingredients(r['ingredients']);
 except:continue
 if unit!='g' or q<=0 or not ing:continue
 ct['ON_eligible']+=1
 ond[code(r['ean_13'])].append((q,ing,r['id'],r['name'],r['source']))
print('ON eligible',ct,flush=True)
# exact UPC, exact gram quantity and normalized ingredient string; retain newest qualifying FDC record per UPC.
match={}; sameupc=set(); sameserving=set(); arithmetic={}
for r in rows(zz,'/branded_food.csv'):
 if r['market_country']!='United States' or r['discontinued_date'] or r['serving_size_unit'].lower()!='g':continue
 try:q=float(r['serving_size']);upc=code(r['gtin_upc']);ing=ingredients(r['ingredients'])
 except:continue
 if not upc or not ing or q<=0:continue
 if upc not in ond:continue
 sameupc.add(upc)
 for oq,oing,oid,oname,source in ond[upc]:
  if abs(oq-q)>.001:continue
  sameserving.add(upc)
  if ing!=oing:continue
  d=dict(r);d.update({'open_id':oid,'open_name':oname,'open_source':source}); old=match.get(upc)
  if old is None or (r['modified_date'],r['fdc_id'])>(old['modified_date'],old['fdc_id']):match[upc]=d
print('overlap UPCs',len(sameupc),'serving',len(sameserving),'same ingredients',len(match),flush=True)
# rank predefined stable hash; 150 select candidates to ensure availability of required macro data subsequently; keep all eligible list for auditing.
ranked=sorted(match.values(),key=lambda r:hashlib.sha256(('Conway-holdout-2026-12-'+code(r['gtin_upc'])).encode()).hexdigest())
json.dump(ranked,open(os.path.join(WORK,'conway-label-candidates.json'),'w'),indent=2)
print('candidate coverage',len(ranked),collections.Counter(r['branded_food_category'] for r in ranked).most_common(15),flush=True)

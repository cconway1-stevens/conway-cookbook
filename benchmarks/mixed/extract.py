"""Run from project root with SR Legacy and FNDDS CSV zip paths."""
import csv, hashlib, io, json, sys, zipfile
from collections import defaultdict
from decimal import Decimal
from pathlib import Path

def archive(path, digest):
    assert hashlib.sha256(Path(path).read_bytes()).hexdigest() == digest
    z = zipfile.ZipFile(path)
    def read(table):
        entry = next(p for p in z.namelist() if p.endswith('/'+table+'.csv'))
        return csv.DictReader(io.TextIOWrapper(z.open(entry), encoding='utf-8-sig'))
    return read

sr = archive(sys.argv[1], 'b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0')
survey = archive(sys.argv[2], '5ccc25ec2777a8982fbb61378a42f415316173eb11e48c9a8ba4cb19f5a4f29c')
keys = {'1008':'Calories','1003':'Protein','1004':'Fat','1005':'Carbohydrates',
        '1093':'Sodium','1079':'Fiber','1258':'Saturated Fat','2000':'Sugar',
        '1257':'Trans Fat','1253':'Cholesterol','1087':'Calcium','1089':'Iron',
        '1092':'Potassium','1114':'Vitamin D','1018':'Alcohol'}
def values(read):
    result = defaultdict(dict)
    for row in read('food_nutrient'):
        name = keys.get(row['nutrient_id'])
        if name and row['amount']:
            result[row['fdc_id']][name] = float(row['amount'])
    return result

names = {r['fdc_id']:r['description'] for r in sr('food')}
codes = {r['NDB_number']:r['fdc_id'] for r in sr('sr_legacy_food')}
nutrients = values(sr)
portions = defaultdict(dict)
for r in sr('food_portion'):
    unit = r['modifier'].lower()
    if unit in ('cup','tbsp','tsp','large','clove') and float(r['amount']) == 1:
        k = portions[r['fdc_id']]
        if unit in k:
            k[unit] = None
        else:
            k[unit] = [r['id'],float(r['gram_weight'])]
index = {id:[name,[nutrients[id].get(n) for n in keys.values()],portions[id]] for id,name in names.items()}
Path('src/data/sr-import.json').write_text(json.dumps(dict(keys=list(keys.values()),foods=index),separators=(',',':')))
# Freeze selection before reading any reference nutrients.
groups = defaultdict(list)
for r in survey('input_food'):
    groups[r['fdc_id']].append(r)
titles = {r['fdc_id']:r['description'] for r in survey('food')}
eligible = []
for id, rows in groups.items():
    if len(rows)<3:
        continue
    if not all(x['retention_code']=='0' and x['sr_code'] in codes and
               Decimal(x['gram_weight'])>0 and names[codes[x['sr_code']]].lower()==x['sr_description'].lower()
               for x in rows):
        continue
    eligible.append(dict(id=id,title=titles[id],inputs=[
        dict(fdc=codes[x['sr_code']],line=x['gram_weight']+' g '+x['sr_description'])
        for x in sorted(rows,key=lambda x:int(x['seq_num']))]))
print(len(eligible),'eligible')
selected = sorted(eligible,key=lambda x:hashlib.sha256(x['id'].encode()).digest())[:100]
assert len(selected)==100
keys = dict(zip("208 203 204 205 307 291 606".split(), list(keys.values())[:7]))  # survey CSV uses nutrient numbers
targets = values(survey)
for r in selected:
    r['reference'] = {n:targets[r['id']][n] for n in list(keys.values())[:7]}
Path('benchmarks/mixed/100.json').write_text(json.dumps(selected,indent=2)+'\n')

"""Run with SR and survey CSV archives followed by ingredient nutrient and recipe workbooks."""
from extract import codes, names, survey, eligible, selected, targets, keys, Path, hashlib, json
from openpyxl import load_workbook
import sys

def rows(n,digest):
    p=Path(sys.argv[n])
    assert hashlib.sha256(p.read_bytes()).hexdigest()==digest
    return load_workbook(p,read_only=True,data_only=True).active.iter_rows(min_row=3,values_only=True)

food_codes={x['fdc_id']:int(x['food_code']) for x in survey('survey_fndds_food')}
changes={}
for r in rows(4,'0281173c2b4ecf758994d55038d3ec66c7752bade5219e796343205408557781'):
    assert changes.setdefault(r[0],r[9])==r[9]
profiles={}
for code,name,num,_,v,source,fdc,*_ in rows(3,'aa923adcc585121990886dff7048bae3c50e66392f29e94ef9f588c7071b842b'):
    id=codes.get(str(code))
    if not id or names[id].lower()!=name.lower() or str(num) not in keys:
        continue
    p=profiles.setdefault(id,dict(code=code,nutrients={},evidence={}))
    key=keys[str(num)]
    p['nutrients'][key]=v
    p['evidence'][key]=[source,fdc]
print('Exact profiles',len(profiles))
Path('src/data/survey-profiles.json').write_text(json.dumps(profiles,separators=(',',':')))
cases=[]
for r in eligible:
    id=r['id']
    assert all(i['fdc'] in profiles for i in r['inputs']),id
    cases.append(dict(**{k:r[k] for k in ('id','inputs','title')},code=food_codes[id],
                      moisture=changes[food_codes[id]],reference=targets[id]))
assert len(cases)==335
Path('benchmarks/mixed/survey.json').write_text(json.dumps(cases,separators=(',',':')))

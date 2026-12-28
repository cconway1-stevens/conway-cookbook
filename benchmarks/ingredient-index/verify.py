#!/usr/bin/env python3
import csv,hashlib,io,json,pathlib,urllib.request,zipfile,xlrd
root=pathlib.Path(__file__).resolve().parent
def get(url,name,sha):
 p=root/name
 b=p.read_bytes() if p.exists() else urllib.request.urlopen(url,timeout=120).read()
 assert hashlib.sha256(b).hexdigest()==sha, name
 return b
z=zipfile.ZipFile(io.BytesIO(get('https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip','sr.zip','b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0')))
s=xlrd.open_workbook(file_contents=get('https://www.ars.usda.gov/ARSUserFiles/80400530/apps/FPID_2123.xls','fpid.xls','252f46e90a42359b993b87ab59b78b89a1c732de81df7cbb8e82cc20765254fe')).sheet_by_index(0)
def rows(n):return csv.DictReader(io.TextIOWrapper(z.open(next(x for x in z.namelist() if x.endswith('/'+n+'.csv'))),encoding='utf-8-sig'))
ndb={x['fdc_id']:int(x['NDB_number']) for x in rows('sr_legacy_food')};fdc={x['fdc_id']:x['description'] for x in rows('food')};fp={int(s.cell_value(i,0)):s.row_values(i) for i in range(1,s.nrows)};d=json.loads((root/'delta.json').read_text())
for x in d['fpidEvidence']:
 id=str(x['fdcId']);assert ndb[id]==x['ndbCode'];r=fp[ndb[id]];assert r[1]==fdc[id]==x['description'] and r[37]==0 and r[39] in ['',None] and r[40] in ['',None]
 print('Verified FPID',id,ndb[id],r[1])
keys={'1008':'Calories','1003':'Protein','1004':'Fat','1005':'Carbohydrates','1093':'Sodium','1079':'Fiber','1258':'Saturated Fat','1257':'Trans Fat','1253':'Cholesterol','2000':'Sugar','1114':'Vitamin D','1087':'Calcium','1089':'Iron','1092':'Potassium'}
actual={keys[x['nutrient_id']]:float(x['amount']) for x in rows('food_nutrient') if x['fdc_id']=='170499' and x['nutrient_id'] in keys and x['amount']}; f=d['patchFood']['170499'];assert fdc['170499']==f['description'];assert all(actual[k]==v for k,v in f['nutrients'].items() if k!='Added Sugar');print('Verified raw shallot USDA source values; 28g is explicitly external conditional estimate.')

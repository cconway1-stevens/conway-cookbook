#!/usr/bin/env python3
"""Extract exact reviewed FNDDS 2021–2023 foods; no API key or visitor data."""
import argparse,hashlib,io,json,pathlib,urllib.request,zipfile
URL='https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_survey_food_json_2024-10-31.zip'
SHA='dfb06ae7ddc397ccd570b91c14b75438ab2ba39f64f22d321f61d4a52a77f3eb'
N={1008:'Calories',1003:'Protein',1004:'Fat',1258:'Saturated Fat',1257:'Trans Fat',1253:'Cholesterol',1093:'Sodium',1005:'Carbohydrates',1079:'Fiber',2000:'Sugar',1235:'Added Sugar',1114:'Vitamin D',1087:'Calcium',1089:'Iron',1092:'Potassium',1018:'Alcohol'}
U={n:('kcal' if n=='Calories' else 'mcg' if n=='Vitamin D' else 'mg' if n in ('Cholesterol','Sodium','Calcium','Iron','Potassium') else 'g') for n in N.values()}
def extract(archive,reviews):
    assert hashlib.sha256(archive).hexdigest()==SHA
    components=[c for r in reviews.values() for item in r['items'] for c in item.get('components',[]) if c.get('dataset')=='survey_fndds_food']
    ids={c['fdc'] for c in components}; portion_ids={c['portion'] for c in components if 'portion' in c}
    z=zipfile.ZipFile(io.BytesIO(archive));rows=next(iter(json.loads(z.read(next(n for n in z.namelist() if n.endswith('.json')))).values()))
    foods={};portions={}
    for row in rows:
        if row['fdcId'] not in ids:continue
        v={}; conflicts=set()
        for n in row['foodNutrients']:
            d=n['nutrient'];k=N.get(d['id']);a=n.get('amount')
            if k is None or a is None:continue
            assert d['unitName'].lower().replace('µg','mcg').replace('ug','mcg')==U[k],(k,d['unitName'])
            assert a>=0
            if k in v and v[k]!=a:conflicts.add(k)
            v[k]=a
        for k in conflicts:v.pop(k,None)
        foods[str(row['fdcId'])]={'description':row['description'],'nutrients':v,'dataType':'survey_fndds_food'}
        for p in row.get('foodPortions',[]):
            if p['id'] in portion_ids:
                portions[str(p['id'])]={'fdc':row['fdcId'],'description':p['portionDescription'],'grams':p['gramWeight']}
    assert set(map(int,foods))==ids and set(map(int,portions))==portion_ids
    return {'dataset':'USDA FoodData Central FNDDS 2021–2023 (October 2024 release)','source':URL,'license':'CC0/public domain','archiveSHA256':SHA,'foods':foods,'portions':portions}
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--archive');parser.add_argument('--out',default='src/data/usda-fndds-data.json');args=parser.parse_args()
    archive=pathlib.Path(args.archive).read_bytes() if args.archive else urllib.request.urlopen(URL,timeout=60).read()
    reviews=json.loads(pathlib.Path('src/data/usda-recipe-review.json').read_text()); result=extract(archive,reviews)
    pathlib.Path(args.out).write_text(json.dumps(result,indent=2,ensure_ascii=False,sort_keys=True)+'\n')
    print('Verified and extracted',len(result['foods']),'foods',len(result['portions']),'portions')

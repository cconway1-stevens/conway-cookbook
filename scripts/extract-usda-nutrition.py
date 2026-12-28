#!/usr/bin/env python3
"""Extract only reviewed SR Legacy food/portion rows. No API key or visitor data."""
import argparse, csv, hashlib, io, json, pathlib, urllib.request, zipfile
URL = 'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip'
NUTRIENTS = {'1008':'Calories', '1003':'Protein', '1004':'Fat', '1258':'Saturated Fat', '1257':'Trans Fat', '1253':'Cholesterol', '1093':'Sodium', '1005':'Carbohydrates', '1079':'Fiber', '2000':'Sugar', '1235':'Added Sugar', '1114':'Vitamin D', '1087':'Calcium', '1089':'Iron', '1092':'Potassium', '1018':'Alcohol'}
UNITS = {'1008':'kcal','1003':'g','1004':'g','1258':'g','1257':'g','1253':'mg','1093':'mg','1005':'g','1079':'g','2000':'g','1235':'g','1114':'mcg','1087':'mg','1089':'mg','1092':'mg','1018':'g'}
def extract(reviews, archive):
    zipf = zipfile.ZipFile(io.BytesIO(archive))
    components = [c for r in reviews.values() for item in r['items'] for c in item.get('components', []) if c.get('dataset','sr_legacy_food')=='sr_legacy_food']
    ids = {str(c['fdc']) for c in components}
    portion_ids = {str(c['portion']) for c in components if 'portion' in c}
    def rows(name):
        path = next(x for x in zipf.namelist() if x.endswith('/' + name + '.csv'))
        with io.TextIOWrapper(zipf.open(path), encoding='utf-8-sig') as f:
            yield from csv.DictReader(f)
    unit_names = {x['id']:x['name'] for x in rows('measure_unit')}
    official_nutrients = {x['id']:x for x in rows('nutrient')}
    for key, unit in UNITS.items():
        assert official_nutrients[key]['unit_name'].lower().replace('ug','mcg') == unit
    foods = {r['fdc_id']:{'description':r['description'],'nutrients':{}} for r in rows('food') if r['fdc_id'] in ids and r['data_type']=='sr_legacy_food'}
    assert set(foods)==ids, 'Missing reviewed food in archive'
    conflicts = set()
    for r in rows('food_nutrient'):
        food, nutrient = r['fdc_id'],r['nutrient_id']
        if food not in foods or nutrient not in NUTRIENTS or not r['amount']: continue
        amount = float(r['amount'])
        assert amount >= 0
        key = NUTRIENTS[nutrient]
        existing = foods[food]['nutrients'].get(key)
        if existing is not None and existing != amount: conflicts.add((food,key))
        foods[food]['nutrients'][key] = amount
    for food,key in conflicts: foods[food]['nutrients'].pop(key,None)
    portions = {r['id']:{'fdc':int(r['fdc_id']),'amount':float(r['amount'] or 1),'unit':unit_names.get(r['measure_unit_id'],'undetermined'),'modifier':r['modifier'],'description':r['portion_description'],'grams':float(r['gram_weight'])} for r in rows('food_portion') if r['id'] in portion_ids}
    assert set(portions)==portion_ids, 'Missing reviewed portion in archive'
    return {'dataset':'USDA FoodData Central SR Legacy, April 2018','source':URL,'license':'CC0/public domain','archiveSHA256':hashlib.sha256(archive).hexdigest(),'units':{NUTRIENTS[k]:v for k,v in UNITS.items()},'foods':foods,'portions':portions}
if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archive',help='Local official USDA archive ZIP; if omitted download official source')
    parser.add_argument('--out',default='src/data/usda-nutrient-data.json')
    args=parser.parse_args()
    reviews=json.loads(pathlib.Path('src/data/usda-recipe-review.json').read_text())
    archive=pathlib.Path(args.archive).read_bytes() if args.archive else urllib.request.urlopen(URL, timeout=60).read()
    if hashlib.sha256(archive).hexdigest() != 'b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0':
        raise SystemExit('Archive hash changed; review the dataset before updating.')
    result=extract(reviews,archive)
    out=pathlib.Path(args.out)
    out.write_text(json.dumps(result, ensure_ascii=False, sort_keys=True, indent=2)+'\n')
    print(f'Extracted {len(result["foods"])} foods and {len(result["portions"])} portions from {result["archiveSHA256"]}')

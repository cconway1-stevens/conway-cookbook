import csv,io,json,zipfile,sys,hashlib
from pathlib import Path
B=Path(__file__).resolve().parents[1]
Z=Path(sys.argv[1])
z=zipfile.ZipFile(Z)
def rd(n):return csv.DictReader(io.TextIOWrapper(z.open(next(x for x in z.namelist() if x.endswith('/'+n))),encoding='utf8'))
# Higher confidence single-ingredient identity, generic cultivar/form as noted.
# No source reference nutrient values used. All weights are measured source masses.
accepted={
'olive oil':171413,'salt':173468,'garlic':169230,'spinach (raw)':168462,'arugula':169387,'lemon juice':167747,'parsley':170416,'cherry tomatoes':170457,'shallots':170499,'pineapple':169124,'blueberries':171711,'jalapenos':168576,'radishes':169276,'basil':172232,'apple':171688,'orange':169097,'cantaloupe':169092,'watermelon':167765,'raspberries':167755,'green onions':170005,'kiwi':168153,'blackberries':173946,'chive':169994,'rosemary':173473,'avocado':171705,'cilantro':169997,'strawberries':167762,'raisins':168165,'lime':168155,'lemon':167746,'cranberries':171722,'ginger':169231,'grapes':174683,'sugar':169655,'banana':173944,'pears':169118,'mandarin oranges':169105,'honeydew melons':169911,'chia seeds':170554,'orange juice':169098,
}
# Conditional generic proxies only, despite exact ingredient weights; cannot score as strict external evidence.
generic={
'vinegar':172240,'broccoli':170379,'pepper':170931,'carrot':170393,'chicken':171477,'mustard':172234,'onions':170000,'cauliflower':169986,'thyme':173470,'cucumbers':168409,'bell peppers':170427,'brussels sprouts':170383,'mushroom':169251,'tofu':172475,'white rice':168878,'sweet potato':168483,'scrambled eggs':172187,'olives':169094,'chard':169991,'brown rice':169704,'parmesan cheese':171247,'kale':168421,'tomatoes':170457,'egg whites':172183,'bok choy':170390,'potatoes':170093,'soy sauce':174277,'millet':168871,'salmon':175168,'chicken thighs':172388,'cream':170859,'almonds':170567,'bacon':167914,'eggplant':169228,'spinach (cooked)':168463,'cabbage':169975,'pecans':170182,'green beans':169961,'pasta':168928,'chickpeas':173757,'bread':172688,'lentils':172421,'white wine':169708, # corrected below from identity lookup before scoring
'butter':173430,'oregano':171328,'zucchini':169291,'walnuts':170187,'corn on the cob':169999,'corn':169999,'shrimp':171971,'pumpkin seeds':170556,'asparagus':168389,'lettuce':169249,'hominy':169701,'turnips':170465,'quinoa':168917,'sun dried tomatoes':168567,'grilled chicken':171477,'wild rice':168897,'mustard greens':169256,'tempeh':172467,'black beans':173735,'snow peas':170010,'sunflower seeds':170562,'greek yogurt':170894,'milk':171265,'chicken breast':171477,'mozzarella cheese':170900,'sour cream':170855}
# No wine identity picked without exact source ID.
generic.pop('white wine')
generic.pop('sour cream')
nutrient={'1008':'Calories','1004':'Fat','1005':'Carbohydrates','1003':'Protein'}
ids={str(x) for x in list(accepted.values())+list(generic.values())}
foods={r['fdc_id']:{'description':r['description'],'nutrients':{}} for r in rd('food.csv') if r['fdc_id'] in ids};assert set(foods)==ids
for r in rd('food_nutrient.csv'):
 if r['fdc_id'] in foods and r['nutrient_id'] in nutrient and r['amount']:foods[r['fdc_id']]['nutrients'][nutrient[r['nutrient_id']]]=float(r['amount'])
UNIT={'Calories':'kcal','Fat':'g','Carbohydrates':'g','Protein':'g'}
recipes={}
for r in json.load(open(B/'fixtures/predeclared.json')):
 items=[]
 for i,x in enumerate(r['items']):
  if x['grams']<=0:continue
  name=x['name'];line=f"{i+1}: {name or '[unnamed ingredient]'} ({x['grams']} g)"
  if name in accepted: item=dict(line=line,components=[dict(fdc=accepted[name],mass={'amount':x['grams'],'unit':'g'})],tier='higher confidence generic identity')
  elif name in generic: item=dict(line=line,components=[dict(fdc=generic[name],mass={'amount':x['grams'],'unit':'g'})],tier='conditional proxy',why='Food identity, cultivar, cooked/raw state, edible preparation or formulation not fully specified; mapped to explicit generic SR record for scenario only.')
  else:item=dict(line=line,excluded='No sufficiently identified SR Legacy ingredient: name is blank, composite, ambiguous brand, or preparation unspecified.',mask=list(UNIT),tier='unmapped')
  items.append(item)
 recipes[r['id']]=dict(yieldText='1',portionCount=1,yield_='1',items=items,source=r['source'],assumptions='Finite measured serving grams. Accept higher confidence generic food identities and show conditional proxies separately. No exact manufacturer/formulation or cooked method is implied.')
out={'dataset':'SR Legacy April 2018','source':'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip','sha256':hashlib.sha256(Z.read_bytes()).hexdigest(),'units':UNIT,'foods':foods,'portions':{},'recipes':recipes,'identityMap':{'accepted':accepted,'conditional':generic}}
# use exact shared adapter schema
for r in recipes.values():r['yield']='1';del r['yield_'];del r['yieldText']
json.dump(out,open(B/'fixtures/mapping-frozen.json','w'),indent=2)

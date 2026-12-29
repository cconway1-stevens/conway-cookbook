// Exact identities only. Never strip preparation, brand or drainage qualifiers.
import profiles from '../../src/data/survey-profiles.json' with {type:'json'};
import index from '../../src/data/sr-import.json' with {type:'json'};
import legacy from '../../src/data/usda-nutrient-data.json' with {type:'json'};
import { generateReviewedNutrition } from '../../src/lib/reviewed-nutrition-generator.mjs';
import { servingCount, normalizeLine } from '../../src/lib/nutrition-text.mjs';

const key = s => normalizeLine(s).toLowerCase();
const ids = new Map();
for (const [id,[name]] of Object.entries(index.foods)) {
  const k = key(name);
  ids.set(k,ids.has(k) ? null : id);
}
const aliases = {
  'ground dried ginger':170926,'cayenne':170932,'cayenne pepper':170932,
  'ground allspice':171315,'pumpkin pie spice':171332,'cornstarch':169698,
  'unsweetened cocoa powder':169593,'semi-sweet chocolate chips':167976,'semisweet chocolate chips':167976,
  'whole-wheat flour':168893,'whole wheat flour':168893,'whole-wheat bread':172688,
  'uncooked old fashioned (rolled) oats':173904,'dry rolled oats':173904,
  'rolled oats':173904,'canned pumpkin puree without salt':168450,
  'unsalted smooth peanut butter':172470,'sliced fresh strawberries':167762,
  'fresh blueberries':171711,'frozen unsweetened raspberries':168209,
  'frozen corn kernels':168398,'sweetened dried cranberries':171723,
  'dried sweetened cranberries':171723,'orange juice':169098,'brussels sprouts':170383,
  'medium tomato':170457,'medium zucchini':169291,'medium carrot':170393,
  'medium red bell pepper':170108,'medium green bell pepper':170427,
  'small banana':173944,'medium green onion':170005,'medium scallion':170005,
  'chopped onion':170000,'diced onion':170000,'chopped carrots':170393,'grated carrots':170393,
  'carrots':170393,'chopped broccoli':170379,'chopped fresh parsley':170416,
  'chopped zucchini':169291,'sliced zucchini':169291,'chopped tomatoes':170457,
  'cherry tomatoes':170457,'chopped green onions':170005,'cubed sweet potatoes':168482,
  'almonds, chopped':170567,'whole almonds':170567,'sliced almonds':170567,'slivered almonds':170567,
  'cooked long-grain brown rice':169704,'dry long-grain brown rice':169703,
  'large hard-boiled egg':173424,'large hard-boiled eggs':173424,'sesame oil':171016,
  'raw boneless skinless chicken breast':171077,'raw boneless skinless chicken breasts':171077,
  'raw enriched long-grain white rice':168877, 'cooked enriched long-grain white rice':168878,
  'dry enriched pasta':169736, 'cooked enriched pasta without salt':169737,
  'raw skinless boneless chicken breast':171077, 'roasted chicken breast meat only':171477,
  'olive oil':171413, 'olive oil retained':171413, 'table salt':173468,
  'granulated sugar':169655, 'unsalted butter':173430, 'large eggs':171287,
  'large egg':171287, 'tap water':173647, 'water':173647, 'sugar':169655,
  'extra-virgin olive oil':171413, 'extra virgin olive oil':171413, 'canola oil':172336,
  'garlic powder':171325, 'onion powder':171327, 'ground cinnamon':171320,
  'ground black pepper':170931, 'ground ginger':170926,'paprika':171329,
  'dried oregano':171328,'dried thyme':170938,'dried basil':171317,
  'nonfat plain greek yogurt':170894,'lowfat (1%) milk':170872,'1% milk':170872,
  'uncooked quinoa':168874,'uncooked quinoa, rinsed':168874,'grated parmesan cheese':171247,
  'fresh spinach':168462,'garlic':169230,'medium onion':170000,'medium banana':173944,
  'packed brown sugar':168833,'packed light brown sugar':168833,
  'red wine vinegar':172240,'balsamic vinegar':172241,'apple cider vinegar':173469,
  'fresh lemon juice':167747,'lemon juice':167747,'lime juice':168156,
  'maple syrup':169661,'baking soda':175040,'all-purpose flour':168894, 'bleached enriched all-purpose flour':168894
};
const fractions = {'¼':'1/4','½':'1/2','¾':'3/4','⅓':'1/3','⅔':'2/3','⅛':'1/8','⅜':'3/8','⅝':'5/8','⅞':'7/8'};
// These USDA measures distinguish physical forms of the same food.
const specific = {
  'water':{cup:[93024,237]},'tap water':{cup:[93024,237]},
  'dried basil':{tsp:[88421,0.7],tbsp:[88422,2.1]},'whole-wheat bread':{slice:[91108,32]},
  'medium carrot':{medium:[86559,61]},'medium tomato':{medium:[86686,123]},
  'medium zucchini':{medium:[84610,196]},'medium red bell pepper':{medium:[86066,119]},
  'medium green bell pepper':{medium:[86627,119]},'medium green onion':{medium:[85881,15]},
  'medium scallion':{medium:[85881,15]},'small banana':{small:[93514,101]},
  'sliced fresh strawberries':{cup:[81921,166]},'frozen unsweetened raspberries':{cup:[82674,140]},
  'semi-sweet chocolate chips':{cup:[82319,168]},'semisweet chocolate chips':{cup:[82319,168]},
  'sweetened dried cranberries':{cup:[89262,40,0.25]},'dried sweetened cranberries':{cup:[89262,40,0.25]},
  'unsalted smooth peanut butter':{tbsp:[90673,32,2],cup:[90674,258]},
  'almonds, chopped':{cup:[86863,143]},'whole almonds':{cup:[86863,143]},
  'sliced almonds':{cup:[86864,92]},'slivered almonds':{cup:[86865,108]},
  'chopped onion':{cup:[85855,160]},'diced onion':{cup:[85855,160]},
  'chopped carrots':{cup:[86555,128]},'grated carrots':{cup:[86556,110]},
  'chopped broccoli':{cup:[86528,91]},'chopped green onions':{cup:[85878,100]},
  'chopped zucchini':{cup:[84607,124]},'sliced zucchini':{cup:[84608,113]},
  'chopped tomatoes':{cup:[86682,180]},'cherry tomatoes':{cup:[86681,149]},
  'cubed sweet potatoes':{cup:[83166,133]},
  'ground black pepper':{tsp:[87560,2.3],tbsp:[87561,6.9]},
  'medium onion':{medium:[85860,110]}, 'medium banana':{medium:[93515,118]},
  'packed brown sugar':{cup:[83855,220],tsp:[83857,4.6]},
  'packed light brown sugar':{cup:[83855,220],tsp:[83857,4.6]},
  'dried oregano':{tsp:[88445,1]}, 'dried thyme':{tsp:[87578,1],tbsp:[87579,2.7]}
};
const units = {slice:'slice',slices:'slice',g:'g',gram:'g',grams:'g',kg:'kg',kilogram:'kg',kilograms:'kg',
  ounce:'oz',ounces:'oz',oz:'oz',lb:'lb',lbs:'lb',pound:'lb',pounds:'lb',
  teaspoons:'tsp',teaspoon:'tsp',tsp:'tsp',tablespoons:'tbsp',tablespoon:'tbsp',tbsp:'tbsp',
  cup:'cup',cups:'cup',serving:'serving',servings:'serving'};
function parse(line) {
  const text = key(line).replace(/, divided$/,'').replace(/[¼½¾⅓⅔⅛⅜⅝⅞]/g,c=>' '+fractions[c]).trim();
  // A package's declared weight belongs to each package. Drained weight and
  // alternatives require separate evidence. Never silently drop trailing words.
  const pack=text.match(/^(\d+) +\(?(\d+(?:\.\d+)?)[ -](g|grams?|oz|ounces?|lb|pounds?)\)? +(bags?|boxes|box|packages?|cans?) +(.+)$/);
  if(pack){
    if (text.includes('(')!==text.includes(')')) return null;
    const [,qty,size,u,,name]=pack;
    if (/drain|rinsed|discard|\bor\b/.test(name) || !(Number(qty)*Number(size)>0))return null;
    return {amount:Number(qty)*Number(size),unit:units[u],name};
  }
  const match = text.match(/^(?:(?:(\d+)\s+)?(\d+)\/(\d+)|(\d*\.?\d+))\s*([a-z]+)\s+(.+)$/);
  if (!match) return null;
  const [,whole,num,den,decimal,u,rest] = match;
  const amount = decimal ? Number(decimal) : Number(whole??0)+Number(num)/Number(den);
  if (!Number.isFinite(amount) || amount<=0 || (den && Number(den)===0)) return null;
  if(u==='frozen' && /^medium bananas?, peeled and sliced before freezing$/.test(rest))
    return {amount,unit:'medium',name:'medium banana'};
  if (u==='medium' || u==='small') {
    const base=rest.replace(/, (?:chopped|diced|sliced|peeled|grated)(?: \(about [0-9. /]+ cups?\))?$/,'');
    const name=u+' '+base.replace(/tomatoes$/,'tomato').replace(/s$/,'');
    if (Object.hasOwn(specific,name) && specific[name][u]) return {amount,unit:u,name};
  }
  const garlic=u+' '+rest;
  if (/^(?:cloves? garlic|garlic cloves?)(?:, minced(?: \(about [0-9. /]+ teaspoons?\))?)?$/.test(garlic))
    return {amount,unit:'clove',name:'garlic'};
  if (u==='large' && /^(?:hard-boiled )?eggs?$/.test(rest)) return {amount,unit:'large',name:'large '+rest};
  if (Object.hasOwn(units,u) && units[u]==='lb') {
    const redundant=rest.match(/^\(([0-9.]+) (?:ounces?|oz)\) (.+)$/);
    if (redundant && Number(redundant[1])===amount*16) return {amount,unit:'lb',name:redundant[2]};
  }
  if (Object.hasOwn(units,u)) return {amount,unit:units[u],name:rest};
  return null;
}

function explain(line,survey) {
  const s=key(line);
  if (/drain|rinsed/.test(s)) return 'Use the edible weight after draining and the matching drained food.';
  if (/\bsalt\b/.test(s) && !/no.salt|low.salt/.test(s)) return 'Specify salt type or label and grams actually retained.';
  if (/spray|for (the )?pan|brushing/.test(s)) return 'Measure the cooking fat retained in the food.';
  if (/\bor\b|to taste|optional|plus more/.test(s)) return 'Choose the ingredient used and its final amount.';
  if (/dried cranberries|frozen raspberries/.test(s)) return 'Check whether the fruit is sweetened.';
  if (/chicken|pork|beef|turkey|pasta|rice/.test(s)) return 'Confirm raw, dry or cooked state and edible weight. Check fat content.';
  if (survey) return 'Check the survey ingredient or use the SR Legacy dataset for wider coverage.';
  return 'Confirm exact food, preparation, edible weight or product label.';
}
function resolve(line,products,data,survey,choice) {
  const parsed = choice ? {unit:'g',amount:choice.grams,name:''} : parse(line);
  if (!parsed) return null;
  const {amount,unit,name} = parsed;
  const product = !choice && Object.hasOwn(products,name) ? products[name] : null;
  let id, portions;
  if (product) {
    if (!product.source || !product.description || !product.nutrients ||
        !(Number.isFinite(product.basisGrams) && product.basisGrams>0)) return null;
    id='product:'+name;
    data.foods[id]={...product,type:'Product label'};
  } else {
    id=choice ? String(choice.fdc) : ids.has(name) ? ids.get(name) : Object.hasOwn(aliases,name) ? String(aliases[name]) : null;
    if (!id) return null;
    if (survey && !profiles[id]) return null;
    const [description,values,p]=index.foods[id];
    portions=Object.hasOwn(specific,name) ? specific[name] : p;
    data.foods[id]={description,basisGrams:100,type:'USDA SR Legacy',
      source:'https://fdc.nal.usda.gov/food-details/'+id+'/nutrients',
      nutrients:Object.fromEntries(index.keys.map((k,i)=>[k,values[i]]))};
    if (survey) {
      // Use the seven published survey inputs exclusively. Other fields stay unknown.
      const profile=profiles[id];
      data.foods[id]={description,basisGrams:100,type:'USDA FNDDS 2021–2023',
        source:'https://www.ars.usda.gov/ARSUserFiles/80400530/apps/2021-2023%20FNDDS%20At%20A%20Glance%20-%20Ingredient%20Nutrient%20Values.xlsx',
        notes:'Survey ingredient '+profile.code, nutrients:profile.nutrients,evidence:profile.evidence};
    }
  }
  if (unit==='serving' && product?.labelServing) return {id,labelServings:amount};
  if (['kg','g','oz','lb'].includes(unit))
    return {id,mass:unit==='kg'?{unit:'g',amount:amount*1000}:{unit,amount}};
  if (!['cup','tbsp','tsp','medium','small','large','clove','slice'].includes(unit)) return null;
  const convert=unit==='tbsp' && !portions?.tbsp;
  const p=portions?.[convert?'tsp':unit];
  if (!p && ['tsp','tbsp'].includes(unit) && portions?.cup && ['167747','168156','170872','173647','169698','167976','169098','169655','168894','168893'].includes(id)) {
    const [portion,grams]=portions.cup;
    data.portions[portion]={id,description:'cup',amount:1,grams};
    return {id,portion,factor:amount/(unit==='tbsp'?16:48)};
  }
  if (!p) return null;
  data.portions[p[0]]={id,description:convert?'tsp':unit,amount:p[2]??1,grams:p[1]};
  return {id,portion:p[0],factor:amount*(convert?3:1)/(p[2]??1)};
}

// A named product is an explicit evidence record per declared serving.
// A finished batch weight is required when portioning by weight.
export function importNutrition({lines,yieldText='',products={},batchGrams=undefined,servingGrams=undefined,
    dataset='legacy',moisturePercent=undefined,choices=[]}) {
  if (!['legacy','survey'].includes(dataset)) throw new Error('Unsupported nutrient dataset');
  const survey=dataset==='survey';
  const catalog=Object.create(null);
  for (const [name,product] of Object.entries(products)) {
    if (Object.hasOwn(catalog,key(name))) throw new Error('Duplicate product name: '+name);
    catalog[key(name)]=product;
  }
  const adjusted=moisturePercent!==undefined;
  if (adjusted && (batchGrams!==undefined || !Number.isFinite(moisturePercent) || moisturePercent<=-100 ||
      !Number.isFinite(servingGrams) || servingGrams<=0 || yieldText.trim() || !lines?.length))
    return {status:'unreviewed',reason:'Provide a single moisture adjustment and a positive reference weight without a second yield.'};
  const weighed=batchGrams!==undefined || servingGrams!==undefined;
  const count=adjusted ? 1 : weighed ? (Number.isFinite(batchGrams) && Number.isFinite(servingGrams) &&
    batchGrams>=servingGrams && servingGrams>0 ? batchGrams/servingGrams : null) : servingCount(yieldText);
  if (!Number.isFinite(count) || !count || !lines?.length || (weighed && yieldText.trim() && servingCount(yieldText)!==count))
    return {status:'unreviewed',reason:'Confirm a positive serving count or measured batch and portion weights.'};
  const data={units:legacy.units,foods:{},portions:{}};
  const overrides=new Map();
  for (const choice of choices) {
    const i=choice.index;
    if (!Number.isInteger(i) || i<0 || i>=lines.length || lines[i]!==choice.line || overrides.has(i) ||
        !Number.isFinite(choice.grams) || choice.grams<=0 || !Object.hasOwn(index.foods,choice.fdc))
      return {status:'unreviewed',reason:'Invalid or stale food selection. Check the original line, index, ID and edible grams.'};
    overrides.set(i,choice);
  }
  const items=lines.map((line,i)=>{
    const choice=overrides.get(i);
    const component=resolve(line,catalog,data,survey,choice);
    if (choice && component) component.note='Manually selected edible weight and food.';
    return component ? {line,components:[component]} :
      {line,kind:'unresolved',omitted:explain(line,survey)};
  });
  const review={yield:yieldText,portions:[count],items,
    assumptions:'Generic USDA matches or supplied labels. Check product differences and household portion weights. All listed quantities assumed consumed. Missing items leave known subtotals only.'};
  let result=generateReviewedNutrition({lines,yieldText,review,data});
  if (adjusted) {
    if (result.omissions?.length || !result.parts?.every(p=>Number.isFinite(p.grams) && p.grams>0))
      return {status:'unreviewed',reason:'Cannot calculate final weight with unresolved inputs.',omissions:result.omissions};
    batchGrams=result.parts.reduce((sum,p)=>sum+p.grams,0)*(1+moisturePercent/100);
    review.portions=[batchGrams/servingGrams];
    result=generateReviewedNutrition({lines,yieldText,review,data});
    result.finalGrams=batchGrams;
    result.assumptions+=' Normalized to '+servingGrams+' g with '+moisturePercent+'% moisture change. No other retention adjustments.';
  }
  if (survey) result.assumptions+=' USDA survey ingredients cover seven nutrients and may assume untreated seafood. Verify product treatment.';
  return {...result,automatic:true,status:result.status==='reviewed'?'estimate':result.status};
}

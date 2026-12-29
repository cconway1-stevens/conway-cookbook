// Offline, conservative identity recognition. No fuzzy candidate is automatic.
// SR Legacy records and portion IDs verified against the pinned public archive.
import index from '../data/sr-import.json' with {type:'json'};
import {normalizeLine} from './nutrition-text.mjs';
export const identityKey = s=>normalizeLine(String(s)).toLowerCase().normalize('NFKC').replace(/[‐‑–]/g,'-').replace(/[’‘]/g,"'").replace(/\s*,\s*/g,', ');
const exact=new Map();
for(const [id,[name]] of Object.entries(index.foods)){
 const k=identityKey(name);exact.set(k,exact.has(k)?null:id);
}
// A bare database title can still hide state ambiguity when the same source has
// a distinctly cooked/raw sibling (e.g. Tempeh vs Tempeh, cooked).
const ambiguousBare=new Map();
for(const [name,id] of exact){
 if(!id||/[,()]/.test(name)||name.split(' ').length>4)continue;
 const siblings=[...exact].filter(([other,oId])=>oId&&other.startsWith(name+', ')&&/\b(?:raw|cooked|roasted|boiled|fried|grilled|braised|stewed)\b/.test(other));
 if(siblings.length)ambiguousBare.set(name,[id,...siblings.map(([,other])=>other)]);
}
const as=(id,portions)=>({id:String(id),portions});
export const REVIEWED_IDENTITY_ALIASES = Object.create(null);
const reviewed=REVIEWED_IDENTITY_ALIASES;
const add=(id,names,portions)=>names.forEach(n=>{reviewed[identityKey(n)]=as(id,portions)});
// These aliases are general culinary identity equivalences, not recipe-specific
// mappings. All source gram factors are the published food-specific portions.
add(169997,['chopped fresh cilantro','fresh chopped cilantro','chopped cilantro','fresh cilantro','cilantro leaves','raw cilantro'],{cup:['85844',4,.25]}); // SR cup of raw cilantro; packed density may differ.
add(170416,['chopped fresh parsley','fresh chopped parsley','chopped parsley'],{cup:['86607',60],tbsp:['86608',3.8]});
add(170416,['fresh parsley'],{}); // No chopped volume unless form supplied.
add(172232,['chopped fresh basil','fresh chopped basil','fresh basil, chopped'],{tbsp:['90126',5.3,2]});
add(171319,['chili powder','ground chili powder']);add(170924,['curry powder']);
add(171326,['ground nutmeg']);add(171322,['dried dill','dried dill weed']);
add(170002,['dried onion flakes','dehydrated onion flakes']);
add(170929,['dry mustard','ground mustard seed','ground dry mustard']);
add(172237,['white distilled vinegar','distilled white vinegar','white vinegar']);
add(171610,['worcestershire sauce']);
add(167749,['lemon zest','fresh lemon zest']);
add(169231,['grated fresh ginger','fresh grated ginger','minced fresh ginger','fresh ginger, grated','fresh ginger, minced'],{tsp:['84482',2]});
add(170459,['no-salt-added tomato paste','tomato paste without salt added','unsalted tomato paste']);
add(168450,['no-salt-added canned pumpkin puree','unsalted canned pumpkin puree','canned pumpkin without salt']);
add(170016,['frozen green peas','frozen green peas, thawed','green peas, frozen, unprepared']);
add(169988,['chopped celery','diced celery','finely chopped celery','finely diced celery','celery, chopped','celery, diced'],{cup:['85824',101],tbsp:['85826',7.5]});
add(169247,['shredded romaine lettuce','romaine lettuce, shredded'],{cup:['84506',47]});
add(169225,['chopped peeled cucumber','peeled chopped cucumber','peeled cucumber, chopped','diced peeled cucumber'],{cup:['84465',133]});
add(168409,['sliced unpeeled cucumber','unpeeled cucumber, sliced','cucumber with peel, sliced'],{cup:['83049',52,.5]});
add(169975,['chopped raw cabbage','raw cabbage, chopped'],{cup:['85791',89]});
add(169975,['shredded raw cabbage','raw cabbage, shredded'],{cup:['85792',70]});
add(170187,['chopped english walnuts','english walnuts, chopped'],{cup:['86201',117]});
add(169414,['ground flax seed','ground flaxseed','flax meal','ground flax seed (flax meal)'],{tbsp:['84818',7],tsp:['84820',2.5]});
add(169961,['raw green beans, chopped','chopped raw green beans','trimmed and chopped fresh green beans'],{cup:['85758',100]});
add(171246,['neufchatel cheese','reduced-fat cream cheese (neufchatel)','reduced-fat cream cheese (neufchâtel)']);
add(170874,['lowfat buttermilk','low-fat buttermilk','low fat cultured buttermilk','lowfat cultured buttermilk']);
add(171248,['part-skim ricotta cheese','part skim ricotta cheese']);
add(173414,['shredded cheddar cheese','cheddar cheese, shredded'],{cup:['92469',113]});
add(170847,['part-skim mozzarella cheese','part skim mozzarella cheese','shredded part-skim mozzarella cheese']);
add(171247,['parmesan cheese, grated']);
add(170894,['plain nonfat greek yogurt','plain fat-free greek yogurt','plain fat free greek yogurt','nonfat greek yogurt, plain']);
add(172183,['raw egg whites','raw egg white','fresh raw egg whites']);
add(171287,['large egg, beaten','large egg, lightly beaten','large eggs, beaten']);
add(173424,['hard-boiled egg, peeled','hardboiled egg, peeled','peeled hard-boiled egg']);
// Explicit raw produce variants. A bare name can leave preparation/peel state
// uncertain; that is a candidate, never an automatically fabricated amount.
for(const [id,names] of [[168462,['spinach (raw)','raw spinach']],[169387,['raw arugula','fresh arugula']],[170499,['raw shallots','raw shallot']],[169124,['raw pineapple','fresh pineapple']],[171711,['raw blueberries']],[168576,['raw jalapenos','fresh jalapeños']],[169276,['raw radishes']],[171688,['raw apple with skin','raw apples with skin']],[169097,['raw orange','raw oranges']],[169092,['raw cantaloupe']],[167765,['raw watermelon']],[167755,['raw raspberries','fresh raspberries']],[168153,['raw green kiwi','raw green kiwifruit']],[173946,['raw blackberries','fresh blackberries']],[169994,['fresh chives','raw chives']],[173473,['fresh rosemary']],[171705,['raw avocado']],[167762,['raw strawberries','fresh strawberries']],[167746,['raw lemon without peel']],[171722,['raw cranberries']],[173944,['raw banana','raw bananas']],[169118,['raw pear','raw pears']],[169911,['raw honeydew melon']],[170554,['dried chia seeds']]])add(id,names);
// Conditional candidates for common food names. No amount or preparation
// assumption is used until a person selects the exact source and edible grams.
const conditional={
 'salt':[173468,'Confirm table, kosher or other salt type and retained weight.'],
 'pepper':[170931,'Confirm ground black pepper versus other pepper.'],
 'black pepper':[170931,'Confirm ground versus whole; volume differs.'],
 'ground cumin':[170923,'USDA cumin seed composition; whole-seed volumetric portion is not a ground-cumin weight. Confirm edible grams.'],
 'cumin':[170923,'Confirm whole or ground.'], 'ground coriander':[170922,'Confirm ground seed and edible grams.'],
 'baking powder':[172803,'Verify leavener formulation; alternative phosphate/low-sodium products differ.'],
 'grated and shredded parmesan cheese':[171247,'Confirm final cheese formulation and grated versus shredded edible mass.'],
 'grated or shredded parmesan cheese':[171247,'Confirm grated versus shredded edible mass.'],
 'shredded or grated parmesan cheese':[171247,'Confirm grated versus shredded edible mass.'],
 'tomato paste':[170459,'Verify salt-added versus unsalted.'], 'canned pumpkin puree':[168450,'Verify no added salt or sugar.'],
 'greek yogurt':[170894,'Specify fat percentage and sweetening.'],'plain greek yogurt (2% fat)':[170903,'Confirm actual product and labeled fat percentage.'],
 'cucumber':[168409,'Confirm peel and raw/cooked state.'], 'sliced cucumber':[168409,'Confirm whether peel is included.'],
 'diced bell pepper':[170427,'Specify color and raw/cooked state.'], 'chopped romaine lettuce':[169247,'Published cup is shredded, not chopped; confirm edible mass.'],
 'fresh basil':[172232,'Confirm edible quantity; leaves, chopped and packed portions differ.'],
 'corn':[168398,'Confirm fresh/frozen/canned and raw/cooked/drained preparation.'],
 'chicken':[171477,'Confirm breast/thigh, skin, raw or cooked state.'],
 'chicken breast':[171477,'Confirm raw/cooked, skin and cooking method.'],
 'chicken thighs':[173627,'Confirm raw/cooked, skin and bone.'],
 'white rice':[168878,'Confirm dry or cooked and enrichment.'], 'brown rice':[169704,'Confirm dry or cooked.'],
 'pasta':[169736,'Confirm dry or cooked, flour and enrichment.'],
 'butter':[173430,'Confirm salted or unsalted.'], 'milk':[170872,'Confirm fat percentage.'],
 'coconut milk':[170173,'Confirm canned/beverage and sweetening.'],
 'tomatoes':[170457,'Confirm fresh/canned and raw/cooked form.'], 'apple':[171688,'Confirm raw and peel; generic cultivar only.'],
 'banana':[173944,'Confirm raw or cooked.'], 'blackberries':[173946,'Confirm raw/frozen/cooked and sweetening.'],
 'blueberries':[171711,'Confirm raw/frozen/cooked and sweetening.'], 'pineapple':[169124,'Confirm fresh/canned and sweetening.'],
 'strawberries':[167762,'Confirm raw/frozen/cooked and sweetening.'], 'raspberries':[167755,'Confirm raw/frozen/cooked and sweetening.'],
 'shallots':[170499,'Confirm raw/cooked and edible weight.'], 'shallot':[170499,'Confirm raw/cooked and edible weight.'],
 'cherry tomatoes':[170457,'Generic red ripe raw tomato is a proxy, not verified cultivar.'],
 'arugula':[169387,'Confirm raw/cooked.'], 'radishes':[169276,'Confirm raw/cooked.'], 'jalapenos':[168576,'Confirm raw/pickled/cooked.'],
 'broccoli':[170379,'Confirm raw/cooked.'], 'carrot':[170393,'Confirm raw/cooked.'], 'onions':[170000,'Confirm type and raw/cooked.'],
 'almonds':[170567,'Confirm raw/roasted/salted.'], 'parmesan cheese':[171247,'Confirm grated/shredded and actual portion.'],
 'shrimp':[171971,'Confirm raw/cooked state and treatment.'], 'salmon':[175168,'Confirm species, farmed/wild, raw/cooked.'],
 'cantaloupe':[169092,'Confirm raw/cooked.'], 'watermelon':[167765,'Confirm raw/cooked.'], 'pears':[169118,'Confirm raw/cooked and peeling.'],
 'avocado':[171705,'Confirm raw or prepared.'], 'orange':[169097,'Confirm edible fruit versus juice.'],
 'green onions':[170005,'Confirm raw or cooked.'], 'cilantro':[169997,'Confirm raw or dried.'], 'parsley':[170416,'Confirm fresh or dried.'], 'basil':[172232,'Confirm fresh or dried.'],
 'ginger':[169231,'Confirm fresh or ground dried.'], 'vinegar':[172240,'Confirm vinegar type.'], 'mustard':[172234,'Confirm prepared variety or ground seed.'],
};
const words=s=>identityKey(s).normalize('NFD').replace(/\p{Diacritic}/gu,'').match(/[a-z0-9]+/g)??[];
const stop=new Set(['the','a','an','of','and','with','or','in','for','to','includes','foods','food','from','program','distribution','usda','unspecified','nfs','fresh']);
const tokenRows=Object.entries(index.foods).map(([id,[name]])=>({id,name,terms:new Set(words(name).filter(w=>!stop.has(w)))}));
function suggestions(name){
 const w=[...new Set(words(name).filter(x=>!stop.has(x)&&!/^[0-9]+$/.test(x)&&!['g','kg','oz','lb','cup','cups','tsp','tbsp','ounce','ounces','teaspoon','teaspoons','tablespoon','tablespoons','gram','grams','pound','pounds'].includes(x)))];
 if(!w.length)return [];
 const norm=x=>x.length>4&&x.endsWith('s')?x.slice(0,-1):x;
 const wn=w.map(norm);
 const hits=[];
 for(const r of tokenRows){
  const terms=[...r.terms].map(norm);const matches=wn.filter(x=>terms.includes(x)).length;
  if(matches===0||matches/wn.length<.5)continue;
  const score=matches/wn.length*.75+matches/Math.max(terms.length,1)*.25;
  hits.push({...r,score});
 }
 return hits.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,4).map(r=>({fdc:r.id,description:r.name,source:`https://fdc.nal.usda.gov/food-details/${r.id}/nutrients`,reason:'Search suggestion only; verify formulation, preparation and weight.'}));
}
function candidate(id,reason){return {fdc:String(id),description:index.foods[id]?.[0],source:`https://fdc.nal.usda.gov/food-details/${id}/nutrients`,reason};}
export function recognizeIdentity(name,legacyAliases={}) {
 const k=identityKey(name);
 // Exact whole-name source identity always outranks keyword search.
 if(ambiguousBare.has(k))return {status:'conditional',candidates:ambiguousBare.get(k).map(id=>candidate(id,'Source has distinct preparation states; confirm exact food and edible grams.'))};
 if(exact.has(k)&&exact.get(k))return {status:'exact-source',id:exact.get(k),candidates:[]};
 if(Object.hasOwn(legacyAliases,k))return {status:'existing-reviewed-alias',id:String(legacyAliases[k]),candidates:[]};
 if(Object.hasOwn(reviewed,k))return {status:'reviewed-synonym',...reviewed[k],candidates:[]};
 if(Object.hasOwn(conditional,k))return {status:'conditional',candidates:[candidate(...conditional[k])]};
 return {status:'unresolved',candidates:[]};
}
export function suggestIdentity(name,legacyAliases={}){
 const result=recognizeIdentity(name,legacyAliases);
 if(result.id)return {...result,candidates:[candidate(result.id,'Exact or reviewed generic identity; verify amount and preparation.') ]};
 if(result.candidates.length)return result;
 return {...result,candidates:suggestions(name)};
}

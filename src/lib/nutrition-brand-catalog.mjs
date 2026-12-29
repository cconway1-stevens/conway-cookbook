// Existing reviewed manufacturer labels only; not a general brand search or a
// holdout prediction. An exact product/variant name is required. Volume and
// mass are independent documented label dimensions, never universal density.
import source from '../data/ingredient-nutrient-sources.json' with {type:'json'};
import {identityKey} from './nutrition-identity.mjs';
const G_PER_UNIT={g:1,kg:1000,oz:28.349523125,lb:453.59237};
const CUP_PER_UNIT={cup:1,tbsp:1/16,tsp:1/48};
const ML_PER_US_CUP=236.5882365;
const entries={
 violife:{grams:28,cups:.25,names:['Violife Just Like Cheddar Shreds'],note:'28 g manufacturer and ¼ cup retailer-confirmed label; check package.'},
 boursin:{grams:29,names:['Boursin Garlic & Fine Herbs Cheese','Boursin Garlic and Fine Herbs Cheese']},
 swanson:{cups:1,names:['Swanson Unsalted Chicken Broth']},
 'green-chiles':{cups:2/16,names:['Old El Paso Mild Chopped Green Chiles'],note:'As packaged before draining. Do not infer drained weight or servings from nominal package mass.'},
 andouille:{grams:56,names:['Johnsonville Chicken Andouille Rope Sausage'],note:'Label declares 2 oz (56 g); mass scaling uses declared 56 g.'},
 'jennie-o-chorizo':{grams:70,names:['Jennie-O Chorizo Seasoned Ground Turkey Sausage']},
 'reeds-ginger':{cups:355/ML_PER_US_CUP,names:['Reed’s Premium Ginger Beer',"Reed's Premium Ginger Beer"],note:'Exact declared 355 mL bottle; 12 fl oz is approximate.'},
 'monin-cane-glass':{cups:1/32,names:['Monin Pure Cane Syrup — 750 mL glass bottle','Monin Pure Cane Syrup - 750 mL glass bottle','Monin Pure Cane Syrup 750 mL glass bottle'],note:'Glass bottle only; ¼ fl oz declared serving (7.5 mL rounded). Different formulation/plastic bottle unresolved.'},
 'ocean-spray-pure-cranberry':{cups:1,names:['Ocean Spray Pure Unsweetened Cranberry Juice'],note:'Declared cup / 8 fl oz serving; label mL value rounded.'},
 'kellogg-rice-krispies-original':{grams:40,cups:1.5,names:['Kellogg’s Rice Krispies original dry cereal',"Kellogg's Rice Krispies original dry cereal",'Kellogg’s original Rice Krispies dry cereal'],note:'Dry cereal only, GTIN 00038000005947, not with milk.'},
 'jet-puffed-mini':{grams:30,cups:2/3,names:['Jet-Puffed Mini Marshmallows, 10 oz bag','Jet-Puffed Mini Marshmallows'],note:'Existing 10 oz US package label; nominal bag servings approximate.'},
 'land-o-lakes-unsalted':{grams:14,cups:1/16,names:['Land O Lakes Unsalted Butter','Land O’Lakes Unsalted Butter',"Land O'Lakes Unsalted Butter"]},
};
const exact=new Map();
for(const [id,spec] of Object.entries(entries)){
 const f=source.foods[id];
 if(f?.type!=='Manufacturer nutrition label'||!f.source||!f.labelServing||!f.nutrients)throw new Error('Reviewed brand source not found: '+id);
 for(const name of spec.names){const k=identityKey(name);if(exact.has(k)&&exact.get(k)!==id)throw new Error('Duplicate brand variant '+name);exact.set(k,id);}
}
export function findReviewedBrand(name){
 const id=exact.get(identityKey(name));if(!id)return null;
 const record=source.foods[id],spec=entries[id];
 return {id:'brand:'+id,record:{...record,...(spec.grams?{basisGrams:spec.grams}:{}),notes:[record.notes,spec.note].filter(Boolean).join(' ')},spec:{grams:spec.grams??null,cups:spec.cups??null}};
}
// Input is already parsed by the conservative quantity parser. Incompatible
// dimensions stay unresolved: e.g. broth grams without a mass label, drained
// chiles, Boursin tablespoons, bare product quantities, or variant mismatch.
export function resolveReviewedBrand(parsed){
 if(!parsed||!Number.isFinite(parsed.amount)||parsed.amount<=0)return null;
 const found=findReviewedBrand(parsed.name);if(!found)return null;
 const {id,record,spec}=found;let servings;
 if(parsed.unit==='serving')servings=parsed.amount;
 else if(Object.hasOwn(G_PER_UNIT,parsed.unit)&&spec.grams)servings=parsed.amount*G_PER_UNIT[parsed.unit]/spec.grams;
 else if(Object.hasOwn(CUP_PER_UNIT,parsed.unit)&&spec.cups)servings=parsed.amount*CUP_PER_UNIT[parsed.unit]/spec.cups;
 else return null;
 if(!Number.isFinite(servings)||servings<=0)return null;
 return {id,record,component:{id,labelServings:servings,note:'Exact reviewed manufacturer product/variant and declared label serving. '+record.notes}};
}
// Parser fallback only for exact catalog names containing package-size text.
// Preserve the measured prefix and reject any other trailing modifiers.
export function parseReviewedBrandLine(line,parseQuantity,specific={}){
 const k=identityKey(line);
 for(const name of [...exact.keys()].sort((a,b)=>b.length-a.length)){
  if(!k.endsWith(' '+name))continue;
  const prefix=k.slice(0,-name.length).trim();
  const parsed=parseQuantity(prefix+' brandcatalogentry',specific);
  if(parsed?.name==='brandcatalogentry')return {...parsed,name};
 }
 return null;
}
export const reviewedBrandNames=Object.freeze(Object.fromEntries(Object.entries(entries).map(([id,s])=>[id,[...s.names]])));

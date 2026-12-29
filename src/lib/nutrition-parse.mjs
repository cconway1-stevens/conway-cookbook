// Conservative quantity syntax, independent of food identity.
// US customary volume is not weight: fl oz becomes cups, not oz.
import {normalizeLine} from './nutrition-text.mjs';
const fractions={'¼':'1/4','½':'1/2','¾':'3/4','⅐':'1/7','⅑':'1/9','⅒':'1/10','⅓':'1/3','⅔':'2/3','⅕':'1/5','⅖':'2/5','⅗':'3/5','⅘':'4/5','⅙':'1/6','⅚':'5/6','⅛':'1/8','⅜':'3/8','⅝':'5/8','⅞':'7/8'};
const normalize=s=>normalizeLine(s).toLowerCase().replace(/⁄/g,'/').replace(/[¼½¾⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/g,c=>' '+fractions[c]).replace(/\s+/g,' ').trim();
const number=String.raw`(?:(?:\d+\s+)?\d+\s*\/\s*\d+|\d*\.\d+|\d+)`;
const readNumber=s=>{
  if(s.includes('/')){
    const m=s.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/);
    if(!m||Number(m[3])===0)return null;
    const n=Number(m[1]??0)+Number(m[2])/Number(m[3]);
    return Number.isFinite(n)&&n>0?n:null;
  }
  const n=Number(s);return Number.isFinite(n)&&n>0?n:null;
};
const unitTable=[
 ['g',1,String.raw`g|gr|grams?|grammes?`],
 ['kg',1,String.raw`kg|kgs|kilograms?|kilogrammes?`],
 ['g',.001,String.raw`mg|milligrams?`],
 ['oz',1,String.raw`oz|ounces?`],
 ['lb',1,String.raw`lbs?|pounds?`],
 ['tsp',1,String.raw`tsp|tsps|teaspoons?`],
 ['tbsp',1,String.raw`tbsp|tbsps|tbs|tablespoons?`],
 ['cup',1,String.raw`cups?|c`],
 ['cup',1/8,String.raw`fl\.?\s*oz|fluid\s+ounces?`],
 ['cup',2,String.raw`pints?|pt`],
 ['cup',4,String.raw`quarts?|qt`],
 // US customary cup = 236.5882365 mL; only the same food's documented
 // portion is used downstream, never a universal water density.
 ['cup',1/236.5882365,String.raw`ml|millilit(?:er|re)s?`],
 ['cup',1000/236.5882365,String.raw`lit(?:er|re)s?|l`],
 ['slice',1,String.raw`slices?`],
 ['serving',1,String.raw`servings?`]
];
const unitPattern=unitTable.map(x=>'('+x[2]+')').join('|');
const unitFor=s=>unitTable.find(x=>new RegExp('^(?:'+x[2]+')$','i').test(s));
const measured=new RegExp('^('+number+')\\s*('+unitPattern+')\\.?\\s+(.+)$');
const measuredOnly=new RegExp('^('+number+')\\s*('+unitPattern+')\\.?$');
const massInG={kg:1000,g:1,oz:28.349523125,lb:453.59237};
const volInCup={cup:1,tbsp:1/16,tsp:1/48};
const canonical=(amount,u,name)=>{const entry=unitFor(u);if(!entry||amount===null||!Number.isFinite(amount*entry[1])||amount*entry[1]<=0)return null;return {amount:amount*entry[1],unit:entry[0],name};};
function exactEquivalent(a,b){
  for(const scales of [massInG,volInCup]){
    if(scales[a.unit]!==undefined&&scales[b.unit]!==undefined){
      const x=a.amount*scales[a.unit],y=b.amount*scales[b.unit];
      return Math.abs(x-y)<=1e-10*Math.max(x,y);
    }
  }
  return false;
}
const packageUnits=String.raw`g|grams?|kg|kilograms?|oz|ounces?|lbs?|pounds?`;
const containers=String.raw`bags?|boxes|box|packages?|packs?|cans?|jars?|blocks?|bottles?|tubs?|pouches?|cartons?`;
function packageQuantity(text){
  const patterns=[
    // 2 (12-ounce) bags; 2 12 oz packages; 2 × 12 oz bags.
    new RegExp('^(\\d+)(?:\\s*[x×]\\s*|\\s+)\\(('+number+')[ -]?('+packageUnits+')\\)\\s+(?:'+containers+')\\s+(.+)$'),
    new RegExp('^(\\d+)(?:\\s*[x×]\\s*|\\s+)('+number+')[ -]?('+packageUnits+')\\s+(?:'+containers+')\\s+(.+)$'),
    // 2 bags (12 oz each). Without "each", a multi-pack is ambiguous.
    new RegExp('^(\\d+)\\s+(?:'+containers+')\\s+\\(('+number+')[ -]?('+packageUnits+')\\s+each\\)\\s+(.+)$'),
    new RegExp('^(1)\\s+(?:'+containers+')\\s+\\(('+number+')[ -]?('+packageUnits+')\\)\\s+(.+)$')
  ];
  for(const re of patterns){
    const m=text.match(re);if(!m)continue;
    const [,qty,size,u,name]=m;
    if(/\b(?:drain\w*|rinsed|discard\w*|reserved|or)\b/.test(name))return null;
    const n=readNumber(size);
    return n===null?null:canonical(Number(qty)*n,u,name);
  }
  return null;
}
// Reject actual second amounts attached after an ingredient. Don't interpret
// ordinary USDA descriptors (3.25% milkfat, 1/8" fat, ribs 10-12) as amounts.
const embeddedMeasure=new RegExp('(?:^|[ ,;]+)'+number+'\\s*(?:'+unitPattern+')\\.?\\s+[a-z]','i');
const uncertain=/\b(?:optional|to taste|as needed|plus more|to desired consistency|pinch(?:es)?|dash(?:es)?)\b/i;
export function parseQuantity(line,specific={}){
  const text=normalize(line).replace(/, divided$/,'');
  if(!text||uncertain.test(text)||text.includes(';')||/\s\+\s/.test(text))return null;
  // Parentheses must be balanced. Never accept accidental PDF continuations.
  let depth=0;for(const ch of text){if(ch==='(')depth++;else if(ch===')'&&--depth<0)return null;}if(depth!==0)return null;
  const pack=packageQuantity(text);
  if(pack){
    if(embeddedMeasure.test(pack.name))return null;
    return pack;
  }
  const m=text.match(measured);
  if(m){
    const [,n,u]=m;
    const rest=m.at(-1);
    let parsed=canonical(readNumber(n),u,rest);
    if(!parsed)return null;
    // A leading parenthetical is redundant only when exactly equivalent in
    // the same dimension. Cups and ordinary ounces are NOT equivalent.
    const redundant=rest.match(/^\(([^()]*)\)\s+(.+)$/);
    if(redundant){
      const r=redundant[1].trim().match(measuredOnly);
      if(!r)return null;
      const second=canonical(readNumber(r[1]),r[2],'');
      if(!second||!exactEquivalent(parsed,second))return null;
      parsed.name=redundant[2];
    }
    // The exact same quantity may also appear at the end. Approximate or
    // dimension-changing quantities need an explicit reviewed density.
    const end=parsed.name.match(/^(.+?)\s*\(([^()]*)\)$/);
    if(end){
      const r=end[2].trim().match(measuredOnly);
      if(r){const second=canonical(readNumber(r[1]),r[2],'');if(!second||!exactEquivalent(parsed,second))return null;parsed.name=end[1];}
    }
    if(embeddedMeasure.test(parsed.name))return null;
    return parsed;
  }
  const count=text.match(new RegExp('^('+number+')\\s*([a-z]+)\\s+(.+)$'));
  if(!count)return null;
  const [,n,u,rest]=count,amount=readNumber(n);
  if(amount===null)return null;
  // Preserve original reviewed count conversions (not generic unknown sizes).
  if(u==='frozen' && /^medium bananas?, peeled and sliced before freezing$/.test(rest))return {amount,unit:'medium',name:'medium banana'};
  if(u==='medium'||u==='small'){
    const base=rest.replace(/, (?:finely )?(?:chopped|diced|sliced|peeled|grated|shredded)(?: \(about [0-9. /]+ cups?\))?$/,'').replace(/ \(about [0-9. /]+ cups?\)$/,'');
    const name=u+' '+base.replace(/tomatoes$/,'tomato').replace(/s$/,'');
    if(Object.hasOwn(specific,name)&&specific[name][u])return {amount,unit:u,name};
  }
  if(/^(?:cloves? garlic|garlic cloves?)(?:, (?:minced|peeled and smashed)(?: \(about [0-9. /]+ teaspoons?\))?)?$/.test(u+' '+rest))return {amount,unit:'clove',name:'garlic'};
  if(u==='large' && /^(?:hard-boiled )?eggs?$/.test(rest))return {amount,unit:'large',name:'large '+rest};
  return null;
}

// Only explicit separators are candidates for splitting, and the caller must
// resolve every piece before treating the original line as multiple foods.
export function measuredPieces(line) {
  if(!/[;]|\s\+\s/.test(line))return [line];
  const parts=[];let start=0,depth=0;
  for(let i=0;i<line.length;i++){
    const c=line[i];
    if(c==='(')depth++;
    else if(c===')')depth--;
    else if(depth===0 && (c===';'||(c==='+'&&/\s/.test(line[i-1]??'')&&/\s/.test(line[i+1]??'')))){
      parts.push(line.slice(start,i).trim());start=i+1;
    }
    if(depth<0)return [line];
  }
  parts.push(line.slice(start).trim());
  return depth===0&&parts.length>1&&parts.every(Boolean)?parts:[line];
}

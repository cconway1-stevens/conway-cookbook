import {importNutrition} from '../../src/lib/import-nutrition.mjs';
import index from '../../src/data/sr-import.json' with {type:'json'};
const $=id=>document.getElementById(id);
const choices=new Map();
let download;
const foods=Object.entries(index.foods).map(([id,[name]])=>({id,name,search:id+' '+name.toLowerCase()}));
const add=(parent,tag,text='')=>{
  const el=document.createElement(tag);
  el.textContent=text;
  parent.append(el);
  return el;
};
const format=x=>Number(x.toFixed(2)).toLocaleString('en-US',{maximumFractionDigits:2});
function invalidate(){
  $('values').replaceChildren();
  $('detail').replaceChildren();
  $('state').textContent='Calculate to refresh the estimate.';
  $('state').className='';
  $('save').disabled=true;
}
function editor(container,i,line){
  const box=add(container,'details');
  add(box,'summary','Choose USDA food and edible weight');
  const search=add(add(box,'label','Food name or FDC ID'),'input');
  const options=add(add(box,'label','Matching foods'),'select');
  const grams=add(add(box,'label','Amount eaten in the whole recipe (g)'),'input');
  grams.type='number';
  const apply=add(box,'button','Use selection');
  function filter(){
    const terms=search.value.toLowerCase().trim().split(/\s+/);
    options.replaceChildren();
    add(options,'option','Choose a food').value='';
    if(terms[0])for(const f of foods.filter(x=>terms.every(t=>x.search.includes(t))).slice(0,60))
      add(options,'option',f.name+' · '+f.id).value=f.id;
    apply.disabled=true;
  }
  search.oninput=filter;
  filter();
  grams.oninput=options.onchange=()=>{apply.disabled=!options.value||!(grams.valueAsNumber>0)};
  apply.onclick=()=>{
    choices.set(i,{line,index:i,fdc:options.value,grams:grams.valueAsNumber});
    calculate();
  };
  if(choices.has(i)) add(container,'button','Undo selection').onclick=()=>{choices.delete(i);calculate()};
}
function calculate(){
  invalidate();
  const lines=$('lines').value.split('\n').map(x=>x.trim()).filter(Boolean);
  const opts={lines,choices:[...choices.values()],...($('mode').value==='count'?{yieldText:$('servings').value}:
    {batchGrams:$('batch').valueAsNumber,servingGrams:$('portion').valueAsNumber})};
  const r=importNutrition(opts);
  if(!lines.length || r.reason){$('state').textContent=!lines.length?'Enter ingredients first.':r.reason;return}
  const missing=r.omissions.length;
  $('state').className=missing?'warn':'';
  $('state').textContent=missing?missing+' of '+lines.length+' lines need review. Only known subtotals are shown.':
    'Estimate for one of '+format(r.portions)+' servings. Verify the matches below.';
  lines.forEach((line,i)=>{
    const card=add($('detail'),'article');
    add(card,'strong',(i+1)+'. '+line);
    const p=r.parts.find(x=>x.index===i);
    if(p){
      const link=add(add(card,'p'),'a',p.food+' · '+format(p.grams)+' g');
      link.href=p.source;link.target='_blank';link.rel='noopener';
      add(card,'p',p.basis+(p.calories===null?'':' · '+format(p.calories)+' kcal per serving'));
    }else add(card,'p',r.omissions.find(x=>x.index===i).reason).className='warn';
    editor(card,i,line);
  });
  for(const name of ['Calories','Protein','Fat','Carbohydrates','Sodium','Fiber','Saturated Fat','Sugar','Cholesterol','Trans Fat','Calcium','Iron','Potassium','Vitamin D','Added Sugar']){
    const n=r.nutrients[name],row=add($('values'),'tr');
    add(row,'td',name);
    add(row,'td',n.low===null?'—':format(n.low)+' '+n.unit+(n.status==='partial'?' subtotal':''));
  }
  download={ingredients:lines,servings:opts.yieldText,batchGrams:opts.batchGrams,servingGrams:opts.servingGrams,choices:opts.choices,result:r};
  $('save').disabled=false;
}
$('save').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(download,null,2)],{type:'application/json'}));
  a.download='recipe-nutrition.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
$('calc').onclick=calculate;
$('lines').oninput=()=>{choices.clear();invalidate()};
$('mode').onchange=()=>{$('count').hidden=$('mode').value!=='count';$('weight').hidden=!$('count').hidden;invalidate()};
for(const k of ['servings','batch','portion'])$(k).oninput=invalidate;
$('sample').onclick=()=>{
  choices.clear();$('mode').value='count';$('mode').onchange();$('servings').value='4';
  $('lines').value='100 g dry enriched pasta\n1 tablespoon olive oil\n2 cloves garlic, minced\n1 cup cherry tomatoes';
  calculate();
};

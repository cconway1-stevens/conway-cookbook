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
  $('confirm-matches').checked=false;$('confirm-wrap').hidden=true;
}
function editor(container,i,line,candidates=[]){
  const box=add(container,'details');
  add(box,'summary','Choose USDA food and edible weight');
  const search=add(add(box,'label','Food name or FDC ID'),'input');
  const options=add(add(box,'label','Matching foods'),'select');
  const grams=add(add(box,'label','Amount eaten in the whole recipe (g)'),'input');
  grams.type='number';grams.min='0';grams.step='any';
  const state=add(add(box,'label','Measured state (optional)'),'select');
  for(const [value,label] of [['','State not documented'],['edible','Edible, state unspecified'],['raw-edible','Raw edible'],['cooked-edible','Cooked edible'],['drained-edible','Drained edible'],['retained-fat','Retained cooking fat']])add(state,'option',label).value=value;
  const evidenceFields=add(box,'div');evidenceFields.hidden=true;
  const method=add(add(evidenceFields,'label','How was the weight measured?'),'input');
  const source=add(add(evidenceFields,'label','Evidence or source (e.g. kitchen scale reading)'),'input');
  const initial=add(add(evidenceFields,'label','Initial weight before draining/cooking (g, optional)'),'input');initial.type='number';initial.min='0';initial.step='any';
  const apply=add(box,'button','Use selection');
  const selectionError=add(box,'p');selectionError.className='warn';selectionError.setAttribute('role','alert');
  if(candidates.length){
    const evidence=add(box,'ul');
    for(const candidate of candidates){
      const li=add(evidence,'li');
      const link=add(li,'a',candidate.description+' · '+candidate.fdc);
      link.href=candidate.source;link.target='_blank';link.rel='noopener';
      add(li,'span',' — '+candidate.reason);
    }
  }
  function filter(){
    const terms=search.value.toLowerCase().trim().split(/\s+/);
    options.replaceChildren();
    add(options,'option','Choose a food').value='';
    const suggested=new Set(candidates.map(c=>String(c.fdc)));
    const matches=terms[0]?foods.filter(x=>terms.every(t=>x.search.includes(t))).slice(0,60):foods.filter(x=>suggested.has(x.id));
    for(const f of matches)
      add(options,'option',f.name+' · '+f.id).value=f.id;
    apply.disabled=true;
  }
  search.oninput=filter;
  filter();
  const validate=()=>{evidenceFields.hidden=!state.value;apply.disabled=!options.value||!(grams.valueAsNumber>0)||!!state.value&&(!method.value.trim()||!source.value.trim()||!!initial.value&&!(initial.valueAsNumber>0));};
  grams.oninput=options.onchange=state.onchange=method.oninput=source.oninput=initial.oninput=validate;
  apply.onclick=()=>{
    const quantity=state.value?{kind:'measured',state:state.value,grams:grams.valueAsNumber,method:method.value.trim(),source:source.value.trim(),...(initial.value?{inputGrams:initial.valueAsNumber}:{})}:null;
    const choice={line,index:i,fdc:options.value,...(quantity?{quantity}:{grams:grams.valueAsNumber})};
    const next=[...choices.values()].filter(x=>x.index!==i).concat(choice);
    const check=importNutrition({...currentOptions(),choices:next});
    if(check.reason || !check.parts?.some(x=>x.index===i)){
      selectionError.textContent=check.reason??'The selected food cannot be calculated with this weight. Check the source and edible state.';
      return;
    }
    choices.set(i,choice);
    calculate();
  };
  if(choices.has(i)) add(container,'button','Undo selection').onclick=()=>{choices.delete(i);calculate()};
}
function currentOptions(){
  const lines=$('lines').value.split('\n').map(x=>x.trim()).filter(Boolean);
  return {lines,choices:[...choices.values()],...($('mode').value==='count'?{yieldText:$('servings').value}:
    {batchGrams:$('batch').valueAsNumber,servingGrams:$('portion').valueAsNumber})};
}
function calculate(){
  invalidate();
  const opts=currentOptions(),lines=opts.lines;
  const r=importNutrition(opts);
  if(!lines.length || r.reason){$('state').textContent=!lines.length?'Enter ingredients first.':r.reason;return}
  const missing=r.omissions.length;
  $('state').className=missing?'warn':'';
  $('state').textContent=missing?missing+' of '+lines.length+' lines need review. Only known subtotals are shown.':
    'Estimate for one of '+format(r.portions)+' servings. Verify the matches below.';
  lines.forEach((line,i)=>{
    const card=add($('detail'),'article');
    add(card,'strong',(i+1)+'. '+line);
    const parts=r.parts.filter(x=>x.index===i);
    for(const p of parts){
      const link=add(add(card,'p'),'a',p.food+(p.grams===null?'':' · '+format(p.grams)+' g'));
      link.href=p.source;link.target='_blank';link.rel='noopener';
      add(card,'p',p.basis+(p.calories===null?'':' · '+format(p.calories)+' kcal per serving'));
      if(p.note)add(card,'p',p.note);
    }
    const omission=r.omissions.find(x=>x.index===i);
    if(omission)add(card,'p',omission.reason).className='warn';
    const identity=r.identityReview?.find(x=>x.index===i);
    if(!parts.length&&identity){add(card,'p',identity.identityStatus==='conditional'?'Conditional food identity — confirm before calculating.':identity.identityId?'Food identity recognized; amount must be confirmed.':'Food identity not confirmed.');}
    editor(card,i,line,identity?.candidates??[]);
  });
  for(const name of ['Calories','Protein','Fat','Carbohydrates','Sodium','Fiber','Saturated Fat','Sugar','Cholesterol','Trans Fat','Calcium','Iron','Potassium','Vitamin D','Added Sugar']){
    const n=r.nutrients[name],row=add($('values'),'tr');
    add(row,'td',name);
    add(row,'td',n.low===null?'—':(n.low===n.high?format(n.low):format(n.low)+'–'+format(n.high))+' '+n.unit+(n.status==='partial'?' subtotal':n.status==='range'?' range':''));
  }
  download={ingredients:lines,servings:opts.yieldText,batchGrams:opts.batchGrams,servingGrams:opts.servingGrams,choices:opts.choices,result:r};
  $('save').disabled=false;
  $('confirm-wrap').hidden=missing!==0;
}
$('save').onclick=()=>{
  const a=document.createElement('a');
  const controls=$('confirm-matches').checked&&!$('confirm-wrap').hidden?{confirmedMatches:download.result.parts.map(p=>({index:p.index,foodId:String(p.foodId),grams:p.grams,basis:p.basis,source:p.source}))}:{};
  a.href=URL.createObjectURL(new Blob([JSON.stringify({...download,...controls},null,2)],{type:'application/json'}));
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

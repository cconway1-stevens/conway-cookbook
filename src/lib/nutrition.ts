import { importNutrition } from './import-nutrition.mjs';
import type { CalculationTrace, SodiumScenarioTrace } from './nutrition-trace';
import { calorieContributionSummary } from './nutrition-calorie-sources.mjs';
import { calculateReviewedImport } from './import-nutrition-review.mjs';
import importReviews from '../data/import-nutrition-reviews.json';
import { ingredients, type Recipe } from './recipes';
import { nutritionInput } from './nutrition-input.mjs';
import { reportedNutrition, reportedNutrientName } from './nutrition-creator.mjs';
import creatorReviews from '../data/creator-nutrition.json';
import ingredientReviews from '../data/ingredient-nutrition-review.json';
import ingredientSources from '../data/ingredient-nutrient-sources.json';
import { generateReviewedNutrition } from './reviewed-nutrition-generator.mjs';
import { calculateUSDA } from './nutrition-usda.mjs';
import usdaReviews from '../data/usda-recipe-review.json';
import usdaLegacyData from '../data/usda-nutrient-data.json';
import usdaFnddsData from '../data/usda-fndds-data.json';
import addedSugarReview from '../data/usda-added-sugar-review.json';
import saltReview from '../data/usda-salt-review.json';
import { labelNutrients } from './nutrition-label.mjs';
import { caloriesPerGram, estimateGrams, ingredientStatement } from './ingredient-weight';

const usdaData = {...usdaLegacyData, foods:{...usdaLegacyData.foods,...usdaFnddsData.foods}, portions:{...usdaLegacyData.portions,...usdaFnddsData.portions}};

interface Nutrient { name: string; amount: number; unit: string }
interface Snapshot {
  fingerprint: string;
  provenance?: 'independent';
  rows: Nutrient[];
  // Saved by scripts/save-nutrition.mjs from version 2 on.
  version?: number;
  more?: Nutrient[];
  caloricBreakdown?: { percentProtein: number; percentFat: number; percentCarbs: number };
  ingredients?: { name: string; calories: number }[];
  sources?: { name: string; url: string }[];
  assumptions?: string;
}
import { independentNutrition } from './nutrition-provenance.mjs';
const snapshots = import.meta.glob<Snapshot>('../data/nutrition/*.json', { eager: true, import: 'default' });

const amountText = (amount: number, unit: string, name = '') =>
  amount > 0 && amount < .1 ? `<0.1 ${unit}`
    : `${amount.toLocaleString('en-US', { maximumFractionDigits: unit === 'mg' && name !== 'Iron' && amount >= 5 ? 0 : 1 })} ${unit}`;

// One display rounding source is also used by the offline benchmark.
import { labelValue, dailyValue } from './nutrition-rounding.mjs';
export { labelValue, dailyValue };

export type Check = { name: string; status: 'pass' | 'flag' | 'skip'; detail: string };

type AddedSugarFPID = {source:string;ndbCode:number;modeledAddedSugarTspPer100g:number;notMeasured:boolean};
type USDAReviewPart = { line: string; fdc: number; description: string; grams: number; basis: string; portionFood?: number; note?: string; addedSugarFPID?:AddedSugarFPID|null; calories: number|null; calculation?:CalculationTrace; contributions: Record<string,{low:number|null;high:number|null;unit:string}> };
type USDAReviewIssue = { line: string; reason: string };
type PortionEstimate = { portions: number; calories: number; protein?: number; fat?: number; carbs?: number };
const unavailableRows = () => labelNutrients.map(({ name, indent }) => ({ name, value: '—', indent, daily: '' }));
const noChecks = (reason: string): Check[] => ['Calories match protein, carbs, and fat', 'Label equals its ingredients', 'Each ingredient looks right for its amount'].map(name => ({ name, status: 'skip', detail: reason }));

// A visual panel can be truthful even when its figures are unavailable.
type SupplementPart = { line: string; food: string; source: string; basis: string; type: string; note?: string; calculation?:CalculationTrace; addedSugarFPID?:AddedSugarFPID|null; contributions: Record<string,{low:number|null;high:number|null;unit:string}> };
type SupplementIssue = {name:string; reason:string};
const blankPanel = (recipe: Recipe, reason: string) => ({
  kind: 'unavailable' as 'unavailable' | 'reported' | 'independent' | 'usda',
  serving: /^\d+$/.test(recipe.data.servings.trim()) ? `1 of ${recipe.data.servings.trim()} servings` : `One portion (recipe yield: ${recipe.data.servings})`,
  servingWeightNote: undefined as string|undefined,
  calculationDivisor: undefined as number|undefined, calculationScenarios: [] as SodiumScenarioTrace[],
  rows: unavailableRows(), more: [] as { name: string; value: string }[],
  calorieSources: [] as { name: string; share: number; calories: number }[],
  calorieBreakdownStatus: 'unavailable' as string, calorieBreakdownTotal: null as number|null,
  mismatch: '', checks: noChecks(reason),
  caloricBreakdown: undefined as Snapshot['caloricBreakdown'],
  statement: ingredients(recipe).flatMap(group => group.items),
  sources: [] as {name: string; url: string}[], assumptions: reason,
  note: recipe.data.nutritionNote,
  counted: [] as {line: string; as: string}[],
  alternatives: [] as PortionEstimate[], reviewParts: [] as USDAReviewPart[], omitted: [] as USDAReviewIssue[], unresolved: [] as USDAReviewIssue[], supplementParts: [] as SupplementPart[], supplementIssues: [] as SupplementIssue[],
});

export function nutritionFor(recipe: Recipe) {
  const yieldText = recipe.data.servings.trim();
  const lines = ingredients(recipe).flatMap(group => group.items);
  const reported = reportedNutrition(recipe.id, lines, yieldText, recipe.data.source?.url, creatorReviews);
  if (reported) {
    const primary: PortionEstimate = reported.primary;
    const reviewed = ingredientReviews[recipe.id as keyof typeof ingredientReviews];
    const supplement = reviewed && 'source' in reviewed && reviewed.source === recipe.data.source?.url
      ? generateReviewedNutrition({lines,yieldText,review:reviewed,data:ingredientSources,portionCount:primary.portions}) : null;
    const computed = supplement?.nutrients ? supplement : null;
    const panel = blankPanel(recipe, computed
      ? 'Calories, protein, fat and carbohydrate are the creator’s reported figures; all ≈ values and values marked “known” are separate calculated ingredient estimates for the stated scenario. ' + computed.assumptions
      : 'Creator-reported estimates supplied with this recipe; not an independent calculation. Unreported nutrients are unavailable.');
    const coreCompare = computed ? Object.entries(reportedNutrientName).flatMap(([name,key])=>{
      const dataKey = name === 'Total Fat'?'Fat':name==='Total Carbohydrate'?'Carbohydrates':name;
      const v = computed.nutrients[dataKey], actual = primary[key as keyof PortionEstimate];
      if (!v || v.low===null || typeof actual!=='number') return [];
      const value = v.low.toFixed(dataKey==='Calories'?0:1);
      return [`${name}: ingredient ${v.status==='partial'?'known subtotal':'scenario estimate'} ${value} vs creator ${actual}${v.status!=='partial' && v.low===v.high && actual>0 ? ' ('+((v.low-actual)/actual*100).toFixed(1)+'% difference)' : ''}`];
    }) : [];
    const scenarioIssues: SupplementIssue[] = computed ? Object.entries(computed.nutrients).flatMap(([name,v])=>v.unknown.length?[{name,reason:v.unknown.join('; ')}]:[]) : [];
    if(computed)for(const item of computed.omissions)scenarioIssues.push({name:item.line,reason:item.reason});
    const variants = computed && 'variants' in reviewed ? reviewed.variants?.map(v=>{
      const changed={...reviewed,items:reviewed.items.map(i=>v.replace[i.line as keyof typeof v.replace]?{line:i.line,components:v.replace[i.line as keyof typeof v.replace]}:i)};
      const result=generateReviewedNutrition({lines,yieldText,review:changed,data:ingredientSources,portionCount:primary.portions});
      if(!result.nutrients)return '';
      return v.name+': '+['Calories','Fat','Protein','Carbohydrates','Sodium'].map(k=>{const x=result.nutrients[k];return k+' '+(x.low===null?'unknown':(x.status==='partial'?'known subtotal ':'≈ ')+x.low.toFixed(k==='Calories'||k==='Sodium'?0:1)+' '+x.unit)}).join(' · ')+'. '+v.assumptions;
    }) : [];
    return {
      ...panel, kind: 'reported' as const, calculationDivisor:computed?.portions, ...calorieContributionSummary((computed?.parts??[]).map(part=>({name:part.line,calories:part.calories})),computed?.nutrients.Calories.status==='estimate'?computed.nutrients.Calories.low:null), sources: [reported.source,...(computed?.sources??[]).map((url:string)=>({name:'Portion reference',url}))], alternatives: reported.alternatives as PortionEstimate[],
      supplementParts: (computed?.parts ?? []) as SupplementPart[],
      supplementIssues: scenarioIssues,
      checks:computed ? [{name:'Independent ingredient comparison',status:'skip' as const,detail: coreCompare.join('; ') + '. Creator figures retained; no tolerance or laboratory claim.'}] : panel.checks,
      assumptions:panel.assumptions + (variants?.length?' '+variants.filter(Boolean).join(' '):''),
      rows: labelNutrients.map(({ name, source, unit, daily, indent }) => {
        const key = reportedNutrientName[name as keyof typeof reportedNutrientName] as keyof PortionEstimate | undefined;
        const amount = key ? primary[key] : undefined;
        if(typeof amount==='number' && Number.isFinite(amount))return {name,indent,value:name==='Calories'?String(amount):`${amount} ${unit}`,daily:daily?dailyValue(name,amount,daily):''};
        const estimate = computed?.nutrients[source ?? name];
        if(!estimate || estimate.low===null || estimate.high===null || (estimate.status==='partial'&&estimate.low===0))return {name,indent,value:'—',daily:''};
        const value=estimate.low===estimate.high ? amountText(estimate.low,unit,name) : amountText(estimate.low,unit,name)+'–'+amountText(estimate.high,unit,name);
        return {name,indent,value:estimate.status==='partial' ? value+' known*' : '≈ '+value,daily:daily&&estimate.status==='estimate'?dailyValue(name,estimate.low,daily):''};
      }),
    };
  }

  // New reviewed source-based recipes use this same reusable generator even when
  // the recipe has no creator macro report. Existing reviewed USDA snapshots are
  // kept as-is until explicitly remapped.
  const newReview = ingredientReviews[recipe.id as keyof typeof ingredientReviews];
  const hasImportReview = Object.hasOwn(importReviews, recipe.id);
  if(hasImportReview || newReview || (!(recipe.id in usdaReviews) && !snapshots[`../data/nutrition/${recipe.id}.json`])){
    const generated = hasImportReview
      ? calculateReviewedImport({recipeId:recipe.id,lines,yieldText,sourceUrl:recipe.data.source?.url??null,manifest:(importReviews as Record<string,unknown>)[recipe.id]})
      : newReview
      ? (!('source' in newReview) || !newReview.source || newReview.source===recipe.data.source?.url
        ? generateReviewedNutrition({lines,yieldText,review:newReview,data:ingredientSources}) : null)
      : importNutrition({lines,yieldText});
    if (!generated || !('nutrients' in generated) || !generated.nutrients) {
      return blankPanel(recipe,generated?.reason ?? 'Review the changed recipe source or ingredient list.');
    }
    if (!generated.parts.length) return {
      ...blankPanel(recipe,'No reliable food matches. Confirm edible weights, food state and product labels.'),
      supplementIssues: generated.omissions.map(i=>({name:i.line,reason:i.reason})),
      unresolved: generated.omissions.map(i=>({line:i.line,reason:i.reason})),
    };
    if('nutrients' in generated){
      const panel=blankPanel(recipe,generated.assumptions);
      const servingWeightNote = 'servingGrams' in generated && typeof generated.servingGrams === 'number'
        ? 'yieldEvidence' in generated && generated.yieldEvidence && typeof generated.yieldEvidence === 'object' && 'kind' in generated.yieldEvidence && generated.yieldEvidence.kind === 'caller-supplied-finished-weight'
          ? `Prepared serving weight: ${generated.servingGrams} g (caller-supplied measurement).`
          : `Reference serving weight: ${generated.servingGrams} g (moisture scenario; actual prepared weight not measured).`
        : undefined;
      return {...panel,...calorieContributionSummary(generated.parts.map(part=>({name:part.line,calories:part.calories})),generated.nutrients.Calories.status==='estimate'?generated.nutrients.Calories.low:null),kind:'usda' as const,serving:`1 of ${generated.portions} servings`,servingWeightNote,calculationDivisor:generated.portions,supplementParts:generated.parts as SupplementPart[],
        unresolved:generated.omissions.map(i=>({line:i.line,reason:i.reason})),
        sources:[...new Set<string>(generated.parts.map(p=>p.source))].map(url=>({name:'Ingredient source',url})),
        supplementIssues:[...Object.entries(generated.nutrients).flatMap(([name,v])=>v.unknown.length?[{name,reason:v.unknown.join('; ')}]:[]),...generated.omissions.map(i=>({name:i.line,reason:i.reason}))],
        rows:labelNutrients.map(({name,source,unit,indent,daily})=>{
          const est=generated.nutrients[source??name];
          if(!est||est.low===null||est.high===null||(est.status==='partial'&&est.low===0))return{name,indent,value:'—',daily:''};
          const val=est.low===est.high?name==='Calories'?String(Math.round(est.low)):amountText(est.low,unit,name):amountText(est.low,unit,name)+'–'+amountText(est.high,unit,name);
          return{name,indent,value:est.status==='partial'?val+' known*':'≈ '+val,daily:daily&&est.status==='estimate'?dailyValue(name,est.low,daily):''};
        })
      };
    }
  }

  const usda = calculateUSDA(recipe.id, lines, yieldText, usdaReviews, usdaData, addedSugarReview, saltReview);
  if (usda) {
    const panel = blankPanel(recipe, usda.assumptions);
    const partial = usda.unresolved.length > 0;
    const total = usda.nutrients.Calories;
    const contributionBreakdown=calorieContributionSummary(usda.parts.map(part=>({name:part.line,calories:part.calories})),!partial?total:null);
    return {
      ...panel, kind: partial ? 'unavailable' as const : 'usda' as const,
      calculationDivisor:usda.portionCount, calculationScenarios:usda.sodiumScenarios as SodiumScenarioTrace[],
      serving: usda.servingDescription ?? `1 of ${usda.portionCount} portions (recipe yield: ${yieldText})`,
      assumptions: (partial ? 'Not enough information to calculate a full recipe estimate. ' : 'Estimated from quantified listed ingredients only; cooked serving weight and actual prepared yield not measured. ') + usda.assumptions + ' Added sugar counts reviewed plain ingredients and added sweeteners; "At least" means only quantified added sugars are counted, with others unknown.' + (usda.sodiumScenarios.length ? ' Sodium is a two-brand estimate (Diamond Crystal vs Morton kosher salt, all measured salt retained); other brands and cooking losses may differ. Unmeasured salt, including salt absorbed from cooking water, is not counted.' : usda.knownSodium !== null ? ' Sodium marked counted excludes unquantified or unmatched sodium sources; it is not the full recipe total.' : ''),
      rows: labelNutrients.map(({ name, source, unit, daily, indent }) => {
        const amount = usda.nutrients[source ?? name] ?? null;
        const subtotal = usda.subtotals[source ?? name];
        if (amount===null && subtotal!=null && subtotal>0 && (name==='Calories' || name.endsWith('Fat'))) {
          return {name,indent,value:labelValue(name,subtotal,unit)+' counted',daily:''};
        }
        // Lower bounds are intentionally rounded down and never presented as total or %DV.
        const lower = source === 'Added Sugar' && amount === null && usda.knownAddedSugar !== null && usda.knownAddedSugar >= .1
          ? `At least ${Math.floor(usda.knownAddedSugar * 10) / 10} g` : null;
        const sodium = name === 'Sodium' && amount === null
          ? usda.sodiumScenarios.length === 2
            ? `~${Math.round(Math.min(...usda.sodiumScenarios.map(s=>s.mg)))}–${Math.round(Math.max(...usda.sodiumScenarios.map(s=>s.mg)))} mg`
            : usda.knownSodium !== null ? `~${Math.round(usda.knownSodium)} mg counted` : null
          : null;
        return {name,indent,value:amount===null?(lower ?? sodium ?? '—'):labelValue(name,amount,unit),daily:daily && amount!==null?dailyValue(name,amount,daily):''};
      }),
      ...contributionBreakdown,
      reviewParts: usda.parts as USDAReviewPart[],
      omitted: usda.omitted as USDAReviewIssue[],
      unresolved: usda.unresolved as USDAReviewIssue[],
      sources: [...((usdaReviews[recipe.id as keyof typeof usdaReviews] as {sources?:{name:string;url:string}[]}|undefined)?.sources ?? []),{name:'USDA FoodData Central SR Legacy, April 2018 (CC0)',url:'https://fdc.nal.usda.gov/download-datasets/'}, {name:'FDA added sugars definition',url:addedSugarReview.sources[0]}, {name:'USDA added sugars methodology',url:addedSugarReview.sources[1]}, ...(usda.sodiumScenarios.length ? saltReview.brands.map(b=>({name:b.name+' label',url:b.source})) : []), ...(recipe.id === 'black-bean-tacos' ? [{name:'USDA FNDDS 2021–2023',url:'https://fdc.nal.usda.gov/download-datasets/'},{name:'USDA Food Buying Guide bean yield',url:'https://foodbuyingguide.fns.usda.gov/files/Reports/USDA_FBG_Section2_Vegetables_YieldTable.pdf#page=4'}] : []), ...(recipe.id === 'chicken-noodle-soup' ? [{name:'USDA Food Buying Guide skinless bone-in thigh yield',url:'https://foodbuyingguide.fns.usda.gov/files/Reports/USDA_FBG_Section1_MeatsAndMeatAlternatesYieldTable.pdf#page=32'}] : [])],
      checks: partial ? noChecks('Required ingredient information is missing; no full total estimated.') : [
        {name:'Calories match protein, carbs, and fat',status:'skip' as const,detail:'Database energy may differ from simple macro arithmetic; alcohol, fiber, and food-specific energy factors can contribute.'},
        {name:'Label equals its ingredients',status:'pass' as const,detail:'Available nutrient totals are computed directly from the listed source foods and quantities divided by the stated yield.'},
        {name:'Each ingredient looks right for its amount',status:'skip' as const,detail:'Generic food matches and quantity assumptions are shown below; actual weights and nutrients have not been measured.'}
      ]
    };
  }

  const input = nutritionInput(lines, yieldText, recipe.data.nutritionAs);
  const snapshot = snapshots[`../data/nutrition/${recipe.id}.json`];
  // Public display is limited to separately verified snapshots. Provider-derived or unknown data is quarantined pending rights review.
  if (!input.servings || !snapshot || !independentNutrition(recipe.id, snapshot) || snapshot.fingerprint !== input.fingerprint || !snapshot.rows.length) return null;

  // Any yield that isn't a bare number ("About 8", "4 to 6", "6–8", "About 36 cookies",
  // "48 servings (1 teaspoon each)") was calculated as one whole batch. Split it here,
  // using the larger number of a range, which is the smaller portion.
  const range = yieldText.match(/^(?:About\s+)?\d+\s*(?:[-–—]|to)\s*([1-9]\d*)\b/i);
  const count = yieldText.match(/^(?:About\s+)?([1-9]\d*)\b\s*(.*)$/i);
  const portionCount = input.servings > 1 ? input.servings : range ? Number(range[1]) : count ? Number(count[1]) : 1;
  const unit = count?.[2].match(/^([a-z]+?)s?\b/i)?.[1].toLowerCase();
  const piece = !range && unit && !['serving', 'portion', 'people', 'person'].includes(unit) ? unit : '';
  const each = yieldText.match(/\(([^)]*?)\s+each\)/i)?.[1];
  const wholeBatch = input.servings === 1 && portionCount === 1 && yieldText !== '1';
  const serving = wholeBatch ? 'Whole recipe'
    : range ? `1 of ${portionCount} portions (recipe serves ${yieldText.replace(/^About\s+/i, '')})`
    : piece ? `1 ${piece}`
    : each ? `${each} (1 of ${portionCount})`
    : portionCount === 1 ? '1 serving (entire recipe)' : `1 of ${portionCount} servings`;
  const servings = input.servings;
  const scale = portionCount / servings;

  const rows = labelNutrients.map(({ name, source, unit, daily, indent }) => {
    const saved = snapshot.rows.find((item) => item.name === (source ?? name) || item.name === name);
    const savedUnit = saved?.unit.toLowerCase().replace(/[μµ]g/, 'mcg');
    const amount = saved && savedUnit === unit && Number.isFinite(saved.amount) && saved.amount >= 0 ? saved.amount / scale : null;
    const value = amount === null ? '—' : labelValue(name, amount, unit);
    return { name, value, indent, daily: daily && amount !== null && !wholeBatch ? dailyValue(name, amount, daily) : '' };
  });

  // Nutrients beyond the standard label, when the saved analysis has them.
  const onLabel = new Set(labelNutrients.flatMap(({ name, source }) => [name, source]));
  const more = (snapshot.more ?? [])
    .filter(({ name, amount }) => !onLabel.has(name) && Number.isFinite(amount) && amount > 0 && !/^(?:Calories|Net Carbohydrates|Alcohol %)$/.test(name))
    .map(({ name, amount, unit }) => ({ name, value: amountText(amount / scale, unit.replace(/[μµ]g/, 'mcg'), name) }));

  // Which ingredients bring the calories, biggest first, as a share of the recipe.
  const total = snapshot.ingredients?.reduce((sum, { calories }) => sum + (calories > 0 ? calories : 0), 0) ?? 0;
  const savedLabelCalories=snapshot.rows.find(({name})=>name==='Calories')?.amount??null;
  const savedBreakdown=calorieContributionSummary((snapshot.ingredients??[]).map(part=>({name:part.name,calories:part.calories/scale})),savedLabelCalories===null?null:savedLabelCalories/scale);

  // The label total should equal the ingredients added up. Say so plainly when it doesn't.
  const labelCalories = snapshot.rows.find(({ name }) => name === 'Calories')?.amount ?? 0;
  const mismatch = total > 0 && labelCalories > 0 && Math.abs(total - labelCalories) / labelCalories > .05
    ? `The ingredients below add up to about ${Math.round(total / scale)} calories per serving, not the ${Math.round(labelCalories / scale)} on the label. The label will be recalculated from the ingredients the next time nutrition is saved.`
    : '';

  // Three automatic checks, so a wrong match shows up without a lab.
  const grams = (n: string) => snapshot.rows.find((r) => r.name === n)?.amount ?? 0;
  const alcohol = snapshot.more?.find(({ name }) => name === 'Alcohol')?.amount ?? 0;
  const hasLiquor = lines.some((line) => /\b(?:rum|gin|vodka|bourbon|whiskey|tequila|liqueur|wine)\b/i.test(line));
  const atwater = grams('Protein') * 4 + grams('Carbohydrates') * 4 + grams('Fat') * 9 + alcohol * 7;
  const checks: Check[] = [];
  if (hasLiquor && !alcohol) checks.push({ name: 'Calories match protein, carbs, and fat', status: 'skip', detail: 'The saved analysis doesn’t list the alcohol yet, and alcohol carries calories of its own.' });
  else {
    // Within 15%, or within 10 calories a serving, since tiny servings round to nothing.
    const gap = Math.abs(atwater - labelCalories);
    const close = !labelCalories || gap / labelCalories <= .15 || gap / scale <= 10;
    checks.push({ name: 'Calories match protein, carbs, and fat', status: close ? 'pass' : 'flag',
      detail: `Protein and carbs at 4 calories a gram, fat at 9${alcohol ? ', alcohol at 7' : ''} come to ${Math.round(atwater / scale)} per serving; the label says ${Math.round(labelCalories / scale)}.` });
  }
  checks.push(total > 0
    ? { name: 'Label equals its ingredients', status: mismatch ? 'flag' : 'pass', detail: `The ingredients add up to ${Math.round(total / scale)} calories per serving.` }
    : { name: 'Label equals its ingredients', status: 'skip', detail: 'Needs the per-ingredient breakdown, saved on the next nutrition run.' });
  // Each matched ingredient against typical calories for its estimated weight.
  const parts = snapshot.ingredients ?? [];
  if (parts.length === input.ingredients.length) {
    const odd = parts.flatMap(({ calories }, i) => {
      const line = input.ingredients[i];
      const g = estimateGrams(line), per = caloriesPerGram(line);
      if (g === null || per === null || g < 10) return [];
      const expected = g * per * (/\bbone-in\b/i.test(line) ? .75 : 1), actual = calories * servings;
      const off = expected > 30 ? actual / expected : 1;
      return off < .5 || off > 2 ? [`${line}: ${Math.round(actual / portionCount)} calories per serving, where about ${Math.round(expected / portionCount)} is typical`] : [];
    });
    checks.push({ name: 'Each ingredient looks right for its amount', status: odd.length ? 'flag' : 'pass',
      detail: odd.length ? odd.join('; ') + '.' : `All ${parts.length} ingredients are within the typical range for their amount.` });
  } else checks.push({ name: 'Each ingredient looks right for its amount', status: 'skip', detail: 'Needs the per-ingredient breakdown, saved on the next nutrition run.' });

  return {
    kind: 'independent' as const, serving, servingWeightNote: undefined as string|undefined, calculationDivisor:scale, calculationScenarios: [] as SodiumScenarioTrace[], rows, more, ...savedBreakdown, mismatch, checks, alternatives: [] as PortionEstimate[], reviewParts: [] as USDAReviewPart[], omitted: [] as USDAReviewIssue[], unresolved: [] as USDAReviewIssue[], supplementParts: [] as SupplementPart[], supplementIssues: [] as SupplementIssue[],
    caloricBreakdown: snapshot.caloricBreakdown,
    // Package-style lines, estimated from the recipe itself.
    statement: ingredientStatement(lines),
    sources: snapshot.sources ?? [], assumptions: snapshot.assumptions,
    note: recipe.data.nutritionNote,
    // Lines counted differently from how the recipe lists them, for the explanation.
    counted: Object.entries(recipe.data.nutritionAs ?? {}).filter(([line]) => lines.includes(line)).map(([line, as]) => ({ line, as })),
  };
}

export function nutritionDisplayFor(recipe: Recipe) {
  return nutritionFor(recipe) ?? blankPanel(recipe, 'No current independent ingredient-and-yield estimate is available. Values are left blank, not treated as zero.');
}

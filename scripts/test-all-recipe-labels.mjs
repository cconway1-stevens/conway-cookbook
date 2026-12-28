import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const files=readdirSync('src/content/recipes',{recursive:true}).filter(p=>p.endsWith('.json'));
let count=0;
for(const file of files){
 const id=file.split('/').pop().replace(/\.json$/,'');
 const html=readFileSync('dist/recipes/'+id+'/index.html','utf8');
 assert.ok(html.includes('nutrition-label'),id+' label container');
 assert.ok(html.includes('Nutrition Facts'),id+' label heading');
 assert.ok(html.includes('Ingredient estimate sources and missing amounts')||html.includes('USDA food matches and ingredient weights'),id+' evidence');
 assert.ok(html.includes('ingredient-contribution'),id+' ingredient-level per-serving contributions');
 count++;
}
console.log(count+' static recipe labels have source and contribution details.');

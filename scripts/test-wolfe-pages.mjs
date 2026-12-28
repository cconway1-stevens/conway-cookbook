// Verify the actual static recipe pages that GitHub Pages serves.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const recipes = JSON.parse(readFileSync('src/data/creator-nutrition.json','utf8'));
const sourceIds = {
  'roasted-street-corn-chicken-pasta':'Dej3ym-Kyv6',
  'shrimp-sausage-jambalaya':'DhS3bITqlb8',
  'chicken-shawarma-bowls':'DhNsEmuq8QM',
  'italian-chicken-orzo-bake':'DhVe3QRqFnU',
  'creamy-chicken-pasta-alla-vodka':'DgShgrLKi4Q',
  'sweet-potato-chorizo-breakfast-bake':'DgDId7WKFMY',
  'marry-me-chicken-pasta':'DeZYh0ZqTUt'
};
const plain = html => html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
for(const [id,source] of Object.entries(sourceIds)){
 const html=readFileSync('dist/recipes/'+id+'/index.html','utf8');
 const text=plain(html);
 const credit=html.match(/<p\b[^>]*class="credit"[^>]*>[\s\S]*?<\/p>/)?.[0];
 assert.ok(credit?.includes('Adam Wolfe (@adamwolfefitness)')&&credit.includes('/reel/'+source+'/')&&credit.includes('Source reel'),id+' attribution near title');
 assert.doesNotMatch(text,/\b(?:grams?|kg|ml)\b|\d+\s*°C|Prepared serving weight\s*\(g\)/i,id+' customary units');
 const label=html.match(/<div\b[^>]*class="nutrition-box"[^>]*>[\s\S]*?<\/table>/)?.[0];
 assert.ok(label,id+' label');
 const macro=recipes[id].portions[0], t=plain(label);
 assert.ok(t.includes('Calories '+macro.calories),id+' calorie');
 for(const [row,key] of [['Protein','protein'],['Total Fat','fat'],['Total Carbohydrate','carbs']]) assert.ok(t.includes(row+' '+macro[key]+' g'),id+' '+row);
 for(const p of recipes[id].portions.slice(1)) assert.ok(text.includes(p.calories+' calories')&&text.includes(p.protein+' g protein')&&text.includes(p.fat+' g fat')&&text.includes(p.carbs+' g carbohydrate'),id+' alternative serving figures');
 console.log('Checked static recipe route: '+id);
}

// Explicitly attach an offline review export to the current sourced recipe.
// Usage: node scripts/bind-import-review.mjs src/content/recipes/SLUG.json recipe-nutrition.json [--save]
import {readFileSync,writeFileSync,renameSync,rmSync,realpathSync} from 'node:fs';
import {basename,resolve,sep} from 'node:path';
import {bindReviewedImport} from '../src/lib/import-nutrition-review.mjs';
import creator from '../src/data/creator-nutrition.json' with {type:'json'};
const [recipePath,exportPath,...args]=process.argv.slice(2);
try{
  if(!recipePath||!exportPath||args.some(a=>a!=='--save')||args.length>1)throw Error('Provide a recipe JSON and offline nutrition export; optionally --save.');
  const recipe=JSON.parse(readFileSync(recipePath,'utf8'));
  const review=JSON.parse(readFileSync(exportPath,'utf8'));
  const id=basename(recipePath,'.json');
  const manifest=bindReviewedImport(id,recipe,review);
  if(args.includes('--save')){
    const root=realpathSync('src/content/recipes');
    const file=realpathSync(recipePath);
    if(basename(file,'.json')!==id)throw Error('Recipe slug differs from its real filename.');
    if(!file.startsWith(root+sep)||!file.endsWith('.json')||!/^[-a-z0-9]+$/.test(id))throw Error('Save only to an actual cookbook JSON recipe.');
    if(Object.hasOwn(creator,id))throw Error('Creator-reported labels are preserved. Use the separate creator supplement review workflow.');
    const target=resolve('src/data/import-nutrition-reviews.json'),current=JSON.parse(readFileSync(target,'utf8'));
    // Replacing a review requires revalidating the entire new binding above.
    const temp=target+'.'+process.pid+'.tmp';
    try{writeFileSync(temp,JSON.stringify({...current,[id]:manifest},null,2)+'\n',{flag:'wx'});renameSync(temp,target);}finally{rmSync(temp,{force:true});}
  }
  console.log(JSON.stringify(manifest,null,2));
}catch(error){console.error('bind-import-review: '+error.message);process.exitCode=2;}

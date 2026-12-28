import {rolldown} from 'rolldown';
import {readFileSync,writeFileSync} from 'node:fs';
const bundle=await rolldown({input:'scripts/nutrition-tool/app.mjs',platform:'browser'});
const {output}=await bundle.generate({format:'iife',minify:true});
if(output.length!==1) throw new Error('Offline calculator requires a single bundle');
const page=readFileSync('scripts/nutrition-tool/index.html','utf8');
writeFileSync(process.argv[2]??'nutrition.html',page.replace('/*BUNDLE*/',()=>output[0].code.replaceAll('</script','<\\/script')));
await bundle.close();

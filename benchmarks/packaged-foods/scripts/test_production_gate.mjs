import fs from 'node:fs';import path from 'node:path';import {pathToFileURL,fileURLToPath} from 'node:url';import assert from 'node:assert/strict';
const root=process.env.COOKBOOK_REPO??fileURLToPath(new URL('../../../',import.meta.url));
const {calculateUSDA}=await import(pathToFileURL(path.join(root,'src/lib/nutrition-usda.mjs')));
const read=p=>JSON.parse(fs.readFileSync(p));const dir=path.join(root,'src/data');
const legacy=read(path.join(dir,'usda-nutrient-data.json'));const fndds=read(path.join(dir,'usda-fndds-data.json'));
const reviews=read(path.join(dir,'usda-recipe-review.json'));const data={...legacy,foods:{...legacy.foods,...fndds.foods},portions:{...legacy.portions,...fndds.portions}};
const holdout=read(new URL('../fixtures/usda-label-holdout.json',import.meta.url));let exact=0,nulls=0;assert.equal(holdout.rows.length,100);
for(const row of holdout.rows){if(data.foods[row.fdc_id])exact++;const line=`${row.serving_size} g ${row.description}`;const result=calculateUSDA('brand-holdout-'+row.fdc_id,[line],'1',reviews,data);if(result===null)nulls++;}
console.log({products:holdout.rows.length,exactBrandedFoodIDsInProduction:exact,unavailableProductionReviewGate:nulls,notes:'No review or FDC record injected. Reports exact-ID coverage and production gate availability; null indicates a review or data gap. Creator-reported and independently saved snapshots cannot apply to brand-holdout recipe IDs.'});

// Replays all committed offline nutrition benchmarks. Reports accuracy-target
// failures separately from execution/regression failures, never changing references.
// The strict target remains independently runnable (and nonzero when unmet).
import {spawnSync} from 'node:child_process';
import {cpSync,mkdirSync,mkdtempSync,writeFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const output=path.resolve(process.env.NUTRITION_ARTIFACT_DIR??path.join(root,'nutrition-benchmark-artifacts'));
mkdirSync(output,{recursive:true});
const tmp=mkdtempSync(path.join(tmpdir(),'cookbook-nutrition-audit-'));
const baseEnv={...process.env,COOKBOOK_REPO:root,BENCHMARK_WORK:output,
  NUTRITION_REPORT:path.join(output,'mixed.csv'),METHOD_REPORT:path.join(output,'methods.csv')};
const results=[];
function run(name,script,args=[],options={}){
  const env={...baseEnv,...options.env};
  const proc=spawnSync(process.execPath,[script,...args],{cwd:root,env,encoding:'utf8',maxBuffer:32*1024*1024});
  const log=(proc.stdout??'')+(proc.stderr??'')+(proc.error?String(proc.error):'');
  writeFileSync(path.join(output,name+'.log'),log);
  const code=proc.status??-1;
  const targetUnmet=options.target===true&&code!==0&&/Accuracy target unmet/.test(log);
  results.push({name,code,targetUnmet,passed:code===0,executionFailed:code!==0&&!targetUnmet,log:name+'.log'});
  console.log(name+': '+(code===0?'completed':targetUnmet?'STRICT ACCURACY TARGET UNMET':'FAILED ('+code+')'));
}
function copied(dir,script,name,args=[]){
  const dest=path.join(tmp,dir.replaceAll('/','-'));
  if(!existsSync(dest))cpSync(path.join(root,'benchmarks',dir),dest,{recursive:true});
  run(name,path.join(dest,script),args);
  // Keep full generated comparison files in a stage-specific folder.
  const reports=path.join(dest,'reports');
  const target=path.join(output,name);
  mkdirSync(target,{recursive:true});
  if(existsSync(reports))cpSync(reports,target,{recursive:true});
  for(const file of ['report.json','report.csv'])if(existsSync(path.join(dest,file)))cpSync(path.join(dest,file),path.join(target,file));
}
try{
  run('va-free-text-coverage','benchmarks/mixed/coverage.mjs');
  run('ingredient-identity-comparison','benchmarks/ingredient-identity/run.mjs',[],{env:{IDENTITY_REPORT:path.join(output,'identity-comparison.json')}});
  run('sr-100-frozen-regression','benchmarks/mixed/run.mjs');
  run('sr-100-strict-target','benchmarks/mixed/run.mjs',['--strict'],{target:true,env:{NUTRITION_REPORT:path.join(output,'mixed-strict.csv')}});
  run('usda-335-survey-method','benchmarks/mixed/method.mjs');
  run('usda-335-precision-diagnostics','scripts/benchmark-survey-diagnostics.mjs',[],{env:{SURVEY_DIAGNOSTICS_REPORT:path.join(output,'survey-precision.json')}});
  run('original-usda-reference','scripts/benchmark-usda.mjs');
  run('usda-reference-upgrade','scripts/benchmark-usda-upgrade.mjs');
  run('va-and-icn-pilot','benchmarks/recipes/scripts/run_pilots.mjs');
  run('meat-method-original-7','benchmarks/meat-method/scripts/run-original-7.mjs',[],{env:{BENCHMARK_RESULTS:path.join(output,'meat-original-7.json')}});
  run('meat-method-15','benchmarks/meat-method/scripts/run.mjs',[],{env:{BENCHMARK_RESULTS:path.join(output,'meat-15.json')}});
  copied('recipes/va-next12','scripts/run.mjs','va-next12');
  copied('nutrition5k','scripts/run.mjs','nutrition5k');
  copied('nutrition5k-holdout2','scripts/run.mjs','nutrition5k-holdout2');
  copied('fndds-assembly','run.mjs','usda-100-assembly',[root]);
  copied('fndds-mixed','run.mjs','usda-100-mixed-dishes',[root]);
  run('packaged-label-arithmetic','benchmarks/packaged-foods/scripts/test_arithmetic.mjs');
  run('packaged-label-review-gate','benchmarks/packaged-foods/scripts/test_production_gate.mjs');
  // Cross-source OpenNutrition comparator requires separately downloaded ODbL data.
  // No network or paid API is used by this offline CI replay.
  if(process.env.PACKAGED_HOLDOUT_WORK){
    run('packaged-cross-source-holdout','benchmarks/packaged-foods/scripts/test_holdout.mjs',[],{env:{BENCHMARK_WORK:process.env.PACKAGED_HOLDOUT_WORK}});
  }else results.push({name:'packaged-cross-source-holdout',skipped:true,reason:'Requires separately downloaded, pinned comparator data per packaged-foods README.'});
}finally{
  rmSync(tmp,{recursive:true,force:true});
  writeFileSync(path.join(output,'summary.json'),JSON.stringify({results,strictTargetMet:results.find(x=>x.name==='sr-100-strict-target')?.passed===true,executionPassed:!results.some(x=>x.executionFailed)},null,2)+'\n');
}
if(results.some(x=>x.executionFailed)||process.argv.includes('--strict-target')&&results.some(x=>x.targetUnmet))process.exitCode=1;

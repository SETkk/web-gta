// Collect independent Playwright results and optionally compare against a
// previous recording made with the same route, settings and player inputs.
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {withSources} from '../port/ts.mjs';
const [dir='artifacts/port/behavior',baseline]=process.argv.slice(2);
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const load=(path,id)=>read(join(path,id+'.json'));
const all=read('docs/port/census.json').missions.map(m=>m.id).filter(Number.isInteger);
const ids=process.env.SWEEP_IDS?process.env.SWEEP_IDS.split(',').map(Number):all;
if(!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!all.includes(id)))throw Error('Invalid mission selection');
await withSources(async importSource=>{
 const {firstDifference,missionActors}=await importSource('/tests/compareBehavior.ts');
 const {behaviorVersion}=await importSource('/tests/missionBehavior.ts');
 function problems(run,id){
  const issues=run.issues.slice();
  if(run.version!==behaviorVersion)issues.push('outdated recording');
  if(run.setup==='startup'&&(!run.ended||run.launches?.[id]!==id))issues.push('incomplete startup');
  if(run.id!==id||!run.started||!run.frames||!run.events?.length||run.dropped)issues.push('invalid recording');
  if(run.alignment.issues.includes('runtime')||run.gaveUp?.length||run.skipped?.length||run.pageErrors?.length)issues.push('script or page error');
  return issues;
 }
 const rows=ids.map(id=>{
  if(!existsSync(join(dir,id+'.json')))return {id,issues:['no recording']};
  const run=load(dir,id);
  const issues=problems(run,id);
  let difference;
  if(baseline){
   if(!existsSync(join(baseline,id+'.json')))issues.push('missing baseline');
   else{
    const ref=load(baseline,id);
    const mismatch=['id','name','playerOnly','bot','nativeState','skipInput','setup'].find(k=>ref[k]!==run[k]);
    const invalid=problems(ref,id);
    if(mismatch||invalid.length)issues.push('incompatible baseline '+(mismatch??JSON.stringify(invalid[0])));
    else{
     const scope=process.env.SWEEP_COMPARE_ALL==='1'||![ref,run].some(t=>t.events.some(e=>e.kind==='command'&&e.thread===run.name))
      ?'all':'mission actors';
     const compare=t=>scope==='all'?t:missionActors(t,run.name);
     const change=firstDifference(compare(ref),compare(run));
     if(change)difference={scope,...change};
    }
   }
  }
  return {id,name:run.name,setup:run.setup,ms:run.durationMs,actors:run.actors,commands:run.events.filter(e=>e.kind==='command').length,
   missionCommands:run.events.filter(e=>e.kind==='command'&&e.thread===run.name).length,
   ended:run.ended,alignment:run.setup==='startup'?undefined:run.alignment.issues,issues,difference};
 });
 const failed=rows.filter(row=>row.issues.length||row.difference);
 const count=fn=>rows.filter(fn).length;
 const totals={blocks:ids.length,recorded:count(row=>row.ms!==undefined),withCommands:count(row=>row.commands>0),withMissionCommands:count(row=>row.missionCommands>0),
  startup:count(row=>row.setup==='startup'),ended:count(row=>row.ended),aligned:count(row=>row.alignment?.length===0),flagged:failed.map(row=>row.id)};
 const file=baseline?'comparison.json':process.env.SWEEP_IDS?'selection.json':'summary.json';
 writeFileSync(join(dir,file),JSON.stringify({baseline,totals,rows},null,2)+'\n');
 console.log(totals);
 if(failed.length)process.exitCode=1;
});

import {expect,test} from '@playwright/test';
import {scmOpcode} from '../../src/engine/scmOpcodes';
import {captureSubsystemFaults} from './behaviorSetup';
import {endStoryMission} from './freeRoam';

test('a taxi passenger can gesture without replacing the current order',async({page})=>{
 test.setTimeout(120000);
 const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 captureSubsystemFaults(page,errors);
 await page.goto('/');
 await page.getByRole('button',{name:'Explore San Andreas',exact:true}).click();
 await endStoryMission(page);
 const actor=await page.evaluate(()=>{
  const g=(window as any).__game,p=g.state().player.position;
  return g.missionForProfiling().peds.create(7,'MALE01',{x:p.x+3,y:-p.z,z:-100});
 });
 await page.waitForFunction(h=>(window as any).__game.missionForProfiling().peds.entity(h),actor);
 const opcode=scmOpcode('TASK_STAND_STILL');
 await page.evaluate(({actor,opcode})=>{
  const w=(window as any).__game.missionForProfiling().runtime.world;
  w.givePedScriptedTask(actor,{kind:'standStill',time:60000},opcode);
  w.taskPlayAnimSecondary(actor,'HIKER_POSE','MISC',4,false,false,false,true,-1);
 },{actor,opcode});
 const state=()=>page.evaluate(({actor,opcode})=>{
  const m=(window as any).__game.missionForProfiling(),p=m.peds.entity(actor);
  return {status:m.runtime.world.scriptTaskStatus(actor,opcode),order:p.order?.kind,
   name:p.view.secondaryName,progress:p.view.secondaryProgress};
 },{actor,opcode});
 await expect.poll(state).toMatchObject({status:1,order:'standStill',name:'hiker_pose',progress:1});
 await page.evaluate(actor=>{
  const w=(window as any).__game.missionForProfiling().runtime.world;
  w.taskPlayAnimSecondary(actor,'ROADCROSS','PED',4,false,false,false,false,100);
 },actor);
 await page.waitForFunction(h=>(window as any).__game.missionForProfiling().peds.entity(h).view.secondaryName==='roadcross',actor,{timeout:10000});
 await expect.poll(state).toEqual({status:1,order:'standStill',name:undefined,progress:undefined});
 await page.evaluate(actor=>{
  const w=(window as any).__game.missionForProfiling().runtime.world;
  w.taskPlayAnimSecondary(actor,'HIKER_POSE_L','MISC',4,false,false,false,true,-1);
  w.clearPedTasks(actor);
 },actor);
 await expect.poll(state).toMatchObject({status:7,name:undefined});
 expect(errors).toEqual([]);
});

import {expect,test} from '@playwright/test';
import {endStoryMission} from './freeRoam';

test('a Speeder driver follows successive drive orders and releases the boat on cancellation',async({page})=>{
 test.setTimeout(180000);
 await page.goto('/');
 await page.getByRole('button',{name:'Explore San Andreas',exact:true}).click({timeout:90000});
 await endStoryMission(page);
 const ids=await page.evaluate(async()=>{
  const g=(window as any).__game,m=g.missionForProfiling(),w=m.runtime.world;
  g.sim.playerCanBeDamaged=false;
  w.setPedCoordinatesNoOffset(1,2600,-2600,-.5);
  const boat=w.createCar(452,2600,-2608,0);
  await m.vehicles.whenSettled(boat);
  w.setVehicleHeading(boat,0);
  return {boat,driver:m.peds.createInCar(4,24,boat,'driver')};
 });
 await page.waitForFunction(({driver})=>!!(window as any).__game.missionForProfiling().peds.entity(driver),ids,{timeout:30000});
 await page.evaluate(({boat,driver})=>{
  const m=(window as any).__game.missionForProfiling(),w=m.runtime.world;
  const drive=(y:number,speed:number)=>({kind:'carDriveToCoord',vehicle:boat,x:2600,y,z:0,speed,driveStyle:2,drivingStyle:0,model:0});
  w.givePedSequence(driver,[drive(-2596,15),drive(-2470,30)],false,0x0618);
 },ids);
 const read=()=>page.evaluate(({boat})=>{
  const m=(window as any).__game.missionForProfiling(),b=m.vehicles.entity(boat);
  return {y:m.runtime.world.vehiclePosition(boat).y,pilot:b.pilot};
 },ids);
 await expect.poll(read,{timeout:30000}).toMatchObject({pilot:{target:{y:-2470},cruiseSpeed:30,engineOn:true}});
 expect((await read()).y).toBeGreaterThan(-2601);
 await page.evaluate(({driver})=>(window as any).__game.missionForProfiling().runtime.world.clearPedTasks(driver),ids);
 await expect.poll(read).toMatchObject({pilot:{mission:0,cruiseSpeed:0,engineOn:false}});
});

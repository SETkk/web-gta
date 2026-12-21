import {expect,test} from '@playwright/test';
import {endStoryMission} from './freeRoam';

test('a Maverick has its own pilot approach and an attached gunner holds a timed order',async({page})=>{
 test.setTimeout(180000);
 const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/');
 await page.getByRole('button',{name:'Explore San Andreas',exact:true}).click({timeout:90000});
 await page.waitForFunction(()=>(window as any).__game?.state()?.player?.grounded,undefined,{timeout:60000});
 await endStoryMission(page);
 const car=await page.evaluate(async()=>{
  const game=(window as any).__game,m=game.missionForProfiling(),p=m.runtime.world.pedPosition(1);
  const h=m.vehicles.create(487,{x:p.x+9,y:p.y,z:p.z+7},0);
  await m.vehicles.whenSettled(h);
  m.runtime.world.freezeVehiclePosition(h,true);
  return h;
 });
 const {door,gunner}=await page.evaluate(h=>{
  const g=(window as any).__game,m=g.missionForProfiling();
  const vehicle=g.pedestrians().resolveScriptVehicle(h);
  const door=vehicle.doorPoint('driver',g.sim.player.position);
  return {door,gunner:m.peds.createOnCar(4,24,h,{x:-1.5,y:0,z:0})};
 },car);
 expect([door.x,door.y,door.z].every(Number.isFinite)).toBe(true);
 await page.waitForFunction(h=>!!(window as any).__game.missionForProfiling().peds.entity(h),gunner,{timeout:30000});
 const start=await page.evaluate(h=>{
  const g=(window as any).__game,m=g.missionForProfiling(),w=m.runtime.world;
  w.givePedWeapon(h,30,60);
  w.givePedScriptedTask(h,{kind:'killPedOnFootTimed',target:1,time:4000},1957);
  return g.gameTimeMs();
 },gunner);
 const state=()=>page.evaluate(h=>{
  const g=(window as any).__game,m=g.missionForProfiling(),r=m.peds.entity(h);
  return {at:g.gameTimeMs(),target:r.driveBy?.target.handle,status:m.runtime.world.scriptTaskStatus(h,1957),attached:!!r.offset};
 },gunner);
 await expect.poll(state).toMatchObject({target:1,attached:true});
 await expect.poll(state,{timeout:20000}).toMatchObject({status:7,attached:true});
 expect((await state()).at-start).toBeGreaterThanOrEqual(3900);
 expect(errors).toEqual([]);
});

test('a player sequence boards the Maverick alongside its pilot',async({page})=>{
 test.setTimeout(150000);
 const errors:string[]=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/');
 await page.getByRole('button',{name:'Explore San Andreas',exact:true}).click({timeout:90000});
 await page.waitForFunction(()=>(window as any).__game?.state()?.player?.grounded);
 await endStoryMission(page);
 const {car,pilot}=await page.evaluate(async()=>{
  const g=(window as any).__game,m=g.missionForProfiling(),w=m.runtime.world,p=w.pedPosition(1);
  const car=m.vehicles.create(487,{x:p.x+8,y:p.y,z:p.z+1},0);
  await m.vehicles.whenSettled(car);
  w.freezeVehiclePosition(car,true);
  return {car,pilot:m.peds.createInCar(28,118,car,'driver')};
 });
 await page.waitForFunction(pilot=>!!(window as any).__game.missionForProfiling().peds.entity(pilot),pilot);
 await page.evaluate(car=>{
  const g=(window as any).__game,m=g.missionForProfiling(),w=m.runtime.world;
  const door=g.pedestrians().resolveScriptVehicle(car).doorPoint(0,g.sim.player.position);
  w.setPedCoordinates(1,door.x+2,-door.z,-100);
  // WUZI5 issues this sequence before its in-cabin conversation.
  w.givePedSequence(1,[{kind:'enterCarAsPassenger',vehicle:car,seat:0,time:-1}],false,0x618);
 },car);
 await expect.poll(()=>page.evaluate(car=>{
  const w=(window as any).__game.missionForProfiling().runtime.world;
  return {vehicle:w.pedVehicle(1),driver:w.vehicleDriver(car),front:w.pedInPassengerSeat(car,0)};
 },car),{timeout:15000}).toEqual({vehicle:car,driver:pilot,front:1});
 const transfer=await page.evaluate(car=>{
  const g=(window as any).__game,m=g.missionForProfiling(),w=m.runtime.world;
  w.attachPedToCar(1,car,{x:-1.4,y:1,z:-.1},1,90,38);
  return {attached:w.isCharAttachedToAnyCar(1),pilot:w.vehicleDriver(car),free:w.vehiclePassengerSeatIsFree(car,0),
   seat:m.vehicles.entity(car).playerPassengerSeat,weapon:g.weapons().inventory.selected};
 },car);
 expect(transfer).toEqual({attached:true,pilot,free:true,seat:0,weapon:38});
 const released=await page.evaluate(()=>{
  const g=(window as any).__game,w=g.missionForProfiling().runtime.world;
  w.detachPedFromCar(1);
  return {attached:w.isCharAttachedToAnyCar(1),riding:!!w.pedVehicle(1),collision:g.sim.playerCollider.isEnabled()};
 });
 expect(released).toEqual({attached:false,riding:false,collision:true});
 expect(errors).toEqual([]);
});

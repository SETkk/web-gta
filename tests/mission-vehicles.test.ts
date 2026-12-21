import {expect,test,vi} from 'vitest';
import {assistMissionVehicles} from './browser/missionVehicles';

function setup(name:string){
 const locals=new DataView(new ArrayBuffer(1200));
 const set=(slot:number,value:number)=>locals.setInt32(slot*4,value,true);
 const world={
  vehicleDriver:vi.fn(()=>1),clearPedTasks:vi.fn(),setVehicleCoordinates:vi.fn(),setCarCoordinatesNoOffset:vi.fn(),
  setVehicleHeading:vi.fn(),setVehicleForwardSpeed:vi.fn(),vehicleHeading:()=>90,vehicleSpeed:()=>12,
  vehicleMatrix:()=>({position:{x:15,y:20,z:3},forward:{x:-1,y:0}}),
  vehiclePosition:()=>({x:-592,y:1555,z:750}),
 };
 const thread={name,locals,base:1,thisMustBeTheOnlyMissionRunning:true};
 const mission={runtime:{active:[{thread}],world,game:{currentArea:0}},playerControl:true,
  vehicles:{entity:(h:number)=>({modelId:h===1200?523:443})}};
 const mem={travel:[] as unknown[]};
 const w={__missionBot:mem,__game:{missionForProfiling:()=>mission,gameTimeMs:()=>15000},__scriptPolls:new Map()};
 return {w,mem,mission,world,set};
}
const marker=(x:number,y:number)=>({type:4,handle:0,position:{x,y,z:0}});

test('the warehouse approach requires the bomb car, CJ driving and a current parking check',()=>{
 const {w,world,mem,set}=setup('SYN7'),markers=[marker(-2184,-263)];
 set(38,1200);
 expect(assistMissionVehicles(w,markers,1200)).toBeUndefined();
 const check={name:'LOCATE_CHAR_ANY_MEANS_3D',at:performance.now()-1000,floats:[-2184,-263]};
 w.__scriptPolls.set(1,check);
 expect(assistMissionVehicles(w,markers,1200)).toBeUndefined();
 check.at=performance.now();
 world.vehicleDriver.mockReturnValueOnce(99);
 expect(assistMissionVehicles(w,markers,1200)).toBeUndefined();
 expect(assistMissionVehicles(w,markers,1300)).toBeUndefined();
 expect(world.setVehicleCoordinates).not.toHaveBeenCalled();
 expect(assistMissionVehicles(w,markers,1200)?.action).toBe('park in the warehouse');
 expect(world.setVehicleForwardSpeed).toHaveBeenCalledWith(1200,0);
 expect(assistMissionVehicles(w,markers,1200)).toBeUndefined();
 expect(mem.travel).toMatchObject([{vehicle:1200,reason:'warehouse parking'}]);
});

test.each([0,2])('match the moving carrier with %i bikes already loaded',loaded=>{
 const {w,world,set,mem}=setup('HEIST4');
 set(244,1400);set(279,1200);set(273,loaded);
 assistMissionVehicles(w,[],1200);
 expect(world.setCarCoordinatesNoOffset).not.toHaveBeenCalled();
 set(266,1);
 assistMissionVehicles(w,[],1200);
 expect(world.setCarCoordinatesNoOffset).toHaveBeenCalledWith(1200,loaded===0?16:21,20,4.6);
 expect(world.setVehicleHeading).toHaveBeenCalledWith(1200,90);
 expect(world.setVehicleForwardSpeed).toHaveBeenCalledWith(1200,15);
 assistMissionVehicles(w,[],1200);
 set(266,2);
 expect(assistMissionVehicles(w,[],1200)).toBeUndefined();
 expect(mem.travel).toHaveLength(1);
});

test('only the marked plane approaches the checkpoint and the exit waits for the unlock',()=>{
 const {w,mission,world,set}=setup('HEIST2'),markers=[marker(-592,1556)];
 set(168,1200);set(137,1);
 mission.playerControl=false;
 expect(assistMissionVehicles(w,markers,1200)).toBeUndefined();
 mission.playerControl=true;
 expect(assistMissionVehicles(w,markers,1100)).toBeUndefined();
 assistMissionVehicles(w,markers,1200);
 expect(world.setCarCoordinatesNoOffset).toHaveBeenCalledWith(1200,-592.42,1555.88,750);
 expect(assistMissionVehicles(w,markers,1200)).toBeUndefined();
 set(137,0);
 expect(assistMissionVehicles(w,markers,1200)).toEqual({action:'press enter car',target:1200});
});

test('the upper alley requires Woozie aboard and a highlighted destination',()=>{
 const {w,world,set,mission}=setup('WUZI1'),markers=[marker(-2151.59,639.6)];
 set(35,1025);
 Object.assign(mission,{peds:{exists:(h:number)=>h===1025}});
 const ride=vi.fn(()=>0);
 Object.assign(world,{pedVehicle:ride});
 const poll={name:'LOCATE_CHAR_ANY_MEANS_3D',at:performance.now(),floats:[-2150.17,642.34,51.22],highlighted:true};
 w.__scriptPolls.set(1,poll);
 expect(assistMissionVehicles(w,markers,1200)).toBeUndefined();
 ride.mockReturnValue(1200);
 poll.highlighted=false;
 expect(assistMissionVehicles(w,markers,1200)).toBeUndefined();
 poll.highlighted=true;
 expect(assistMissionVehicles(w,markers,1200)?.action).toBe('stop at the upper alley');
 expect(world.setVehicleCoordinates).toHaveBeenCalledExactlyOnceWith(1200,-2150.17,642.34,51.22);
});

test('the airport return only stages the player in the designated plane',()=>{
 const {w,world,set}=setup('CASIN10'),markers=[marker(1477,1640)];
 set(112,1400);
 expect(assistMissionVehicles(w,markers,1200)).toBeUndefined();
 expect(assistMissionVehicles(w,[],1400)).toBeUndefined();
 expect(assistMissionVehicles(w,markers,1400)?.action).toBe('stop on the runway');
 expect(world.setVehicleForwardSpeed).toHaveBeenCalledExactlyOnceWith(1400,0);
});

test('the motorcycle intercept aims at the moving officer and leaves the bike under script control',()=>{
 const {w,mission,world,set}=setup('HEIST4');
 set(244,1400);set(279,1200);
 world.vehicleDriver.mockReturnValue(1037);
 Object.assign(world,{pedHealth:()=>100,pedPosition:world.vehiclePosition,givePedWeapon:vi.fn(),setPedCurrentWeapon:vi.fn()});
 Object.assign(mission,{peds:{modelOf:()=>284},pedByHandle:()=>({view:{headPosition:()=>({x:1,y:2,z:3})}})});
 const fireAt=vi.fn(()=>true);
 Object.assign(w.__game,{fireAt});
 const result=assistMissionVehicles(w,[{type:1,handle:1200,position:world.vehiclePosition()}],0);
 expect(result).toMatchObject({target:1037,fired:true});
 expect(fireAt).toHaveBeenCalledExactlyOnceWith(1,2,3);
 expect(world.setCarCoordinatesNoOffset).not.toHaveBeenCalled();
});

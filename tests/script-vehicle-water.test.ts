import {expect,test,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {ScmMission} from '../src/simulation/ScmMission';
import {ScmEntityPending} from '../src/engine/ScmThread';

test('CASIN10 can check the outbound jet after deleting it on arrival',async()=>{
 const script=new Uint8Array(readFileSync('public/play/world/files/scripts/main.scm'));
 const jet={},inWater=vi.fn(()=>true);
 const host={spawnScriptVehicle:async()=>jet,scriptVehicleAlive:()=>true,scriptVehicleInWater:inWater,removeScriptVehicle:vi.fn()};
 const m=new ScmMission(script,{infoLabels:['TEST'],population:[]} as any,host as any);
 const world=m.runtime.world!,h=world.createCar!(519,1480,1758,12);
 expect(()=>world.vehicleIsInWater!(h)).toThrow(ScmEntityPending);
 await m.vehicles.whenSettled(h);
 expect(world.vehicleIsInWater!(h)).toBe(true);
 world.deleteVehicle!(h);
 expect(world.vehicleIsInWater!(h)).toBe(false);
 expect(inWater).toHaveBeenCalledExactlyOnceWith(jet);
});

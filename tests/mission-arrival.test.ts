import {expect,test} from 'vitest';
import {missionArrival} from './browser/missionArrival';

const goal={x:5,y:10,z:15};
const me={...goal,x:17};
const locate={name:'LOCATE_STOPPED_CHAR_IN_CAR_3D',floats:[5,10,15,2,2,2],at:100};
const area={name:'IS_CHAR_IN_AREA_ON_FOOT_3D',floats:[7,8,14,3,12,16],at:100};

test('an active CJ check must agree with the blip and means of transport',()=>{
 expect(missionArrival([area,locate],[goal],me,1024,110)).toEqual(goal);
 expect(missionArrival([area],[goal],me,undefined,110)).toEqual(goal);
 expect(missionArrival([area],[goal],me,1024,110)).toBeUndefined();
 expect(missionArrival([locate],[goal],me,undefined,110)).toBeUndefined();
 expect(missionArrival([locate],[me],me,1024,110)).toBeUndefined();
});
test('never finish a stale, invalid, distant or already satisfied arrival',()=>{
 for(const at of [1600,99])expect(missionArrival([locate],[goal],me,1024,at)).toBeUndefined();
 for(const pos of [goal,{...me,x:100},{...me,z:30}])expect(missionArrival([locate],[goal],pos,1024,101)).toBeUndefined();
 for(const floats of [[],[5,10,15,1,NaN,1],[5,10,15,14,1,1],[5,10,15,0,1,1]])
  expect(missionArrival([{...locate,floats}],[goal],me,1024,101)).toBeUndefined();
});
test('coordinate checks on cars only apply to the current driver vehicle',()=>{
 const car={name:'LOCATE_CAR_3D',floats:locate.floats,at:100,car:1024};
 const stopped={name:'IS_CAR_STOPPED_IN_AREA_2D',floats:[7,8,3,12],at:100,car:1024};
 for(const check of [car,stopped]){
  expect(missionArrival([check],[goal],me,1024,110)).toEqual(goal);
  expect(missionArrival([check],[goal],me,1025,110)).toBeUndefined();
  expect(missionArrival([check],[goal],me,undefined,110)).toBeUndefined();
 }
});
test('2D arrivals use the matching marker floor and ignore entity-relative checks',()=>{
 const foot={name:'LOCATE_STOPPED_CHAR_ON_FOOT_2D',floats:[5,10,2,2],at:100};
 const area2={...foot,name:'IS_CHAR_IN_AREA_2D',floats:[3,8,7,12]};
 for(const check of [foot,area2]){
  expect(missionArrival([check],[goal],me,undefined,110)).toEqual(goal);
  expect(missionArrival([check],[{...goal,z:-100}],me,undefined,110)).toEqual(goal);
  expect(missionArrival([check],[{...goal,z:90}],me,undefined,110)).toBeUndefined();
 }
 expect(missionArrival([{...foot,name:'LOCATE_CHAR_ANY_MEANS_CAR_2D'}],[goal],me,undefined,110)).toBeUndefined();
});
test('the highlighted combine delivery gate precedes the barn marker',()=>{
 const barn={x:-1114.25,y:-1619.96,z:76.68},gate={x:-1100.01,y:-1620.95,z:75.38};
 const query={name:'LOCATE_CAR_3D',car:1024,at:100,floats:[gate.x,gate.y,gate.z,5,5,5]};
 const approach={...gate,x:-1080};
 expect(missionArrival([query],[barn],approach,1024,110)).toBeUndefined();
 const highlighted={...query,highlighted:true};
 expect(missionArrival([highlighted],[barn],approach,1024,110)).toEqual(gate);
 expect(missionArrival([highlighted],[{...barn,x:-1140}],approach,1024,110)).toBeUndefined();
});
test('a nearby highlighted meeting point takes precedence over the street blip',()=>{
 const marker={x:-2245,y:642.9,z:48.4};
 const meeting={name:'LOCATE_CHAR_ANY_MEANS_3D',at:100,highlighted:true,floats:[-2248.1,651.3,48.4,4,4,4]};
 expect(missionArrival([meeting],[marker],marker,undefined,101)).toEqual({x:-2248.1,y:651.3,z:48.4});
 expect(missionArrival([{...meeting,highlighted:false}],[marker],marker,undefined,101)).toBeUndefined();
});

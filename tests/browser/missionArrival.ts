type Position={x:number;y:number;z:number};
type Poll={name:string;floats:number[];at:number;car?:number;highlighted?:boolean};

// Only finish a short, obstructed approach if SCM is currently checking
// CJ or the vehicle CJ drives against that marker. Timestamps use performance.now().
export function missionArrival(polls:Iterable<Poll>,markers:Position[],me:Position,vehicle:number|undefined,now:number){
 for(const {name,floats:v,at,car,highlighted} of polls){
  if(!Number.isFinite(at)||now-at>1300||now<at)continue;
  const carCheck=/^(IS_CAR_(STOPPED_)?IN_AREA|LOCATE_(STOPPED_)?CAR)_[23]D$/.test(name);
  if(carCheck){
   if(!vehicle||car!==vehicle)continue;
  }else if(!/^(IS_CHAR_IN_AREA_(ON_FOOT_|IN_CAR_)?|LOCATE_(STOPPED_)?CHAR_(ANY_MEANS|ON_FOOT|IN_CAR)_)[23]D$/.test(name))continue;
  if(vehicle&&name.includes('ON_FOOT')||!vehicle&&name.includes('IN_CAR'))continue;
  const area=name.startsWith('IS_'),axes=name.endsWith('_3D')?3:2;
  if(v.length<axes*2||!v.slice(0,axes*2).every(Number.isFinite))continue;
  const first=v.slice(0,axes);
  const [x,y,z]=area?first.map((p,i)=>(p+v[i+axes])/2):first;
  const radii=first.map((p,i)=>area?Math.abs(p-v[i+axes])/2:Math.abs(v[i+axes]));
  if(radii.some(r=>r<=0||r>12))continue;
  const distance=Math.hypot(me.x-x,me.y-y);
  if(distance>45||distance<1||Math.abs(me.x-x)<=radii[0]&&Math.abs(me.y-y)<=radii[1])continue;
  for(const marker of markers){
   // TRUTH1 places the destination blip inside the barn, fourteen
   // units beyond its highlighted vehicle gate. Stop at the gate.
   // WUZI1 similarly puts the meeting point up the alley from its blip.
   const gate=highlighted&&axes===3;
   if(!(Math.hypot(x-marker.x,y-marker.y)<(gate?16:1)))continue;
   // -100 means find the ground. A 2D poll has no elevation of its own.
   const height=z??(marker.z===-100?me.z:marker.z);
   if(!(Math.abs(height-me.z)<=5)||marker.z!==-100&&!(Math.abs(height-marker.z)<(gate?3:1)))continue;
   return {x,y,z:height};
  }
 }
}

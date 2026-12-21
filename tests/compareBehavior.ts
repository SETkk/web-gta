import type {BehaviorEvent,BehaviorTrace} from './missionBehavior';

// Compare a repeat of the same scenario. Ignore the periodic position samples
// between transitions so a slow frame doesn't shift every subsequent event.
function transitions(trace:BehaviorTrace){
 const previous=new Map<number,string>();
 return trace.events.filter(e=>{
  if(e.kind==='removed')previous.delete(e.actor);
  if(e.kind!=='actor')return true;
  const key=signature(e),last=previous.get(e.state.actor);
  previous.set(e.state.actor,key);
  return last!==key;
 });
}
function signature(e:BehaviorEvent){
 if(e.kind==='actor')return JSON.stringify({...e.state,position:undefined,heading:undefined});
 return JSON.stringify({...e,ms:undefined});
}

function transitionDifference(reference:BehaviorTrace,run:BehaviorTrace,ms:number,distance:number){
 for(const trace of [reference,run]){
  if(!trace.frames||!trace.events.length||trace.dropped||trace.issues.length)return {reason:'unusable trace' as const,issue:trace.issues[0]};
 }
 const expected=transitions(reference),actual=transitions(run);
 for(let index=0;index<Math.max(expected.length,actual.length);index++){
  const a=expected[index],b=actual[index],context={index,expected:a,actual:b};
  if(!a||!b)return {...context,reason:'length'};
  if(signature(a)!==signature(b))return {...context,reason:'event'};
  if(Math.abs(a.ms-b.ms)>ms)return {...context,reason:'timing'};
  if(a.kind==='actor'&&b.kind==='actor'){
   const p=a.state.position,q=b.state.position;
   if(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)>distance)return {...context,reason:'position'};
  }
 }
}

type Sample=Extract<BehaviorEvent,{kind:'actor'}>;
export function firstDifference(reference:BehaviorTrace,run:BehaviorTrace,ms=500,distance=2){
 const change=transitionDifference(reference,run,ms,distance);
 if(change&&'issue' in change)return change;
 // Check drift between task transitions against the nearest sample for the
 // same actor. Half a sample period allows small frame-rate differences.
 const until=change?Math.min(change.expected?.ms??Infinity,change.actual?.ms??Infinity):Infinity;
 const tracks=new Map<number,{samples:Sample[];index:number}>();
 for(const e of run.events)if(e.kind==='actor'){
  const track=tracks.get(e.state.actor)??{samples:[],index:0};
  track.samples.push(e);tracks.set(e.state.actor,track);
 }
 for(const e of reference.events){
  if(e.ms>=until)break;
  if(e.kind!=='actor'||e.state.pending)continue;
  const track=tracks.get(e.state.actor);if(!track)continue;
  const {samples}=track;
  while(track.index+1<samples.length&&samples[track.index+1].ms<=e.ms)track.index++;
  const before=samples[track.index],after=samples[track.index+1];
  const nearest=after&&after.ms-e.ms<e.ms-before.ms?after:before;
  if(Math.abs(e.ms-nearest.ms)>Math.min(ms,250)||signature(e)!==signature(nearest))continue;
  const p=e.state.position,q=nearest.state.position;
  if(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)>distance)return {reason:'movement',expected:e,actual:nearest};
 }
 return change;
}

// Ambient scripts may reserve different pool slots on each run. Bind roles to
// the order in which the named thread first commands each actor. Keep initial
// spawn state, later interruptions and removal for everyone in that set.
export function missionActors(trace:BehaviorTrace,thread:string):BehaviorTrace{
 const roles=new Map<number,number>([[1,1]]);
 for(const e of trace.events)if(e.kind==='command'&&e.thread===thread&&!roles.has(e.actor))roles.set(e.actor,roles.size+1);
 const events:BehaviorEvent[]=[];
 for(const e of trace.events){
  if(e.kind==='mission'){events.push(e);continue;}
  const actor=roles.get(e.kind==='actor'?e.state.actor:e.actor);
  if(actor===undefined)continue;
  if(e.kind==='actor'){
   const target=e.state.target;
   events.push({...e,state:{...e.state,actor,target:target===undefined?undefined:roles.get(target)??target}});
  }else events.push({...e,actor});
 }
 return {...trace,events};
}

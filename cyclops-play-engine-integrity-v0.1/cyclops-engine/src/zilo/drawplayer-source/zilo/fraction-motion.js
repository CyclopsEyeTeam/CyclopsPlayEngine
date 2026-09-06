import{musicalDirectionMotionTendency}from'./musical-direction.js';

const EPSILON=1e-7;

const clamp=(value,min=0,max=1)=>Math.max(min,Math.min(max,Number.isFinite(value)?value:0));
const responseAlpha=(rate,dt)=>1-Math.exp(-Math.max(0,rate)*dt);
const magnitude=vector=>Math.hypot(vector.x,vector.y,vector.z);
const normalise=(vector,fallback={x:1,y:0,z:0})=>{
  const length=magnitude(vector);
  if(length<EPSILON)return{x:fallback.x,y:fallback.y,z:fallback.z};
  return{x:vector.x/length,y:vector.y/length,z:vector.z/length}
};
const limitVector=(vector,maximum)=>{
  const length=magnitude(vector);
  if(length<=maximum||length<EPSILON)return vector;
  const scale=maximum/length;vector.x*=scale;vector.y*=scale;vector.z*=scale;return vector
};

// These are physical-feel controls, not value judgements. A fraction describes
// an influence; none of these controls assign greater worth to a larger number.
export const FRACTION_MOTION_TUNING=Object.freeze({
  response:14,
  acceleration:1.7,
  momentum:.82,
  hold:900,
  release:2.4,
  directionalPersistence:.78,
  turnResponsiveness:5.4,
  damping:3.1,
  microChangeTolerance:.018,
  maximumForce:.7,
  maximumVelocity:.26,
  poseSpring:4.2,
  settleSpring:2.4,
  boundaryRadius:.34,
  transientThreshold:.72,
  transientImpulse:.075,
  transientCooldown:240
});

function createLane(index){
  const angle=index*Math.PI*(3-Math.sqrt(5));
  return{
    index,raw:0,previousRaw:0,filtered:0,accepted:0,influence:0,
    holdMs:0,releaseMs:0,stableMs:0,stage:'SETTLE',lastTransientAt:-Infinity,
    direction:{x:Math.cos(angle),y:Math.sin(angle),z:Math.sin(angle*.5)*.35},
    position:{x:0,y:0,z:0},velocity:{x:0,y:0,z:0},acceleration:{x:0,y:0,z:0},
    phase:angle,rotation:0,rotationVelocity:0,scale:0,transientCount:0,
    significantChanges:0,microChanges:0,discarded:0,
    instinctSignature:'',instinctRetained:true
  }
}

export function createFractionMotionField({channel='FRACTIONS',laneCount=5,tuning={}}={}){
  const resolvedTuning={...FRACTION_MOTION_TUNING,...tuning};
  return{
    schema:'ZILO_CONTINUOUS_FRACTION_MOTION_V1',channel,
    principle:'HOLD_AND_MOVE · MAGNITUDE_IS_NOT_IMPULSE',
    tuning:resolvedTuning,lanes:Array.from({length:Math.max(1,laneCount)},(_,index)=>createLane(index)),
    timeMs:0,frame:0,present:false,character:'RESTING',
    shape:{mean:0,spread:0,balance:0,flow:0,containment:1,expansion:0,circulation:0,directness:0,wandering:0},
    transientInput:0,previousTransientInput:0,discarded:0,musicalDirection:null
  }
}

export function deriveFractionMotionShape(fractions,previous={},dt=1/60){
  const values=fractions.length?fractions.map(value=>clamp(Number(value)||0)): [0];
  const mean=values.reduce((sum,value)=>sum+value,0)/values.length;
  const spread=Math.sqrt(values.reduce((sum,value)=>sum+(value-mean)**2,0)/values.length);
  let forward=0,backward=0,adjacent=0;
  for(let index=0;index<values.length;index++){
    const next=values[(index+1)%values.length],weight=(index+1)/values.length;
    forward+=values[index]*weight;backward+=values[index]*(1-weight);adjacent+=Math.abs(next-values[index])
  }
  const balance=clamp((forward-backward)/Math.max(.08,forward+backward),-1,1);
  const contrast=clamp(spread*3.2),continuity=clamp(1-adjacent/Math.max(1,values.length)*2.2);
  const target={
    mean,spread:contrast,balance,
    flow:clamp(continuity*.58+(1-contrast)*.24+Math.abs(balance)*.18),
    containment:clamp(continuity*.55+(1-mean)*.18+(1-contrast)*.27),
    expansion:clamp(contrast*.45+mean*.34+Math.abs(balance)*.21),
    circulation:clamp(adjacent/Math.max(1,values.length)*1.65+continuity*.22),
    directness:clamp(Math.abs(balance)*.48+continuity*.34+mean*.18),
    wandering:clamp(contrast*.38+(1-continuity)*.44+(1-Math.abs(balance))*.18)
  };
  const shape={},shapeAlpha=responseAlpha(12,clamp(dt,.001,.05));
  for(const [key,value] of Object.entries(target))shape[key]=(Number(previous[key])||0)+(value-(Number(previous[key])||0))*shapeAlpha;
  return shape
}

function characterForShape(shape,present){
  if(!present&&shape.mean<.03)return'RESTING';
  if(shape.circulation>.57&&shape.flow>.45)return'CIRCLING';
  if(shape.expansion>.57)return'EXPANDING';
  if(shape.containment>.66)return'CONTAINED';
  if(shape.directness>.58)return'DIRECT';
  if(shape.wandering>.56)return'WANDERING';
  return'FLOWING'
}

function laneDirection(field,lane,index,count,suggested,directionalTendency){
  let base;
  if(suggested&&Number.isFinite(suggested.x)&&Number.isFinite(suggested.y))base=normalise({x:suggested.x,y:suggested.y,z:Number(suggested.z)||0},lane.direction);
  else{
  const slot=count>1?index/(count-1)-.5:0,shape=field.shape;
  const angle=field.timeMs*.00008*(.45+shape.flow)+lane.phase+slot*(.7+shape.spread*.8)+shape.balance*.42;
    base=normalise({x:Math.cos(angle)+shape.balance*.42,y:Math.sin(angle)*(.58+shape.flow*.34)-shape.containment*.08,z:Math.sin(angle*.63+slot*Math.PI)*(.34+shape.expansion*.5)},lane.direction)
  }
  const amount=directionalTendency.strength*(.08+field.shape.flow*.08);
  // Musical Direction bends a lane's existing tendency. It never becomes an
  // absolute coordinate and cannot reset the lane's retained velocity.
  return normalise({x:base.x+directionalTendency.x*amount,y:base.y+directionalTendency.y*amount,z:base.z+directionalTendency.z*amount},lane.direction)
}

function updateStage(lane,present,tuning){
  const speed=magnitude(lane.velocity);
  if(!present){lane.stage=lane.influence>.025||speed>.008?'RELEASE':'SETTLE';return}
  if(lane.holdMs<tuning.hold*.32){lane.stage='ATTACK';return}
  lane.stage=lane.holdMs>tuning.hold?'DEVELOPMENT':'HOLD'
}

export function stepFractionMotionField(field,{fractions=[],directions=null,musicalDirection=null,transient=0,present=true,dtMs=16.667,instinct=null}={}){
  const tuning=field.tuning,dt=clamp(dtMs,1,50)/1000,values=fractions.length?fractions:[0];
  const directionalTendency=musicalDirectionMotionTendency(musicalDirection);field.musicalDirection=musicalDirection?.schema==='ZILO_MUSICAL_DIRECTION_V1'?{label:musicalDirection.label,source:musicalDirection.source,confidence:musicalDirection.confidence,continuity:musicalDirection.continuity,tendency:{...directionalTendency}}:null;
  while(field.lanes.length<values.length)field.lanes.push(createLane(field.lanes.length));
  field.timeMs+=dt*1000;field.frame++;field.present=Boolean(present);field.shape=deriveFractionMotionShape(values,field.shape,dt);field.character=characterForShape(field.shape,field.present);
  field.previousTransientInput=field.transientInput;field.transientInput=clamp(transient);
  const explicitTransient=field.transientInput>=tuning.transientThreshold&&field.previousTransientInput<tuning.transientThreshold*.58;
  const count=field.lanes.length;
  for(let index=0;index<count;index++){
    const lane=field.lanes[index],raw=clamp(values[index%values.length]),changeFromIntent=Math.abs(raw-lane.accepted),microChange=changeFromIntent<=tuning.microChangeTolerance;
    lane.raw=raw;
    if(microChange){lane.microChanges++;lane.stableMs+=dt*1000;if(field.present)lane.holdMs+=dt*1000}
    else{
      lane.significantChanges++;lane.accepted=raw;
      lane.stableMs=Math.max(0,lane.stableMs-dt*350);
      lane.holdMs=Math.max(0,lane.holdMs-dt*180);
    }
    // Raw remains available above; only the physical interpretation receives a
    // tolerance. This prevents .521/.525/.519 from becoming three commands.
    lane.filtered+=(raw-lane.filtered)*responseAlpha(tuning.response,dt);
    const acceptedInfluence=lane.accepted*.72+lane.filtered*.28,targetInfluence=field.present?acceptedInfluence:0,influenceRate=field.present?tuning.response:tuning.release;
    lane.influence+=(targetInfluence-lane.influence)*responseAlpha(influenceRate,dt);
    lane.releaseMs=field.present?0:lane.releaseMs+dt*1000;

    const desired=laneDirection(field,lane,index,count,directions?.[index],directionalTendency);
    const turnRate=tuning.turnResponsiveness*(1-tuning.directionalPersistence*.56),turnAlpha=responseAlpha(turnRate,dt);
    lane.direction=normalise({x:lane.direction.x+(desired.x-lane.direction.x)*turnAlpha,y:lane.direction.y+(desired.y-lane.direction.y)*turnAlpha,z:lane.direction.z+(desired.z-lane.direction.z)*turnAlpha},lane.direction);

    const possibility={channel:field.channel,index,influence:lane.influence,direction:lane.direction,character:field.character};
    // Instinct is consulted only when the character of a possibility changes.
    // It may discard; it does not continuously rescore or interrupt a motion
    // that Zilo is already inhabiting.
    const instinctSignature=`${field.character}:${Math.round(Math.atan2(lane.direction.y,lane.direction.x)*2)}:${Math.round(lane.influence*4)}`;
    if(typeof instinct==='function'&&instinctSignature!==lane.instinctSignature){lane.instinctSignature=instinctSignature;lane.instinctRetained=instinct({...possibility,signature:`MOTION:${field.channel}:${index}:${instinctSignature}`})!==false}
    const retained=lane.instinctRetained;
    if(!retained){lane.discarded++;field.discarded++;lane.previousRaw=raw;updateStage(lane,field.present,tuning);continue}

    const holdDevelopment=clamp(lane.holdMs/Math.max(1,tuning.hold)),shape=field.shape;
    lane.phase+=dt*(.1+shape.flow*.18+shape.circulation*.16+lane.influence*.08);
    const tangent={x:-lane.direction.y,y:lane.direction.x,z:Math.sin(lane.phase*.71+index)*.45};
    const directionExpansion=directionalTendency.expansion*directionalTendency.strength,poseDistance=(field.present?(.025+lane.influence*.15):0)*(1+shape.expansion*.24+directionExpansion*.1);
    const target={
      x:lane.direction.x*poseDistance+tangent.x*shape.circulation*.034*holdDevelopment,
      y:lane.direction.y*poseDistance+tangent.y*shape.circulation*.026*holdDevelopment,
      z:lane.direction.z*poseDistance+tangent.z*shape.flow*.042*holdDevelopment
    };
    const spring=field.present?tuning.poseSpring:tuning.settleSpring;
    const directionFlow=directionalTendency.flow*directionalTendency.strength,directionTurn=directionalTendency.rotation*directionalTendency.strength,sustainedForce=((field.present?.02:0)+lane.influence*.2)*(1+directionFlow*.08);
    lane.acceleration.x=((target.x-lane.position.x)*spring+lane.direction.x*sustainedForce+tangent.x*(shape.circulation*.045+directionTurn*.018)*holdDevelopment)*tuning.acceleration;
    lane.acceleration.y=((target.y-lane.position.y)*spring+lane.direction.y*sustainedForce+tangent.y*(shape.circulation*.045+directionTurn*.018)*holdDevelopment)*tuning.acceleration;
    lane.acceleration.z=((target.z-lane.position.z)*spring+lane.direction.z*sustainedForce+tangent.z*(shape.flow*.04+directionFlow*.012)*holdDevelopment)*tuning.acceleration;
    limitVector(lane.acceleration,tuning.maximumForce);

    const transientReady=field.timeMs-lane.lastTransientAt>=tuning.transientCooldown;
    // A fraction step is still an influence step. Only the dedicated transient
    // evidence stream can turn it into an impulse; magnitude alone cannot.
    if(explicitTransient&&transientReady){
      const impulse=tuning.transientImpulse*(.5+.5*field.transientInput);
      lane.velocity.x+=lane.direction.x*impulse;lane.velocity.y+=lane.direction.y*impulse;lane.velocity.z+=lane.direction.z*impulse;
      lane.lastTransientAt=field.timeMs;lane.transientCount++
    }
    lane.velocity.x+=lane.acceleration.x*dt;lane.velocity.y+=lane.acceleration.y*dt;lane.velocity.z+=lane.acceleration.z*dt;
    // Momentum is expressed as a time-based damping relationship. Applying a
    // fixed multiplier per frame made the same motion feel different at 30 and
    // 60 FPS and erased inertia too quickly.
    const effectiveDamping=tuning.damping*(1.25-clamp(tuning.momentum)*.85)*(field.present?1:1.18),velocityRetention=Math.exp(-effectiveDamping*dt);
    lane.velocity.x*=velocityRetention;lane.velocity.y*=velocityRetention;lane.velocity.z*=velocityRetention;limitVector(lane.velocity,tuning.maximumVelocity);
    lane.position.x+=lane.velocity.x*dt;lane.position.y+=lane.velocity.y*dt;lane.position.z+=lane.velocity.z*dt;
    const radius=magnitude(lane.position),boundary=tuning.boundaryRadius;
    if(radius>boundary){const excess=radius-boundary,normal={x:lane.position.x/radius,y:lane.position.y/radius,z:lane.position.z/radius};lane.velocity.x-=normal.x*excess*3.8*dt;lane.velocity.y-=normal.y*excess*3.8*dt;lane.velocity.z-=normal.z*excess*3.8*dt;const soft=boundary/radius;lane.position.x*=soft;lane.position.y*=soft;lane.position.z*=soft}
    const rotationalIntent=(lane.velocity.x*lane.direction.y-lane.velocity.y*lane.direction.x)*1.8+shape.circulation*(index%2?-.055:.055)+directionTurn*.032;
    lane.rotationVelocity+=(rotationalIntent-lane.rotationVelocity)*responseAlpha(3.4,dt);lane.rotationVelocity*=Math.exp(-1.4*dt);lane.rotation+=lane.rotationVelocity*dt;
    const targetScale=field.present?(lane.influence-.5)*.055+shape.expansion*.045+directionExpansion*.018:0;lane.scale+=(targetScale-lane.scale)*responseAlpha(4.1,dt);
    lane.previousRaw=raw;updateStage(lane,field.present,tuning)
  }
  return field
}

export function sampleFractionMotion(field,index=0,strength=1){
  const lane=field.lanes[Math.max(0,index)%field.lanes.length],amount=Number.isFinite(strength)?strength:1;
  return{x:lane.position.x*amount,y:lane.position.y*amount,z:lane.position.z*amount,scale:1+lane.scale*amount,rotation:lane.rotation*amount,name:field.character,progress:clamp(lane.holdMs/Math.max(1,field.tuning.hold)),fractionMode:'CONTINUOUS_INFLUENCE',sensitivity:'PHYSICAL',stage:lane.stage,influence:lane.influence,velocity:magnitude(lane.velocity)}
}

export function releaseFractionMotionField(field,{preserveMomentum=true}={}){
  field.present=false;field.transientInput=0;field.previousTransientInput=0;
  for(const lane of field.lanes){lane.holdMs=0;lane.releaseMs=0;lane.stage='RELEASE';if(!preserveMomentum){lane.velocity.x=0;lane.velocity.y=0;lane.velocity.z=0}}
  return field
}

export function tuneFractionMotionField(field,changes={}){
  for(const key of Object.keys(FRACTION_MOTION_TUNING))if(Number.isFinite(changes[key]))field.tuning[key]=changes[key];
  return fractionMotionDiagnostics(field)
}

export function fractionMotionDiagnostics(field){
  const lanes=field.lanes.map(lane=>({index:lane.index,raw:lane.raw,accepted:lane.accepted,filtered:lane.filtered,influence:lane.influence,stage:lane.stage,holdMs:lane.holdMs,releaseMs:lane.releaseMs,direction:{...lane.direction},position:{...lane.position},velocity:{...lane.velocity},acceleration:{...lane.acceleration},transients:lane.transientCount,microChanges:lane.microChanges,significantChanges:lane.significantChanges,discarded:lane.discarded}));
  return{schema:field.schema,channel:field.channel,principle:field.principle,present:field.present,character:field.character,shape:{...field.shape},musicalDirection:field.musicalDirection?{...field.musicalDirection,tendency:{...field.musicalDirection.tendency}}:null,tuning:{...field.tuning},discarded:field.discarded,lanes}
}

export function runDeterministicFractionMotionTest(){
  const dtMs=1000/60,field=createFractionMotionField({channel:'TEST',laneCount:1}),samples=[];
  const run=(value,seconds,direction={x:1,y:0,z:0},transient=0)=>{for(let frame=0;frame<seconds*60;frame++){stepFractionMotionField(field,{fractions:[value],directions:[direction],transient:frame===0?transient:0,present:true,dtMs});samples.push(sampleFractionMotion(field,0))}};
  run(.2,5);const hold20=fractionMotionDiagnostics(field);run(.5,5);const hold50=fractionMotionDiagnostics(field);run(.8,5);const hold80=fractionMotionDiagnostics(field);
  for(let frame=0;frame<120;frame++){const p=frame/119,value=p<.5?p*2:(1-p)*2;stepFractionMotionField(field,{fractions:[value],directions:[{x:1-p,y:p,z:0}],present:true,dtMs});samples.push(sampleFractionMotion(field,0))}
  const beforeSpike=field.lanes[0].transientCount;stepFractionMotionField(field,{fractions:[.2],directions:[{x:1,y:0,z:0}],dtMs});stepFractionMotionField(field,{fractions:[1],directions:[{x:1,y:0,z:0}],transient:1,dtMs});stepFractionMotionField(field,{fractions:[.2],directions:[{x:1,y:0,z:0}],dtMs});
  const afterSpike=field.lanes[0].transientCount,maxStep=samples.reduce((maximum,sample,index)=>index?Math.max(maximum,Math.hypot(sample.x-samples[index-1].x,sample.y-samples[index-1].y,sample.z-samples[index-1].z)):0,0);
  return{holds:[hold20,hold50,hold80].map(snapshot=>({value:snapshot.lanes[0].raw,stage:snapshot.lanes[0].stage,holdMs:snapshot.lanes[0].holdMs,transients:snapshot.lanes[0].transients})),maxFrameDisplacement:maxStep,spikeEvents:afterSpike-beforeSpike,final:fractionMotionDiagnostics(field)}
}

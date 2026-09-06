const EPSILON=1e-7;
const clamp=(value,min=0,max=1)=>Math.max(min,Math.min(max,Number.isFinite(Number(value))?Number(value):0));
const signed=value=>clamp(value,-1,1);
const finite=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const alpha=(rate,dt)=>1-Math.exp(-Math.max(0,rate)*dt);

export const MUSICAL_DIRECTION_COMPONENTS=Object.freeze([
  'horizontal','vertical','depth','flow','rotation','expansion'
]);

export const MUSICAL_DIRECTION_TUNING=Object.freeze({
  intentResponse:8.5,
  physicalResponse:18,
  damping:8.2,
  release:1.45,
  dreamResponse:1.15,
  microChangeTolerance:.026,
  maximumRate:1.8,
  persistenceWindow:360,
  historyInterval:80,
  historyLimit:48,
  predictionHorizon:.42
});

const componentRecord=(value=0)=>Object.fromEntries(MUSICAL_DIRECTION_COMPONENTS.map(key=>[key,signed(value)]));
const copyComponents=value=>Object.fromEntries(MUSICAL_DIRECTION_COMPONENTS.map(key=>[key,signed(value?.[key])]));
const copyRates=value=>Object.fromEntries(MUSICAL_DIRECTION_COMPONENTS.map(key=>[key,finite(value?.[key])]));
const vectorMagnitude=value=>Math.sqrt(MUSICAL_DIRECTION_COMPONENTS.reduce((sum,key)=>sum+finite(value?.[key])**2,0)/MUSICAL_DIRECTION_COMPONENTS.length);
const vectorDistance=(a,b)=>Math.sqrt(MUSICAL_DIRECTION_COMPONENTS.reduce((sum,key)=>sum+(finite(a?.[key])-finite(b?.[key]))**2,0)/MUSICAL_DIRECTION_COMPONENTS.length);
const weighted=(pairs)=>{let total=0,weight=0;for(const [value,amount,available=true]of pairs){if(!available)continue;total+=signed(value)*amount;weight+=amount}return weight?signed(total/weight):0};

function evidenceTarget(evidence={}){
  const reliability=evidence.reliability||{},vocalAvailable=Boolean(evidence.vocal?.available??evidence.vocalAvailable),vocalConfidence=clamp(evidence.vocal?.confidence??evidence.vocalConfidence),surroundingAvailable=evidence.surroundingAvailable!==false;
  const components={
    horizontal:weighted([[evidence.stereoMovement,.54],[evidence.balanceTrajectory,.2],[evidence.vocal?.stereoMovement??evidence.vocalStereoMovement,.26,vocalAvailable]]),
    vertical:weighted([[evidence.melodicContour,.34],[evidence.vocal?.contour??evidence.vocalContour,.3*vocalConfidence,vocalAvailable],[evidence.spectralContour,.2],[evidence.harmonicMovement,.16]]),
    depth:weighted([[evidence.surroundingDepth,.34,surroundingAvailable],[evidence.densityChange,.25],[evidence.energyTrajectory,.16],[evidence.sectionDevelopment,.25]]),
    flow:weighted([[evidence.rhythmDevelopment,.28],[evidence.sectionDevelopment,.24],[evidence.bridgeDevelopment,.18],[evidence.energyTrajectory,.12],[evidence.tensionRelease,.18]]),
    rotation:weighted([[evidence.circulation,.46],[evidence.stereoArc,.3],[evidence.harmonicMovement,.24]]),
    expansion:weighted([[evidence.densityChange,.29],[evidence.stereoWidthChange,.24],[evidence.surroundingExpansion,.27,surroundingAvailable],[evidence.spectralSpreadChange,.2]])
  };
  const available=[
    evidence.stereoMovement,evidence.balanceTrajectory,evidence.melodicContour,evidence.spectralContour,evidence.harmonicMovement,
    evidence.surroundingDepth,evidence.densityChange,evidence.energyTrajectory,evidence.sectionDevelopment,evidence.rhythmDevelopment,
    evidence.bridgeDevelopment,evidence.tensionRelease,evidence.circulation,evidence.stereoArc,evidence.stereoWidthChange,
    evidence.surroundingExpansion,evidence.spectralSpreadChange,
    ...(vocalAvailable?[evidence.vocal?.contour??evidence.vocalContour,evidence.vocal?.stereoMovement??evidence.vocalStereoMovement]:[])
  ].filter(Number.isFinite).length;
  const availability=clamp(finite(evidence.availability,available/18)),sourceConfidence=clamp(finite(evidence.confidence,.34+availability*.48)),shapeContinuity=clamp(evidence.shape?.continuity??reliability.shapeContinuity??.5),temporalCoherence=clamp(evidence.temporalCoherence??reliability.temporal??.5);
  // Confidence describes how much related evidence agrees over time. A large
  // vector is not automatically a more valuable or more confident direction.
  const confidence=clamp(availability*.34+sourceConfidence*.28+shapeContinuity*.18+temporalCoherence*.2);
  return{components,confidence,availability,vocal:{available:vocalAvailable,confidence:vocalConfidence,relation:signed(evidence.vocal?.surroundingRelation??evidence.vocalSurroundingRelation)},contributions:{
    melodic:signed(evidence.melodicContour),vocal:signed(evidence.vocal?.contour??evidence.vocalContour),rhythm:signed(evidence.rhythmDevelopment),spectral:signed(evidence.spectralContour),stereo:signed(evidence.stereoMovement),energy:signed(evidence.energyTrajectory),density:signed(evidence.densityChange),harmonic:signed(evidence.harmonicMovement),tensionRelease:signed(evidence.tensionRelease),section:signed(evidence.sectionDevelopment),surrounding:signed(evidence.surroundingExpansion),shapeContinuity
  }}
}

function dreamTarget(state,context={},now=0){
  const remembered=state.lastExternal?.components||state.components,phase=finite(context.dream?.phase,finite(context.dreamPhase,(now/18000)%1)),curiosity=clamp(context.dream?.curiosity??context.curiosity??.5),continuity=clamp(context.dream?.continuity??.55),cycle=phase*Math.PI*2;
  // Dream researches transformations of remembered relationships. It does not
  // manufacture a random command or pretend an internal source is music.
  return{
    components:{
      horizontal:signed(remembered.horizontal*.58+Math.sin(cycle*.31)*.18*curiosity),
      vertical:signed(remembered.vertical*.64+Math.sin(cycle*.23+1.2)*.14*curiosity),
      depth:signed(remembered.depth*.55-Math.sin(cycle*.19)*.16*curiosity),
      flow:signed(remembered.flow*.7+Math.cos(cycle*.17)*.12*curiosity),
      rotation:signed(remembered.rotation*.48+Math.sin(cycle*.29+2.1)*.22*curiosity),
      expansion:signed(remembered.expansion*.58-Math.cos(cycle*.21)*.17*curiosity)
    },
    confidence:clamp(.18+continuity*.3+state.continuity*.22),availability:.35,vocal:{available:false,confidence:0,relation:0},
    contributions:{memory:.62,curiosity,transformation:.48}
  }
}

function describe(components,confidence){
  const words={horizontal:['LEFTWARD','RIGHTWARD'],vertical:['FALLING','RISING'],depth:['INWARD','OUTWARD'],flow:['RECEDING','ADVANCING'],rotation:['COUNTER_CLOCKWISE','CLOCKWISE'],expansion:['CONTRACTING','EXPANDING']};
  const ordered=MUSICAL_DIRECTION_COMPONENTS.map(key=>({key,value:components[key],magnitude:Math.abs(components[key])})).filter(item=>item.magnitude>.18).sort((a,b)=>b.magnitude-a.magnitude).slice(0,3);
  if(!ordered.length||vectorMagnitude(components)<.095)return confidence>.28?'STILL':'UNCERTAIN';
  return ordered.map(item=>words[item.key][item.value>=0?1:0]).join('+')
}

const publicSnapshot=state=>Object.freeze({
  schema:'ZILO_MUSICAL_DIRECTION_V1',source:state.source,components:Object.freeze(copyComponents(state.components)),target:Object.freeze(copyComponents(state.target)),confidence:state.confidence,continuity:state.continuity,persistenceMs:state.persistenceMs,rateOfChange:state.rateOfChange,stage:state.stage,label:state.label,
  previous:Object.freeze({...state.previous,components:Object.freeze(copyComponents(state.previous?.components))}),
  prediction:Object.freeze({...state.prediction,components:Object.freeze(copyComponents(state.prediction?.components))}),
  vocal:Object.freeze({...state.vocal}),contributions:Object.freeze({...state.contributions}),
  provenance:Object.freeze({...state.provenance}),updatedAt:state.updatedAt
});

export function createMusicalDirection(saved={},tuning={}){
  const settings={...MUSICAL_DIRECTION_TUNING,...tuning},initial=componentRecord(),state={
    version:1,schema:'ZILO_MUSICAL_DIRECTION_V1',source:saved.source||'DREAM',components:{...initial,...copyComponents(saved.components)},target:{...initial,...copyComponents(saved.target)},velocity:{...initial,...copyRates(saved.velocity)},confidence:clamp(saved.confidence??.16),continuity:clamp(saved.continuity??.5),persistenceMs:Math.max(0,finite(saved.persistenceMs)),rateOfChange:Math.max(0,finite(saved.rateOfChange)),stage:saved.stage||'STILL',label:saved.label||'UNCERTAIN',previous:saved.previous?{...saved.previous,components:copyComponents(saved.previous.components)}:{label:'UNCERTAIN',components:componentRecord(),at:0},prediction:saved.prediction?{...saved.prediction,components:copyComponents(saved.prediction.components)}:{components:componentRecord(),confidence:0,allowance:.3,obligation:0},vocal:{available:false,confidence:0,relation:0,...(saved.vocal||{})},contributions:{...(saved.contributions||{})},provenance:{origin:saved.source||'DREAM',external:false,expressionFeedback:false,...(saved.provenance||{})},updatedAt:finite(saved.updatedAt),lastHistoryAt:0,history:Array.isArray(saved.history)?saved.history.slice(-settings.historyLimit):[],lastExternal:saved.lastExternal?{...saved.lastExternal,components:copyComponents(saved.lastExternal.components)}:null,tuning:settings
  };
  function update(evidence={},context={}){
    const now=finite(context.now,performance.now()),elapsed=state.updatedAt?clamp(now-state.updatedAt,1,250):16.667,dt=elapsed/1000,source=String(context.source||evidence.source||(context.inputActive?'MUSIC':'DREAM')).toUpperCase(),external=source==='MUSIC'||source==='EXTERNAL',derived=external?evidenceTarget(evidence):dreamTarget(state,context,now),micro=vectorDistance(derived.components,state.target)<=settings.microChangeTolerance;
    if(micro)state.persistenceMs+=elapsed;else state.persistenceMs=Math.max(0,state.persistenceMs-elapsed*.45);
    const intentRate=external?settings.intentResponse:settings.dreamResponse,intentAlpha=alpha(intentRate,dt);
    for(const key of MUSICAL_DIRECTION_COMPONENTS)state.target[key]+=signed(derived.components[key]-state.target[key])*intentAlpha;
    const coherence=clamp(1-vectorDistance(derived.components,state.target)*.85),confidenceTarget=clamp(derived.confidence*.72+coherence*.28),confidenceRate=external?4.2:1.35;state.confidence+=(confidenceTarget-state.confidence)*alpha(confidenceRate,dt);state.continuity+=(clamp(coherence*.62+(micro?1:0)*.22+derived.confidence*.16)-state.continuity)*alpha(2.4,dt);
    const forceRate=external?settings.physicalResponse:settings.physicalResponse*.55,damping=external?settings.damping:settings.damping*.8;
    for(const key of MUSICAL_DIRECTION_COMPONENTS){
      const force=(state.target[key]-state.components[key])*forceRate-state.velocity[key]*damping;state.velocity[key]=clamp(state.velocity[key]+force*dt,-settings.maximumRate,settings.maximumRate);state.components[key]=signed(state.components[key]+state.velocity[key]*dt)
    }
    state.rateOfChange+=(vectorMagnitude(state.velocity)-state.rateOfChange)*alpha(5,dt);
    const nextLabel=describe(state.components,state.confidence),labelChanged=nextLabel!==state.label;
    if(labelChanged&&state.persistenceMs>=settings.persistenceWindow){state.previous={label:state.label,components:copyComponents(state.components),at:now};state.label=nextLabel;state.persistenceMs=0}
    else if(state.label==='UNCERTAIN'&&state.confidence>.24)state.label=nextLabel;
    const held=state.persistenceMs>=settings.persistenceWindow,quiet=vectorMagnitude(state.components)<.095;
    state.stage=!external&&source==='DREAM'?(held?'DREAM_HOLD':'DREAM_DEVELOPMENT'):state.confidence<.12?'RELEASE':quiet&&held?'STILL':!held?'ATTACK':state.rateOfChange>.24?'DEVELOPMENT':'HOLD';
    state.source=source;state.vocal={...derived.vocal};state.contributions={...derived.contributions};state.provenance={origin:source,external,expressionFeedback:false,interpretedFrom:'BUBBLE_INFLUENCER_RELATIONSHIPS'};state.updatedAt=now;
    if(external)state.lastExternal={at:now,label:state.label,components:copyComponents(state.components),confidence:state.confidence};
    const predicted=componentRecord();for(const key of MUSICAL_DIRECTION_COMPONENTS)predicted[key]=signed(state.components[key]+state.velocity[key]*settings.predictionHorizon);
    state.prediction={components:predicted,confidence:clamp(state.confidence*state.continuity*(1-clamp(state.rateOfChange*.22))),allowance:clamp(.2+state.continuity*.45+state.confidence*.2),obligation:0};
    if(!state.lastHistoryAt||now-state.lastHistoryAt>=settings.historyInterval){state.lastHistoryAt=now;state.history.push({at:now,source,label:state.label,components:copyComponents(state.components),confidence:state.confidence});if(state.history.length>settings.historyLimit)state.history.shift()}
    return publicSnapshot(state)
  }
  function snapshot(){return publicSnapshot(state)}
  function diagnostics(){return{...snapshot(),velocity:copyRates(state.velocity),history:state.history.slice(-16).map(item=>({...item,components:copyComponents(item.components)})),tuning:{...settings}}}
  function exportState(){return{version:1,source:state.source,components:copyComponents(state.components),target:copyComponents(state.target),velocity:copyRates(state.velocity),confidence:state.confidence,continuity:state.continuity,persistenceMs:state.persistenceMs,rateOfChange:state.rateOfChange,stage:state.stage,label:state.label,previous:{...state.previous,components:copyComponents(state.previous.components)},prediction:{...state.prediction,components:copyComponents(state.prediction.components)},vocal:{...state.vocal},contributions:{...state.contributions},provenance:{...state.provenance},updatedAt:state.updatedAt,lastExternal:state.lastExternal?{...state.lastExternal,components:copyComponents(state.lastExternal.components)}:null,history:state.history.slice(-16)}}
  return{state,update,snapshot,diagnostics,exportState}
}

export function musicalDirectionMotionTendency(direction){
  if(direction?.schema!=='ZILO_MUSICAL_DIRECTION_V1')return{x:0,y:0,z:0,rotation:0,expansion:0,flow:0,strength:0};
  const components=direction.components||{},strength=clamp(direction.confidence)*clamp(.35+direction.continuity*.65);
  return{x:signed(components.horizontal)*strength,y:-signed(components.vertical)*strength,z:signed(components.depth)*strength,rotation:signed(components.rotation)*strength,expansion:signed(components.expansion)*strength,flow:signed(components.flow)*strength,strength}
}

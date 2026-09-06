const clamp=value=>Math.max(0,Math.min(1,Number.isFinite(Number(value))?Number(value):0));
const finite=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const approach=(from,to,amount)=>from+(to-from)*amount;

// Bubble may describe these expressive qualities to Home. Structural names are
// intentionally absent: the bridge has no vocabulary for bounds, anchors,
// vertices, clips, coordinates, projection, scale, rotation, or deformation.
export const ENVIRONMENT_EXPRESSION_CHANNELS=Object.freeze([
  'colour','lighting','embeddedLights','surfaceGlow','reflection','atmosphere','surfaceActivity','timing','development'
]);

export const ENVIRONMENT_STRUCTURAL_KEYS=Object.freeze([
  'bounds','vertices','anchors','clip','clipPath','coordinates','world','logicalDisplay','projection','geometry','transform','scale','rotation','deformation'
]);

const defaultExpression=()=>({
  schema:'ZILO_ENVIRONMENT_EXPRESSION_V1',
  source:'DREAM',
  mode:'DREAM',
  inputPresent:false,
  relationship:.42,
  spectral:{low:.3,mid:.42,high:.28,balance:0,contrast:.2},
  colour:{presence:.42,hueShift:0,warmth:.48,variation:.3},
  lighting:{presence:.38,pulse:.16,spread:.5,softness:.7},
  embeddedLights:{activity:.28,continuity:.62,variation:.24},
  surfaceGlow:{presence:.36,floor:.34,ceiling:.4,sides:.32},
  reflection:{presence:.3,left:.5,right:.5,subtlety:.72},
  atmosphere:{presence:.42,depth:.55,continuity:.62,detail:.3},
  surfaceActivity:{allowance:.28,motion:.16,density:.28,localOnly:true},
  timing:{pulse:.12,change:.08,continuity:.62},
  development:{horizontal:0,vertical:0,depth:0,flow:0,circulation:0,expansion:0,confidence:0,continuity:.5,label:'UNCERTAIN',source:'DREAM'},
  provenance:{origin:'DREAM',purpose:'EXPERIENCE_ENVIRONMENT_EXPRESSION',interpretedAt:0}
});

const mergeExpression=(fallback,value={})=>({
  ...fallback,...value,
  spectral:{...fallback.spectral,...(value.spectral||{})},
  colour:{...fallback.colour,...(value.colour||{})},
  lighting:{...fallback.lighting,...(value.lighting||{})},
  embeddedLights:{...fallback.embeddedLights,...(value.embeddedLights||{})},
  surfaceGlow:{...fallback.surfaceGlow,...(value.surfaceGlow||{})},
  reflection:{...fallback.reflection,...(value.reflection||{})},
  atmosphere:{...fallback.atmosphere,...(value.atmosphere||{})},
  surfaceActivity:{...fallback.surfaceActivity,...(value.surfaceActivity||{})},
  timing:{...fallback.timing,...(value.timing||{})},
  development:{...fallback.development,...(value.development||{})},
  provenance:{...fallback.provenance,...(value.provenance||{})}
});

function channelShape(channels={},fallback={low:.3,mid:.42,high:.28}){
  const low=clamp(channels.BASS??channels.low),mid=clamp(channels.MIDS??channels.mid),high=clamp(channels.TREBLE??channels.high),total=low+mid+high;
  if(total<.0001)return{...fallback,balance:0,contrast:0};
  const normalised={low:low/total,mid:mid/total,high:high/total};
  return{...normalised,balance:clamp((normalised.high-normalised.low)*.5+.5)*2-1,contrast:clamp(Math.max(normalised.low,normalised.mid,normalised.high)-Math.min(normalised.low,normalised.mid,normalised.high))}
}

function interpretation(experience={},context={}){
  const influencer=experience.influencer||{},bubble=context.bubble||{},home=context.home||{},ability=context.ability||{},inputPresent=Boolean(context.inputActive),source=experience.source||(inputPresent?'MUSIC':'DREAM'),mode=experience.mode||bubble.mode||(inputPresent?'EXPERIENCE':'DREAM');
  const surrounding={...(bubble.surrounding||{}),...(influencer.surrounding||{})},bridge={...(bubble.bridge||{}),...(influencer.bridge||{})},appreciation={...(bubble.appreciation||{}),...(influencer.appreciation||{})},shape={...(bubble.shapes||{})},direction=influencer.musicalDirection?.schema==='ZILO_MUSICAL_DIRECTION_V1'?influencer.musicalDirection:bubble.musicalDirection,components=direction?.components||{},directionConfidence=clamp(direction?.confidence),directionContinuity=clamp(direction?.continuity??.5),directionPresence=clamp(directionConfidence*.42+directionContinuity*.58),peace=home.peace||{},dream=context.dream||{},translation=experience.translation||{};
  const dreamChannels=inputPresent?null:{BASS:dream.bass??bubble.latest?.influencer?.dream?.bass,MIDS:dream.mids??bubble.latest?.influencer?.dream?.mids,TREBLE:dream.treble??bubble.latest?.influencer?.dream?.treble};
  const spectral=channelShape(inputPresent?influencer.channels:dreamChannels),relationship=clamp((appreciation.relationship??.42)*.34+(appreciation.context??.42)*.14+(surrounding.continuity??.5)*.2+(bridge.continuity??.5)*.18+(shape.continuity??.4)*.14),difference=clamp(shape.difference??spectral.contrast),spatial=clamp(surrounding.space??home.spatialAwareness??.5),detail=clamp(surrounding.detail??.3),subtlety=clamp(appreciation.subtlety??(1-difference)*.55),continuity=clamp((surrounding.continuity??.5)*.54+(bridge.continuity??.5)*.46),change=clamp(bridge.change??translation.motion??0),prediction=clamp(experience.prediction??influencer.channels?.PREDICTION??0),peaceful=clamp((peace.peace??.42)*.45+(peace.presence??.42)*.3+(peace.curiosity??.35)*.25),dreamPresence=clamp(dream.presence??bubble.prediction?.allowance??.25);
  // Presence is contextual, not a loudness score. Two inputs with the same
  // relationships but different absolute magnitude produce the same result.
  const contextualPresence=inputPresent?clamp(.28+relationship*.3+(surrounding.presence??.4)*.2+continuity*.14+difference*.08):clamp(.16+peaceful*.34+dreamPresence*.28+(bridge.presence??.2)*.16);
  const signed=value=>Math.max(-1,Math.min(1,finite(value))),horizontal=signed(components.horizontal),vertical=signed(components.vertical),depthDirection=signed(components.depth),flow=signed(components.flow),circulation=signed(components.rotation),expansion=signed(components.expansion),pulse=clamp((translation.pulse??prediction)*.46+change*.27+(1-continuity)*.12+prediction*.15),stereo=clamp(surrounding.stereo??0),left=clamp(.5-spectral.balance*.2-stereo*.16-horizontal*directionPresence*.08),right=clamp(.5+spectral.balance*.2+stereo*.16+horizontal*directionPresence*.08),colourVariation=clamp(difference*.32+detail*.24+relationship*.22+prediction*.12+dreamPresence*.1),activity=clamp(contextualPresence*.3+change*.18+prediction*.13+detail*.16+(ability.expressChannels?.feel??.3)*.15+directionPresence*.08);
  return{
    schema:'ZILO_ENVIRONMENT_EXPRESSION_V1',source,mode,inputPresent,relationship,spectral,
    colour:{presence:clamp(.28+contextualPresence*.34+relationship*.2+colourVariation*.18),hueShift:(spectral.high-spectral.low)*42+(right-left)*16,warmth:clamp(spectral.low*.48+spectral.mid*.3+(appreciation.quiet??.3)*.22),variation:colourVariation},
    lighting:{presence:clamp(.24+contextualPresence*.4+relationship*.2+pulse*.16),pulse,spread:spatial,softness:clamp(subtlety*.62+continuity*.38)},
    embeddedLights:{activity:clamp(.18+activity*.42+pulse*.2+relationship*.2),continuity,variation:clamp(colourVariation*.58+change*.42)},
    surfaceGlow:{presence:clamp(.2+contextualPresence*.46+relationship*.18+subtlety*.16),floor:clamp(.2+spectral.low*.28+spectral.mid*.18+contextualPresence*.34-vertical*directionPresence*.035),ceiling:clamp(.2+spectral.high*.28+spectral.mid*.18+contextualPresence*.34+vertical*directionPresence*.035),sides:clamp(.18+spatial*.24+stereo*.2+contextualPresence*.28+Math.abs(horizontal)*directionPresence*.025)},
    reflection:{presence:clamp(.16+relationship*.3+spatial*.22+contextualPresence*.2+change*.12),left,right,subtlety:clamp(.48+subtlety*.3+continuity*.22)},
    atmosphere:{presence:contextualPresence,depth:clamp(spatial*.46+surrounding.background*.23+continuity*.17+detail*.09+(.5+depthDirection*.5)*directionPresence*.05),continuity:clamp(continuity*.88+directionContinuity*.12),detail},
    surfaceActivity:{allowance:activity,motion:clamp((translation.motion??change)*.5+pulse*.2+prediction*.17+Math.abs(flow)*directionPresence*.13),density:clamp(detail*.38+relationship*.32+colourVariation*.27+Math.abs(expansion)*directionPresence*.03),localOnly:true},
    timing:{pulse,change,continuity:clamp(continuity*.84+directionContinuity*.16)},
    development:{horizontal,vertical,depth:depthDirection,flow,circulation,expansion,confidence:directionConfidence,continuity:directionContinuity,label:direction?.label||'UNCERTAIN',source:direction?.source||source},
    provenance:{origin:source,purpose:'EXPERIENCE_ENVIRONMENT_EXPRESSION',interpretedAt:finite(context.now,performance.now())}
  }
}

function smoothObject(current,target,amount){
  const next={};
  for(const [key,value] of Object.entries(target)){
    if(typeof value==='number')next[key]=key==='interpretedAt'?value:approach(finite(current?.[key],value),value,amount);
    else if(value&&typeof value==='object'&&!Array.isArray(value))next[key]=smoothObject(current?.[key],value,amount);
    else next[key]=value;
  }
  return next
}

function assertExpressionOnly(expression){
  const visit=(value,path='environmentExpression')=>{if(!value||typeof value!=='object')return;for(const [key,nested]of Object.entries(value)){if(ENVIRONMENT_STRUCTURAL_KEYS.includes(key))throw new Error(`Bubble → Environment expression attempted to own structural field: ${path}.${key}`);visit(nested,`${path}.${key}`)}};
  visit(expression);return expression
}

export function createEnvironmentExpressionBridge(saved={}){
  const initial=defaultExpression(),state={version:1,target:assertExpressionOnly(mergeExpression(initial,saved.target)),current:assertExpressionOnly(mergeExpression(initial,saved.current)),lastAt:0,updates:0,observations:0,feedback:{relationship:.4,continuity:.5,lastObservedAt:0,...(saved.feedback||{})}};
  function update(experience={},context={}){state.target=assertExpressionOnly(interpretation(experience,context));state.updates++;return sample(context.now)}
  function sample(now=performance.now()){const stamp=finite(now,performance.now()),elapsed=state.lastAt?Math.max(0,Math.min(250,stamp-state.lastAt)):33;state.lastAt=stamp;const rising=1-Math.exp(-elapsed/105),falling=1-Math.exp(-elapsed/230),amount=state.target.atmosphere.presence>=state.current.atmosphere.presence?rising:falling;state.current=assertExpressionOnly(smoothObject(state.current,state.target,amount));return snapshot()}
  function observe(observation={}){const expression=observation.environmentExpression||observation,relationship=clamp(expression.relationship??observation.relationship??state.feedback.relationship),continuity=clamp(expression.atmosphere?.continuity??observation.continuity??state.feedback.continuity);state.feedback.relationship=approach(state.feedback.relationship,relationship,.08);state.feedback.continuity=approach(state.feedback.continuity,continuity,.06);state.feedback.lastObservedAt=finite(observation.observedAt,performance.now());state.observations++;return{relationship:state.feedback.relationship,continuity:state.feedback.continuity,source:observation.source||'DISPLAY'}}
  function snapshot(){return Object.freeze({...state.current,spectral:Object.freeze({...state.current.spectral}),colour:Object.freeze({...state.current.colour}),lighting:Object.freeze({...state.current.lighting}),embeddedLights:Object.freeze({...state.current.embeddedLights}),surfaceGlow:Object.freeze({...state.current.surfaceGlow}),reflection:Object.freeze({...state.current.reflection}),atmosphere:Object.freeze({...state.current.atmosphere}),surfaceActivity:Object.freeze({...state.current.surfaceActivity}),timing:Object.freeze({...state.current.timing}),development:Object.freeze({...state.current.development}),provenance:Object.freeze({...state.current.provenance})})}
  function exportState(){return{version:1,target:state.target,current:state.current,feedback:{...state.feedback}}}
  return{state,update,sample,observe,snapshot,exportState}
}

export function validateEnvironmentExpression(expression){return assertExpressionOnly(expression)}

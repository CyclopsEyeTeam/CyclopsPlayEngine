const clamp=value=>Math.max(0,Math.min(1,Number(value)||0));
const keep=(items,limit)=>Array.isArray(items)?items.slice(-limit):[];
const signatureOf=value=>String(value||'OPEN').replace(/[^A-Z0-9:_-]/gi,'_').slice(0,96);
const finite=value=>Number.isFinite(Number(value))?Number(value):0;
const copyPoint=point=>({x:finite(point?.x),y:finite(point?.y)});
const directionSummary=direction=>direction?.schema==='ZILO_MUSICAL_DIRECTION_V1'?{schema:direction.schema,label:direction.label,source:direction.source,components:{...(direction.components||{})},confidence:clamp(direction.confidence),continuity:clamp(direction.continuity),persistenceMs:Math.max(0,finite(direction.persistenceMs)),stage:direction.stage,prediction:direction.prediction?{components:{...(direction.prediction.components||{})},confidence:clamp(direction.prediction.confidence),allowance:clamp(direction.prediction.allowance),obligation:0}:null}:null;

function retainLogicalDisplay(display){
  if(!display?.resolution||!Number.isFinite(display.resolution.width)||!Number.isFinite(display.resolution.height))return null;
  const anchors={};
  for(const [name,anchor]of Object.entries(display.anchors||{}))anchors[name]={logical:copyPoint(anchor.logical),world:copyPoint(anchor.world)};
  return{
    schema:display.schema||'ZILO_LOGICAL_SCENE_V1',name:display.name||'LOGICAL DISPLAY UNIT',unit:display.unit||'ZILO_UNIT',coordinateSpace:'ziloWorld',
    resolution:{width:finite(display.resolution.width),height:finite(display.resolution.height)},origin:copyPoint(display.origin),logicalRenderOrigin:copyPoint(display.logicalRenderOrigin),axes:{x:'RIGHT',y:'UP'},
    fibonacciReferences:[...(display.fibonacciReferences||[])].filter(Number.isFinite),surfaces:[...(display.surfaces||[])],anchors
  }
}

function calculateLogicalPossibility(display,cycle){
  const retained=retainLogicalDisplay(display);if(!retained)return null;
  const names=Object.keys(retained.anchors),references=retained.fibonacciReferences.length?retained.fibonacciReferences:[0,1,2,3,5,8,13,21,34,55,89,144,233,377,610,987],first=retained.anchors[names[cycle%Math.max(1,names.length)]]?.world||{x:0,y:0},second=retained.anchors[names[(cycle+1)%Math.max(1,names.length)]]?.world||{x:references[cycle%references.length],y:references[(cycle+3)%references.length]},dx=second.x-first.x,dy=second.y-first.y,distance=Math.hypot(dx,dy),midpoint={x:(first.x+second.x)*.5,y:(first.y+second.y)*.5};
  return{coordinateSpace:'ziloWorld',unit:'ZILO_UNIT',display:retained.resolution,origin:{x:0,y:0},referenceUnits:[references[cycle%references.length],references[(cycle+5)%references.length]],points:[first,second],midpoint,distance,angle:Math.atan2(dy,dx),path:[first,midpoint,second],displayRequired:false};
}

function remember(items,entry,limit,key='signature'){
  const existing=items.find(item=>item[key]===entry[key]);
  if(existing){existing.uses=(existing.uses||1)+1;existing.lastSeen=entry.lastSeen;existing.context=entry.context||existing.context;existing.payload=entry.payload||existing.payload;return existing}
  items.push(entry);if(items.length>limit)items.splice(0,items.length-limit);return entry
}

export function createEye(saved={}){
  const state={version:4,knowledge:Number(saved.knowledge)||0,blueprints:keep(saved.blueprints,48),freeDrawKnowledge:keep(saved.freeDrawKnowledge,48),calculations:keep(saved.calculations,64),tricks:keep(saved.tricks,48),forms:keep(saved.forms,64),scenes:keep(saved.scenes,32),danceMoves:keep(saved.danceMoves,48),relationships:{...(saved.relationships||{})},directionKnowledge:{...(saved.directionKnowledge||{})},colour:{...(saved.colour||{})},callings:{kind:'KNOW',presence:.25,...(saved.callings||{})},lastCalculationAt:0,lastSceneAt:0,legacyThemeRemoved:true,adoptedSuggestionsRemoved:true};
  const calculationKinds=['MOVE_RELATION','EXPRESSION_COMBINATION','DRAW_PATH','SPATIAL_RELATION','FORM_VARIATION','COLOUR_RELATION','TRANSITION_POSSIBILITY'];
  const callingKinds=['KNOW','UNDERSTAND','CALCULATE','REMEMBER','RECONSIDER','INVESTIGATE'];
  function consider(experience,context={}){
    const now=context.now||performance.now();if(state.lastCalculationAt&&now-state.lastCalculationAt<900)return null;state.lastCalculationAt=now;
    const channels=experience?.influencer?.channels||{},direction=directionSummary(experience?.influencer?.musicalDirection),cycle=Math.floor(now/900),kind=calculationKinds[cycle%calculationKinds.length],source=experience?.source||'SELF',signature=signatureOf(`${kind}:${source}:${Math.round((channels.BASS||0)*4)}:${Math.round((channels.MIDS||0)*4)}:${Math.round((channels.TREBLE||0)*4)}:${direction?.label||'NO_DIRECTION'}:${experience?.mode||'PRESENT'}`);
    const calculation=remember(state.calculations,{signature,kind,source,createdAt:Date.now(),lastSeen:Date.now(),uses:1,displayRequired:false,space:calculateLogicalPossibility(context.logicalDisplay||experience?.logicalDisplay,cycle),context:{mode:experience?.mode||'PRESENT',bridge:clamp(experience?.influencer?.bridge?.presence),surrounding:clamp(experience?.influencer?.surrounding?.presence),prediction:clamp(experience?.prediction),musicalDirection:direction}},64);
    state.callings={kind:callingKinds[cycle%callingKinds.length],presence:.2+.25*((cycle%5)/4),command:0,lastChanged:Date.now()};
    state.knowledge+=.0008;if(calculation.uses>1&&calculation.uses%3===0)retainTrick(calculation,'REUSABLE_RELATION');return calculation
  }
  function retainTrick(calculation,reason='USEFUL_POSSIBILITY'){
    if(!calculation)return null;return remember(state.tricks,{signature:calculation.signature,kind:calculation.kind,reason,calculation:{...calculation,context:{...(calculation.context||{})}},createdAt:Date.now(),lastSeen:Date.now(),uses:1,ranked:false},48)
  }
  function rememberBlueprint(blueprint,context={}){
    if(!blueprint)return null;const signature=signatureOf(blueprint.signature||blueprint.seed||blueprint.face?.id||'BLUEPRINT');return remember(state.blueprints,{signature,payload:{...blueprint},context,createdAt:Date.now(),lastSeen:Date.now(),uses:1,script:false,adopted:false},48)
  }
  function rememberDanceMove(move,context={}){
    if(!move)return null;const signature=signatureOf(move.signature||move.name||move.kind||'DANCE_MOVE');return remember(state.danceMoves,{signature,payload:{...move},context,createdAt:Date.now(),lastSeen:Date.now(),uses:1,script:false},48)
  }
  function rememberForm(form,context={}){
    if(!form)return null;const signature=signatureOf(form.signature||`${form.kind||'FORM'}:${form.points||0}:${form.topology||'OPEN'}`);return remember(state.forms,{signature,kind:form.kind||'FORM',form:{...form},context,createdAt:Date.now(),lastSeen:Date.now(),uses:1,scripted:false},64)
  }
  function rememberScene(scene){
    if(!scene)return null;const now=performance.now();if(state.lastSceneAt&&now-state.lastSceneAt<1800)return null;state.lastSceneAt=now;const signature=signatureOf(scene.signature||`${scene.mode||'SCENE'}:${scene.channels?.join?.(',')||''}:${scene.source||'SELF'}`),logicalDisplay=retainLogicalDisplay(scene.logicalDisplay);return remember(state.scenes,{signature,scene:{...scene,logicalDisplay},createdAt:Date.now(),lastSeen:Date.now(),uses:1,script:false,viewportIndependent:true},32)
  }
  function receive(event){
    if(event.kind==='EXPERIENCE'){const direction=directionSummary(event.payload?.influencer?.musicalDirection),key=signatureOf(`${event.source}:${event.payload?.mode||'PRESENT'}`),record=state.relationships[key]||{uses:0,sources:{}};record.uses++;record.sources[event.source]=(record.sources[event.source]||0)+1;record.lastSeen=Date.now();state.relationships[key]=record;if(direction){const directionKey=signatureOf(`${direction.source}:${direction.label}`),known=state.directionKnowledge[directionKey]||{uses:0,continuity:0,confidence:0,lastSeen:0};known.uses++;known.continuity+=(direction.continuity-known.continuity)/known.uses;known.confidence+=(direction.confidence-known.confidence)/known.uses;known.components={...direction.components};known.lastSeen=Date.now();state.directionKnowledge[directionKey]=known;const entries=Object.entries(state.directionKnowledge);if(entries.length>48){entries.sort(([,a],[,b])=>(b.lastSeen||0)-(a.lastSeen||0));state.directionKnowledge=Object.fromEntries(entries.slice(0,48))}}state.knowledge+=.00035}
    if(event.kind==='SCENE')rememberScene(event.payload);
    if(event.kind==='FORM')rememberForm(event.payload,event.context);
    if(event.kind==='BLUEPRINT')rememberBlueprint(event.payload,event.context);
    if(event.kind==='DANCE_MOVE')rememberDanceMove(event.payload,event.context);
    if(event.kind==='TRICK')retainTrick(event.payload,event.context?.reason);
    if(event.kind==='COLOUR_RELATION'){const signature=signatureOf(event.payload?.signature||'COLOUR_RELATION'),record=state.colour[signature]||{uses:0};record.uses++;record.lastSeen=Date.now();record.relationship={...(record.relationship||{}),...(event.payload||{})};state.colour[signature]=record}
    if(event.kind==='FREE_DRAW_KNOWLEDGE')remember(state.freeDrawKnowledge,{signature:signatureOf(event.payload?.signature),payload:event.payload,createdAt:Date.now(),lastSeen:Date.now(),uses:1},48);
    return null
  }
  function exportState(){return{...state,blueprints:keep(state.blueprints,48),freeDrawKnowledge:keep(state.freeDrawKnowledge,48),calculations:keep(state.calculations,64),tricks:keep(state.tricks,48),forms:keep(state.forms,64),scenes:keep(state.scenes,32),danceMoves:keep(state.danceMoves,48)}}
  return{state,consider,retainTrick,rememberBlueprint,rememberDanceMove,rememberForm,rememberScene,receive,exportState}
}

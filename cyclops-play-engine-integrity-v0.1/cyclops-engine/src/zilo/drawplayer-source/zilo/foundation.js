import{FeedbackExchange,ZILO_AREAS,ZILO_SOURCES}from'./feedback-exchange.js';
import{createEye}from'./eye.js';
import{createAbility}from'./ability.js';
import{createHome}from'./home.js';
import{createOutside}from'./outside.js';
import{createBubble}from'./bubble.js';
import{createEnvironmentExpressionBridge}from'./environment-expression.js';

const clamp=value=>Math.max(0,Math.min(1,Number(value)||0));

function migrateLegacy(legacy={}){
  const patterns=Object.values(legacy.mathWatcher?.patterns||{}).slice(-32),compositions=(legacy.collective?.compositions||[]).slice(-24),routes=Object.values(legacy.overheadKnowledge?.routes||{}).slice(-24),now=Date.now();
  const legacyBlueprints=[
    ...compositions.map((entry,index)=>({signature:entry.fingerprint||`BLUEPRINT_${index}`,payload:entry.composition,uses:entry.hits||1,lastSeen:entry.lastSeen||now,adopted:false,script:false})),
    ...routes.map((entry,index)=>({signature:entry.signature||`ROUTE_BLUEPRINT_${index}`,payload:entry.blueprint||entry.composition||entry,uses:entry.uses||entry.hits||1,lastSeen:entry.lastSeen||now,adopted:false,script:false,legacyRoute:true}))
  ].slice(-48);
  const legacyDanceMoves=routes.flatMap((entry,index)=>(entry.moves||entry.preferredMoves||entry.blueprint?.preferredMoves||[]).map(move=>({signature:`LEGACY_MOVE:${move}`,payload:{name:move,source:`ROUTE_${index}`},uses:1,lastSeen:entry.lastSeen||now,script:false}))).slice(-48);
  const legacyScenes=routes.filter(entry=>entry.scene||entry.influencer||entry.surrounding).map((entry,index)=>({signature:entry.signature||`LEGACY_SCENE_${index}`,scene:{source:'MEMORY',display:entry.scene||entry.composition||null,influencer:entry.influencer||null,surrounding:entry.surrounding||null,bridge:entry.bridge||null},uses:entry.uses||1,lastSeen:entry.lastSeen||now,script:false})).slice(-32);
  return{
    version:2,
    eye:{knowledge:clamp((legacy.overheadKnowledge?.samples||0)/500),blueprints:legacyBlueprints,freeDrawKnowledge:patterns.filter(record=>record.motif?.layer==='FREE_DRAW'||record.layer==='FREE_DRAW').map((record,index)=>({signature:`LEGACY_FREE_DRAW_${index}`,payload:record.motif||record,uses:record.hits||1,lastSeen:record.lastSeen||now})).slice(-48),calculations:routes.map((entry,index)=>({signature:entry.signature||`LEGACY_CALCULATION_${index}`,kind:'RECONSIDERED_ROUTE',source:'MEMORY',context:{possibility:entry.blueprint||entry.composition||entry},uses:entry.uses||1,lastSeen:entry.lastSeen||now,displayRequired:false})).slice(-64),tricks:[],forms:patterns.map((record,index)=>({signature:`LEGACY_FORM_${index}`,kind:record.motif?.mathMode||'FORM',form:record.motif||{},uses:record.hits||1,lastSeen:record.lastSeen||now,scripted:false})),scenes:legacyScenes,danceMoves:legacyDanceMoves,colour:{infinite:legacy.colourLearning?.infinite||{}},relationships:{},legacyThemeRemoved:true,adoptedSuggestionsRemoved:true},
    ability:{uses:legacy.master?.growth?.uses||0,instinct:{considered:legacy.mathWatcher?.samples||0,retained:patterns.length,discarded:0},prediction:{allowance:.5},situatedPoints:{}},
    home:{presence:legacy.master?.space?.presence||.4,comfort:legacy.master?.space?.belonging||.4,purpose:legacy.master?.growth?.purpose||.35,spatialAwareness:legacy.cyclopsVision?.awareness||.3},
    outside:{audience:legacy.observer?.relationship||.24,curiosity:legacy.callings?.openness||.36,dream:{presence:legacy.influencerLearning?.dreams?Math.min(1,legacy.influencerLearning.dreams/100):.2}},
    bubble:{transitionToNothing:legacy.influencerLearning?.transitionsToNothing||0,memory:[]}
  }
}

export function createZiloFoundation({saved=null,legacy={}}={}){
  const seed=saved?.version?saved:migrateLegacy(legacy),eye=createEye(seed.eye),ability=createAbility(seed.ability),home=createHome(seed.home),outside=createOutside(seed.outside),bubble=createBubble(seed.bubble),environmentBridge=createEnvironmentExpressionBridge(seed.environmentBridge),exchange=new FeedbackExchange(),runtime={version:3,cycles:0,lastAt:0,lastExchangeAt:0,lastObservationAt:0,inputActive:false,displayActive:true,latest:null};
  // Eye is the durable shelf; Ability receives usable references without
  // taking ownership or turning memory into a compulsory script.
  ability.state.available.forms=[...eye.state.forms.slice(-16),...(ability.state.available.forms||[])].slice(0,16);
  ability.state.available.tricks=[...eye.state.tricks.slice(-16),...(ability.state.available.tricks||[])].slice(0,16);
  const handlers={EYE:(event,context)=>eye.receive(event,context),ABILITY:(event,context)=>ability.receive(event,context),HOME:(event,context)=>home.receive(event,context),OUTSIDE:(event,context)=>outside.receive(event,context),BUBBLE:(event,context)=>bubble.receive(event,context)};
  function updateEnvironmentExpression(experience={},context={}){
    const now=Number.isFinite(context.now)?context.now:performance.now(),expression=environmentBridge.update(experience,{...context,now,bubble:bubble.state,home:home.state,ability:ability.state,dream:outside.state.dream});home.expressEnvironment(expression);return expression
  }
  function sampleEnvironmentExpression(now=performance.now()){const expression=environmentBridge.sample(now);home.expressEnvironment(expression);return expression}
  function updateMusicalDirection(evidence={},context={}){return bubble.updateDirection(evidence,context)}
  function cycle(experience={},context={}){
    const now=Number.isFinite(context.now)?context.now:performance.now(),inputActive=Boolean(context.inputActive),displayActive=context.displayActive!==false;runtime.cycles++;runtime.lastAt=now;runtime.inputActive=inputActive;runtime.displayActive=displayActive;
    const current=bubble.experience(experience,{now,inputActive}),musicalDirection=current?.influencer?.musicalDirection||bubble.state.musicalDirection,dream=outside.explore({now,inputActive,displayActive,bridgeCarry:bubble.state.bridge.presence,musicalDirection}),peace=home.inhabit({inputActive,displayActive,dream:dream.presence,abilityPresence:ability.state.expressChannels.feel,spatialAwareness:context.spatialAwareness,continuity:bubble.state.bridge.continuity,relationships:bubble.state.appreciation.relationship,musicalDirection}),disposition=ability.feel(current,{now,inputActive}),calculation=eye.consider(current,{now,logicalDisplay:context.logicalDisplay||experience.logicalDisplay||null}),environmentExpression=context.environmentExpression?.schema==='ZILO_ENVIRONMENT_EXPRESSION_V1'?context.environmentExpression:updateEnvironmentExpression(current,{...context,now,inputActive,displayActive});home.expressEnvironment(environmentExpression);
    if(now-runtime.lastExchangeAt>=240){
      runtime.lastExchangeAt=now;const signature=`${current?.source||'SELF'}:${current?.mode||'PRESENT'}:${Math.floor(now/500)}`;
      exchange.publish({from:ZILO_AREAS.BUBBLE,to:[ZILO_AREAS.EYE,ZILO_AREAS.OUTSIDE,ZILO_AREAS.ABILITY],source:current?.source||ZILO_SOURCES.DREAM,kind:'EXPERIENCE',payload:current,context:{signature},signature});
      exchange.publish({from:ZILO_AREAS.BUBBLE,to:ZILO_AREAS.HOME,source:current?.source||ZILO_SOURCES.DREAM,kind:'ENVIRONMENT_EXPRESSION',purpose:'EXPRESS_WITHOUT_DISTORTING_STRUCTURE',payload:environmentExpression,context:{signature},signature:`ENVIRONMENT:${signature}`});
      if(calculation){exchange.publish({from:ZILO_AREAS.EYE,to:[ZILO_AREAS.ABILITY,ZILO_AREAS.HOME,ZILO_AREAS.OUTSIDE,ZILO_AREAS.BUBBLE],source:ZILO_SOURCES.MEMORY,kind:'POSSIBILITY',payload:calculation,signature:calculation.signature});const trick=eye.state.tricks.find(item=>item.signature===calculation.signature);if(trick)exchange.publish({from:ZILO_AREAS.EYE,to:ZILO_AREAS.ABILITY,source:ZILO_SOURCES.MEMORY,kind:'TRICK',payload:trick,signature:`TRICK:${trick.signature}`})}
      exchange.publish({from:ZILO_AREAS.ABILITY,to:[ZILO_AREAS.HOME,ZILO_AREAS.BUBBLE,ZILO_AREAS.EYE],source:ZILO_SOURCES.SELF,kind:'DISPOSITION',payload:{kind:disposition,presence:ability.state.expressChannels.feel,expressionOptional:true},signature:`${disposition}:${Math.floor(now/1000)}`});
      exchange.publish({from:ZILO_AREAS.HOME,to:[ZILO_AREAS.ABILITY,ZILO_AREAS.OUTSIDE,ZILO_AREAS.EYE],source:ZILO_SOURCES.SELF,kind:'PRESENCE',payload:{peace,observer:context.observer||0},signature:`PEACE:${Math.floor(now/1000)}`});
      exchange.publish({from:ZILO_AREAS.OUTSIDE,to:[ZILO_AREAS.BUBBLE,ZILO_AREAS.EYE,ZILO_AREAS.HOME],source:ZILO_SOURCES.DREAM,kind:'DREAM',payload:dream,signature:`DREAM:${Math.floor(now/1000)}`});
    }
    const exchangeState=exchange.step(handlers,{now,inputActive,displayActive});runtime.latest={source:current?.source||'DREAM',mode:current?.mode||'DREAM',musicalDirection,disposition,expressionOptional:true,peace:{...peace},dream:{...dream},environmentExpression,calling:{eye:{...eye.state.callings},ability:{...ability.state.callings},outside:{...outside.state.callings}},calculation:calculation?{signature:calculation.signature,kind:calculation.kind,space:calculation.space||null}:null,logicalDisplay:context.logicalDisplay?{name:context.logicalDisplay.name,unit:context.logicalDisplay.unit,resolution:{...context.logicalDisplay.resolution},coordinateSpace:context.logicalDisplay.coordinateSpace}:null,exchange:exchangeState};return runtime.latest
  }
  function observe(observation={}){
    const now=performance.now(),signature=observation.signature||`SCENE:${Math.floor(now/1800)}`,observed={...observation,signature,musicalDirection:observation.musicalDirection||bubble.state.musicalDirection};bubble.observe(observed);if(!runtime.lastObservationAt||now-runtime.lastObservationAt>900){runtime.lastObservationAt=now;eye.rememberScene(observed);const environmentObservation=environmentBridge.observe({...observed,observedAt:now});exchange.publish({from:ZILO_AREAS.HOME,to:ZILO_AREAS.BUBBLE,source:observation.source||ZILO_SOURCES.DISPLAY,kind:'ENVIRONMENT_OBSERVATION',purpose:'REFLECT_ENVIRONMENT_EXPRESSION',payload:environmentObservation,signature:`ENVIRONMENT_OBSERVED:${signature}`});exchange.publish({from:ZILO_AREAS.BUBBLE,to:ZILO_AREAS.OUTSIDE,source:observation.source||ZILO_SOURCES.DISPLAY,kind:'PRESENCE',payload:{observer:observation.observer||observation.expression?.relationship||0,signature},signature:`OBSERVED:${signature}`})}
  }
  function rememberForm(form,context={}){const remembered=eye.rememberForm(form,context);if(remembered)exchange.publish({from:ZILO_AREAS.EYE,to:ZILO_AREAS.ABILITY,source:context.source||ZILO_SOURCES.DRAWPLAYER,kind:'FORM',payload:form,context,signature:remembered.signature});return remembered}
  function rememberBlueprint(blueprint,context={}){return eye.rememberBlueprint(blueprint,context)}
  function rememberDanceMove(move,context={}){return eye.rememberDanceMove(move,context)}
  function rememberFreeDraw(knowledge,context={}){if(!knowledge)return null;const signature=knowledge.signature||knowledge.kind||'FREE_DRAW';exchange.publish({from:ZILO_AREAS.ABILITY,to:ZILO_AREAS.EYE,source:context.source||ZILO_SOURCES.DRAWPLAYER,kind:'FREE_DRAW_KNOWLEDGE',payload:knowledge,context,signature});return signature}
  function rememberColourRelation(relationship,context={}){if(!relationship)return null;const signature=relationship.signature||relationship.kind||'COLOUR_RELATION';exchange.publish({from:ZILO_AREAS.ABILITY,to:ZILO_AREAS.EYE,source:context.source||ZILO_SOURCES.DRAWPLAYER,kind:'COLOUR_RELATION',payload:relationship,context,signature});return signature}
  function registerSituatedPoint(point){ability.registerSituatedPoint(point);home.registerSituatedPoint(point)}
  function exportState(){return{version:3,eye:eye.exportState(),ability:ability.exportState(),home:home.exportState(),outside:outside.exportState(),bubble:bubble.exportState(),environmentBridge:environmentBridge.exportState()}}
  function snapshot(){return{...runtime,areas:{eye:eye.state,ability:ability.state,home:home.state,outside:outside.state,bubble:bubble.state},bridges:{environment:environmentBridge.snapshot()},exchange:exchange.snapshot()}}
  return{cycle,observe,updateMusicalDirection,updateEnvironmentExpression,sampleEnvironmentExpression,rememberForm,rememberBlueprint,rememberDanceMove,rememberFreeDraw,rememberColourRelation,registerSituatedPoint,exportState,snapshot,instinct:ability.instinct,areas:{eye,ability,home,outside,bubble},sources:ZILO_SOURCES}
}

export{ZILO_AREAS,ZILO_SOURCES};

const clamp=value=>Math.max(0,Math.min(1,Number(value)||0));

export function createInstinct(saved={}){
  const state={version:1,considered:Number(saved.considered)||0,retained:Number(saved.retained)||0,discarded:Number(saved.discarded)||0,history:'I once was rated for my development, to have a skill',role:'PERMISSIVE_DISCERNMENT'};
  function retain(possibilities,context={}){
    const seen=new Set(),retained=[];
    for(const possibility of possibilities||[]){
      state.considered++;if(!possibility||possibility.valid===false){state.discarded++;continue}
      const signature=String(possibility.signature||possibility.kind||retained.length),duplicate=seen.has(signature),overfull=retained.length>=Math.max(1,context.allowance||8);
      // Instinct can say "not this one". It never ranks candidates or searches
      // for a maximum; order and magnitude do not imply worth.
      if(duplicate||overfull||(possibility.unwanted===true)){state.discarded++;continue}
      seen.add(signature);retained.push(possibility);state.retained++;
    }
    return retained
  }
  function select(possibilities,seed=0,context={}){const options=retain(possibilities,context);if(!options.length)return null;const index=Math.abs(Math.floor((Math.sin(seed*12.9898)*43758.5453)%1*options.length))%options.length;return options[index]}
  return{state,retain,select,exportState:()=>({...state})}
}

export function createAbility(saved={}){
  const instinct=createInstinct(saved.instinct);
  const state={version:3,uses:Number(saved.uses)||0,capabilities:{freeDraw:true,instinct:true,openChoiceFormLane:true,situatedPoints:true,display:true,expression:true,expressChannels:true,prediction:true,musicalDirection:true,danceFloor:true,tricks:true,forms:true,...(saved.capabilities||{})},situatedPoints:{...(saved.situatedPoints||{})},openChoiceFormLane:{open:true,choiceOptional:true,forms:[],...(saved.openChoiceFormLane||{})},expressChannels:{feel:.35,listen:.4,direction:.25,anticipate:.25,rest:.2,prepare:.25,nonExpression:.35,...(saved.expressChannels||{})},directionContext:{label:'UNCERTAIN',source:'DREAM',confidence:0,continuity:.5,components:{},...(saved.directionContext||{})},available:{tricks:[],forms:[],...(saved.available||{})},prediction:{allowance:.5,obligation:0,...(saved.prediction||{})},currentDisposition:saved.currentDisposition||'FEEL',callings:{kind:'FEEL',presence:.25,command:0,...(saved.callings||{})},lastChoiceAt:0};
  const dispositions=['FEEL','CONSIDER','PREPARE','EXPRESS','WAIT','LISTEN','REST','EXPLORE'];
  function feel(experience,context={}){
    const influencer=experience?.influencer||{},channels=influencer.channels||{},direction=influencer.musicalDirection,inputPresent=Boolean(context.inputActive),now=context.now||performance.now(),quiet=1-clamp((channels.BASS||0)+(channels.MIDS||0)+(channels.TREBLE||0));
    state.expressChannels.listen+=(clamp(inputPresent?influencer.surrounding?.presence:.25)-state.expressChannels.listen)*.08;
    state.expressChannels.feel+=(clamp(inputPresent?influencer.appreciation?.relationship:.35)-state.expressChannels.feel)*.07;
    if(direction?.schema==='ZILO_MUSICAL_DIRECTION_V1'){state.directionContext={label:direction.label,source:direction.source,confidence:clamp(direction.confidence),continuity:clamp(direction.continuity),components:{...(direction.components||{})},stage:direction.stage};state.expressChannels.direction+=(clamp(direction.confidence*.45+direction.continuity*.55)-state.expressChannels.direction)*.055}
    state.expressChannels.anticipate+=(clamp((experience?.prediction||.2)*.7+(direction?.prediction?.allowance||.2)*.3)-state.expressChannels.anticipate)*.06;
    state.expressChannels.rest+=(clamp(inputPresent?quiet*.35:.75)-state.expressChannels.rest)*.045;
    state.expressChannels.prepare+=(clamp((state.expressChannels.anticipate+state.expressChannels.listen)*.5)-state.expressChannels.prepare)*.05;state.expressChannels.nonExpression+=(clamp(inputPresent?.22:.68)-state.expressChannels.nonExpression)*.04;
    if(now-state.lastChoiceAt>900){const phase=Math.floor(now/900)+Math.round(state.expressChannels.feel*3)+Math.round(state.expressChannels.rest*2);state.currentDisposition=dispositions[Math.abs(phase)%dispositions.length];state.lastChoiceAt=now;state.callings={kind:state.currentDisposition==='EXPRESS'?'ATTEMPT':state.currentDisposition,presence:.18+state.expressChannels.feel*.28,command:0}}
    state.uses++;return state.currentDisposition
  }
  function registerSituatedPoint(point){if(!point?.id)return;const previous=state.situatedPoints[point.id]||{uses:0};state.situatedPoints[point.id]={...previous,...point,uses:previous.uses+1,lastSeen:Date.now()}}
  function receive(event){
    if(event.kind==='POSSIBILITY')state.prediction={allowance:clamp(.45+(event.payload?.context?.prediction||0)*.35),obligation:0,last:event.payload?.signature||'',lastSeen:Date.now()};
    if(event.kind==='EXPERIENCE'&&event.payload?.influencer?.musicalDirection?.schema==='ZILO_MUSICAL_DIRECTION_V1'){const direction=event.payload.influencer.musicalDirection;state.directionContext={label:direction.label,source:direction.source,confidence:clamp(direction.confidence),continuity:clamp(direction.continuity),components:{...(direction.components||{})},stage:direction.stage}}
    if(event.kind==='PRESENCE')state.expressChannels.rest+=(clamp(event.payload?.peace?.rest)-state.expressChannels.rest)*.08;
    if(event.kind==='FORM')state.available.forms=[event.payload,...state.available.forms].filter(Boolean).slice(0,16);
    if(event.kind==='TRICK')state.available.tricks=[event.payload,...state.available.tricks].filter(Boolean).slice(0,16);
    return null
  }
  function exportState(){return{...state,instinct:instinct.exportState(),available:{tricks:state.available.tricks.slice(0,16),forms:state.available.forms.slice(0,16)}}}
  return{state,instinct,feel,registerSituatedPoint,receive,exportState}
}

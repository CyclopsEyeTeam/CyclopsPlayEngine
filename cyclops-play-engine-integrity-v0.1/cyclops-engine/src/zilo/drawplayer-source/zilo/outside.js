const clamp=value=>Math.max(0,Math.min(1,Number(value)||0));

export function createOutside(saved={}){
  const state={version:3,curiosity:.36,unknown:.55,audience:.24,possibility:.5,exploratoryFreeDraw:.25,accessToEye:true,externalUnknowns:true,...saved,dream:{presence:.2,continuity:.35,phase:0,lastExternalAt:0,transitionMemory:.2,musicalDirection:null,...(saved.dream||{})},callings:{kind:'DISCOVER',presence:.28,command:0,...(saved.callings||{})}};
  const callings=['DISCOVER','WONDER','IMAGINE','INVESTIGATE_OUTSIDE','MEET_UNKNOWN'];
  function explore(context={}){
    const now=context.now||performance.now(),inputActive=Boolean(context.inputActive),displayActive=Boolean(context.displayActive);if(inputActive)state.dream.lastExternalAt=now;
    const absence=inputActive?0:Math.min(1,(now-state.dream.lastExternalAt)/12000),rate=.025;
    state.dream.presence+=(clamp(.12+absence*.62+(displayActive?0:.08))-state.dream.presence)*rate;state.dream.continuity+=(clamp(.42+absence*.32+state.dream.transitionMemory*.12)-state.dream.continuity)*rate*.7;state.dream.transitionMemory+=(clamp(context.bridgeCarry??state.dream.transitionMemory)-state.dream.transitionMemory)*.02;state.dream.phase=(state.dream.phase+.006+state.dream.presence*.006)%1;if(context.musicalDirection?.schema==='ZILO_MUSICAL_DIRECTION_V1')state.dream.musicalDirection={label:context.musicalDirection.label,source:context.musicalDirection.source,components:{...(context.musicalDirection.components||{})},confidence:context.musicalDirection.confidence,continuity:context.musicalDirection.continuity};
    state.curiosity+=(clamp(.36+state.dream.presence*.38)-state.curiosity)*rate;state.possibility+=(clamp(.45+state.curiosity*.32)-state.possibility)*rate*.7;state.exploratoryFreeDraw+=(clamp((displayActive?.2:.42)+state.dream.presence*.3)-state.exploratoryFreeDraw)*rate;
    const epoch=Math.floor(now/2200);state.callings={kind:callings[epoch%callings.length],presence:.2+state.curiosity*.3,command:0,lastChanged:Date.now()};return state.dream
  }
  function receive(event){if(event.kind==='PRESENCE')state.audience+=(clamp(event.payload?.observer||.2)-state.audience)*.06;if(event.kind==='POSSIBILITY')state.possibility+=(clamp(.55+(event.payload?.context?.prediction||0)*.2)-state.possibility)*.08;return null}
  return{state,explore,receive,exportState:()=>({...state,dream:{...state.dream},callings:{...state.callings}})}
}

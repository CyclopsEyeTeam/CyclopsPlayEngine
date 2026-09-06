export const ZILO_AREAS=Object.freeze({EYE:'EYE',ABILITY:'ABILITY',HOME:'HOME',OUTSIDE:'OUTSIDE',BUBBLE:'BUBBLE'});
export const ZILO_SOURCES=Object.freeze({EXTERNAL:'EXTERNAL',MUSIC:'MUSIC',DISPLAY:'DISPLAY',DRAWPLAYER:'DRAWPLAYER',MEMORY:'MEMORY',DREAM:'DREAM',SELF:'SELF',AUDIENCE:'AUDIENCE'});

// These are relationships with named responsibilities, not a global event bus.
// EYE has extra reference bridges because it is the shared memory shelf; the
// other areas keep the smaller experiential ring described by Zilo's model.
const AREA_ROUTES=Object.freeze({
  BUBBLE:new Set(['EYE','OUTSIDE','ABILITY']),
  EYE:new Set(['BUBBLE','ABILITY','HOME','OUTSIDE']),
  ABILITY:new Set(['EYE','HOME','BUBBLE']),
  HOME:new Set(['ABILITY','OUTSIDE','EYE']),
  OUTSIDE:new Set(['HOME','BUBBLE','EYE'])
});

// Bubble and Home share one deliberately narrow two-way bridge. Keeping these
// message kinds explicit prevents the environment path becoming a second,
// unowned event bus between perception and structure.
const PURPOSE_ROUTES=Object.freeze({
  'BUBBLE>HOME':new Set(['ENVIRONMENT_EXPRESSION']),
  'HOME>BUBBLE':new Set(['ENVIRONMENT_OBSERVATION'])
});

const cleanArea=value=>String(value||'').toUpperCase();
const cleanSource=value=>Object.values(ZILO_SOURCES).includes(value)?value:ZILO_SOURCES.SELF;

export class FeedbackExchange{
  constructor({maxQueue=96,maxPerCycle=48,maxHops=4}={}){
    this.maxQueue=maxQueue;this.maxPerCycle=maxPerCycle;this.maxHops=maxHops;
    this.pending=[];this.sequence=0;this.recent=new Map();
    this.stats={published:0,delivered:0,deduplicated:0,dropped:0,cycles:0,maxQueue:0};
  }
  canRoute(from,to,kind='EXPERIENCE'){return from===to||Boolean(AREA_ROUTES[from]?.has(to))||Boolean(PURPOSE_ROUTES[`${from}>${to}`]?.has(String(kind)))}
  publish({from,to,source=ZILO_SOURCES.SELF,kind='EXPERIENCE',payload=null,context=null,purpose='RELATE',parent=null,ttl=5000,signature=''}={}){
    const origin=cleanArea(from),targets=(Array.isArray(to)?to:[to]).map(cleanArea).filter(Boolean),now=performance.now();
    for(const target of targets){
      if(!AREA_ROUTES[origin]||!AREA_ROUTES[target]||!this.canRoute(origin,target,kind)){this.stats.dropped++;continue}
      const key=`${origin}>${target}:${kind}:${signature||context?.signature||''}`;
      if(signature&&now-(this.recent.get(key)||-Infinity)<120){this.stats.deduplicated++;continue}
      if(signature)this.recent.set(key,now);
      const event=Object.freeze({id:++this.sequence,parent,from:origin,to:target,source:cleanSource(source),kind:String(kind),purpose:String(purpose),payload,context,createdAt:now,expiresAt:now+Math.max(250,ttl),hops:parent?.hops?parent.hops+1:0,path:Object.freeze([...(parent?.path||[]),origin])});
      if(event.hops>this.maxHops||event.path.includes(target)){this.stats.dropped++;continue}
      if(this.pending.length>=this.maxQueue){this.pending.shift();this.stats.dropped++}
      this.pending.push(event);this.stats.published++;
    }
    this.stats.maxQueue=Math.max(this.stats.maxQueue,this.pending.length);
  }
  step(handlers,context={}){
    const now=Number.isFinite(context.now)?context.now:performance.now(),batch=this.pending.splice(0,this.maxPerCycle);this.stats.cycles++;
    for(const event of batch){
      if(event.expiresAt<now){this.stats.dropped++;continue}
      const handler=handlers[event.to];if(typeof handler!=='function'){this.stats.dropped++;continue}
      const replies=handler(event,context);this.stats.delivered++;
      for(const reply of Array.isArray(replies)?replies:(replies?[replies]:[]))this.publish({...reply,from:event.to,source:reply.source||event.source,parent:event});
    }
    if(this.recent.size>192){const keep=[...this.recent.entries()].filter(([,stamp])=>now-stamp<10000).slice(-128);this.recent=new Map(keep)}
    return{...this.stats,backlog:this.pending.length};
  }
  snapshot(){return{...this.stats,backlog:this.pending.length,maxPerCycle:this.maxPerCycle,maxHops:this.maxHops}}
}

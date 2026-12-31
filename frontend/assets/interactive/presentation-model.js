// Pure presentation semantics. Object names are not unique in the source deck.
export function slideIndex(value,total){const n=Math.trunc(Number(value));return Math.max(0,Math.min(Math.max(0,total-1),(Number.isFinite(n)&&n>0?n:1)-1));}
export function imageRect(object){const [l,t,r,b]=object.crop||[0,0,0,0],w=object.w/(1-l-r),h=object.h/(1-t-b);return {left:-l*w,top:-t*h,width:w,height:h};}
export function semanticKey(object){if(object.image)return 'image:'+object.image;const text=object.paragraphs?.map(p=>p.text).join('\n');if(text)return 'text:'+text;return 'shape:'+object.name+':'+object.geometry;}
export function matchObjects(previous,next){const available=new Map();for(const object of previous){const key=semanticKey(object);if(!available.has(key))available.set(key,[]);available.get(key).push(object);}const result=new Map();for(const object of next){const candidates=available.get(semanticKey(object));if(!candidates?.length)continue;let best=0,score=Infinity;candidates.forEach((candidate,i)=>{const distance=Math.abs(candidate.x-object.x)+Math.abs(candidate.y-object.y)+Math.abs(candidate.w-object.w)+Math.abs(candidate.h-object.h);if(distance<score){score=distance;best=i;}});result.set(object.id,candidates.splice(best,1)[0].id);}return result;}
export function buildDuration(slide,build){return Math.max(0,...slide.effects.filter(e=>e.step===build).map(e=>e.start+e.duration));}
export function effectOpacity(effect,time){const progress=Math.max(0,Math.min(1,(time-effect.start)/Math.max(1,effect.duration)));return effect.exit?1-progress:progress;}
export class PresentationState {
 constructor(total,initial=0){this.total=total;this.index=Math.max(0,Math.min(total-1,initial));this.build=0;this.revision=0;}
 go(index,{reset=false}={}){const n=Math.max(0,Math.min(this.total-1,index));if(n===this.index&&!reset)return false;this.index=n;this.build=0;this.revision++;return true;}
 move(direction){return this.go(this.index+direction);}
 nextBuild(slide){if(this.build>=slide.steps)return null;return ++this.build;}
}

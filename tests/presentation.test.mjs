import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {slideIndex,imageRect,matchObjects,PresentationState,buildDuration,effectOpacity} from '../frontend/assets/interactive/presentation-model.js';
const deck=JSON.parse(readFileSync(new URL('../frontend/notes/lake-of-art-loch-of-memory/slides.json',import.meta.url)));
const source=(slide,id)=>deck.slides[slide-1].objects.find(o=>o.id===id);

test('shared slide 2/3 image is one source with aspect-preserving, different camera rectangles',()=>{
 const a=source(2,'6'),b=source(3,'3');assert.equal(a.image,b.image);assert.equal(a.crop[3],.55303);assert.deepEqual(b.crop,[0,0,0,0]);
 const aa=imageRect(a),bb=imageRect(b);assert(Math.abs(aa.width/aa.height-1400/1010)<.0001);assert(Math.abs(bb.width/bb.height-1400/1010)<.0001);assert(aa.height>a.h);assert(bb.height===b.h);
 assert.equal(matchObjects(deck.slides[1].objects,deck.slides[2].objects).get('3'),'6');
 assert(source(2,'7').x>deck.width);assert(source(3,'4').x<deck.width);
});

test('Picasso fragment identities survive duplicate Image 0 names; attribution stays off-slide until reveal',()=>{
 const fragments=deck.slides[3].objects.filter(o=>o.image);assert.equal(fragments.length,3);
 const into=matchObjects(deck.slides[3].objects,deck.slides[4].objects),reveal=matchObjects(deck.slides[4].objects,deck.slides[5].objects),out=matchObjects(deck.slides[5].objects,deck.slides[6].objects);
 for(const fragment of fragments){const destination=deck.slides[4].objects.find(o=>o.image===fragment.image);assert.equal(into.get(destination.id),fragment.id);const later=deck.slides[5].objects.find(o=>o.image===fragment.image);assert.equal(out.get(fragment.id),later.id);}
 const named=deck.slides[4].objects.find(o=>o.paragraphs?.some(p=>p.text==='PABLO PICASSO'));assert(named.y>deck.height);
 const visible=deck.slides[5].objects.find(o=>o.paragraphs?.some(p=>p.text==='PABLO PICASSO'));assert(visible.y<deck.height);assert.equal(reveal.get(visible.id),named.id);
 assert.equal(deck.slides[4].objects.filter(o=>o.image&&o.name==='Image 0').length,2);
});

test('lake photo click build is sequential; final lines preserve invisible-background beats',()=>{
 const lake=deck.slides[9];assert.equal(lake.steps,1);assert.deepEqual(lake.effects.map(e=>e.start),[0,1000,2000,3000]);assert.equal(buildDuration(lake,1),4000);
 assert.deepEqual(lake.autoplayBuilds,[1]);assert(!deck.slides[0].autoplayBuilds?.length);assert.equal(lake.effects.filter(e=>source(10,e.target)?.image).length,4);
 const final=deck.slides[11],text=final.effects.filter(e=>e.scope==='paragraph');assert.deepEqual(text.map(e=>e.start),[500,1500,2500,3500,4500]);assert.equal(buildDuration(final,0),5000);
 assert.equal(effectOpacity(text[4],4400),0);assert.equal(effectOpacity(text[4],4750),.5);assert.equal(effectOpacity(text[4],5000),1);
 assert.deepEqual(deck.slides[10].effects.map(e=>e.start),[0,1000]);
});

test('navigation boundaries, endpoint resets and rapid changes do not consume click builds',()=>{
 const state=new PresentationState(deck.slides.length);assert.equal(state.move(-1),false);assert.equal(state.index,0);
 state.nextBuild(deck.slides[0]);assert.equal(state.build,1);assert.equal(state.move(1),true);assert.equal(state.index,1);assert.equal(state.build,0);
 for(let i=0;i<100;i++)state.move(i%2?1:-1);assert.equal(state.index,1);
 state.go(11);assert.equal(state.move(1),false);assert.equal(state.index,11);state.go(9);state.nextBuild(deck.slides[9]);state.go(0);assert.equal(state.build,0);
 for(const [value,index] of [[null,0],['garbage',0],['-3',0],['4',3],['999',11]])assert.equal(slideIndex(value,12),index);
});

test('all slide geometry, effect targets and original assets are deterministic and private-source free',()=>{
 assert.equal(deck.version,2);assert.equal(deck.width/deck.height,16/9);assert.equal(deck.slides.length,12);
 const media=new Set();for(const slide of deck.slides){assert.equal(new Set(slide.objects.map(o=>o.id)).size,slide.objects.length);for(const object of slide.objects){for(const key of ['x','y','w','h','rotation','opacity'])assert(Number.isFinite(object[key]));if(object.image){media.add(object.image);assert(!object.image.includes('private'));const rect=imageRect(object);assert(rect.width>0&&rect.height>0);}}for(const effect of slide.effects)assert(slide.objects.some(o=>o.id===effect.target));}
 assert.equal(media.size,11);assert(!JSON.stringify(deck).includes('ENGLISH 325'));assert(JSON.stringify(deck).includes('Personal Notes'));
});

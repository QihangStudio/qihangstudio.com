export function createWarningToast(panel,t){
 const layer=document.createElement('div');layer.className='comment-warning-layer';layer.hidden=true;
 const toast=document.createElement('div');toast.className='comment-warning';toast.setAttribute('role','status');toast.setAttribute('aria-live','polite');toast.setAttribute('aria-atomic','true');layer.append(toast);panel.append(layer);
 let timers=[],frame=0,current;
 const position=()=>{if(layer.hidden)return;const box=panel.getBoundingClientRect(),viewport=window.visualViewport;const top=viewport?.offsetTop||0,bottom=top+(viewport?.height||innerHeight),panelTop=box.top+panel.clientTop,panelBottom=panelTop+panel.clientHeight;layer.style.top=Math.max(0,top-panelTop)+'px';layer.style.height=Math.max(0,Math.min(panelBottom,bottom)-Math.max(panelTop,top))+'px';};
 const text=()=>{if(current)toast.textContent=current.code?t(({privateDisabled:'privateDisabled',blocked:'warningBlocked',rate:'warningRate',invalid:'warningInvalid',unavailable:'unavailable',forbidden:'warningForbidden',duplicate:'duplicate',cooldown:'cooldown'}[current.code]||'error')).replace('{seconds}',String(current.retryAfter||1)):current.message||t('error');};
 function show(error){timers.forEach(clearTimeout);cancelAnimationFrame(frame);current=error;layer.hidden=false;toast.classList.remove('visible','fading');toast.textContent='';position();void toast.offsetWidth;
 frame=requestAnimationFrame(()=>{text();toast.classList.add('visible');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;timers.push(setTimeout(()=>{toast.classList.remove('visible');toast.classList.add('fading');},(reduced?0:180)+2000));timers.push(setTimeout(()=>{layer.hidden=true;toast.textContent='';current=null;},(reduced?0:180)+2000+(reduced?0:500)));
 });
 }
 new ResizeObserver(position).observe(panel);window.addEventListener('resize',position);window.addEventListener('scroll',position,{passive:true});window.visualViewport?.addEventListener('resize',position);window.visualViewport?.addEventListener('scroll',position);document.addEventListener('studio:language-change',text);
 return show;
}

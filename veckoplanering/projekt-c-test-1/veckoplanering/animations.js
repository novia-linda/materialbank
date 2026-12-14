const paw='<path d="M-9 4Q-4-4 0-3Q4-4 9 4Q13 13 3 10Q0 9-3 10Q-13 13-9 4"/><ellipse cx="-10" cy="-4" rx="3" ry="4"/><ellipse cx="-4" cy="-10" rx="3" ry="4.5"/><ellipse cx="4" cy="-10" rx="3" ry="4.5"/><ellipse cx="10" cy="-4" rx="3" ry="4"/>';
export function sparkle(anchor){
 if(!anchor||!anchor.getClientRects().length)return;
 const r=anchor.getBoundingClientRect();
 const burst=document.createElement('div');
 burst.className='reward-stars';burst.setAttribute('aria-hidden','true');
 burst.style.left=r.left+r.width/2+'px';burst.style.top=r.top+r.height/2+'px';
 for(let i=0;i<7;i++){
  const star=document.createElement('span');
  star.textContent='✦';burst.append(star);
  const a=i*2*Math.PI/7;
  star.style.setProperty('--dx',Math.cos(a)*38+'px');
  star.style.setProperty('--dy',Math.sin(a)*38+'px');
  if(i%2)star.style.fontSize='12px';
 }
 document.body.append(burst);setTimeout(()=>burst.remove(),1050);
}
export function paws(target){
 const row=document.createElement('div');
 row.className='footprints';row.setAttribute('aria-hidden','true');
 for(let i=0;i<7;i++){
  const print=document.createElement('span');
  print.innerHTML='<svg viewBox="-16 -16 32 32" width="17" height="17" fill="#ac751e">'+paw+'</svg>';
  print.style.animationDelay=i*155+'ms';row.append(print);
 }
 target.append(row);setTimeout(()=>row.remove(),2220);
}

export function flipWeek(pick, previousLabel) {
  if (!previousLabel || !pick.offsetWidth || !pick.animate) return;
  const page = document.createElement('span');
  page.className = 'old-week';
  page.textContent = previousLabel;
  page.setAttribute('aria-hidden', 'true');
  pick.append(page);
  try {
    const animation = page.animate([{transform:'scaleY(1)'},{transform:'scaleY(0)'}],
      {duration:760,easing:'ease-in-out'});
    animation.onfinish = animation.oncancel = () => page.remove();
  } catch {
    page.remove();
  }
}

export function initAnimations($) {
  function watch(el,fn){
   new MutationObserver(fn).observe(el,{attributes:true,attributeFilter:['hidden']});
  }
  let goldOpen=false;
  watch($('goldView'),()=>{
   const active=!$('goldView').hidden;
   if(active&&!goldOpen)paws($('goldView'));
   goldOpen=active;
  });

  // Clockwise blossom 2A: all five petals start inside a single disc.
  const blossom=document.querySelector('.cherryBlossom');
  const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)};
  let raf;
  function bloom(){

   if($('inboxView').hidden){cancelAnimationFrame(raf);blossom.removeAttribute('data-open');return}
   if(blossom.hasAttribute('data-open'))return;
   blossom.setAttribute('data-open','');
   const start=performance.now();
   function frame(now){
    const t=now-start-380;
    blossom.querySelectorAll('ellipse').forEach((el,i)=>{
     const v=ease((t-172*i)/650);
     el.setAttribute('cy',0);
     el.setAttribute('rx',7+v);el.setAttribute('ry',7+5*v);
     el.setAttribute('transform','rotate('+72*i+') translate(0 '+(-11*v)+')');
    });
    blossom.querySelector('g circle').setAttribute('r',7*(1-ease((t-918)/420)));
    blossom.querySelector('.gold').setAttribute('r',4*ease((t-1138)/390));
    if(t<1540)raf=requestAnimationFrame(frame);
   }
   frame(start);
  }
  watch($('inboxView'),bloom);bloom();

  // A successful save rebuilds both layouts. Target the visible copy by stable ID.
  document.addEventListener('week-task-completed',({detail:id})=>{
   const boxes=document.querySelectorAll('.todoTask input:checked');
   const target=Array.from(boxes).find(box=>box.dataset.taskId===id && box.getClientRects().length);
   if(target)sparkle(target);
  });
}

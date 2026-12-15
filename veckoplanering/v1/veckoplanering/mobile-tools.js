import {control,sparkle,paws} from './compact-ui.js';
import {state} from './state.js';
const $=id=>document.getElementById(id);
function bar(label){
 const row=document.createElement('nav');
 row.className='quick-row';row.setAttribute('aria-label',label);
 return row;
}
function watch(el,fn,attr='hidden'){
 new MutationObserver(fn).observe(el,attr?{attributes:true,attributeFilter:[attr]}:{childList:true,subtree:true,characterData:true});
}
function weekTools(){
 const old=$('weekControls'),row=bar('Veckoval och bokning');
 const pick=control(null,'Välj vecka',()=>$('weekPick').click());
 const open=mode=>{
   $('logOpen').click();
   if($('logDialog').open)$(mode).click();
 };
 const log=control('L','Logga tid',()=>open('timeMode'));
 const meet=control('B','Boka möte',()=>open('meetingMode'));
 const today=()=>$('weekToday').click();
 row.id='quickWeek';
 row.append(control('<','Föregående vecka',()=>$('prev').click()),pick,
  control('>','Nästa vecka',()=>$('next').click()),control('T','I dag',today),log,meet);
 old.after(row);
 function sync(){
  row.hidden=old.hidden;
  log.disabled=meet.disabled=$('plan').hidden&&$('emptyLog').hidden;
 }
 let last;
 function week(){
  const key=$('weekPick').textContent.split(' ')[0];
  const text=key.replace(/^\d{4}-W0?/,'V ');
  pick.textContent=text+' ▾';
  pick.setAttribute('aria-label','Välj vecka, '+key);
  if(last&&text!==last&&pick.offsetWidth&&pick.animate){
   const page=document.createElement('span');page.className='old-week';
   page.textContent=last+' ▾';page.setAttribute('aria-hidden','true');pick.append(page);
   const anim=page.animate([{transform:'scaleY(1)'},{transform:'scaleY(0)'}],{duration:760,easing:'ease-in-out'});
   anim.onfinish=()=>page.remove();
  }
  last=text;
 }
 for(const el of [old,$('plan'),$('emptyLog')])watch(el,sync);
 watch($('weekPick'),week,null);sync();week();
}
function filters(grade){
 const panel=$(grade?'gradeView':'tableView'),row=bar(grade?'Rättningsfilter':'Tabellverktyg');
 const info=document.createElement('div');info.className='quick-info';info.setAttribute('aria-live','polite');
 const defs=grade?[
 ['C','Kurs','gradeCourse'],['Y','Datum','gradeWhen'],['K','Typ','gradeKind'],['J','Status','gradeFilter']
 ]:[
 ['C','Kurs','tableCourse'],['Y','Datum','tableFrom','tableTo'],['K','Typ','tableType'],
 ['S','Sortera','mobileSort'],['search','Sök','tableSearch']
 ];
 let current='';
 const controls=defs.map(([key,title,...ids])=>{
  const fields=ids.map(id=>$(id).closest('.field,.mobileOrder'));
  const b=control(key,title,()=>{
   current=current===key?'':key;
   sync();
   if(current==='K'&&!grade)$('tableType').open=true;
   if(current==='search')$('tableSearch').focus();
  });
  b.setAttribute('aria-controls',ids.join(' '));
  row.append(b);return {key,title,ids,b,fields};
 });
 function sync(){
  const summary=[];
  for(const {key,title,ids,b,fields} of controls){
   const open=current===key;
   fields.forEach(field=>field.classList.toggle('quick-open',open));
   b.setAttribute('aria-expanded',String(open));
   const parts=ids.map(id=>{
    const f=$(id);
    if(id==='tableType')return $('typeSelected').textContent;
    if(f.tagName==='SELECT')return f.selectedOptions[0]?.textContent||'';
    return f.value?(id==='tableSearch'?'“'+f.value+'”':(id==='tableFrom'?'Från ':'Till ')+f.value.split('-').reverse().join('.')):'';
   }).filter(Boolean);
   b.classList.toggle('active',ids.some(id=>id==='tableType'?state.chosenTypes.size: id==='mobileSort'?$(id).value!=='date:1':!!$(id).value));
   if(open||parts.length)summary.push((open?title+' · ':'')+(parts.join(' – ')||'Alla'));
  }
  info.textContent=summary.join(' · ');
  if(!grade)exp.disabled=$('moodleExport').disabled;
 }
 const exp=control('E','Exportera Moodle-etikett',()=>$('moodleExport').click());
 if(!grade){row.append(exp);watch($('moodleExport'),sync,'disabled');watch($('typeSelected'),sync,null)}
 row.append(control('Z','Rensa filter',()=>{
  current='';
  if(grade){
   for(const [, ,id] of defs)$(id).value='';
   $('gradeFilter').dispatchEvent(new Event('change',{bubbles:true}));
  }else $('clearFilter').click();
  sync();
 }));
 panel.prepend(row,info);
 panel.addEventListener('change',sync);panel.addEventListener('input',sync);
 watch(panel,sync);watch($(grade?'gradeCourse':'tableCourse'),sync,null);
 sync();panel.classList.add('quick-ready');
}
weekTools();filters(false);filters(true);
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

// The task list is rebuilt after a save. Only celebrate a confirmed checkbox.
document.addEventListener('change',e=>{
 const box=e.target;
 if(!box.checked||!box.matches('.todoTask input[type=checkbox]'))return;
 const day=box.closest('[data-todo-date]');
 if(!day)return;
 const idx=[...day.querySelectorAll('.todoTask input')].indexOf(box);
 const check=()=>{
  if(state.todoBusy)return;
  observer.disconnect();clearTimeout(timeout);
  const updated=day.querySelectorAll('.todoTask input')[idx];
  if(updated?.checked)sparkle(updated);
 };
 const observer=new MutationObserver(check);
 const timeout=setTimeout(()=>observer.disconnect(),30000);
 observer.observe(day,{childList:true});
},true);


import {todayText} from './state.js';
const list=document.getElementById('list'), topBar=document.querySelector('.compactTop');
const days=document.createElement('nav');
days.id='panelDays';
days.setAttribute('aria-label','Gå till veckodag');
topBar.append(days);
function renderDays(){
 days.replaceChildren();
 for(const section of list.children){
  const date=section.querySelector('.todoDay')?.dataset.todoDate;
  if(!date)continue;
  const title=section.querySelector('h3').textContent;
  const button=document.createElement('button');
  button.type='button';
  button.textContent=title.slice(0,2);
  button.setAttribute('aria-label',title);
  const number=document.createElement('strong');
  number.textContent=Number(date.slice(-2));
  button.append(number);
  section.classList.toggle('panelToday',date===todayText);
  if(date===todayText)button.setAttribute('aria-current','date');
  button.onclick=()=>window.scrollBy(0,section.getBoundingClientRect().top-topBar.offsetHeight-7);
  days.append(button);
 }
}
new MutationObserver(renderDays).observe(list,{childList:true});
renderDays();

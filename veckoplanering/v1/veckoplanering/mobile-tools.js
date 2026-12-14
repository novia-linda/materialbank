import { shift } from './navigation.js?v=shared-1';
import { showCalendar, goToToday } from './month.js?v=shared-1';
import { attachWeekMenu } from './week-menu.js';
import { openEntry } from './timelog.js';
import { clearTableFilters, attachTableMenu } from './calendar.js';
import { clearGradeFilters, attachGradeMenu } from './grading.js';
import { openExport } from './moodle.js';
import {control,sparkle,paws} from './compact-ui.js';
import {state} from './state.js';
const $=id=>document.getElementById(id);
function bar(label){
 const row=document.createElement('nav');
 row.className='quick-row';row.setAttribute('aria-label',label);
 return row;
}
function watch(el,fn){
 new MutationObserver(fn).observe(el,{attributes:true,attributeFilter:['hidden']});
}
function weekTools(){
 const row=bar('Veckoval och bokning');
 const pick=control(null,'Välj vecka',showCalendar);
 const log=control('L','Logga tid',()=>openEntry());
 const meet=control('B','Boka möte',()=>openEntry({meeting:true}));
 const prev=control('<','Föregående vecka',()=>shift(-1));
 const next=control('>','Nästa vecka',()=>shift(1));
 const today=control('T','I dag',goToToday);
 row.id='quickWeek';
 row.append(prev,pick,next,today,log,meet);
 $('weekControls').after(row);
 let last;
 const label=key=>key.replace(/^\d{4}-W0?/,'V ')+' ▾';
 attachWeekMenu(({key,visible,disabled,logDisabled})=>{
  row.hidden=!visible;
  for(const button of [prev,pick,next,today])button.disabled=disabled;
  log.disabled=meet.disabled=logDisabled;
  if(!key||key===last)return;
  pick.textContent=label(key);
  pick.setAttribute('aria-label','Välj vecka, '+key);
  if(last&&pick.offsetWidth&&pick.animate){
   const page=document.createElement('span');page.className='old-week';
   page.textContent=label(last);page.setAttribute('aria-hidden','true');pick.append(page);
   const anim=page.animate([{transform:'scaleY(1)'},{transform:'scaleY(0)'}],{duration:760,easing:'ease-in-out'});
   anim.onfinish=()=>page.remove();
  }
  last=key;
 });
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
 }
 const exp=control('E','Exportera Moodle-etikett',openExport);
 if(!grade)row.append(exp);
 row.append(control('Z','Rensa filter',()=>{
  current='';
  if(grade)clearGradeFilters();
  else clearTableFilters();
 }));
 panel.prepend(row,info);
 if(grade)attachGradeMenu(sync);
 else attachTableMenu(canExport=>{
  exp.disabled=!canExport;
  sync();
 });
 panel.classList.add('quick-ready');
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

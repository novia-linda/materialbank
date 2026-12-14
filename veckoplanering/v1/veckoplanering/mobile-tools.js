import { shift } from './navigation.js?v=shared-1';
import { showCalendar, goToToday } from './month.js?v=shared-1';
import { attachWeekMenu } from './week-menu.js';
import { openEntry } from './timelog.js';
import { clearTableFilters, attachTableMenu } from './calendar.js';
import { clearGradeFilters, attachGradeMenu } from './grading.js';
import { openExport } from './moodle.js';
import { control } from './compact-ui.js';
import { initAnimations, flipWeek } from './animations.js';
import {state} from './state.js';
const $=id=>document.getElementById(id);
function bar(label){
 const row=document.createElement('nav');
 row.className='quick-row';row.setAttribute('aria-label',label);
 return row;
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
  if(last)flipWeek(pick,label(last));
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
initAnimations($);

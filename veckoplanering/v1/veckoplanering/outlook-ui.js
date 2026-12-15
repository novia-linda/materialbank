import {preview,save} from './outlook.js';
import {state} from './state.js';
import {$,node,lock} from './ui.js';
import {load} from './navigation.js?v=shared-1';

const dialog=$('outlookReview'),list=$('outlookList'),info=$('outlookInfo'),
      confirm=$('outlookSave'),close=$('outlookClose');
const groups={new:'Nya',changed:'Ändrade',possible:'Möjliga dubletter',same:'Oförändrade',missing:'Saknas i senaste Outlook-underlaget'};
const label=b=>b.title+' · '+b.date.split('-').reverse().join('.')+' '+(b.start?b.start+'–'+b.end:'hela dagen');
let plan;
const selected=new Set();
function busy(value){
 lock(value);
 close.disabled=value;
 confirm.disabled=value||!selected.size;
 for(const el of list.querySelectorAll('input'))el.disabled=value;
}
function render(){
 info.textContent=plan.name+' · '+plan.s.generatedAt+' · '+plan.skipped+' ogiltiga filer hoppades över.';
 const entries=Object.entries(groups).map(([kind,title])=>[kind,title,plan.rows.filter(r=>r.kind===kind)]);
 list.append(node('p','',entries.map(([,title,rows])=>title+' '+rows.length).join(' · ')));
 for(const [kind,title,rows] of entries){
  if(!rows.length)continue;
  const section=node('details');
  section.open=kind!=='same';
  section.append(node('summary','',title+' ('+rows.length+')'));
  if(kind==='possible')section.append(node('p','','Markera bara om du vill behålla båda bokningarna.'));
  if(kind==='missing')section.append(node('p','','Dessa bokningar ligger kvar utan ändring.'));
  for(const row of rows){
   const {old,next,matches}=row;
   const box=node('div','outlookRow'),line=node('label');
   if(next&&kind!=='same'){
    const input=node('input');
    input.type='checkbox';
    input.onchange=()=>{
     if(input.checked)selected.add(row);else selected.delete(row);
     confirm.disabled=!selected.size;
     confirm.textContent='Spara valda ('+selected.size+')';
    };
    line.append(input);
   }
   line.append(document.createTextNode(label(next||old)));
   box.append(line);
   if(next&&kind!=='same'){
    if(old)box.append(node('small','','Tidigare · '+label(old)+' · '+(old.detail||'')+' · '+(old.recordType||'')));
    box.append(node('small','','Outlook · '+next.recordType+' · '+next.detail));
    for(const b of matches)box.append(node('small','','Möjlig match · '+(b.source||b.origin||'Veckovyn')+' · '+label(b)));
   }
   section.append(box);
  }
  list.append(section);
 }
 confirm.hidden=!plan.rows.some(r=>['new','possible','changed'].includes(r.kind));
}
$('outlookOpen').onclick=async()=>{
 if(state.busy||!state.token)return;
 $('githubDialog').close();
 dialog.showModal();
 info.textContent='Hämtar Outlook-underlag och kontrollerar veckorna …';
 confirm.hidden=true;
 confirm.textContent='Spara valda (0)';
 busy(true);
 try{plan=await preview();render()}
 catch(e){info.textContent='Importen avbröts. '+e.message}
 finally{busy(false)}
};
confirm.onclick=async()=>{
 if(!plan||state.busy||!selected.size)return;
 busy(true);
 confirm.hidden=true;
 let keys;
 try{keys=await save(plan,selected)}
 catch(e){info.textContent=e.message}
 finally{
  list.replaceChildren();selected.clear();plan=null;busy(false);
 }
 if(keys){
  info.textContent='Sparat och verifierat genom återläsning · '+keys.join(', ');
  state.loadedTable=false;
  await load();
 }
};
close.onclick=()=>dialog.close();
dialog.oncancel=e=>{if(state.busy)e.preventDefault()};
dialog.onclose=()=>{plan=null;selected.clear();list.replaceChildren();info.textContent=''};

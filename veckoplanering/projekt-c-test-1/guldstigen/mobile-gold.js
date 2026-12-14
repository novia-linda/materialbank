function calendar(initial,today,save){
 const el=document.getElementById('picker');
 let chosen=new Date(initial),month=new Date(initial.getFullYear(),initial.getMonth(),1,12);
 const same=(a,b)=>a.toDateString()===b.toDateString();
 function paint(){
 const now=new Date(today()+'T12:00:00');
 const y=month.getFullYear(),m=month.getMonth(),offset=(month.getDay()+6)%7;
 let html='<div class="months"><strong aria-live="polite">'+month.toLocaleDateString('sv-SE',{month:'long',year:'numeric'})+'</strong><button data-m="-1" aria-label="Föregående månad">‹</button><button data-m="1" aria-label="Nästa månad">›</button></div><div class="days">'+['MÅN','TIS','ONS','TOR','FRE','LÖR','SÖN'].map(x=>'<small>'+x+'</small>').join('')+'<span></span>'.repeat(offset);
 for(let d=1;d<=new Date(y,m+1,0).getDate();d++){
 const a=new Date(y,m,d,12);html+='<button data-d="'+d+'" aria-label="'+a.toLocaleDateString('sv-SE',{dateStyle:'long'})+'" aria-pressed="'+same(a,chosen)+'" '+(same(a,now)?'aria-current="date"':'')+'>'+d+'</button>'}
 el.innerHTML=html+'</div><div class="foot"><button data-a="reset">Nollställ</button><button data-a="today">I dag</button><button data-a="ok" aria-label="Bekräfta datum">✓</button></div>'
 }
 el.onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 const {m,d,a}=b.dataset;
 if(m){const target=new Date(month.getFullYear(),month.getMonth()+Number(m),1,12);if(target.getFullYear()<2000||target.getFullYear()>2099)return;month=target;}
 if(d)chosen=new Date(month.getFullYear(),month.getMonth(),Number(d),12);
 if(a==='reset'){chosen=new Date(initial);month=new Date(chosen.getFullYear(),chosen.getMonth(),1,12)}
 if(a==='today'||a==='ok'){el.close();save(a==='today'?new Date(today()+'T12:00:00'):chosen,a==='today');return}
 paint();if(m)el.querySelector('[data-m="'+m+'"]').focus()
 };
 paint();el.showModal()
}
import {control,icon} from '../veckoplanering/compact-ui.js';
export function initGoldMenu({
  pick, today, goToday, shift, changeScope, showList,
  toggleCatch, catchOpen, toggleSound, soundLabel
}) {
 const $=id=>document.getElementById(id);
 const row=document.createElement('nav');
 row.id='quickGold';row.className='quick-row';row.setAttribute('aria-label','Guldstigen');
 const sheet=$('goldOptions');
 function menu(title,items){
  const h=document.createElement('h2');h.textContent=title;
  sheet.replaceChildren(h);
  for (const [label, run, active] of items) {
    const button = control(null, label, () => {
      sheet.close();
      run?.();
    });
    button.textContent = label;
    if (active !== undefined) button.setAttribute('aria-pressed', String(active));
    sheet.append(button);
  }
  sheet.showModal();
 }
 let scope='day', value=today(), listMode=false;
 const mode=control('map','Karta eller att göra',()=>menu('Visning',[
   ['Karta',()=>showList(false),!listMode],
   ['Att göra',()=>showList(true),listMode],
   ['Stäng']
 ]));
 const period=control(null,'Dag, vecka eller månad',()=>menu('Tidsperiod',[
   ['Dag',()=>changeScope('day'),scope==='day'],
   ['Vecka',()=>changeScope('week'),scope==='week'],
   ['Månad',()=>changeScope('month'),scope==='month'],
   ['? Utan datum',()=>changeScope('undated'),scope==='undated'],
   ['Stäng']
 ]));
 const more=control('O','Fler val',()=>menu('Fler val',[
   ['I dag',goToday],
   ['? Utan datum',()=>changeScope('undated'),scope==='undated'],
   [catchOpen()?'Stäng Fånga upp':'Fånga upp',toggleCatch],
   [soundLabel(),toggleSound],
   ['Stäng']
 ]));
 const day=control(null,'Välj datum',()=>{
  calendar(new Date(value+'T12:00:00'),today,(d,now)=>{
   if(now)return goToday();
   const iso=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
   pick(iso)
  });
 });
 const prev=control('<','Föregående',()=>shift(-1));
 const next=control('>','Nästa',()=>shift(1));
 for(const b of [mode,day,period,more])b.setAttribute('aria-haspopup','dialog');
 row.append(mode,prev,day,next,period,more);
 document.querySelector('.intro').before(row);
 document.body.classList.add('gold-compact');
 return ({scope:s,date,list,week,canPrev,canNext})=>{
  listMode=list;
  scope=s;value=date||today();
  const dayMode=s==='day',noDate=s==='undated';
  mode.innerHTML=icon(list||!dayMode?'list':'map');
  mode.setAttribute('aria-label',dayMode?(list?'Att göra, byt visning':'Karta, byt visning'):'Byt till karta eller lista i dagvyn');
  period.textContent=({day:'D',week:'V',month:'M',undated:'?'})[s];
  day.textContent=noDate?'Utan datum':s==='week'?week.split(' · ')[0]:new Date(value+'T12:00:00').toLocaleDateString('sv-SE',s==='month'?{month:'short',year:'numeric'}:{weekday:'short',day:'numeric',month:'short'}).replaceAll('.','');
  day.setAttribute('aria-label','Välj datum · '+day.textContent);
  prev.disabled=!canPrev;
  next.disabled=!canNext;
 };
}

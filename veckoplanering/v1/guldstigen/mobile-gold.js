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
export function initGoldMenu({pick,today}){
 const $=id=>document.getElementById(id);
 const row=document.createElement('nav');
 row.id='quickGold';row.className='quick-row';row.setAttribute('aria-label','Guldstigen');
 const sheet=$('goldOptions');
 function menu(title,items){
  const h=document.createElement('h2');h.textContent=title;
  sheet.replaceChildren(h);
  for(const [id,label] of items){
   const b=control(null,label,()=>{sheet.close();if(id)$(id).click()});
   b.textContent=label;
   if(id&&$(id).getAttribute('aria-pressed')==='true')b.setAttribute('aria-pressed','true');
   sheet.append(b);
  }
  sheet.showModal()
 }
 let scope='day',value=today();
 const mode=control('map','Karta eller att göra',()=>menu('Visning',[['show-map','Karta'],['show-list','Att göra'],[null,'Stäng']]));
 const period=control(null,'Dag, vecka eller månad',()=>menu('Tidsperiod',[['scope-day','Dag'],['scope-week','Vecka'],['scope-month','Månad'],['undated','? Utan datum'],[null,'Stäng']]));
 const more=control('O','Fler val',()=>menu('Fler val',[
  ['today','I dag'],['undated','? Utan datum'],['catch-open',$('catch-open').getAttribute('aria-expanded')==='true'?'Stäng Fånga upp':'Fånga upp'],
  ['audio',$('audio').textContent],[null,'Stäng']]));
 const day=control(null,'Välj datum',()=>{
  calendar(new Date(value+'T12:00:00'),today,(d,now)=>{
   if(now){$('today').click();return}
   const iso=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
   pick(iso)
  });
 });
 const shift=dir=>$(scope==='day'?dir:'period-'+dir).click();
 const prev=control('<','Föregående',()=>shift('prev')),next=control('>','Nästa',()=>shift('next'));
 for(const b of [mode,day,period,more])b.setAttribute('aria-haspopup','dialog');
 row.append(mode,prev,day,next,period,more);
 document.querySelector('.intro').before(row);
 document.body.classList.add('gold-compact');
 return (s,date,list,week)=>{
  scope=s;value=date||today();
  const dayMode=s==='day',noDate=s==='undated';
  mode.innerHTML=icon(list||!dayMode?'list':'map');
  mode.setAttribute('aria-label',dayMode?(list?'Att göra, byt visning':'Karta, byt visning'):'Byt till karta eller lista i dagvyn');
  period.textContent=({day:'D',week:'V',month:'M',undated:'?'})[s];
  day.textContent=noDate?'Utan datum':s==='week'?week.split(' · ')[0]:new Date(value+'T12:00:00').toLocaleDateString('sv-SE',s==='month'?{month:'short',year:'numeric'}:{weekday:'short',day:'numeric',month:'short'}).replaceAll('.','');
  day.setAttribute('aria-label','Välj datum · '+day.textContent);
  prev.disabled=noDate||$(dayMode?'prev':'period-prev').disabled;
  next.disabled=noDate||$(dayMode?'next':'period-next').disabled;
 }
}

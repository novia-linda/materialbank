import {api,repo,shaOK,decodeFile,verifyPrivate,commitFiles} from './core/github.js';
import {validPlanDate,calendarWeek,dateRange,parseWeek} from './core/dates.js';
import {valid,weekPath,read} from './storage.js';
import {state} from './state.js';

const folder='veckoplanering/outlook-import';
const time=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const stamp=/^20\d\d-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:0\d|1[0-3]):[0-5]\d|[+-]14:00)$/;
const text=x=>typeof x==='string' && x.trim()!=='' && x===x.trim() && x.length<=1024;
const keyOf=e=>e.outlookEventId??e.id;
const idOf=k=>'outlook-v1-'+encodeURIComponent(k);
const weekOf=e=>calendarWeek(Date.parse(e.date));
const fields=['date','start','end','title','detail','recordType'];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function check(ok,message){if(!ok)throw Error(message)}
function validate(s){
 if(s?.schemaVersion!==1 || s.source!=='Outlook'|| !text(s.mode) ||
    !text(s.generatedAt)||!stamp.test(s.generatedAt)||!validPlanDate(s.generatedAt.slice(0,10))||
    !Number.isFinite(Date.parse(s.generatedAt))||!validPlanDate(s.rangeStart)||!validPlanDate(s.rangeEnd)||
    s.rangeStart>s.rangeEnd||!Array.isArray(s.events)) return false;
 const seen=new Set();
 for(const e of s.events){
  if(e?.source!=='Outlook'||e.category!=='booked'||!text(e.title)||!text(e.recordType)||
     typeof e.detail!=='string'||!text(e.id)||('outlookEventId' in e && !text(e.outlookEventId))||
     (s.mode!=='demo'&&!text(e.outlookEventId))||seen.has(keyOf(e))||
     !validPlanDate(e.date)||e.date<s.rangeStart||e.date>s.rangeEnd||
     !text(e.start)||!text(e.end)||!time.test(e.start)||!(time.test(e.end)||e.end==='24:00')||
     e.start>=e.end||!parseWeek(weekOf(e))) return false;
  seen.add(keyOf(e));
 }
 return true;
}
async function directory(path,ref,token){
 const list=await api(repo+'/contents/'+path+'?ref='+ref,token);
 check(Array.isArray(list)&&list.length<1000,'Ofullständig katalog. Importen avbröts.');
 return list;
}
async function latest(ref,token){
 const list=await directory(folder,ref,token);
 let winner,skipped=0,tie=false;
 for(const f of list){
  if(f.type!=='file'||!/\.json$/i.test(f.name))continue;
  const file=await api(repo+'/contents/'+folder+'/'+encodeURIComponent(f.name)+'?ref='+ref,token);
  check(file.sha===f.sha&&shaOK(file.sha),'Importfilen kunde inte verifieras.');
  let s;
  try{s=decodeFile(file)}catch(err){
   if(!(err instanceof SyntaxError)&&!(err instanceof TypeError))throw err;
  }
  if(!validate(s)){skipped++;continue}
  const when=Date.parse(s.generatedAt);
  if(!winner||when>winner.when){winner={s,when,name:f.name};tie=false}
  else if(when===winner.when&&!same(s,winner.s))tie=true;
 }
 check(winner,'Ingen giltig Outlook-fil hittades. Kontrollera schema, datum och tider.');
 check(!tie,'Två olika underlag har samma senaste tid. Kontrollera exporterna.');
 return {...winner,skipped};
}
const norm=t=>t.toLocaleLowerCase('sv').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function match(a,b){
 return a.date===b.date && ((a.start===b.start&&a.end===b.end)||
   (norm(a.title)===norm(b.title)&&(!b.start||a.start<b.end&&a.end>b.start)));
}
function owned(b){
 return b.origin==='outlook-import-v1'&&b.source==='Outlook'&&b.category==='booked'&&
   text(b.outlookEventId)&&b.id===idOf(b.outlookEventId);
}
export function compare(s,docs){
 const all=[...docs.values()].flatMap(d=>d.blocks);
 const prior=new Map(),rows=[];
 for(const b of all)if(owned(b)){
  check(!prior.has(b.outlookEventId),'Samma Outlook-ID förekommer i flera veckor.');
  prior.set(b.outlookEventId,b);
 }
 const seen=new Set();
 for(const e of s.events){
  const k=keyOf(e),old=prior.get(k);
  seen.add(k);
  const next=old?{...old}:{id:idOf(k),origin:'outlook-import-v1',outlookEventId:k,
    source:'Outlook',category:'booked',done:false,comment:''};
  check(!all.some(b=>b!==old&&b.id===next.id),'Ett block med samma ID har annat ursprung. Kontrollera kalendern.');
  for(const field of fields)next[field]=e[field];
  const unchanged=old&&same(old,next);
  const matches=unchanged?[]:[...all.filter(b=>b!==old&&match(e,b)),
    ...s.events.filter(other=>other!==e&&match(e,other))];
  rows.push({kind:unchanged?'same':matches.length?'possible':old?'changed':'new',old,next,matches});
 }
 for(const [k,old] of prior)if(!seen.has(k)&&old.date>=s.rangeStart&&old.date<=s.rangeEnd)
  rows.push({kind:'missing',old});
 return rows;
}
async function head(token){
 const ref=await api(repo+'/git/ref/heads/main',token);
 check(shaOK(ref.object?.sha),'GitHub kunde inte bekräfta huvudgrenen.');
 return ref.object.sha;
}
export async function preview(){
 const token=state.token;
 check(token,'Anslut till GitHub först.');
 await verifyPrivate(token);
 const ref=await head(token),file=await latest(ref,token);
 const list=await directory('veckoplanering/veckor',ref,token);
 const docs=new Map();
 // Check all weeks so a rescheduled event keeps its identity across week boundaries.
 for(const f of list){
  if(!/^20\d\d-W\d\d\.json$/.test(f.name))continue;
  const key=f.name.slice(0,-5);
  check(f.type==='file'&&parseWeek(key)&&state.token===token,'Veckan kunde inte läsas säkert.');
  const result=await read(key,ref);
  check(result.sha===f.sha,'Veckofilen kunde inte verifieras.');
  docs.set(key,result.doc);
 }
 return {...file,ref,docs,rows:compare(file.s,docs)};
}
export function prepare(plan,selected){
 const changed=new Map();
 function edit(key){
  if(!changed.has(key)){
   const original=plan.docs.get(key);
   changed.set(key,original?structuredClone(original):{schemaVersion:1,week:key,
     monday:dateRange(parseWeek(key))[0],timezone:'Europe/Helsinki',blocks:[]});
  }
  return changed.get(key).blocks;
 }
 for(const row of plan.rows){
  if(!selected.has(row)||!['new','changed','possible'].includes(row.kind))continue;
  const {old,next}=row,target=weekOf(next);
  if(old){
   const source=weekOf(old),blocks=edit(source);
   const i=blocks.findIndex(b=>owned(b)&&same(b,old));
   check(i>=0,'Kunde inte bekräfta blockets ursprung.');
   if(source===target){blocks[i]=next;continue}
   blocks.splice(i,1);
  }
  edit(target).push(next);
 }
 check(changed.size,'Markera minst en ändring.');
 for(const [key,doc] of changed){
  valid(doc,key);
  check(new TextEncoder().encode(JSON.stringify(doc,null,2)).length<990000,'Veckofilen skulle bli för stor.');
 }
 return changed;
}
export async function save(plan,selected){
 const token=state.token,changed=prepare(plan,selected);
 await verifyPrivate(token);
 check(await head(token)===plan.ref,'Underlaget har ändrats. Öppna en ny förhandsgranskning.');
 const parent=await api(repo+'/git/commits/'+plan.ref,token);
 check(shaOK(parent.tree?.sha)&&state.token===token,'Kunde inte verifiera GitHub-versionen.');
 try{
  await commitFiles(token,plan.ref,parent.tree.sha,[...changed].map(([key,d])=>[weekPath(key),d]),'Importera godkända Outlook-bokningar');
  const current=await head(token);
  for(const [key,doc] of changed){
   check(same((await read(key,current)).doc,doc),'Återläsningen avviker.');
  }
 }catch{
  throw Error('Sparandet kunde inte verifieras. Läs in kalendern igen och granska resultatet innan du försöker på nytt.');
 }
 return [...changed.keys()];
}

// All records are invented and live in memory. Never import private data.
import { localDate, calendarWeek, dateRange, parseWeek, dayMs } from '../core/dates.js';
import fixture from './fixture.mjs';
const sha = 'a'.repeat(40);
const repo = 'https://api.github.com/repos/novia-linda/data';
const notFound = () => Object.assign(Error('Fiktiv fil saknas.'), {code:404});
const encode = doc => ({
  type:'file', sha, encoding:'base64',
  content:btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(doc))))
});
const decode = content => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(content), c=>c.charCodeAt(0))));

export function previewData(now = localDate()) {
  const anchor = Date.parse(now+'T00:00:00Z'), weeks = new Map();
  const todayWeek = calendarWeek(anchor);
  for (let offset=-1; offset<=1; offset++) {
    const week = calendarWeek(anchor+offset*7*dayMs);
    const dates = dateRange(parseWeek(week));
    weeks.set(week,{
      schemaVersion:1, week, monday:dates[0], timezone:'Europe/Helsinki',
      blocks: [
        {id:week+'-lektion', title:'Demo · Power BI-lektion', date:dates[0],
          start:'09:00', end:'11:00', category:'booked', recordType:'Lektion', courseCode:'BIS'},
        {id:week+'-tent', title:'Demo · Power BI-tent', date:dates[2],
          start:'13:00', end:'15:00', category:'booked', recordType:'Examination', courseCode:'BIS'},
        {id:week+'-plan', title:'Demo · Planera material', date:dates[3],
          start:'10:00', end:'11:00', category:'planned', courseCode:'BIS'}
      ]
    });
  }
  const {register} = fixture();
  const todo = {version:1,tasks:[
    {id:'demo-a',date:now,title:'Testa att markera ett stopp som klart',done:false},
    {id:'demo-b',date:now,title:'Flytta en demouppgift',done:false},
    {id:'demo-c',date:new Date(anchor-dayMs).toISOString().slice(0,10),title:'Gårdagens uppgift i Fånga upp',done:false}
  ],plannedTasks:[
    {id:'demo-undated',scope:'undated',date:null,title:'Testa en uppgift utan datum',done:false}
  ]};
  const files = new Map([
    ['guldstigen/uppgifter.json',todo],
    ['veckoplanering/inbox/material.json',register],
    ...Array.from(weeks,([key,doc])=>['veckoplanering/veckor/'+key+'.json',doc])
  ]);
  let staged = [];
  function request(url, method='GET', body) {
    if(url!==repo && !url.startsWith(repo+'/'))throw Error('Utanför testlagret');
    const path=new URL(url).pathname.slice('/repos/novia-linda/data'.length);
    if(method==='GET'){
      if(path==='')return {full_name:'novia-linda/data',private:true,default_branch:'main'};
      if(path==='/commits/main')return {sha};
      if(path==='/git/ref/heads/main')return {object:{sha}};
      if(path==='/git/commits/'+sha)return {tree:{sha}};
      if(path==='/contents/veckoplanering/veckor')return [...files.keys()].filter(p=>p.startsWith('veckoplanering/veckor/')).map(p=>({type:'file',name:p.split('/').at(-1)}));
      if(path.startsWith('/contents/')){
        const file=files.get(path.slice('/contents/'.length));
        if(!file)throw notFound();
        return encode(file);
      }
    }
    if(method==='PUT' && path.startsWith('/contents/')){
      const key=path.slice('/contents/'.length);
      files.set(key,decode(body.content));
      return {content:{sha}};
    }
    if(method==='POST' && path==='/git/trees'){
      staged=body.tree.map(e=>[e.path,JSON.parse(e.content)]);
      return {sha};
    }
    if(method==='POST' && path==='/git/commits')return {sha};
    if(method==='PATCH' && path==='/git/refs/heads/main'){
      for(const [key,doc] of staged)files.set(key,doc);
      staged=[];
      return {object:{sha}};
    }
    throw Error('Testlagret stöder inte '+method+' '+path);
  }
  return {todayWeek,request};
}

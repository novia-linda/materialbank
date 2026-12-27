/* AI-LAB Delivery Format 1.0 / Bildbibliotek -04. Pure export functions. */
'use strict';
(function(root){
 const VERSION='1.0', SCHEMA='github-bildbibliotek-04';
 const opt=(key,value)=>value!=null&&String(value).trim()!==''?{[key]:String(value).trim()}:{};
 const raw=(repo,ref,path)=>'https://raw.githubusercontent.com/'+repo+'/'+ref+'/'+path.split('/').map(encodeURIComponent).join('/');
 const copy=value=>JSON.parse(JSON.stringify(value));
 const positive=n=>Number.isSafeInteger(n)&&n>0;
 function build({repository,branch,batch,project,course,run,createdAt,privacyConfirmed,files}){
  if(privacyConfirmed!==true)throw Error('Bekräfta offentlig publicering först.');
  const delivery={delivery_standard:'AI-LAB',schema_version:VERSION,source:'LINDA-BILDBIBLIOTEK',app_version:'0.13',content_type:'image_delivery',delivery_id:['LINDA-BILDBIBLIOTEK',repository,branch,batch].join(':'),created_at:createdAt,visibility:'public',preferred_skill:'github-bildbibliotek'};
  const image_library={manifest_schema:SCHEMA,repository,branch,project,batch,...opt('course',course),...opt('run',run),privacy_confirmed:true,privacy_confirmation_method:'user_checkbox',manifest_url:raw(repository,branch,batch+'/manifest.json')};
  const groups=new Map();
  const images=files.map(f=>{
   const s=f.it.series;
   let series;
   if(s){
    if(!s.id||!positive(s.step))throw Error('Ogiltigt serie-ID eller stegnummer.');
    const group={id:s.id,name:s.name||s.baseName||s.id,...(positive(s.expected_steps)?{expected_steps:s.expected_steps}:{})};
    if(groups.has(s.id)&&JSON.stringify(groups.get(s.id))!==JSON.stringify(group))throw Error('Motstridiga metadata i bildserie '+s.id);
    groups.set(s.id,group);
    series={id:s.id,step:s.step,...opt('label',s.label)};
   }
   return {name:f.it.name,path:f.path,width:f.width,height:f.height,...opt('description',f.it.alt),raw_url:raw(repository,branch,f.path),...(series?{series}:{})};
  });
  return {delivery,image_library,series:[...groups.values()],images};
 }
 function withPublication(base,sha){
  if(!/^[a-f0-9]{40}$/i.test(sha))throw Error('GitHub returnerade ingen giltig commit-SHA.');
  const result=copy(base);
  result.publication={commit_sha:sha};
  for(const image of result.images)image.pinned_raw_url=raw(result.image_library.repository,sha,image.path);
  return result;
 }
 const safeLine=s=>String(s??'').replace(/[\r\n\t]+/g,' ');
 const htmlEscape=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
 const mdEscape=s=>safeLine(s).replace(/[\\\[\]<>]/g,'\\$&');
 const alt=i=>i.description||i.name||i.series?.label||i.path.split('/').pop();
 const href=(i,pinned=true)=>pinned&&i.pinned_raw_url?i.pinned_raw_url:i.raw_url;
 const html=(i,pinned=true)=>'<img src="'+htmlEscape(href(i,pinned))+'" alt="'+htmlEscape(alt(i))+'" style="max-width:100%;height:auto;">';
 const md=(i,pinned=true)=>'!['+mdEscape(alt(i))+'](<'+href(i,pinned)+'>)';
 function ordered(m){
  const result=[];
  for(const s of m.series)result.push(...m.images.filter(i=>i.series?.id===s.id).sort((a,b)=>a.series.step-b.series.step));
  return result.concat(m.images.filter(i=>!i.series));
 }
 function log(m){
  const fence=String.fromCharCode(96).repeat(3), tick=String.fromCharCode(96);
  const lines=['# Senaste bilduppladdningen','',fence+'yaml'];
  for(const [section,fields] of Object.entries({delivery:m.delivery,image_library:m.image_library,...(m.publication?{publication:m.publication}:{})})){
   lines.push(section+':');
   for(const [k,v] of Object.entries(fields))lines.push('  '+k+': '+JSON.stringify(v));
  }
  lines.push(fence,'','Skapad: '+m.delivery.created_at,'Repo: '+m.image_library.repository,'Projekt: '+safeLine(m.image_library.project),'Batch: '+m.image_library.batch,'','## Bilder');
  function add(i){
   lines.push('','### '+safeLine(i.name||i.path.split('/').pop()),'- Fil: '+tick+i.path+tick,'- Storlek: '+i.width+' x '+i.height+' px','- Beskrivning: '+safeLine(i.description||''),'- Bildlänk: '+i.raw_url);
   if(i.pinned_raw_url)lines.push('- Versionslåst RAW: '+i.pinned_raw_url);
   if(i.series)lines.push('- Bildserie-ID: '+safeLine(i.series.id),'- Bildserie: steg '+i.series.step+(i.series.label?' – '+safeLine(i.series.label):''));
   lines.push('- Markdown: '+md(i),'- HTML: '+html(i));
  }
  for(const s of m.series){
   lines.push('','#### Bildserie: '+safeLine(s.name),'- Serie-ID: '+safeLine(s.id));
   if(s.expected_steps!==undefined)lines.push('- Förväntade steg: '+s.expected_steps);
   m.images.filter(i=>i.series?.id===s.id).sort((a,b)=>a.series.step-b.series.step).forEach(add);
  }
  const stand=m.images.filter(i=>!i.series);
  if(stand.length){lines.push('','#### Fristående bilder');stand.forEach(add);}
  return lines.join('\n')+'\n';
 }
 function exportText(m,format,pinned=true){
  if(!m)throw Error('Ingen bekräftad bildleverans.');
  if(format==='ai')return log(m);
  if(format==='json')return JSON.stringify(m,null,2)+'\n';
  const images=ordered(m);
  if(format==='raw')return images.map(i=>href(i,pinned)).join('\n')+'\n';
  if(format==='html')return images.map(i=>html(i,pinned)).join('\n')+'\n';
  if(format==='markdown')return images.map(i=>md(i,pinned)).join('\n')+'\n';
  throw Error('Okänt exportformat.');
 }
 // Reference reader for verification/legacy interoperability, never infers missing metadata.
 function readManifest(m){
  if(m?.schema==='github-bildbibliotek-03'){
   const groups=new Map();
   const images=m.images.map(i=>{
    if(i.series?.id&&!groups.has(i.series.id))groups.set(i.series.id,{id:i.series.id});
    return {...i,raw_url:i.url};
   });
   return {legacy:true,series:[...groups.values()],images};
  }
  if(m?.delivery?.schema_version!==VERSION||m?.image_library?.manifest_schema!==SCHEMA)throw Error('Okänt leverans- eller manifestformat.');
  return copy(m);
 }
 function inspectSeries(m){
  return m.series.map(s=>{
   const steps=m.images.filter(i=>i.series?.id===s.id).map(i=>i.series.step).sort((a,b)=>a-b);
   const observed=new Set(steps), duplicates=[...observed].filter(n=>steps.filter(x=>x===n).length>1);
   const end=s.expected_steps??(steps.at(-1)||0);
   const start=s.expected_steps!==undefined?1:(steps[0]||1);
   const missing=[];for(let n=start;n<=end;n++)if(!observed.has(n))missing.push(n);
   return {id:s.id,steps,missing,duplicates,expected_steps:s.expected_steps,endingKnown:s.expected_steps!==undefined};
  });
 }
 const api={build,withPublication,log,exportText,readManifest,inspectSeries};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else root.BildDelivery=api;
})(typeof globalThis!=='undefined'?globalThis:this);

const paths={W:'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M14 15.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0',H:'M3 5h18v14H3zM3 10h18M3 15h18M10 5v14',R:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 6-7',T:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 2v4m0 12v4M2 12h4m12 0h4M11 12h2','<':'M15 5l-7 7 7 7','>':'M9 5l7 7-7 7',A:'M12 4v16M4 12h16',L:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',B:'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M12 13v5m-2.5-2.5h5',C:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',K:'M3 3h10l9 9-10 10-9-9zM8 7a1 1 0 1 0 .1 0',S:'M7 4v16l-4-4m4 4 4-4M17 20V4l-4 4m4-4 4 4',E:'M4 13v7h16v-7M12 15V3L7 8m5-5 5 5',Z:'M4 4v6h6M4 10a8.5 8.5 0 1 1 2 9',F:'M3 5h18l-7 8v6l-4 2v-8z',O:'M4 12h.3M12 12h.3M20 12h.3',star:'M12 2l3 6.5 7 1-5 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5-5 7-1z'};
paths.Y=paths.W;paths.J=paths.R;
function icon(k){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(k==='O'?3.5:1.8)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'}
paths.search='M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6';
paths.map='M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17';
paths.list='M2 5l2 2 3-4m3 2h11M2 12l2 2 3-4m3 2h11M2 19l2 2 3-4m3 2h11';
export {icon};
export function control(key,label,fn){
 const b=document.createElement('button');
 b.type='button'; b.title=label;b.setAttribute('aria-label',label);
 if(key)b.innerHTML=icon(key);
 b.onclick=fn;
 return b;
}

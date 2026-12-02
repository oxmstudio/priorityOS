'use client';
import {useRef,useState,useEffect} from 'react';

const qLabels={q1:'Do It Now',q2:'Investment',q3:'Delegate It',q4:'Delete It'};
function iso(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function time(v){try{return new Date(v).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}catch{return''}}
function fdate(v){try{return new Date(v).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}catch{return v||'Not scheduled'}}
function eventOnDay(event,day){if(!event?.start)return false;const s=new Date(event.start),d=new Date(`${day}T00:00:00`);if(iso(s)===day)return true;if(!event.recRule)return false;if(d<new Date(s.getFullYear(),s.getMonth(),s.getDate()))return false;if(event.recRule.includes('FREQ=DAILY'))return true;if(event.recRule.includes('FREQ=MONTHLY'))return d.getDate()===s.getDate();if(event.recRule.includes('FREQ=WEEKLY')){const by=event.recRule.match(/BYDAY=([^;]+)/)?.[1],map=['SU','MO','TU','WE','TH','FR','SA'];return by?by.split(',').includes(map[d.getDay()]):d.getDay()===s.getDay()}return false}
function isRecurring(t){return !!(t?.recRule||t?.type==='op')}

export default function WorkboardDashboard({s,statistics,events,next,loading,setView,habitScore,habitCount,mode,addQuickAction,toggleTaskDone,dailyNotes,saveDailyNotes,saveCanvas,onCreateHabit}){
 const wrap=useRef(null),drag=useRef(null);
 const[width,setWidth]=useState(45),[selectedDay,setSelectedDay]=useState(iso(new Date())),[quickAction,setQuickAction]=useState(''),[quickQuadrant,setQuickQuadrant]=useState('q1'),[quickType,setQuickType]=useState('task'),[quickDate,setQuickDate]=useState(iso(new Date())),[quickStart,setQuickStart]=useState('09:00'),[quickEnd,setQuickEnd]=useState('10:00'),[quickRec,setQuickRec]=useState('daily'),[quickDays,setQuickDays]=useState(['MO','TU','WE','TH','FR']),[quickSaving,setQuickSaving]=useState(false);
 useEffect(()=>{function move(e){if(!drag.current||!wrap.current)return;const rect=wrap.current.getBoundingClientRect();setWidth(Math.max(28,Math.min(72,((e.clientX-rect.left)/rect.width)*100)))}function up(){drag.current=null;document.body.classList.remove('resizing')}window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);return()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up)}},[]);
 function start(){drag.current=true;document.body.classList.add('resizing')}
 async function submitQuickAction(e){e.preventDefault();if(!quickAction.trim()||quickSaving)return;setQuickSaving(true);try{const recRule=quickType==='operational'?`RRULE:FREQ=${quickRec==='weekdays'?'WEEKLY':quickRec.toUpperCase()}${quickRec==='weekly'&&quickDays.length?`;BYDAY=${quickDays.join(',')}`:quickRec==='weekdays'?';BYDAY=MO,TU,WE,TH,FR':''}`:null;await addQuickAction(quickAction,quickQuadrant,{type:quickType,date:quickDate,start:quickStart,end:quickEnd,recRule});setQuickAction('')}catch(error){alert(error.message||'Could not add action.')}finally{setQuickSaving(false)}}
 const dayEvents=(events||[]).filter(e=>eventOnDay(e,selectedDay)).sort((a,b)=>new Date(a.start)-new Date(b.start));
 const charts=Array.isArray(statistics?.charts)?statistics.charts:[];
 const pinned=charts.find(c=>c.id===statistics?.pinnedChartId);
 const showcase=pinned||charts.at(-1)||{name:'Your Statistic',metric:'Create a statistic',cadence:'weekly',values:[],dates:[]};
 return <div className="workboard-wrap"><MoodBoard canvas={s?.canvas} saveCanvas={saveCanvas}/><PinnedStatistic chart={showcase} pinned={!!pinned} setView={setView}/><section ref={wrap} className="workboard" style={{gridTemplateColumns:`minmax(230px,${width}fr) 9px minmax(320px,${100-width}fr)`}}><TaskPane s={s} habitScore={habitScore} habitCount={habitCount} setView={setView} mode={mode} quickAction={quickAction} setQuickAction={setQuickAction} quickQuadrant={quickQuadrant} setQuickQuadrant={setQuickQuadrant} submitQuickAction={submitQuickAction} quickSaving={quickSaving} toggleTaskDone={toggleTaskDone} quickType={quickType} setQuickType={setQuickType} quickDate={quickDate} setQuickDate={setQuickDate} quickStart={quickStart} setQuickStart={setQuickStart} quickEnd={quickEnd} setQuickEnd={setQuickEnd} quickRec={quickRec} setQuickRec={setQuickRec} quickDays={quickDays} setQuickDays={setQuickDays}/><div className="pane-resizer" onPointerDown={start}/><DayPane events={dayEvents} selected={selectedDay} setSelected={setSelectedDay} next={next} loading={loading} setView={setView} dailyNotes={dailyNotes} saveDailyNotes={saveDailyNotes}/></section></div>
}

const TILE_PRESETS=[{x:2,y:4,w:28},{x:32,y:4,w:34},{x:68,y:4,w:30},{x:32,y:36,w:18},{x:52,y:36,w:22},{x:76,y:54,w:22},{x:2,y:50,w:28}];
const CANVAS_SIZE_KEY='priorityos.moodboard.zoom.v1';
const MIN_ZOOM=0.5,MAX_ZOOM=4,ZOOM_STEP=0.25;
function validAspect(value){const n=Number(value);return Number.isFinite(n)&&n>0?n:null}
function MoodBoard({canvas,saveCanvas}){
 const inputRef=useRef(null),boardRef=useRef(null),dragRef=useRef(null),resizeRef=useRef(null),repairingRef=useRef(false),menuRef=useRef(null),longPressRef=useRef(null);
 const[items,setItems]=useState(Array.isArray(canvas?.items)?canvas.items:[]),[uploading,setUploading]=useState(false),[saving,setSaving]=useState(false),[menu,setMenu]=useState(null),[zoom,setZoom]=useState(1),[selectedId,setSelectedId]=useState(null);
 useEffect(()=>{const next=Array.isArray(canvas?.items)?canvas.items:[];setItems(next);setSelectedId(current=>next.some(item=>item.id===current)?current:null)},[canvas?.items]);
 useEffect(()=>{
  try{
   const saved=Number(window.localStorage.getItem(CANVAS_SIZE_KEY));
   if(saved>=MIN_ZOOM&&saved<=MAX_ZOOM)setZoom(Math.round(saved/ZOOM_STEP)*ZOOM_STEP);
  }catch{}
 },[]);
 function changeZoom(delta){
  const next=Math.max(MIN_ZOOM,Math.min(MAX_ZOOM,zoom+delta));
  setZoom(next);
  try{window.localStorage.setItem(CANVAS_SIZE_KEY,String(next))}catch{}
 }
 useEffect(()=>{if(!menu)return;const close=e=>{if(menuRef.current?.contains(e.target))return;setMenu(null)};const key=e=>{if(e.key==='Escape')setMenu(null)};const onScroll=()=>setMenu(null);window.addEventListener('pointerdown',close);window.addEventListener('keydown',key);window.addEventListener('scroll',onScroll,{passive:true});return()=>{window.removeEventListener('pointerdown',close);window.removeEventListener('keydown',key);window.removeEventListener('scroll',onScroll)}},[menu]);
 useEffect(()=>{
   const source=Array.isArray(canvas?.items)?canvas.items:[];
   if(!source.length||repairingRef.current)return;
   const missing=source.filter(item=>!validAspect(item.aspectRatio));
   if(!missing.length)return;
   let cancelled=false;
   Promise.all(source.map(item=>new Promise(resolve=>{
     const aspect=validAspect(item.aspectRatio);
     if(aspect){resolve(item);return}
     const img=new Image();
     img.onload=()=>resolve({...item,aspectRatio:img.naturalWidth&&img.naturalHeight?img.naturalWidth/img.naturalHeight:null});
     img.onerror=()=>resolve(item);
     img.src=item.url;
   }))).then(repaired=>{
     if(cancelled||repaired.every((item,i)=>item.aspectRatio===source[i].aspectRatio))return;
     repairingRef.current=true;setItems(repaired);
     if(saveCanvas){setSaving(true);Promise.resolve(saveCanvas({items:repaired})).catch(error=>alert(error.message||'Could not repair mood board image sizes.')).finally(()=>{repairingRef.current=false;setSaving(false)})}else repairingRef.current=false;
   });
   return()=>{cancelled=true}
 },[canvas?.items,saveCanvas]);
 function persist(next){setItems(next);if(!saveCanvas)return;setSaving(true);Promise.resolve(saveCanvas({items:next})).catch(error=>alert(error.message||'Could not save mood board.')).finally(()=>setSaving(false))}
 function getAspect(item){return validAspect(item.aspectRatio)}
 function getBoardRect(){
  const board=boardRef.current;if(!board?.clientHeight)return null;
  const bounds=board.getBoundingClientRect();
  // Keep saved y coordinates in units of the original (100%) canvas, even below its old edge.
  const height=board.clientHeight/zoom;
  return {left:bounds.left+board.clientLeft,top:bounds.top+board.clientTop-board.scrollTop,width:board.clientWidth,height,maxY:board.scrollHeight/height*100};
 }
 function getAspectHeight(item,rect=getBoardRect()){const aspect=getAspect(item);if(!aspect)return item.h||item.w;const board=rect||{width:1,height:1};return item.w*(board.width/board.height)/aspect}
 async function upload(e){const files=Array.from(e.target.files||[]);if(!files.length)return;setUploading(true);try{const form=new FormData();files.slice(0,12).forEach(file=>form.append('files',file));const response=await fetch('/api/moodboard/upload',{method:'POST',body:form});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'Mood board upload failed.');const loaded=await Promise.all(data.images.map(image=>new Promise(resolve=>{const img=new Image();img.onload=()=>resolve({...image,aspectRatio:img.naturalWidth&&img.naturalHeight?img.naturalWidth/img.naturalHeight:null});img.onerror=()=>resolve(image);img.src=image.url})));const baseZ=items.reduce((max,item)=>Math.max(max,Number(item?.z)||0),0);const next=[...items,...loaded.map((image,i)=>{const p=TILE_PRESETS[(items.length+i)%TILE_PRESETS.length];const aspect=validAspect(image.aspectRatio);return {...image,x:p.x,y:p.y,w:p.w,aspectRatio:aspect,z:baseZ+i+1}})];persist(next)}catch(error){alert(error.message||'Mood board upload failed.')}finally{setUploading(false);e.target.value=''}}
  function openOrderMenu(item,x,y){setMenu({id:item.id,name:item.name||'Image',x:Math.max(8,Math.min(x,window.innerWidth-190)),y:Math.max(8,Math.min(y,window.innerHeight-200))})}
 function beginTouchPress(e,item){
  if(e.button!==0)return;
  const startX=e.clientX,startY=e.clientY;
  let moved=false,opened=false;
  if(longPressRef.current){clearTimeout(longPressRef.current);longPressRef.current=null}
  const cleanup=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',finish);window.removeEventListener('pointercancel',cancel);window.removeEventListener('scroll',onScroll)};
  const cancel=()=>{if(longPressRef.current){clearTimeout(longPressRef.current);longPressRef.current=null}cleanup()};
  const onScroll=()=>{moved=true;cancel()};
  const move=ev=>{if(Math.hypot(ev.clientX-startX,ev.clientY-startY)>8){moved=true;cancel()}};
  const finish=()=>{if(longPressRef.current){clearTimeout(longPressRef.current);longPressRef.current=null}cleanup();if(!moved&&!opened)setSelectedId(current=>current===item.id?null:item.id)};
  longPressRef.current=setTimeout(()=>{opened=true;longPressRef.current=null;cleanup();openOrderMenu(item,startX,startY)},550);
  window.addEventListener('pointermove',move);window.addEventListener('pointerup',finish);window.addEventListener('pointercancel',cancel);window.addEventListener('scroll',onScroll,{passive:true});
}
 function beginDrag(e,item){
  if(e.button!==0)return;
  e.preventDefault();
  setSelectedId(item.id);
  if(longPressRef.current){clearTimeout(longPressRef.current);longPressRef.current=null}
  const rect=getBoardRect();if(!rect)return;
  const aspect=getAspect(item),tile=e.currentTarget,measured=tile?.getBoundingClientRect();
  const aspectHeight=aspect?getAspectHeight(item,rect):(measured?measured.height/rect.height*100:item.h||item.w);
  const d={id:item.id,dx:e.clientX-(rect.left+(item.x/100)*rect.width),dy:e.clientY-(rect.top+(item.y/100)*rect.height),rect,aspectHeight};
  const startX=e.clientX,startY=e.clientY;let moved=false;
  const move=ev=>{if(!moved&&Math.hypot(ev.clientX-startX,ev.clientY-startY)<6)return;moved=true;const x=Math.max(0,Math.min(100-item.w,((ev.clientX-d.dx-d.rect.left)/d.rect.width)*100));const y=Math.max(0,Math.min(d.rect.maxY-d.aspectHeight,((ev.clientY-d.dy-d.rect.top)/d.rect.height)*100));setItems(current=>current.map(t=>t.id===d.id?{...t,x,y}:t))};
  const end=()=>{dragRef.current=null;cleanup();if(!moved||!saveCanvas)return;setItems(current=>{setSaving(true);Promise.resolve(saveCanvas({items:current})).catch(error=>alert(error.message||'Could not save mood board.')).finally(()=>setSaving(false));return current})};
  function cleanup(){window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end)}
  dragRef.current=d;window.addEventListener('pointermove',move);window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end)
 }
 function beginResize(e,item,corner){if(e.button!==0)return;e.preventDefault();e.stopPropagation();setSelectedId(item.id);const rect=getBoardRect();if(!rect)return;const tile=e.currentTarget.parentElement;const img=tile?.querySelector('img');const aspect=getAspect(item)||(img?.naturalWidth&&img?.naturalHeight?img.naturalWidth/img.naturalHeight:null);if(!aspect)return;const widthToHeightPercent=rect.width/rect.height;const startH=item.w*widthToHeightPercent/aspect;resizeRef.current={id:item.id,corner,startX:e.clientX,startY:e.clientY,startXPos:item.x,startYPos:item.y,startW:item.w,startH,aspect,rect};const move=ev=>{const r=resizeRef.current;if(!r)return;const dx=(ev.clientX-r.startX)/r.rect.width*100;let w=r.startW;if(r.corner.includes('r'))w=r.startW+dx;else if(r.corner.includes('l'))w=r.startW-dx;const minW=8;w=Math.max(minW,w);let x=r.startXPos;if(r.corner.includes('l'))x=r.startXPos+r.startW-w;let h=w*r.rect.width/r.rect.height/r.aspect;if(r.corner.includes('t')){var y=r.startYPos+r.startH-h}else{var y=r.startYPos}const maxRight=100-x;if(w>maxRight){w=maxRight;h=w*r.rect.width/r.rect.height/r.aspect;if(r.corner.includes('l'))x=r.startXPos+r.startW-w}if(h>r.rect.maxY-y){h=r.rect.maxY-y;w=h*r.rect.height/r.rect.width*r.aspect;if(w<minW){w=minW;h=w*r.rect.width/r.rect.height/r.aspect}if(r.corner.includes('l'))x=r.startXPos+r.startW-w;if(r.corner.includes('t'))y=r.startYPos+r.startH-h}setItems(current=>current.map(tile=>tile.id===r.id?{...tile,x:Math.max(0,Math.min(100-w,x)),y:Math.max(0,Math.min(r.rect.maxY-h,y)),w,aspectRatio:r.aspect}:tile))};const end=()=>{const r=resizeRef.current;resizeRef.current=null;window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);if(!r||!saveCanvas)return;setItems(current=>{setSaving(true);Promise.resolve(saveCanvas({items:current})).catch(error=>alert(error.message||'Could not save mood board.')).finally(()=>setSaving(false));return current})};window.addEventListener('pointermove',move);window.addEventListener('pointerup',end)}
 function remove(item){if(!window.confirm('Remove this image from the mood board?'))return;if(selectedId===item.id)setSelectedId(null);persist(items.filter(tile=>tile.id!==item.id));fetch(`/api/moodboard/upload?id=${encodeURIComponent(item.id)}`,{method:'DELETE'}).catch(()=>{})}
 function moveLayer(id,action){
  const order=new Map(items.map((t,i)=>[t.id,i]));
  const ordered=[...items].sort((a,b)=>(Number(a.z)||0)-(Number(b.z)||0)||(order.get(a.id)??0)-(order.get(b.id)??0));
  const from=ordered.findIndex(t=>t.id===id);if(from<0)return;
  const to=action==='front'?ordered.length-1:action==='back'?0:action==='forward'?Math.min(ordered.length-1,from+1):Math.max(0,from-1);
  if(to!==from){const[moved]=ordered.splice(from,1);ordered.splice(to,0,moved);const zById=new Map(ordered.map((t,i)=>[t.id,i+1]));persist(items.map(t=>({...t,z:zById.get(t.id)||1})))}
  setMenu(null)
 }
 return <section className="moodboard-card">
  <div className="moodboard-head">
   <div><span className="pane-kicker">Visual Direction</span><h2>Mood Board</h2><p>Tap an image for controls; tap again to hide them. Drag ⠿ to arrange. Long-press for layer order.</p></div>
   <div className="moodboard-actions">
    <span className="moodboard-status">{saving?'Saving…':items.length?`${items.length} image${items.length===1?'':'s'}`:'Empty'}</span>
    <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple hidden onChange={upload}/>
    <button className="pane-action" onClick={()=>inputRef.current?.click()} disabled={uploading}>{uploading?'Uploading…':'Upload images'}</button>
    <div className="moodboard-zoom-controls" role="group" aria-label="Canvas height">
     <button type="button" className="pane-action moodboard-zoom" onClick={()=>changeZoom(-ZOOM_STEP)} disabled={zoom<=MIN_ZOOM} aria-label="Decrease canvas height">−</button>
     <output className="moodboard-zoom-label" aria-live="polite">{Math.round(zoom*100)}%</output>
     <button type="button" className="pane-action moodboard-zoom" onClick={()=>changeZoom(ZOOM_STEP)} disabled={zoom>=MAX_ZOOM} aria-label="Increase canvas height">+</button>
    </div>
   </div>
  </div>
  <div className="moodboard-canvas" ref={boardRef} style={{'--mood-zoom':zoom}} onPointerDown={e=>{if(e.target===e.currentTarget)setSelectedId(null)}}>
   {items.length?items.map((item,i)=>{
    const aspect=getAspect(item);
    const shape=aspect?{aspectRatio:aspect}:{height:`${(item.h||item.w)/zoom}%`};
    return <div key={item.id} className={`moodboard-tile${selectedId===item.id?' selected':''}`} style={{left:`${item.x}%`,top:`${item.y/zoom}%`,width:`${item.w}%`,...shape,zIndex:item.z||i+1}} onPointerDown={e=>{if(e.pointerType==='mouse')beginDrag(e,item);else beginTouchPress(e,item)}} onContextMenu={e=>{e.preventDefault();if(longPressRef.current){clearTimeout(longPressRef.current);longPressRef.current=null}openOrderMenu(item,e.clientX,e.clientY)}}>
     <img src={item.url} alt={item.name||'Mood board image'} draggable="false"/>
     <button className="moodboard-move" onPointerDown={e=>{e.stopPropagation();beginDrag(e,item)}} aria-label="Move image" title="Drag to move">⠿</button>
     <button className="moodboard-remove" onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();remove(item)}} aria-label="Remove image">×</button>
     {['tl','tr','bl','br'].map(c=><button key={c} className={`moodboard-resize ${c}`} onPointerDown={e=>beginResize(e,item,c)} aria-label={`Resize image ${c}`}/>)}
    </div>
   }):<button className="moodboard-empty" onClick={()=>inputRef.current?.click()}><strong>Build your visual direction</strong><span>Upload photos, references, screenshots, or inspiration and arrange them freely.</span><em>Upload images</em></button>}
  </div>
  {menu?<div ref={menuRef} className="moodboard-order-menu" style={{left:menu.x,top:menu.y}}><strong>Image order</strong><span>{menu.name}</span><button onClick={()=>moveLayer(menu.id,'front')}>Bring to front</button><button onClick={()=>moveLayer(menu.id,'forward')}>Move forward</button><button onClick={()=>moveLayer(menu.id,'backward')}>Move backward</button><button onClick={()=>moveLayer(menu.id,'back')}>Send to back</button></div>:null}
 </section>
}
function PinnedStatistic({chart,pinned,setView}){const values=Array.isArray(chart?.values)?chart.values.map(Number).filter(Number.isFinite):[];const axisMin=Number.isFinite(Number(chart?.axisMin))?Number(chart.axisMin):0,axisMax=Number.isFinite(Number(chart?.axisMax))?Math.max(Number(chart.axisMax),axisMin+1):20000,yIncrement=Number.isFinite(Number(chart?.yIncrement))&&Number(chart.yIncrement)>0?Number(chart.yIncrement):2000,lineWidth=Number.isFinite(Number(chart?.lineWidth))&&Number(chart.lineWidth)>0?Number(chart.lineWidth):6,valueType=chart?.valueType||'currency',customUnit=chart?.customUnit||'',seriesMode=chart?.seriesMode||'individual',cadence=chart?.cadence||'weekly',metric=chart?.metric||chart?.name||'Statistic',dates=Array.isArray(chart?.dates)&&chart.dates.length?chart.dates:values.map((_,i)=>new Date(Date.now()-((values.length-1-i)*86400000)).toISOString().slice(0,10));const money=v=>{const n=Number.isFinite(v)?v:0;if(valueType==='currency')return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);if(valueType==='time')return `${new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(n)} hrs`;if(valueType==='custom'&&customUnit.trim())return `${new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(n)} ${customUnit.trim()}`;return new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(n)};const tick=d=>{const x=new Date(`${d}T00:00:00`);if(Number.isNaN(x.getTime()))return d;return cadence==='yearly'?new Intl.DateTimeFormat('en-US',{month:'short',year:'2-digit'}).format(x):new Intl.DateTimeFormat('en-US',{month:'numeric',day:'numeric'}).format(x)};const w=1200,h=620,m={top:36,right:28,bottom:96,left:96},iw=w-m.left-m.right,ih=h-m.top-m.bottom,pts=values.map((value,i)=>({x:m.left+(values.length===1?iw/2:(i/(values.length-1))*iw),y:Math.max(m.top,Math.min(m.top+ih,m.top+ih-((value-axisMin)/((axisMax-axisMin)||1))*ih)),value,date:dates[i]})),ticks=[];for(let t=axisMin;t<=axisMax+.001;t+=yIncrement)ticks.push(t);if(ticks.at(-1)!==axisMax)ticks.push(axisMax);const every=dates.length>20?2:1;return <section className="pinned-stat-card"><div className="pinned-stat-head"><div><span className="pane-kicker">Pinned Statistic</span><h2>{chart.name}</h2><p>{chart.metric} · {chart.cadence}</p></div><div className="pinned-stat-actions"><span className="pinned-stat-badge">{pinned?'Pinned':'Latest chart'}</span><button className="pane-action" onClick={()=>setView('statistics')}>Open Statistics</button></div></div><div className="pinned-stat-chart"><svg viewBox={`0 0 ${w} ${h}`} className="pinned-stat-svg"><rect x="0" y="0" width={w} height={h} rx="16" fill="#f8fafc"/>{ticks.map(t=>{const y=m.top+ih-((t-axisMin)/((axisMax-axisMin)||1))*ih;return <g key={t}><line x1={m.left} y1={y} x2={m.left+iw} y2={y} stroke="#cbd5e1"/><text x={m.left-12} y={y+4} textAnchor="end" fontSize="12" fill="#475569">{money(t)}</text></g>})}{pts.map((p,i)=>i>0?<line key={i} x1={pts[i-1].x} y1={pts[i-1].y} x2={p.x} y2={p.y} stroke={p.value<pts[i-1].value?'#dc2626':'#111827'} strokeWidth={lineWidth} strokeLinecap="round"/>:null)}<rect x={m.left} y={m.top} width={iw} height={ih} fill="transparent" stroke="#334155" strokeWidth="2"/><text x={w/2} y="26" textAnchor="middle" fontSize="20" fontWeight="800" fill="#0f172a">{metric} Trend{seriesMode==='cumulative'?' (Cumulative)':''}</text><text x="24" y={m.top-10} fontSize="13" fontWeight="700" fill="#475569">{valueType==='custom'&&customUnit.trim()?customUnit.trim():valueType==='currency'?'$ Amount':valueType==='time'?'Hours':'Value'}</text><text x={w/2} y={h-18} textAnchor="middle" fontSize="13" fontWeight="700" fill="#475569">Exact Date</text>{pts.map((p,i)=>i%every===0?<text key={i} x={p.x} y={h-48} textAnchor="end" transform={`rotate(-38 ${p.x} ${h-48})`} fontSize="12" fill="#475569">{tick(p.date)}</text>:null)}</svg></div><div className="pinned-stat-footer"><strong>{values.length?values.at(-1).toLocaleString():'—'}</strong><span>{values.length?'Latest value':'Create a chart in Statistics to start tracking a metric'}</span></div></section>}
function TaskPane({s,habitScore,habitCount,setView,mode,quickAction,setQuickAction,quickQuadrant,setQuickQuadrant,submitQuickAction,quickSaving,toggleTaskDone,quickType,setQuickType,quickDate,setQuickDate,quickStart,setQuickStart,quickEnd,setQuickEnd,quickRec,setQuickRec,quickDays,setQuickDays}){const tasks=s.tasks||[],q1=tasks.filter(t=>t.quadrant==='q1'),q2=tasks.filter(t=>t.quadrant==='q2'),ops=tasks.filter(isRecurring),loose=tasks.filter(t=>!t.quadrant&&!isRecurring(t));return <article className="workspace-pane task-pane"><PaneHead kicker="Today" title="Quick Action"/><form className="quick-action-card" onSubmit={submitQuickAction}><input value={quickAction} onChange={e=>setQuickAction(e.target.value)} placeholder="What action will move today forward?"/><div className="quick-type-row"><button type="button" className={`quick-type ${quickType==='task'?'active':''}`} onClick={()=>setQuickType('task')}>One-time task</button><button type="button" className={`quick-type ${quickType==='operational'?'active':''}`} onClick={()=>setQuickType('operational')}>Operational / recurring</button></div><div className="quick-details"><label>Date<input type="date" value={quickDate} onChange={e=>setQuickDate(e.target.value)}/></label><label>Start<input type="time" value={quickStart} onChange={e=>setQuickStart(e.target.value)}/></label><label>End<input type="time" value={quickEnd} onChange={e=>setQuickEnd(e.target.value)}/></label></div>{quickType==='operational'&&<div className="quick-details"><label>Repeat<select value={quickRec} onChange={e=>setQuickRec(e.target.value)}><option value="daily">Daily</option><option value="weekdays">Weekdays</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label>{quickRec==='weekly'&&<div className="quick-days">{[['MO','M'],['TU','T'],['WE','W'],['TH','T'],['FR','F'],['SA','S'],['SU','S']].map(([d,l])=><button type="button" key={d} className={quickDays.includes(d)?'active':''} onClick={()=>setQuickDays(quickDays.includes(d)?quickDays.filter(x=>x!==d):[...quickDays,d])}>{l}</button>)}</div>}</div>}<div className="quick-matrix">{Object.entries(qLabels).map(([q,label])=><button type="button" key={q} className={`quick-matrix-btn ${q} ${quickQuadrant===q?'active':''}`} onClick={()=>setQuickQuadrant(q)}>{label}</button>)}</div><button className="btn-cal quick-action-submit" type="submit" disabled={!quickAction.trim()||quickSaving}>{quickSaving?'Saving…':quickType==='operational'?'Add recurring habit':'Add one-time task'}</button></form><PaneHead kicker="Inbox" title="Tasks & Checklist" action="Plan" href={`/dashboard/planner?mode=${mode}`}/><TaskSection title="Do It Now" color="green" items={q1} toggleTaskDone={toggleTaskDone}/><TaskSection title="Investment" color="blue" items={q2} toggleTaskDone={toggleTaskDone}/><TaskSection title="Operational Habits" color="amber" items={ops} toggleTaskDone={toggleTaskDone}/>{loose.length?<TaskSection title="Unsorted" color="red" items={loose} toggleTaskDone={toggleTaskDone}/>:null}<div className="pane-mini-card"><strong>{habitScore}% consistency</strong><span>{habitCount} recurring task{habitCount===1?'':'s'} tracked.</span><button onClick={()=>setView('habits')}>Open Habits</button></div></article>}
function TaskSection({title,color,items,toggleTaskDone}){return <div className="task-sec"><div className="task-sec-head"><span className={`dot ${color}`}/><strong>{title}</strong><em>{items.length}</em></div>{items.length?items.map(t=><label className="check-row" key={t.id}><input type="checkbox" checked={!!t.done} onChange={()=>toggleTaskDone?.(t.id)}/><span className={t.done?'task-complete':''}>{t.name||t.title||'Untitled task'}</span>{t.due?<b>{fdate(t.due)}</b>:t.start?<b>{fdate(t.start)}</b>:null}</label>):<div className="empty-mini">Nothing here yet.</div>}</div>}
function DayPane({events,selected,setSelected,next,loading,setView,dailyNotes,saveDailyNotes}){return <article className="workspace-pane day-pane"><div className="pane-head day-head"><div><span className="pane-kicker">Timeline</span><h2>Today & Next</h2></div><div className="day-controls"><input type="date" value={selected} onChange={e=>setSelected(e.target.value)}/><button onClick={()=>setSelected(iso(new Date()))}>Today</button><button onClick={()=>setView('calendar')}>Calendar</button></div></div><div className="day-timeline">{Array.from({length:15},(_,i)=>i+7).map(hour=><div className="hour-row" key={hour}><span>{new Date(2000,0,1,hour).toLocaleTimeString([],{hour:'numeric'})}</span><div>{events.filter(e=>new Date(e.start).getHours()===hour).map(e=><div className={`event-pill ${e.color||'blue'}`} key={e.id}><strong>{e.title}</strong><em>{time(e.start)}{e.end?` – ${time(e.end)}`:''}</em></div>)}</div></div>)}</div><div className="next-card"><PaneHead kicker="Upcoming" title="Next Up" action="Open Calendar" onClick={()=>setView('calendar')}/>{loading?<div className="empty-mini">Loading…</div>:next?.length?next.slice(0,5).map(e=><div className="event-pill blue" key={e.id}><strong>{e.title}</strong><em>{fdate(e.start)}</em></div>):<div className="empty-mini">Nothing scheduled next.</div>}</div><DailyNotes value={dailyNotes||''} save={saveDailyNotes}/></article>}
function DailyNotes({value,save}){const[draft,setDraft]=useState(value||''),[saving,setSaving]=useState(false);useEffect(()=>setDraft(value||''),[value]);async function submit(){setSaving(true);try{await save(draft)}catch(error){alert(error.message||'Could not save notes.')}finally{setSaving(false)}}return <div className="daily-notes-card"><div className="daily-notes-head"><div><span className="pane-kicker">Reflection</span><h3>Daily Notes</h3></div><span className={draft===value?'daily-notes-saved':'daily-notes-dirty'}>{draft===value?'Saved':'Unsaved'}</span></div><label><span>What moved today forward?</span><textarea value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Capture a decision, lesson, or note for tomorrow."/></label><button className="pane-action" onClick={submit} disabled={saving||draft===value}>{saving?'Saving…':'Save notes'}</button></div>}
function PaneHead({kicker,title,action,href,onClick}){return <div className="pane-head"><div><span className="pane-kicker">{kicker}</span><h2>{title}</h2></div>{action?(href?<a className="pane-action" href={href}>{action}</a>:<button className="pane-action" onClick={onClick}>{action}</button>):null}</div>}

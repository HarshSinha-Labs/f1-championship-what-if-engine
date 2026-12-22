'use strict';
let demoStep=-1;
const shellBase=renderShell;
renderShell=function(){
 shellBase();
 if(state.view===5){
  for(let [k,t] of [['audience','Audience'],['views','Driver views']]){
   let b=document.createElement('button');b.dataset.sub=k;b.textContent=t;b.className=state.sub===k?'active':'';$('subnav').appendChild(b)
  }
 }
 if(state.view===5&&state.sub!=='strategy'){
  const v={evidence:['Season evidence','Compare recorded 2025 and 2026 event measures and inspect rule context.','HISTORICAL'],validation:['Forecast audit','Compare the frozen Abu Dhabi race-day forecast with the final result.','VALIDATION'],audience:['Audience dashboard','Compare reported track, social and television measures across matched periods.','REPORTED'],views:['Driver views','Inspect attributed comments on the 2026 rules and racecraft.','REPORTED'],engineering:['Engineering lab','Explore a fictional car, circuit and wind tunnel with a shared setup.','SIMULATION']}[state.sub];
  $('title').textContent=v[0];$('subtitle').textContent=v[1];$('mode').textContent='● '+v[2];
 }
};
const strategyControlBase=strategyControls;
strategyControls=function(){
 let p=state.plans[state.edit],types=Object.entries(TY).map(([k,v])=>[k,v.name]);
 return '<div class="section-k">Pit wall / editor</div><h2>Strategy '+String.fromCharCode(65+state.edit)+'</h2>'+
 select('Active plan','edit',[[0,'Strategy A'],[1,'Strategy B'],[2,'Strategy C'],[3,'Plan D · Custom']])+ 
 select('Starting tyre','p_start',types,p.start)+range('First stop after lap','p_lap',1,state.laps-2,1,p.lap)+select('Next tyre','p_next',types,p.next)+
 select('Second stop','p_two',[[0,'One stop'],[1,'Two stops']],p.second?1:0)+
 (p.second?range('Second stop after lap','p_second',p.lap+1,state.laps-1,1,p.second)+select('Final tyre','p_last',types,p.last):'')+
 '<button class="action" data-action="optimize">Optimize plan</button>'+divider+
 '<div class="section-k">Track conditions</div><h2>Race settings</h2>'+
 range('Race distance','laps',20,70,1,state.laps,' laps')+range('Track temperature','temp',10,55,1,state.temp,' °C')+
 range('Initial wetness','wet',0,100,5,state.wet,'%')+range('Change on lap','rainLap',1,state.laps,1,state.rainLap)+
 range('Later wetness','lateWet',0,100,5,state.lateWet,'%')+range('Pit lane loss','pitLoss',10,45,.5,state.pitLoss,' s')+range('Pit execution delay','pitFault',0,8,.5,state.pitFault,' s / stop')+
 divider+'<button class="ghost" data-action="resetStrategy">Reset scenario</button>';
};
strategyRender=function(){
 let times=state.plans.map(strategy),tot=times.map(x=>x.at(-1)),best=tot.indexOf(Math.min(...tot)),winner=tot[best];
 let series=times.map((a,i)=>({name:'Plan '+String.fromCharCode(65+i),color:C[i],data:a.map((v,l)=>[l,v-Math.min(...times.map(t=>t[l]))])}));
 let plans=state.plans.map((p,i)=>{
  let cuts=[0,p.lap,...(p.second?[p.second]:[]),state.laps],tys=[p.start,p.next,p.last];
  return '<button class="plan-tile '+(state.edit===i?'chosen':'')+'" style="--c:'+C[i]+'" data-plan="'+i+'">'+
   '<div class="row"><strong>'+(i===3?'CUSTOM · PLAN D':'PLAN '+String.fromCharCode(65+i))+'</strong><span class="pill">'+(i===best?'FASTEST':'+'+fmt(tot[i]-winner,1)+' s')+'</span></div>'+
   '<div class="plan-time">'+Math.floor(tot[i]/60)+'<small>m</small> '+fmt(tot[i]%60,1)+'<small>s</small></div>'+
   '<div class="stints">'+cuts.slice(1).map((x,j)=>'<i title="'+TY[tys[j]].name+'" style="width:'+((x-cuts[j])/state.laps*100)+'%;background:'+TY[tys[j]].color+'"></i>').join('')+'</div>'+
   '<div class="plan-detail">'+tys.slice(0,cuts.length-1).map((t,j)=>'<span style="color:'+TY[t].color+'">'+t+'</span> L'+(cuts[j]+1)+'–'+cuts[j+1]).join(' · ')+'</div>'+
   '<div class="edit-label">'+(state.edit===i?(i===3?'● Custom plan · edit controls':'● Editing'):'Select to edit →')+'</div></button>';
 }).join('');
 let preset=(k,t)=>'<button class="preset '+(state.preset===k?'active':'')+'" data-preset="'+k+'">'+t+'</button>';
 let console='<div class="console-head"><div><div class="section-k">Race engineering / simulation</div><h2>Strategy wall</h2></div><span class="tag">'+state.laps+' LAPS</span></div>'+
 '<div class="preset-row"><span class="label">Weather</span>'+preset('dry','☀ Dry')+preset('rain','Rain arrives')+preset('drying','Drying track')+
 '<button class="ghost demo" data-action="demo">'+(demoStep<0?'▶ Guided demo':demoStep===3?'Finish demo':'Next step →')+'</button></div>'+
 (demoStep>=0?'<div class="demo-note">'+['1 / 4 · Start with a dry baseline.','2 / 4 · Rain arrives on lap 24. Compare slick and intermediate plans.','3 / 4 · Increase pit loss and compare the one- and two-stop plans.','4 / 4 · The track dries. Notice how tyre mismatch changes the result.'][demoStep]+'</div>':'')+
 '<div class="plan-grid">'+plans+'</div>'+legend(Object.values(TY).map(t=>[t.name,t.color]));
 let gap=plot(series,{xLabel:'Lap',yLabel:'Gap (s)',xMin:0,xMax:state.laps}).replace('<div class="plot"','<div class="plot" data-scrub="strategy"');
 return '<article class="card console-card">'+console+'</article>'+ 
 kpis(kpi('Fastest plan','Plan '+String.fromCharCode(65+best),'Current scenario'),kpi('Finish time',Math.floor(winner/60)+'m '+fmt(winner%60,1)+'s','Illustrative estimate',C[1]),kpi('Track wetness',state.wet+' → '+state.lateWet+'%','Change on lap '+state.rainLap,C[2]))+
 card('Race strategy simulator','Follow the selected plan through tyre stints, pit calls and changing weather',strategySimulator())+
 card('Compare plans','Compare projected finish time, stint sequence and pit loss',strategyCompare())+
 card('Gap evolution','Move over the chart to scrub the race simulation to that lap',gap)+ 
 note('Assumptions · Base lap 90 s. Compound pace, linear wear, temperature and wetness mismatch drive the estimate. Pit loss is added at each stop. Traffic, safety cars, allocation and race-specific calibration are excluded. This is a teaching simulation.');
};
animateStrategy=function(t){if(!raceAnimLast)raceAnimLast=t;let dt=Math.min(.05,(t-raceAnimLast)/1000);raceAnimLast=t;let svg=document.querySelector('.race-sim svg'),route=document.getElementById('strategy-route'),car=document.getElementById('strategy-car');if(svg&&route&&car){let p=state.plans[state.edit],len=route.getTotalLength(),lapSeconds=1.35,elapsed=raceAnimTime/lapSeconds,lap=Math.floor(elapsed)%state.laps+1,phase=elapsed%1,stopLap=[p.lap,p.second].find(x=>x&&lap===x&&phase>.90),key=stopLap?state.edit+'-'+stopLap:'';if(stopLap&&pitHandledKey!==key&&!pitPauseUntil){pitHandledKey=key;pitPauseUntil=t+750}let inPit=t<pitPauseUntil;if(strategyRunning&&!inPit)raceAnimTime+=dt;elapsed=raceAnimTime/lapSeconds;lap=Math.floor(elapsed)%state.laps+1;phase=elapsed%1;let pt=inPit?{x:657,y:296}:route.getPointAtLength(phase*len),next=route.getPointAtLength((phase*len+2)%len),angle=Math.atan2(next.y-pt.y,next.x-pt.x)*180/Math.PI;car.setAttribute('transform','translate('+pt.x+' '+pt.y+') rotate('+(inPit?angle:angle+180)+')');let marker=document.getElementById('track-progress');if(marker){marker.setAttribute('cx',pt.x);marker.setAttribute('cy',pt.y)}let pitEvent=inPit?stopLap:[p.lap,p.second].find(x=>x&&x>=lap)||0,tyre=inPit?(stopLap===p.lap?p.next:p.last):lap<=p.lap?p.start:p.second&&lap>p.second?p.last:p.next,age=inPit?0:lap<=p.lap?lap:p.second&&lap>p.second?lap-p.second:lap-p.lap,wet=lap<state.rainLap?state.wet:state.lateWet,wear=inPit?100:Math.max(42,100-Math.round(age*TY[tyre].wear*45)),sector=phase<.34?'SECTOR 1':phase<.68?'SECTOR 2':'SECTOR 3',set=(id,v)=>{let e=document.getElementById(id);if(e)e.textContent=v};set('sim-lap',String(lap).padStart(2,'0')+' / '+state.laps);set('sim-sector',inPit?'PIT STOP · '+fmt(state.pitLoss+state.pitFault,1)+' S':sector+' · '+(wet>10?'WET':'GREEN'));set('sim-tyre',TY[tyre].name);set('sim-tyre-glyph',tyre);set('sim-tyre-age',inPit?'Fresh set fitted':'Lap '+age+' · '+(age<=1?'fresh set':'set in use'));set('sim-wear',wear+'%');let bar=document.getElementById('sim-wear-bar');if(bar)bar.style.width=wear+'%';let weather=wet>=65?'Heavy wet':wet>=25?'Intermediate conditions':wet>0?'Damp':'Dry';set('sim-weather',weather+' · '+state.temp+'°C');let future=pitEvent||[p.lap,p.second].find(x=>x&&x>=lap)||state.laps,nextTyre=lap<=p.lap?p.next:p.last;set('sim-pit',inPit?'BOX · changing tyres':future<state.laps?'Pit stop · lap '+future:'Finish · lap '+state.laps);set('sim-pit-detail',(inPit?TY[tyre].name:TY[nextTyre].name)+' tyres · '+fmt(state.pitLoss+state.pitFault,1)+' s loss')}if(t>=pitPauseUntil)pitPauseUntil=0;raceAnimRaf=requestAnimationFrame(animateStrategy)};
document.addEventListener('click',e=>{
 let b=e.target.closest('button');if(!b)return;
 if(b.dataset.plan!==undefined){state.edit=+b.dataset.plan;controls();render()}
 if(b.dataset.preset){let p=b.dataset.preset;state.preset=p;Object.assign(state,p==='dry'?{wet:0,lateWet:0,rainLap:24}:p==='rain'?{wet:0,lateWet:65,rainLap:24}:{wet:55,lateWet:0,rainLap:28});controls();render()}
 if(b.dataset.action==='demo'){
  demoStep++;if(demoStep>3){demoStep=-1;render();return}
  let v=[{wet:0,lateWet:0,rainLap:24,pitLoss:22,pitFault:0},{wet:0,lateWet:65,rainLap:24,pitLoss:22,pitFault:0},{wet:0,lateWet:65,rainLap:24,pitLoss:34,pitFault:3},{wet:55,lateWet:0,rainLap:28,pitLoss:22,pitFault:0}][demoStep];
  Object.assign(state,v);state.preset=['dry','rain','','drying'][demoStep];controls();render()
 }
});
document.addEventListener('input',e=>{if(['wet','lateWet','rainLap'].includes(e.target.dataset.key)){state.preset='';demoStep=-1}});

state.audMetric=0;state.viewDriver=0;
function audienceControls(){return '<div class="section-k">Audience evidence</div><h2>Channel comparison</h2>'+
 select('Measure','audMetric',D.audience.map((r,i)=>[i,r[0]+' · '+r[1]]))+
 hint('Each index uses its own 2025 comparison period as 100. A plus sign marks a lower bound. Different channels measure different audiences.')}
function audienceRender(){
 let r=D.audience[+state.audMetric],n=parseFloat(r[4]),lower=String(r[4]).includes('+');
 return kpis(kpi('2025 baseline','100','Matched period',C[1]),kpi('2026 index',r[4],lower?'Reported lower bound':'Reported index'),kpi('Reported change',r[5],'Source extract',C[2]))+
 card(r[0],r[1]+' · '+r[2],bars([['2025',100,'100',C[1]],['2026',n,r[4],C[0]]],Math.max(n,100))+
 '<div class="divider"></div><div class="metricline">Reported level <b>'+esc(r[6])+'</b></div>')+
 card('Audience channels','Select a measure to inspect its coverage', '<div class="aud-grid">'+D.audience.map((x,i)=>'<button class="aud-tile '+(+state.audMetric===i?'active':'')+'" data-aud="'+i+'"><span class="label">'+esc(x[1])+'</span><b>'+esc(x[0])+'</b><strong>'+esc(x[5])+'</strong></button>').join('')+'</div>')+
 note('<b>Interpretation</b> · '+esc(r[7])+' Source '+esc(r[8])+' · See the original audience research CSV for the source link.');
}
function viewsControls(){return '<div class="section-k">Attributed comments</div><h2>Driver perspective</h2>'+
 select('Statement','viewDriver',D.views.map((r,i)=>[i,r[0]+' · '+r[3]]))+
 hint('Paraphrases from the local research file. Individual views are subjective and context-specific.')}
function viewsRender(){let r=D.views[+state.viewDriver];return card(r[0],r[1],'<div class="quote-card"><span class="tag">'+esc(r[3])+'</span><p>'+esc(r[2])+'</p></div>')+
 card('Other statements','Choose a statement to inspect its context',D.views.map((x,i)=>'<button class="view-tile" data-view-driver="'+i+'"><b>'+esc(x[0])+'</b><span>'+esc(x[3])+'</span></button>').join(''))+
 note('Interpretation limit · '+esc(r[4])+' See driver_rule_views_2026.csv for source links.')}
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;if(b.dataset.aud!==undefined){state.audMetric=+b.dataset.aud;controls();render()}if(b.dataset.viewDriver!==undefined){state.viewDriver=+b.dataset.viewDriver;controls();render()}});

cornerRender=function(){
 let [lo,hi]=cornerWindows[state.corner],a=near(D.tele.NOR,state.dist),b=near(D.tele.PIA,state.dist);
 let trace=col=>[['NOR',C[1]],['PIA',C[2]]].map(([d,c])=>({name:d,color:c,data:D.tele[d].filter(x=>x[0]>=lo&&x[0]<=hi).map(x=>[x[0],x[col]])}));
 let driver=(name,x,c)=>card(name,'Nearest recorded sample · '+fmt(x[0],0)+' m',gauge(x[1],380,'km/h',c)+
 '<div class="metricline">Gear <b>'+x[4]+'</b></div><div class="metricline">RPM <b>'+fmt(x[5],0)+'</b></div>'+
 '<div class="input-meter"><span>Throttle</span><div class="trackbar"><i style="width:'+x[2]+'%;background:'+C[1]+'"></i></div><b>'+fmt(x[2],0)+'%</b></div>'+
 '<div class="input-meter"><span>Brake</span><div class="trackbar"><i style="width:'+x[3]+'%;background:'+C[0]+'"></i></div><b>'+fmt(x[3],0)+'</b></div>');
 return kpis(kpi('Cursor',fmt(state.dist,0)+' m','Integrated lap distance'),kpi('Speed difference',fmt(a[1]-b[1],0)+' km/h','NOR minus PIA',C[1]),kpi('Gear pair',a[4]+' / '+b[4],'NOR / PIA',C[2]))+
 '<div class="grid2">'+driver('Lando Norris · NOR',a,C[1])+driver('Oscar Piastri · PIA',b,C[2])+'</div>'+
 card('Speed trace','Click the trace to move the cursor',plot(trace(1),{xLabel:'Distance (m)',yLabel:'km/h',xMin:lo,xMax:hi,yMax:380}))+
 card('Throttle trace','Recorded throttle by distance',plot(trace(2),{xLabel:'Distance (m)',yLabel:'Throttle (%)',xMin:lo,xMax:hi,yMax:100}))+
 card('Brake trace','Recorded brake signal by distance',plot(trace(3),{xLabel:'Distance (m)',yLabel:'Brake signal',xMin:lo,xMax:hi,yMax:100}))+
 note('Monza qualifying laps. Distance is integrated from speed and may drift. Brake is a source signal and may be binary. Tyre temperatures and fuel are unavailable in these extracts.');
};
replayRender=function(){
 let [ts,rows]=D.frames[state.frame],r=rows.find(x=>x[0]===state.driver);
 let history=D.frames.slice(0,state.frame+1).map(([t,rs],i)=>[i*15/60,rs.find(x=>x[0]===state.driver)?.[5]??null]);
 let time=new Date(ts*1000).toISOString().slice(11,19);
 let tower=rows.map(x=>{
  let col=/^[0-9a-f]{6}$/i.test(x[3])?'#'+x[3]:C[1],ty=TY[({SOFT:'S',MEDIUM:'M',HARD:'H',INTERMEDIATE:'I',WET:'W'})[x[8]]];
  return '<button class="tower-row '+(x[0]===state.driver?'active':'')+'" data-driver="'+esc(x[0])+'"><span class="tower-pos">'+x[4]+'</span><i style="background:'+col+'"></i><b>'+esc(x[0])+'</b><span class="tower-team">'+esc(x[2])+'</span><span class="pill">'+(ty?'<i class="dot" style="background:'+ty.color+'"></i>':'')+esc(x[8]||'—')+'</span><span class="tower-gap">'+(x[5]===null?'—':fmt(x[5],3)+' s')+'</span></button>'
 }).join('');
 return kpis(kpi('Race clock',time,'UTC · reconstructed'),kpi('Selected driver',state.driver,r?'Position '+r[4]:'No sample',C[1]),kpi('Tyre stint',r?.[8]||'—',r?.[7]?'Lap '+r[7]:'Lap unavailable',C[2]))+
 card('Position tower','Select a driver to follow their gap', '<div class="tower">'+tower+'</div>')+
 card('Gap history · '+state.driver,'Only fresh interval samples are displayed',plot([{name:state.driver,color:C[1],data:history}],{xLabel:'Minutes from 13:00 UTC',yLabel:'Gap (s)',xMin:0,xMax:(D.frames.length-1)*15/60}))+
 note('As-of reconstruction from timestamped OpenF1 records. Gap samples older than 45 seconds are hidden. Position updates are event-driven and may lag.');
};
document.addEventListener('click',e=>{
 let b=e.target.closest('button');
 if(b?.dataset.driver){state.driver=b.dataset.driver;let c=$('c_driver');if(c)c.value=state.driver;render();return}
 let svg=e.target.closest('.plot svg');
 if(svg&&state.view===2){
  let p=JSON.parse(decodeURIComponent(svg.parentElement.dataset.plot)),r=svg.getBoundingClientRect();
  let vx=(e.clientX-r.left)/r.width*p.W,x=p.lo+Math.max(0,Math.min(1,(vx-p.L)/(p.W-p.L-p.R)))*(p.hi-p.lo);
  state.dist=Math.round(x/5)*5;$('c_dist').value=state.dist;$('o_dist').textContent=state.dist+' m';render()
 }
 let map=e.target.closest('.map svg');
 if(map&&state.view===4){
  let pt=map.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;let q=pt.matrixTransform(map.getScreenCTM().inverse());
  let xs=D.line.map(p=>p[1]),ys=D.line.map(p=>p[2]),minx=Math.min(...xs),miny=Math.min(...ys),scale=Math.min(620/(Math.max(...xs)-minx),310/(Math.max(...ys)-miny));
  let best=Infinity,idx=0;D.line.forEach((p,i)=>{let d=Math.hypot(40+(p[1]-minx)*scale-q.x,350-(p[2]-miny)*scale-q.y);if(d<best){best=d;idx=i}});
  state.point=idx;$('c_point').value=idx;$('o_point').textContent=idx;render()
 }
});

state.circuit='au-1953';
function currentCircuit(){return D.circuits.find(c=>c.id===state.circuit)||D.circuits[0]}
lineControls=function(){
 let c=currentCircuit();D.line=c.line;state.point=Math.min(state.point,D.line.length-1);
 return '<div class="section-k">Geometry controls</div><h2>Circuit explorer</h2>'+
 select('Circuit','circuit',D.circuits.map(x=>[x.id,(x.calendar?'2026 · ':'Archive · ')+x.name]),c.id)+
 '<div class="tag">'+(c.calendar?'2026 CALENDAR':'ARCHIVE OUTLINE')+'</div>'+
 '<div class="metricline">Length <b>'+fmt(c.length,0)+' m</b></div>'+
 hint(esc(c.source)+' · '+esc(c.status))+
 divider+range('Candidate blend','blend',0,100,5,state.blend,'%')+
 range('Offset limit','cap',0,4.5,.5,state.cap,' m')+
 range('Inspect sample','point',0,D.line.length-1,1,state.point,'')+
 hint('Click the map to inspect a location. The corridor is assumed and is not a surveyed track boundary.')+
 divider+'<button class="ghost" data-action="resetLine">Reset geometry</button>';
};

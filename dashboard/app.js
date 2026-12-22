'use strict';
const D=window.F1_DATA, $=id=>document.getElementById(id);
const C=['#ff514c','#46d7df','#ffc55b','#b49bff','#65d79d','#7595ff'];
const TY={S:{name:'Soft',color:'#ff514c',pace:-.65,wear:.060},M:{name:'Medium',color:'#ffc55b',pace:0,wear:.032},H:{name:'Hard',color:'#e0e7ef',pace:.45,wear:.018},I:{name:'Intermediate',color:'#65d79d',pace:1.1,wear:.035},W:{name:'Wet',color:'#7595ff',pace:2.1,wear:.025}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(n,d=1)=>Number.isFinite(n)?n.toFixed(d):'—';
const pct=n=>fmt(n*100,1)+'%';
const meta=[
 ['Backtest','Podium prediction','Compare grid and recent form against historical podiums.','HISTORICAL'],
 ['Standings','Championship scenarios','Rescore the 2025 results with alternative Grand Prix points.','RECALCULATED'],
 ['Corner','Corner telemetry','Inspect two recorded laps by distance, speed and driver inputs.','RECORDED'],
 ['Replay','Race control replay','Scrub the 2025 Abu Dhabi timing feed and inspect tyre stints.','HISTORICAL'],
 ['Racing line','Racing line study','Explore geometric line candidates within an assumed track corridor.','GEOMETRY'],
 ['Season','Race strategy lab','Test tyre, weather and pit decisions against an illustrative race model.','SIMULATION']
];
const state={view:window.STUDIO_VIEW??5,sub:'strategy',weight:60,period:'holdout',event:0,points:'modern',custom:[25,18,15,12,10,8,6,4,2,1],standing:'drivers',corner:'speed',dist:950,driver:'VER',frame:35,playing:false,rate:2,blend:100,cap:4.5,point:0,wet:0,rainLap:24,lateWet:0,temp:32,pitLoss:22,pitFault:0,laps:58,edit:0,comparePlan:1,plans:[{start:'M',lap:24,next:'H',second:0,last:'H'},{start:'S',lap:17,next:'M',second:40,last:'H'},{start:'H',lap:32,next:'S',second:0,last:'S'},{start:'M',lap:20,next:'H',second:0,last:'H'}],seasonMetric:'overtakes_api',seasonScope:'matched',engView:'Garage'};
let timer=null, raf=0,raceAnimRaf=0,raceAnimLast=0,raceAnimTime=0,strategyRunning=true,pitPauseUntil=0,pitHandledKey='';
const opt=(v,t,sel)=>'<option value="'+esc(v)+'" '+(String(v)===String(sel)?'selected':'')+'>'+esc(t)+'</option>';
function select(label,key,items,value=state[key]){return '<div class="control"><label for="c_'+key+'">'+esc(label)+'</label><select id="c_'+key+'" data-key="'+key+'">'+items.map(x=>opt(x[0],x[1],value)).join('')+'</select></div>'}
function range(label,key,min,max,step,val=state[key],suffix=''){return '<div class="control"><label for="c_'+key+'">'+esc(label)+'<output id="o_'+key+'">'+esc(val+suffix)+'</output></label><input id="c_'+key+'" data-key="'+key+'" data-suffix="'+esc(suffix)+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'"></div>'}
const divider='<div class="divider"></div>';
const hint=s=>'<p class="hint">'+s+'</p>';
const note=s=>'<div class="note">'+s+'</div>';
const kpi=(label,value,sub,col=C[0])=>'<div class="kpi" style="--accent:'+col+'"><div class="label">'+esc(label)+'</div><div class="value">'+esc(value)+'</div><small>'+esc(sub)+'</small></div>';
const kpis=(...x)=>'<div class="kpis">'+x.join('')+'</div>';
const card=(title,sub,body,extra='')=>'<article class="card"><div class="card-head"><div><h2>'+esc(title)+'</h2><p>'+esc(sub)+'</p></div>'+extra+'</div>'+body+'</article>';
const legend=arr=>'<div class="legend">'+arr.map(s=>'<span><i class="dot" style="background:'+s[1]+'"></i>'+esc(s[0])+'</span>').join('')+'</div>';
function bars(rows,max){return rows.map(r=>'<div class="barrow"><span>'+esc(r[0])+'</span><div class="trackbar"><i style="width:'+Math.max(0,Math.min(100,r[1]/(max||1)*100))+'%;background:'+(r[3]||C[1])+'"></i></div><b class="num">'+esc(r[2]??r[1])+'</b></div>').join('')}
function table(head,rows){return '<div class="tablewrap"><table><thead><tr>'+head.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'}
let plotId=0;
function plot(series,{xLabel='',yLabel='',yMin=0,yMax=null,xMin=null,xMax=null,formatX=x=>fmt(x,0),formatY=y=>fmt(y,0),reverse=false}={}){
 const id='plot'+(++plotId), all=series.flatMap(s=>s.data).filter(p=>Number.isFinite(p[0])&&Number.isFinite(p[1]));
 if(!all.length)return note('No timing samples available for this selection.');
 const W=760,H=250,L=62,R=18,T=18,B=42;
 const lo=xMin??Math.min(...all.map(p=>p[0])), hi=xMax??Math.max(...all.map(p=>p[0]));
 const low=yMin??Math.min(...all.map(p=>p[1])), high=yMax??Math.max(...all.map(p=>p[1]),low+1);
 const X=x=>L+(x-lo)/(hi-lo||1)*(W-L-R), Y=y=>reverse?T+(y-low)/(high-low||1)*(H-T-B):H-B-(y-low)/(high-low||1)*(H-T-B);
 let g='';
 for(let i=0;i<=4;i++){let v=low+(high-low)*i/4,yy=Y(v);g+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+yy+'" y2="'+yy+'" stroke="#2a3847" stroke-dasharray="3 4"/><text x="'+(L-9)+'" y="'+(yy+4)+'" text-anchor="end">'+esc(formatY(v))+'</text>';
 let x=lo+(hi-lo)*i/4,xx=X(x);g+='<text x="'+xx+'" y="'+(H-B+17)+'" text-anchor="middle">'+esc(formatX(x))+'</text>'}
 let paths=series.map(s=>{let d='',active=false;for(const p of s.data){if(!Number.isFinite(p[1])){active=false;continue}d+=(active?'L':'M')+X(p[0]).toFixed(1)+' '+Y(p[1]).toFixed(1)+' ';active=true}return '<path d="'+d+'" fill="none" stroke="'+s.color+'" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>'}).join('');
 const payload=encodeURIComponent(JSON.stringify({series,lo,hi,low,high,L,R,T,B,W,H,reverse,format:'',xLabel,yLabel}));
 return '<div class="plot" data-plot="'+payload+'"><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(yLabel+' by '+xLabel)+'" style="font:12px Consolas,monospace;fill:#94a5b8">'+g+paths+'<line class="cross" x1="0" x2="0" y1="'+T+'" y2="'+(H-B)+'" stroke="#e9eff6" stroke-dasharray="4 3" visibility="hidden"/><text x="'+L+'" y="11">'+esc(yLabel)+'</text><text x="'+(W-R)+'" y="'+(H-3)+'" text-anchor="end">'+esc(xLabel)+'</text></svg><div class="tip"></div></div>'+legend(series.map(s=>[s.name,s.color]));
}
function bindPlots(){document.querySelectorAll('[data-plot]').forEach(el=>{
 const p=JSON.parse(decodeURIComponent(el.dataset.plot)),svg=el.querySelector('svg'),cross=el.querySelector('.cross'),tip=el.querySelector('.tip');
 function move(e){const rect=svg.getBoundingClientRect(),vx=(e.clientX-rect.left)/rect.width*p.W;let x=p.lo+Math.max(0,Math.min(1,(vx-p.L)/(p.W-p.L-p.R)))*(p.hi-p.lo);let nearest=[];
 for(const s of p.series){let best=null;for(const q of s.data){if(Number.isFinite(q[1])&&(!best||Math.abs(q[0]-x)<Math.abs(best[0]-x)))best=q}if(best)nearest.push([s,best])}
 if(!nearest.length)return;let nx=nearest[0][1][0],xx=p.L+(nx-p.lo)/(p.hi-p.lo||1)*(p.W-p.L-p.R);cross.setAttribute('x1',xx);cross.setAttribute('x2',xx);cross.setAttribute('visibility','visible');
 tip.innerHTML='<b>'+esc(p.xLabel)+' '+fmt(nx,1)+'</b><br>'+nearest.map(([s,q])=>'<span style="color:'+s.color+'">'+esc(s.name)+' '+fmt(q[1],2)+'</span>').join('<br>');tip.style.display='block';tip.style.left=Math.max(0,Math.min(el.clientWidth-tip.offsetWidth,e.clientX-rect.left+12))+'px';tip.style.top='8px';if(el.dataset.scrub==='strategy'){state.strategyScrubLap=Math.max(1,Math.min(state.laps,Math.round(nx)));raceAnimTime=(state.strategyScrubLap-1)*1.35+(raceAnimTime%1.35)}
 }svg.onpointermove=move;svg.onpointerdown=move;svg.onpointerleave=()=>{tip.style.display='none';cross.setAttribute('visibility','hidden')};
 })};
function gauge(v,max,unit,col=C[0]){let a=Math.max(0,Math.min(1,v/max)),dash=220*a;return '<div class="gauge"><svg viewBox="0 0 180 132"><path d="M28 105 A65 65 0 1 1 152 105" fill="none" stroke="#263746" stroke-width="9" stroke-linecap="round"/><path d="M28 105 A65 65 0 1 1 152 105" fill="none" stroke="'+col+'" stroke-width="9" stroke-linecap="round" pathLength="220" stroke-dasharray="'+dash+' 220"/><text x="90" y="73" text-anchor="middle" fill="#e9eff6" font-size="32" font-weight="700" font-family="Consolas">'+esc(fmt(v,0))+'</text><text x="90" y="91" text-anchor="middle" fill="#94a5b8" font-size="11">'+esc(unit)+'</text></svg></div>'}
function stop(){window.stopEngineering?.();if(timer){clearInterval(timer);timer=null}state.playing=false;if(raf){cancelAnimationFrame(raf);raf=0}}
function switchView(i){stop();state.view=i;renderShell()}
function renderShell(){const m=meta[state.view];$('nav').innerHTML=meta.map((x,i)=>(window.STUDIO_VIEW===undefined||window.STUDIO_VIEW===i)?'<button data-view="'+i+'" class="'+(i===state.view?'active':'')+'"><span class="nav-index">0'+(i+1)+'</span>'+x[0]+'</button>':'').join('');
 $('kicker').textContent='WORKSPACE 0'+(state.view+1)+' / '+m[0];$('title').textContent=m[1];$('subtitle').textContent=m[2];$('mode').textContent='● '+m[3];
 $('subnav').innerHTML=state.view===5?[['strategy','Strategy lab'],['evidence','Season evidence'],['validation','Forecast audit'],['engineering','Engineering lab']].map(([k,v])=>'<button data-sub="'+k+'" class="'+(state.sub===k?'active':'')+'">'+v+'</button>').join(''):'';
 controls();render()
}
function strategy(plan){let out=[0],total=0,age=0,tyre=plan.start;
 for(let lap=1;lap<=state.laps;lap++){if(lap===plan.lap+1){tyre=plan.next;age=0;total+=state.pitLoss+(state.pitFault||0)}if(plan.second&&lap===plan.second+1){tyre=plan.last;age=0;total+=state.pitLoss+(state.pitFault||0)}
 const wet=lap<state.rainLap?state.wet:state.lateWet,t=TY[tyre],target=wet>=65?'W':wet>=25?'I':'M';
 let mismatch=wet<10?(tyre==='I'?2.5:tyre==='W'?4:0):tyre===target?0:tyre==='I'&&target==='W'?1.8:tyre==='W'&&target==='I'?1.2:wet/100*7;
 let wear=t.wear*age*(1+Math.abs(state.temp-32)/35);
 total+=90+t.pace+wear+mismatch;age++;out.push(total)}
 return out
}
function strategyControls(){let p=state.plans[state.edit],types=Object.entries(TY).map(([k,v])=>[k,v.name]);
 return '<div class="section-k">Scenario controls</div><h2>Race conditions</h2>'+
 range('Race distance','laps',20,70,1,state.laps,' laps')+range('Track temperature','temp',10,55,1,state.temp,' °C')+
 range('Initial wetness','wet',0,100,5,state.wet,'%')+range('Change on lap','rainLap',1,state.laps,1,state.rainLap,'')+
 range('Later wetness','lateWet',0,100,5,state.lateWet,'%')+range('Pit lane loss','pitLoss',10,45,0.5,state.pitLoss,' s')+range('Pit execution delay','pitFault',0,8,0.5,state.pitFault,' s / stop')+divider+
 '<div class="section-k">Strategy editor</div>'+select('Plan','edit',[[0,'Strategy A'],[1,'Strategy B'],[2,'Strategy C']])+
 select('Starting tyre','p_start',types,p.start)+range('First stop after lap','p_lap',1,state.laps-2,1,p.lap)+select('Next tyre','p_next',types,p.next)+
 select('Second stop','p_two',[[0,'One stop'],[1,'Two stops']],p.second?1:0)+
 (p.second?range('Second stop after lap','p_second',p.lap+1,state.laps-1,1,p.second)+select('Final tyre','p_last',types,p.last):'')+
 '<button class="action" data-action="optimize">Optimize selected plan</button>'+hint('Illustrative model. Each stop adds the selected pit loss. Optimize searches one- and two-stop plans.')+divider+'<button class="ghost" data-action="resetStrategy">Reset scenario</button>'
}
function strategySimulator(){let p=state.plans[state.edit],tys=[p.start,p.next,p.last],stops=[p.lap,...(p.second?[p.second]:[])],wetLabel=state.wet===0&&state.lateWet===0?'Dry':state.wet<25&&state.lateWet<25?'Light rain':'Wet / changing',ty=tys[0],wearLap=1;
 const route='<path id="strategy-route" d="M170 69 C215 42 271 46 315 68 L390 106 C425 126 456 123 489 101 L548 65 C586 42 626 58 640 96 L674 166 C690 206 673 245 637 267 L563 308 C525 329 478 319 443 294 L390 255 C359 233 325 233 292 251 L219 294 C179 318 139 304 120 269 L88 207 C70 171 90 129 121 108 Z" fill="none" stroke="none"/>';
 return '<div class="race-sim" data-sim="strategy"><div class="race-track"><svg viewBox="0 0 760 365" role="img" aria-label="Illustrative race circuit with a moving car, sector markers and pit stops"><defs><linearGradient id="trackSurface" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#27333c"/><stop offset="1" stop-color="#121b24"/></linearGradient><filter id="carGlow"><feGaussianBlur stdDeviation="7" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>'+route+'<path d="M170 69 C215 42 271 46 315 68 L390 106 C425 126 456 123 489 101 L548 65 C586 42 626 58 640 96 L674 166 C690 206 673 245 637 267 L563 308 C525 329 478 319 443 294 L390 255 C359 233 325 233 292 251 L219 294 C179 318 139 304 120 269 L88 207 C70 171 90 129 121 108 Z" fill="none" stroke="#080d12" stroke-width="48" stroke-linecap="round"/><path d="M170 69 C215 42 271 46 315 68 L390 106 C425 126 456 123 489 101 L548 65 C586 42 626 58 640 96 L674 166 C690 206 673 245 637 267 L563 308 C525 329 478 319 443 294 L390 255 C359 233 325 233 292 251 L219 294 C179 318 139 304 120 269 L88 207 C70 171 90 129 121 108 Z" fill="none" stroke="url(#trackSurface)" stroke-width="38" stroke-linecap="round"/><path d="M170 69 C215 42 271 46 315 68 L390 106 C425 126 456 123 489 101 L548 65 C586 42 626 58 640 96 L674 166 C690 206 673 245 637 267 L563 308 C525 329 478 319 443 294 L390 255 C359 233 325 233 292 251 L219 294 C179 318 139 304 120 269 L88 207 C70 171 90 129 121 108 Z" fill="none" stroke="#a9bac7" stroke-opacity=".45" stroke-width="1.5" stroke-dasharray="7 7"/><path d="M173 49v40m-8-34 16 0" stroke="#f5f7fa" stroke-width="3"/><text x="178" y="35" class="track-label">START / FINISH</text><path d="M615 267 C650 281 674 291 701 286 L701 313 C670 322 644 306 615 286" fill="none" stroke="#3b4c58" stroke-width="5" stroke-dasharray="6 5"/><text x="647" y="341" class="track-label">PIT LANE</text><circle cx="383" cy="103" r="6" class="sector sector-a"/><text x="392" y="91" class="track-label">S1</text><circle cx="669" cy="206" r="6" class="sector sector-b"/><text x="677" y="199" class="track-label">S2</text><circle cx="265" cy="278" r="6" class="sector sector-c"/><text x="247" y="301" class="track-label">S3</text><circle class="pit-mark" cx="637" cy="267" r="7"/><text class="track-label pit-label" x="645" y="260">PIT IN</text><g id="strategy-car" filter="url(#carGlow)"><rect x="-19" y="-17" width="12" height="11" rx="3" class="car-wheel"/><rect x="-19" y="6" width="12" height="11" rx="3" class="car-wheel"/><rect x="10" y="-17" width="12" height="11" rx="3" class="car-wheel"/><rect x="10" y="6" width="12" height="11" rx="3" class="car-wheel"/><path d="M-24-14h7v28h-7zM17-15h5v30h-5z" class="car-wing"/><path d="M-19-8 Q-10-11 2-8 L14-5 20 0 14 5 2 8 Q-10 11-19 8Z" class="car-body"/><path d="M-8-6 Q0-8 7-5 L10 0 7 5 Q0 8-8 6Z" class="car-carbon"/><path d="M-4-5 Q1-7 5-4 L5 4 Q1 7-4 5Z" class="car-cockpit"/><path d="M-20-2h6v4h-6z" class="car-nose"/></g><circle id="track-progress" r="4" class="progress-dot"/></svg><div class="track-hud"><span class="live-tag"><i></i> RACE SIMULATION</span><span>ILLUSTRATIVE · ACCELERATED PLAYBACK</span></div></div><aside class="race-readout"><div class="readout-top"><span>STRATEGY '+String.fromCharCode(65+state.edit)+'</span><button class="ghost small" data-action="strategyPlay">'+(strategyRunning?'Ⅱ Pause':'▶ Resume')+'</button></div><div class="readout-lap"><span>RACE LAP</span><strong id="sim-lap">01 / '+state.laps+'</strong><span id="sim-sector">SECTOR 1 · GREEN</span></div><div class="readout-tyre"><div class="tyre-glyph" id="sim-tyre-glyph">M</div><div><span>FITTED COMPOUND</span><strong id="sim-tyre">'+TY[p.start].name+'</strong><small id="sim-tyre-age">Lap 1 · fresh set</small></div></div><div class="wear-meter"><div><span>TYRE LIFE · MODELLED</span><b id="sim-wear">100%</b></div><i><span id="sim-wear-bar"></span></i></div><div class="weather-readout"><span>TRACK CONDITION</span><strong id="sim-weather">'+wetLabel+' · '+state.temp+'°C</strong><small>Rain transition: lap '+state.rainLap+'</small></div><div class="pit-call"><span>NEXT STRATEGY EVENT</span><strong id="sim-pit">Pit stop · lap '+p.lap+'</strong><small id="sim-pit-detail">'+TY[p.next].name+' tyres · '+fmt(state.pitLoss+state.pitFault,1)+' s loss</small></div></aside><details class="sim-method"><summary>How this simulation works</summary><p>The car follows a generic circuit at accelerated playback speed. Tyre state, weather and pit timing follow the selected plan and the lab’s illustrative assumptions. Tyre wear is a simple linear estimate. The car does not model real vehicle dynamics or measured telemetry.</p></details></div>';
}
function animateStrategy(t){if(!raceAnimLast)raceAnimLast=t;let dt=Math.min(.05,(t-raceAnimLast)/1000);raceAnimLast=t;if(strategyRunning)raceAnimTime+=dt;let svg=document.querySelector('.race-sim svg'),route=document.getElementById('strategy-route'),car=document.getElementById('strategy-car');if(svg&&route&&car){let p=state.plans[state.edit],len=route.getTotalLength(),lapSeconds=1.35,elapsed=raceAnimTime/lapSeconds,lap=Math.floor(elapsed)%state.laps+1,phase=elapsed%1,pt=route.getPointAtLength(phase*len),next=route.getPointAtLength((phase*len+2)%len),angle=Math.atan2(next.y-pt.y,next.x-pt.x)*180/Math.PI;car.setAttribute('transform','translate('+pt.x+' '+pt.y+') rotate('+(angle+180)+')');let marker=document.getElementById('track-progress');if(marker){marker.setAttribute('cx',pt.x);marker.setAttribute('cy',pt.y)}let tyre=lap<=p.lap?p.start:p.next,age=lap<=p.lap?lap:lap-p.lap; if(p.second&&lap>p.second){tyre=p.last;age=lap-p.second}let wet=lap<state.rainLap?state.wet:state.lateWet,wear=Math.max(42,100-Math.round(age*TY[tyre].wear*45)),sector=phase<.34?'SECTOR 1':phase<.68?'SECTOR 2':'SECTOR 3';let set=(id,v)=>{let e=document.getElementById(id);if(e)e.textContent=v};set('sim-lap',String(lap).padStart(2,'0')+' / '+state.laps);set('sim-sector',sector+' · '+(wet>10?'WET':'GREEN'));set('sim-tyre',TY[tyre].name);set('sim-tyre-glyph',tyre);set('sim-tyre-age','Lap '+age+' · '+(age<=1?'fresh set':'set in use'));set('sim-wear',wear+'%');let bar=document.getElementById('sim-wear-bar');if(bar)bar.style.width=wear+'%';let weather=wet>=65?'Heavy wet':wet>=25?'Intermediate conditions':wet>0?'Damp':'Dry';set('sim-weather',weather+' · '+state.temp+'°C');let future=p.second&&lap<=p.second?p.second:lap<=p.lap?p.lap:p.second?p.second:state.laps;let nextTyre=lap<=p.lap?p.next:p.last;set('sim-pit',lap<=p.lap||p.second?'Pit stop · lap '+future:'Finish · lap '+state.laps);set('sim-pit-detail',(lap<=p.lap?TY[p.next].name:TY[nextTyre].name)+' tyres · '+fmt(state.pitLoss+state.pitFault,1)+' s loss')}raceAnimRaf=requestAnimationFrame(animateStrategy)}
function strategyRender(){let times=state.plans.map(strategy),tot=times.map(x=>x.at(-1)),best=tot.indexOf(Math.min(...tot)),winner=tot[best];
 let series=times.map((a,i)=>({name:'Strategy '+String.fromCharCode(65+i),color:C[i],data:a.map((v,l)=>[l,v-Math.min(...times.map(t=>t[l]))])}));
 let plans=state.plans.map((p,i)=>{let cuts=[0,p.lap,...(p.second?[p.second]:[]),state.laps],tys=[p.start,p.next,p.last];return '<div class="strategy" style="--c:'+C[i]+'"><div class="row"><b>Strategy '+String.fromCharCode(65+i)+'</b><span class="pill">'+(i===best?'FASTEST':'+'+fmt(tot[i]-winner)+' s')+'</span></div><div class="stints">'+cuts.slice(1).map((x,j)=>'<i style="width:'+((x-cuts[j])/state.laps*100)+'%;background:'+TY[tys[j]].color+'"></i>').join('')+'</div><div class="hint">'+tys.slice(0,cuts.length-1).map((t,j)=>TY[t].name+' L'+(cuts[j]+1)+'–'+cuts[j+1]).join(' · ')+'</div></div>'}).join('');
 if(!raceAnimRaf)raceAnimRaf=requestAnimationFrame(animateStrategy);
 return kpis(kpi('Fastest plan','Plan '+String.fromCharCode(65+best),'Under current assumptions'),kpi('Finish time',Math.floor(winner/60)+'m '+fmt(winner%60,1)+'s','Simulated · '+state.laps+' laps',C[1]),kpi('Pit loss',fmt(state.pitLoss+(state.pitFault||0),1)+' s','Base + execution delay',C[2]))+
 card('Race strategy simulator','Follow one selected plan through tyre stints, pit calls and changing weather',strategySimulator())+
 card('Strategy comparison','Gap to the fastest accumulated plan · seconds',plot(series,{xLabel:'Lap',yLabel:'Gap (s)',xMin:0,xMax:state.laps}))+ 
 card('Tyre plans','Edit any plan from the controls. Colours indicate compound.', '<div class="stack">'+plans+'</div>'+legend(Object.values(TY).map(t=>[t.name,t.color])))+
 note('Model assumptions · Base lap 90 s. Compound pace and linear age penalties, temperature adjustment and wetness mismatch drive the result. Traffic, safety cars, tyre allocation and race-specific calibration are excluded. Times are educational estimates.');
}
function strategyCompare(){let a=state.edit,b=Number.isInteger(state.comparePlan)?state.comparePlan:(a===0?1:0);if(b===a)b=(a+1)%state.plans.length;state.comparePlan=b;let pa=state.plans[a],pb=state.plans[b],ta=strategy(pa).at(-1),tb=strategy(pb).at(-1),delta=tb-ta,stint=p=>{let out=[p.start+' · L1–'+p.lap,p.next+' · L'+(p.lap+1)+'–'+(p.second||state.laps)];if(p.second)out.push(p.last+' · L'+(p.second+1)+'–'+state.laps);return out.join(' / ')};return '<div class="compare-toolbar"><span>Compare active plan with</span><select id="sim-compare-plan">'+state.plans.map((_,i)=>i).filter(i=>i!==a).map(i=>'<option value="'+i+'" '+(i===b?'selected':'')+'>Plan '+String.fromCharCode(65+i)+(i===3?' · Custom':'')+'</option>').join('')+'</select></div><div class="strategy-compare"><article style="--c:'+C[a]+'"><span>PLAN '+String.fromCharCode(65+a)+(a===3?' · CUSTOM':'')+'</span><strong>'+Math.floor(ta/60)+'m '+fmt(ta%60,1)+'s</strong><p>'+stint(pa)+'</p><small>'+((pa.second?2:1))+' stop'+(pa.second?'s':'')+' · '+fmt((pa.second?2:1)*(state.pitLoss+state.pitFault),1)+' s total pit loss</small></article><article style="--c:'+C[b]+'"><span>PLAN '+String.fromCharCode(65+b)+(b===3?' · CUSTOM':'')+'</span><strong>'+Math.floor(tb/60)+'m '+fmt(tb%60,1)+'s</strong><p>'+stint(pb)+'</p><small>'+((pb.second?2:1))+' stop'+(pb.second?'s':'')+' · '+fmt((pb.second?2:1)*(state.pitLoss+state.pitFault),1)+' s total pit loss</small></article></div><div class="compare-delta">'+(Math.abs(delta)<.05?'Plans are tied':(delta>0?'Plan '+String.fromCharCode(65+a)+' is faster by ':'Plan '+String.fromCharCode(65+b)+' is faster by ')+fmt(Math.abs(delta),1)+' s')+' under the current illustrative assumptions.</div>'}
function optimize(){let best=null,bt=Infinity,types=Object.keys(TY);
 for(const a of types)for(const b of types)if(a!==b)for(let l=3;l<state.laps-2;l+=2){
  let p={start:a,lap:l,next:b,second:0,last:b},t=strategy(p).at(-1);if(t<bt){bt=t;best=p}
  for(const c of types)if(c!==b)for(let l2=l+5;l2<state.laps-1;l2+=4){let q={start:a,lap:l,next:b,second:l2,last:c},v=strategy(q).at(-1);if(v<bt){bt=v;best=q}}
 }
 state.plans[state.edit]=best;controls();render()
}
function subset(){return D.events.filter(e=>state.period==='holdout'?e.year>=2022&&e.year<=2025:state.period==='validation'?e.year>=2019&&e.year<=2021:state.period==='current'?e.year===2026:e.year>=2001&&e.year<=2018)}
function rank(e){let w=state.weight/100;return e.rows.slice().sort((a,b)=>(w*b[3]+(1-w)*b[4])-(w*a[3]+(1-w)*a[4])||a[2]-b[2]||a[0].localeCompare(b[0]))}
function score(e){let r=rank(e),hits=r.slice(0,3).filter(x=>x[5]>=1&&x[5]<=3).length;return [hits,+(r[0][5]===1),+(hits===3),+r.slice(0,3).some(x=>x[5]===1)]}
function backControls(){let es=subset();state.event=Math.min(state.event,Math.max(0,es.length-1));return '<div class="section-k">Backtest controls</div><h2>Model settings</h2>'+
 select('Evaluation period','period',[['holdout','Holdout · 2022–25'],['validation','Validation · 2019–21'],['current','2026 partial'],['development','Development · 2001–18']])+
 range('Grid weight','weight',0,100,5,state.weight,'%')+hint('Recent form receives the remaining '+(100-state.weight)+'%.')+
 select('Inspect race','event',es.map((e,i)=>[i,e.year+' · '+e.name]))+divider+'<button class="ghost" data-action="resetBack">Reset weights</button>'}
function backRender(){let es=subset(),scores=es.map(score),n=es.length,h=scores.reduce((a,x)=>a+x[0],0),w=scores.reduce((a,x)=>a+x[1],0),ex=scores.reduce((a,x)=>a+x[2],0),e=es[state.event],r=rank(e);
 let series=[{name:'Cumulative podium slots',color:C[1],data:scores.map((_,i)=>[i+1,scores.slice(0,i+1).reduce((a,x)=>a+x[0],0)/(3*(i+1))*100])},{name:'Exact winner',color:C[0],data:scores.map((_,i)=>[i+1,scores.slice(0,i+1).reduce((a,x)=>a+x[1],0)/(i+1)*100])}];
 return kpis(kpi('Podium slot precision',pct(h/(3*n)),h+' / '+3*n+' slots',C[1]),kpi('Exact winner',pct(w/n),w+' / '+n+' races'),kpi('Exact podium set',pct(ex/n),ex+' / '+n+' races',C[2]))+
 card('Performance across races','Running metrics in chronological order',plot(series,{xLabel:'Race index',yLabel:'Hit rate (%)',yMax:100,xMin:1,xMax:n}))+
 card(e.year+' · '+e.name,'Predicted order against recorded finishing positions',table(['Pred.','Driver','Grid','Form pts score','Actual'],r.slice(0,8).map((x,i)=>[i+1,x[1],x[2]===999?'—':x[2],fmt(x[4],3),x[5]===999?'—':x[5]])))+
 note('Grid and recent-form features are normalized per event. Weights here are exploratory. The holdout becomes part of model development if repeatedly tuned on it. Results use recorded classifications.');
}
function pointTable(){return state.points==='legacy'?[10,8,6,5,4,3,2,1,0,0]:state.points==='custom'?state.custom:[25,18,15,12,10,8,6,4,2,1]}
function standingRows(mode){let pts=pointTable(),m=new Map();
 for(const r of D.points){let [round,event,s,id,driver,team,pos,source]=r,k=mode==='drivers'?id:team,name=mode==='drivers'?driver:team;if(!m.has(k))m.set(k,{name,p:0,counts:Array(21).fill(0)});let x=m.get(k);x.p+=s==='Sprint'?source:(pts[pos-1]||0);if(s==='GP'&&pos>=1&&pos<=20)x.counts[pos]++}
 return [...m.values()].sort((a,b)=>b.p-a.p||a.counts.reduce((v,c,i)=>v||(b.counts[i]-c),0)||a.name.localeCompare(b.name))}
function standingsControls(){return '<div class="section-k">Scoring controls</div><h2>Points system</h2>'+select('Standings','standing',[['drivers','Drivers'],['teams','Constructors']])+
 select('GP allocation','points',[['modern','2025 points'],['legacy','2003–09 points'],['custom','Custom points']])+
 (state.points==='custom'?state.custom.map((v,i)=>range('P'+(i+1),'pt'+i,0,30,1,v,' pts')).join(''):'')+
 hint('Sprint points remain at the recorded 2025 allocation. Results and finishing order stay fixed.')+divider+'<button class="ghost" data-action="resetPoints">Reset scoring</button>'}
function standingsRender(){let rows=standingRows(state.standing),base=new Map();
 for(let r of D.points){let k=state.standing==='drivers'?r[4]:r[5];base.set(k,(base.get(k)||0)+r[7])}
 let max=rows[0]?.p||1;
 return kpis(kpi('Scenario leader',rows[0].name,rows[0].p+' pts'),kpi('Lead',fmt(rows[0].p-(rows[1]?.p||0),0)+' pts','Over second place',C[1]),kpi('GP points',pointTable().join(' / ').slice(0,18)+'…','Sprint held fixed',C[2]))+
 card('Championship standings','Scenario points · 2025 classifications',bars(rows.slice(0,12).map(x=>[x.name,x.p,x.p,C[1]]),max))+
 card('Rank changes','Compared with the recorded 2025 points allocation',table(['Rank',state.standing==='drivers'?'Driver':'Team','Scenario pts','2025 pts','Δ points'],rows.map((x,i)=>[i+1,x.name,x.p,base.get(x.name)||0,(x.p-(base.get(x.name)||0)>0?'+':'')+(x.p-(base.get(x.name)||0))])))+
 note('This rescore holds all race and sprint classifications fixed. Countback uses Grand Prix finishing positions when points tie, then alphabetical order for unresolved ties.');
}
const cornerWindows={speed:[0,5800],turn1:[500,1300],middle:[1900,3000],end:[4200,5800]};
function near(a,d){return a.reduce((best,x)=>Math.abs(x[0]-d)<Math.abs(best[0]-d)?x:best,a[0])}
function cornerControls(){let [lo,hi]=cornerWindows[state.corner];state.dist=Math.max(lo,Math.min(hi,state.dist));return '<div class="section-k">Telemetry controls</div><h2>Lap inspection</h2>'+
 select('Distance window','corner',[['speed','Full lap'],['turn1','Turn 1 · 500–1300 m'],['middle','Mid-lap · 1900–3000 m'],['end','Final sector · 4200–5800 m']])+
 range('Cursor distance','dist',lo,hi,5,state.dist,' m')+hint('Recorded Monza qualifying laps · Norris and Piastri. Distance is integrated from speed and may drift.')}
function cornerRender(){let [lo,hi]=cornerWindows[state.corner],a=D.tele.NOR,b=D.tele.PIA,na=near(a,state.dist),nb=near(b,state.dist);
 const series=(col,name)=>[['NOR',C[1]],['PIA',C[2]]].map(([d,c])=>({name:d,color:c,data:D.tele[d].filter(x=>x[0]>=lo&&x[0]<=hi).map(x=>[x[0],x[col]])}));
 const driver=(name,x,c)=>card(name,'Nearest recorded sample · '+fmt(x[0],0)+' m',gauge(x[1],380,'km/h',c)+
 '<div class="metricline">Gear <b>'+x[4]+'</b></div><div class="metricline">RPM <b>'+fmt(x[5],0)+'</b></div><div class="metricline">Throttle <b>'+fmt(x[2],0)+'%</b></div><div class="metricline">Brake <b>'+fmt(x[3],0)+'</b></div>');
 return kpis(kpi('Cursor',fmt(state.dist,0)+' m','Integrated lap distance'),kpi('Speed difference',fmt(na[1]-nb[1],0)+' km/h','NOR minus PIA',C[1]),kpi('Gear pair',na[4]+' / '+nb[4],'NOR / PIA',C[2]))+
 card('Speed trace','Hover for values, then move the cursor using the control',plot(series(1),{xLabel:'Distance (m)',yLabel:'km/h',xMin:lo,xMax:hi,yMax:380}))+
 '<div class="grid2">'+driver('Lando Norris · NOR',na,C[1])+driver('Oscar Piastri · PIA',nb,C[2])+'</div>'+
 card('Driver inputs','Throttle percentage by distance',plot(series(2),{xLabel:'Distance (m)',yLabel:'Throttle (%)',xMin:lo,xMax:hi,yMax:100}))+
 note('Brake values are the source signal, which may be binary. Tyre temperatures and fuel are unavailable in these recorded telemetry extracts.');
}
function replayControls(){let f=D.frames[state.frame];return '<div class="section-k">Replay controls</div><h2>Race clock</h2>'+
 '<div class="playrow"><button class="action" data-action="play">'+(state.playing?'Pause':'▶ Play')+'</button><select data-key="rate" aria-label="Playback speed">'+[1,2,4,8].map(n=>opt(n,n+'×',state.rate)).join('')+'</select></div>'+
 range('Frame','frame',0,D.frames.length-1,1,state.frame,'')+
 select('Highlight driver','driver',D.frames.at(-1)[1].map(x=>[x[0],x[0]+' · '+x[1]]))+
 hint('2025 Abu Dhabi · 15-second frames. Playback advances through the recorded timing feed.')+divider+'<button class="ghost" data-action="resetReplay">Restart replay</button>'}
function replayRender(){let [ts,rows]=D.frames[state.frame],r=rows.find(x=>x[0]===state.driver),history=D.frames.slice(0,state.frame+1).map(([t,rs],i)=>[i*15/60,rs.find(x=>x[0]===state.driver)?.[5]??null]);
 let time=new Date(ts*1000).toISOString().slice(11,19);
 return kpis(kpi('Race clock',time,'UTC · reconstructed'),kpi('Selected driver',state.driver,r?'Position '+r[4]:'No sample',C[1]),kpi('Tyre stint',r?.[8]||'—',r?.[7]?'Lap '+r[7]:'Lap unavailable',C[2]))+
 card('Gap history · '+state.driver,'Only fresh interval samples are displayed',plot([{name:state.driver,color:C[1],data:history}],{xLabel:'Minutes from 13:00 UTC',yLabel:'Gap (s)',xMin:0,xMax:(D.frames.length-1)*15/60}))+
 card('Position tower','Select a driver in the controls to follow their timing',table(['Pos','Driver','Team','Gap','Lap','Tyre'],rows.map(x=>[x[4],(x[0]===state.driver?'● ':'')+x[0],x[2],x[5]===null?'—':fmt(x[5],3)+' s',x[7]||'—',x[8]||'—'])))+
 note('As-of reconstruction from timestamped OpenF1 records. Gap samples older than 45 seconds are hidden. Position updates are event-driven and may lag. This is not synchronized broadcast footage.');
}
function lineControls(){return '<div class="section-k">Geometry controls</div><h2>Candidate line</h2>'+
 range('Candidate blend','blend',0,100,5,state.blend,'%')+range('Offset limit','cap',0,4.5,.5,state.cap,' m')+
 range('Inspect sample','point',0,D.line.length-1,1,state.point,'')+hint('Blend the reference and optimized paths. The offset limit clips lateral displacement within the assumed corridor.')+
 divider+'<button class="ghost" data-action="resetLine">Reset geometry</button>'}
function lineRender(){let a=D.line.map((p,i)=>{let dx=p[3]-p[1],dy=p[4]-p[2],len=Math.hypot(dx,dy),k=len?Math.min(state.blend/100,state.cap/len):0;return [p[1]+dx*k,p[2]+dy*k]});
 let b=D.line.map(p=>[p[1],p[2]]),cur=pts=>pts.map((p,i)=>{let u=pts[(i+pts.length-1)%pts.length],v=pts[(i+1)%pts.length],ax=p[0]-u[0],ay=p[1]-u[1],bx=v[0]-p[0],by=v[1]-p[1];return Math.abs(2*(ax*by-ay*bx)/(Math.hypot(ax,ay)*Math.hypot(bx,by)*Math.hypot(v[0]-u[0],v[1]-u[1])||1))});
 let ca=cur(a),cb=cur(b),energy=x=>x.reduce((s,v)=>s+v*v,0)/x.length,delta=(energy(ca)/energy(cb)-1)*100;
 let xs=b.map(p=>p[0]),ys=b.map(p=>p[1]),minx=Math.min(...xs),maxx=Math.max(...xs),miny=Math.min(...ys),maxy=Math.max(...ys),scale=Math.min(620/(maxx-minx),310/(maxy-miny));
 const X=x=>40+(x-minx)*scale,Y=y=>350-(y-miny)*scale,path=pts=>pts.map((p,i)=>(i?'L':'M')+X(p[0]).toFixed(1)+' '+Y(p[1]).toFixed(1)).join(' ')+' Z';
 let p=a[state.point],map='<div class="map"><svg viewBox="0 0 700 390" role="img" aria-label="Selected circuit reference and candidate line"><path d="'+path(b)+'" fill="none" stroke="#334253" stroke-width="'+(12*scale)+'" stroke-linejoin="round"/><path d="'+path(b)+'" fill="none" stroke="#9aa9b9" stroke-width="1.6" stroke-dasharray="5 4"/><path d="'+path(a)+'" fill="none" stroke="#ff514c" stroke-width="3"/><circle cx="'+X(p[0])+'" cy="'+Y(p[1])+'" r="6" fill="#46d7df" stroke="#fff" stroke-width="2"/></svg></div>';
 return kpis(kpi('Curvature energy Δ',fmt(delta,2)+'%','Relative to reference',C[1]),kpi('Distance',fmt(D.line[state.point][0],0)+' m','Selected sample'),kpi('Lateral offset',fmt(Math.hypot(p[0]-b[state.point][0],p[1]-b[state.point][1]),2)+' m','From reference',C[2]))+
 card(currentCircuit().name+' · plan view',currentCircuit().source+' · assumed 12 m corridor',map+legend([['Reference','#9aa9b9'],['Candidate',C[0]],['Selected',C[1]]]))+
 card('Curvature along the line','Absolute discrete curvature',plot([{name:'Reference',color:C[2],data:cb.map((v,i)=>[D.line[i][0],v])},{name:'Candidate',color:C[0],data:ca.map((v,i)=>[D.line[i][0],v])}],{xLabel:'Distance (m)',yLabel:'1/m',formatY:y=>fmt(y,3)}))+
 note('The line is a geometric study using an assumed corridor. It does not model vehicle dynamics, track elevation or lap time. Actual track boundaries may differ. © OpenStreetMap contributors for Barcelona; other outlines: Tomislav Bacinger, MIT license.');
}
const metricNames={overtakes_api:'Overtake records',pit_visits:'Pit visits',mean_stop_seconds:'Mean stationary stop (s)',mean_track_c:'Mean track temperature (°C)',rain_flag_samples:'Rain-flag samples',stints:'Tyre stints'};
const mIndex={overtakes_api:5,pit_visits:4,mean_stop_seconds:3,mean_track_c:6,rain_flag_samples:7,stints:8};
function evidenceControls(){return '<div class="section-k">Evidence controls</div><h2>Season comparison</h2>'+
 select('Measure','seasonMetric',Object.entries(metricNames))+select('Coverage','seasonScope',[['matched','Matched circuits'],['all','All recorded events']])+
 hint('Values are per-event means. Overtakes and rain flags are source records and depend on feed coverage.')}
function evidenceRender(){let idx=mIndex[state.seasonMetric],all=D.season,sets=[2025,2026].map(y=>all.filter(r=>+r[0]===y));
 let common=new Set(sets[0].map(r=>r[2]).filter(c=>sets[1].some(r=>r[2]===c)));
 if(state.seasonScope==='matched')sets=sets.map(a=>a.filter(r=>common.has(r[2])));
 let mean=a=>{let x=a.map(r=>r[idx]).filter(Number.isFinite);return x.length?x.reduce((s,v)=>s+v,0)/x.length:0},a=mean(sets[0]),b=mean(sets[1]);
 let series=sets.map((rs,i)=>({name:String(2025+i),color:C[i],data:rs.map((r,j)=>[j+1,r[idx]])}));
 return kpis(kpi('2025 mean',fmt(a,1),sets[0].length+' events'),kpi('2026 mean',fmt(b,1),sets[1].length+' events',C[1]),kpi('Change',a?fmt((b/a-1)*100,1)+'%':'—','Relative to 2025',C[2]))+
 card(metricNames[state.seasonMetric],'Event sequence within each selected season',plot(series,{xLabel:'Event index',yLabel:metricNames[state.seasonMetric],xMin:1,xMax:Math.max(...sets.map(s=>s.length))}))+
 card('Event records','Circuits and observed values',table(['Season','Event','Circuit',metricNames[state.seasonMetric]],sets.flat().map(r=>[r[0],r[1],r[2],fmt(r[idx],1)])))+
 card('Regulation context','Documented changes from the season research file',D.rules.slice(0,8).map(r=>'<div class="rule"><b>'+esc(r[0])+'</b><p>'+esc(r[1])+'</p><span class="tag">'+esc(r[2])+'</span></div>').join(''))+
 note('Season comparisons are descriptive. Changes in circuits, weather, reporting and sporting rules can all influence the measures. These figures cannot isolate a regulation’s causal effect. Audience figures are not included in these measures.');
}
function auditControls(){return '<div class="section-k">Validation record</div><h2>Abu Dhabi audit</h2>'+hint('Frozen race-day forecast compared with the final classification. The forecast is preserved as issued.')+divider+note('Historical benchmark through Las Vegas: 8 exact winners in 20 races, 18 actual winners in the predicted top three. This is not a guarantee.')}
function auditRender(){let a=D.validation,n=a.length,exact=a.filter(r=>r[1]===r[2]).length,win=a.find(r=>r[2]===1),pred=a.find(r=>r[1]===1),mae=a.reduce((s,r)=>s+Math.abs(r[1]-r[2]),0)/n;
 return kpis(kpi('Predicted winner',pred?.[0]||'—','Race-day snapshot'),kpi('Actual winner',win?.[0]||'—','Final classification',C[1]),kpi('Exact positions',exact+' / '+n,'Across classified entries',C[2]))+
 card('Forecast vs result','Predicted and actual finishing positions',table(['Driver','Predicted','Actual','Position error','Pred. pts','Actual pts'],a.slice().sort((x,y)=>x[1]-y[1]).map(r=>[r[0],r[1],r[2],Math.abs(r[1]-r[2]),r[3],r[4]])))+
 card('Largest position errors','Absolute difference in finishing positions',bars(a.slice().sort((x,y)=>Math.abs(y[1]-y[2])-Math.abs(x[1]-x[2])).slice(0,10).map(r=>[r[0],Math.abs(r[1]-r[2]),Math.abs(r[1]-r[2])+' places']),Math.max(...a.map(r=>Math.abs(r[1]-r[2])))))+
 note('Mean absolute position error: '+fmt(mae,2)+' places. A single race cannot establish a reliable win probability. The historical 40% exact-winner and 90% top-three rates refer to different metrics.');
}
function controls(){
 const f=[backControls,standingsControls,cornerControls,replayControls,lineControls,()=>state.sub==='strategy'?strategyControls():state.sub==='evidence'?evidenceControls():state.sub==='validation'?auditControls():state.sub==='audience'?audienceControls():state.sub==='views'?viewsControls():window.engineControls()];
 $('controls').innerHTML=f[state.view]();
}
function render(){
 const preserved3d=document.getElementById('scene3d');if(preserved3d)preserved3d.remove();
 const f=[backRender,standingsRender,cornerRender,replayRender,lineRender,()=>state.sub==='strategy'?strategyRender():state.sub==='evidence'?evidenceRender():state.sub==='validation'?auditRender():state.sub==='audience'?audienceRender():state.sub==='views'?viewsRender():window.engineRender()];
 $('content').innerHTML=f[state.view]();bindPlots();
 if(preserved3d&&state.view===5&&state.sub==='engineering'){
  const map=$('content').querySelector('.map'),fresh=map?.querySelector('#scene3d');
  if(fresh&&fresh!==preserved3d)fresh.remove();
  map?.appendChild(preserved3d);
 }
 if(state.view===5&&state.sub==='engineering')window.initEngineering();
 if(state.view===5&&state.sub==='strategy'&&!raceAnimRaf)raceAnimRaf=requestAnimationFrame(animateStrategy);
}
function onControl(e){const el=e.target,key=el.dataset.key;if(!key)return;let val=el.type==='range'||['event','edit','p_two','rate'].includes(key)?+el.value:el.value;
 if(key.startsWith('pt')&&/^pt\d+$/.test(key)){state.custom[+key.slice(2)]=val}
 else if(key.startsWith('p_')){let p=state.plans[state.edit],k=key.slice(2);if(k==='two'){p.second=val?Math.min(state.laps-1,p.lap+Math.max(1,Math.floor((state.laps-p.lap)/2))):0}
 else p[k]=val;
 if(p.second&&p.second<=p.lap)p.second=Math.min(state.laps-1,p.lap+1);
 }else if(key.startsWith('eng_')){window.engineSet(key,val)}
 else state[key]=val;
 if(key==='period')state.event=0;
 if(key==='circuit'){state.point=0;state.blend=100;state.cap=4.5}
 if(key==='corner'){state.dist=cornerWindows[val][0]+(cornerWindows[val][1]-cornerWindows[val][0])/2}
 if(key==='laps'){state.rainLap=Math.min(state.rainLap,state.laps);for(let p of state.plans){p.lap=Math.min(p.lap,state.laps-2);if(p.second)p.second=Math.min(state.laps-1,Math.max(p.lap+1,p.second))}}
 if(key==='p_lap'&&state.plans[state.edit].second){let el2=c_p_second;if(el2){el2.min=state.plans[state.edit].lap+1;el2.value=state.plans[state.edit].second;o_p_second.textContent=state.plans[state.edit].second}}
 let out=$('o_'+key);if(out)out.textContent=val+(el.dataset.suffix||'');
 const structural=['period','corner','points','edit','p_two','laps','p_lap','circuit'];
 if(structural.includes(key)&&el.type!=='range')controls();
 if(key==='laps'){$('c_rainLap').max=state.laps}
 if(key==='weight'){let h=$('controls').querySelector('.hint');if(h)h.textContent='Recent form receives the remaining '+(100-val)+'%.'}
 render()
}
document.addEventListener('input',e=>{if(e.target.type==='range')onControl(e)});
document.addEventListener('change',e=>{if(e.target.type!=='range')onControl(e)});
document.addEventListener('change',e=>{if(e.target.id==='sim-compare-plan'){state.comparePlan=+e.target.value;render()}});
document.addEventListener('click',e=>{
 let b=e.target.closest('button');if(!b)return;
 if(b.dataset.view!==undefined){switchView(+b.dataset.view);return}
 if(b.dataset.sub){stop();if(state.sub==='engineering')window.stopEngineering?.();state.sub=b.dataset.sub;renderShell();return}
 let a=b.dataset.action;if(!a)return;
 if(a==='optimize'){b.textContent='Searching…';setTimeout(optimize,20)}
 if(a==='resetStrategy'){Object.assign(state,{wet:0,lateWet:0,rainLap:24,temp:32,pitLoss:22,pitFault:0,laps:58,edit:0,comparePlan:1,plans:[{start:'M',lap:24,next:'H',second:0,last:'H'},{start:'S',lap:17,next:'M',second:40,last:'H'},{start:'H',lap:32,next:'S',second:0,last:'S'},{start:'M',lap:20,next:'H',second:0,last:'H'}]});controls();render()}
 if(a==='resetBack'){Object.assign(state,{weight:60,period:'holdout',event:0});controls();render()}
 if(a==='resetPoints'){Object.assign(state,{points:'modern',standing:'drivers',custom:[25,18,15,12,10,8,6,4,2,1]});controls();render()}
 if(a==='resetLine'){Object.assign(state,{blend:100,cap:4.5,point:0});controls();render()}
 if(a==='resetReplay'){stop();state.frame=0;controls();render()}
 if(a==='play'){if(state.playing){stop()}else{state.playing=true;timer=setInterval(()=>{state.frame=(state.frame+state.rate)%D.frames.length;let s=$('c_frame');if(s){s.value=state.frame;$('o_frame').textContent=state.frame}render()},350)}controls();render()}
 if(a==='strategyPlay'){strategyRunning=!strategyRunning;render()}
 if(a.startsWith('eng_'))window.engineAction(a)
});
$('help').onclick=()=>$('guide').showModal();$('closeGuide').onclick=()=>$('guide').close();
document.addEventListener('DOMContentLoaded',()=>renderShell());


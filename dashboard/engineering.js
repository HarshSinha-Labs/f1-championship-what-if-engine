'use strict';
const eng={front:8,rear:12,susp:5,brake:56,pressure:22,wet:0,tyre:'M',wind:250,windAngle:0,trackTemp:32,yaw:-.55,pitch:.35,playing:true,rate:1,clock:0,dist:0,lap:1,fuel:100,wear:0,history:[],wMode:'streamlines',camera:'3/4 front',setupA:null,setupB:null,pitFault:0,wetLater:0,render:'studio'};
let engRAF=0,engLast=0,engChart=0;
function aero(speed,front=eng.front,rear=eng.rear){
 let q=.5*1.225*(speed/3.6)**2,down=q*(1.5+.045*front+.055*rear),drag=q*(.65+.006*front+.009*rear);
 let cross=Math.abs(Math.sin(eng.windAngle*Math.PI/180));return {down,drag:drag*(1+cross*.08),balance:48+(front-8)*.34-(rear-12)*.29+eng.windAngle*.035,cross}
}
function engModel(){
 let a=aero(250),base=aero(250,8,12),ty={S:-.45,M:0,H:.35,I:1.2,W:2}[eng.tyre];
 let wetPenalty=eng.wet/100*({S:7,M:6,H:6.5,I:1.5,W:1}[eng.tyre]);
 let tireTemp=eng.trackTemp+52,window=({S:[85,105],M:[80,100],H:[75,95],I:[60,90],W:[50,80]})[eng.tyre];
 let tempPenalty=Math.max(0,window[0]-tireTemp, tireTemp-window[1])*.018;
 let delta=-(a.down-base.down)/base.down*2.6+(a.drag-base.drag)/base.drag*1.8+Math.abs(eng.susp-5)*.11+Math.abs(eng.brake-56)*.045+Math.abs(eng.pressure-22)*.11+ty+wetPenalty+tempPenalty;
 return {...a,delta,lap:90+delta,tireTemp,window,tempPenalty}
}
window.engineSet=(k,v)=>{let key=k.slice(4);eng[key]=v};
window.engineControls=()=>{
 const rr=(label,key,min,max,step,suffix)=>range(label,'eng_'+key,min,max,step,eng[key],suffix);
 return '<div class="section-k">Virtual setup</div><h2>Car controls</h2>'+
 rr('Front wing','front',0,20,1,'°')+rr('Rear wing','rear',0,20,1,'°')+
 rr('Suspension stiffness','susp',1,10,.5,' / 10')+rr('Front brake balance','brake',50,62,.5,'%')+
 rr('Tyre pressure','pressure',18,28,.5,' psi')+
 select('Tyre compound','eng_tyre',Object.entries(TY).map(([k,v])=>[k,v.name]),eng.tyre)+
 rr('Track wetness','wet',0,100,5,'%')+rr('Track temperature','trackTemp',10,55,1,' °C')+rr('Wind speed','wind',0,350,5,' km/h')+rr('Wind angle','windAngle',-45,45,1,'°')+
 divider+'<button class="ghost" data-action="eng_reset">Reset setup</button>'+
 hint('Fictional car and simplified model. Drag the car to rotate in Garage or Wind Tunnel.');
};
window.engineRender=()=>{
 let a=engModel(),w=aero(eng.wind),view=state.engView;
 let buttons=['Garage','Circuit','Wind tunnel'].map(v=>'<button data-action="eng_view_'+v.replace(' ','_')+'" class="'+(v===view?'active':'')+'">'+v+'</button>').join('');
 let canvas='<div class="map eng-canvas"><canvas id="scene" class="partcanvas" aria-label="Interactive fictional race car geometry"></canvas><canvas id="scene3d" class="partcanvas webgl-car" aria-label="Interactive 3D fictional race car"></canvas></div>';
 let cockpit='<div class="cockpit"><div class="section-k">Live telemetry</div>'+
 '<div class="speed-dial"><svg viewBox="0 0 160 100"><path d="M22 84 A60 60 0 1 1 138 84" fill="none" stroke="#334453" stroke-width="8" stroke-linecap="round"/><path id="speedArc" d="M22 84 A60 60 0 1 1 138 84" fill="none" stroke="#ff514c" stroke-width="8" stroke-linecap="round" pathLength="100" stroke-dasharray="0 100"/><text id="dialSpeed" x="80" y="59" text-anchor="middle" fill="#e9eff6" font-size="27" font-weight="700">0</text><text x="80" y="75" text-anchor="middle" fill="#94a5b8" font-size="10">KM/H</text></svg></div>'+
 '<div class="metricline">Gear <b id="liveGear">—</b></div><div class="metricline">RPM <b id="liveRPM">—</b></div><div class="metricline">Lap <b id="liveLap">—</b></div>'+
 '<div class="input-meter"><span>Throttle</span><div class="trackbar"><i id="liveThr" style="background:#65d79d;width:0%"></i></div></div>'+
 '<div class="input-meter"><span>Brake</span><div class="trackbar"><i id="liveBrk" style="background:#ff514c;width:0%"></i></div></div>'+
 '<div class="tyre-grid" id="liveTyres"></div><div class="metricline">Fuel <b id="liveFuel">—</b></div><div class="trackbar"><i id="liveFuelBar" style="width:100%;background:#ffc55b"></i></div></div>';
 let scene='<div class="subnav engtabs">'+buttons+'</div>'+(view==='Circuit'?'<div class="cockpit-layout">'+canvas+cockpit+'</div>':canvas)+
 '<div class="row" style="margin-top:10px"><span class="hint">'+(view==='Circuit'?'Fictional circuit · animated simulation':view==='Garage'?(eng.render==='studio'?'Studio render · setup linked · component markers active':'Geometry inspector · drag to rotate · scroll to zoom'):'Drag to rotate · scroll to zoom')+'</span><span class="tag">SIMULATED</span></div>';
 if(view==='Garage')scene+='<div class="playrow" style="margin:8px 0"><button class="ghost '+(eng.render==='studio'?'active':'')+'" data-action="eng_render_studio">Studio render</button><button class="ghost '+(eng.render==='geometry'?'active':'')+'" data-action="eng_render_geometry">Geometry inspector</button></div>';
 if(view==='Wind tunnel')scene+='<div class="wind-controls"><div class="control-group"><span class="label">Flow display</span>'+[['streamlines','Streamlines'],['smoke','Smoke rake'],['forces','Forces']].map(([k,v])=>'<button data-action="eng_mode_'+k+'" class="ghost '+(eng.wMode===k?'active':'')+'">'+v+'</button>').join('')+'</div><div class="control-group"><span class="label">Camera</span>'+['side','3/4 front','rear','top'].map(v=>'<button data-action="eng_camera_'+v.replace(' ','_')+'" class="ghost '+(eng.camera===v?'active':'')+'">'+v+'</button>').join('')+'</div><div class="flow-scale">SLOW <i style="width:'+Math.max(8,eng.wind/3.5)+'%"></i> FAST <b>'+eng.wind+' km/h</b></div></div>';
 if(view==='Garage')scene+='<div class="part-info" id="partInfo"><b>Component inspection</b> · Select a glowing marker on the car to inspect the part.</div>';
 if(view==='Circuit')scene+='<div class="playrow"><button class="action" data-action="eng_play">'+(eng.playing?'Pause':'▶ Play')+'</button>'+[1,2,4].map(n=>'<button class="ghost" data-action="eng_rate_'+n+'">'+n+'×</button>').join('')+'<button class="ghost" data-action="eng_restart">Restart</button></div>'+
 '<div class="legend"><span><i class="dot" style="background:#46d7df"></i>Speed / 350</span><span><i class="dot" style="background:#ffc55b"></i>Throttle</span><span><i class="dot" style="background:#ff514c"></i>Brake</span></div><canvas id="trace" style="width:100%;height:130px"></canvas>';
 let curves=[{name:'Downforce (N)',color:C[1],data:Array.from({length:15},(_,i)=>[i*25,aero(i*25).down])},{name:'Drag (N)',color:C[0],data:Array.from({length:15},(_,i)=>[i*25,aero(i*25).drag])}];
 return card(view,view==='Garage'?(eng.render==='studio'?'Interactive 3D car model · educational simulation':'3D geometry inspector · educational simulation'):view==='Wind tunnel'?'Interactive 3D wind tunnel · educational simulation':'Original conceptual car · educational simulation',scene)+
 kpis(kpi('Estimated lap',fmt(a.lap,2)+' s','Illustrative base 90 s'),kpi('Setup delta',(a.delta>=0?'+':'')+fmt(a.delta,2)+' s','Against default dry setup',C[1]),kpi('Aero balance',fmt(a.balance,1)+'%','Front share at 250 km/h',C[2]))+
 card(view==='Wind tunnel'?'Wind tunnel forces':'Aerodynamic load','At '+eng.wind+' km/h · crosswind '+fmt(eng.windAngle,0)+'°',
 '<div class="grid2">'+kpi('Downforce',fmt(w.down,0)+' N','Vertical load',C[1])+kpi('Drag',fmt(w.drag,0)+' N','Resistance',C[0])+'</div>'+plot(curves,{xLabel:'Speed (km/h)',yLabel:'Force (N)',xMin:0,xMax:350}))+
 (view==='Wind tunnel'?card('Wing angle study','Change either wing on the left to redraw these curves',plot([
 {name:'Lap sensitivity · front',color:C[1],data:Array.from({length:11},(_,i)=>[i*2,90+aero(250,i*2,eng.rear).drag/1500-aero(250,i*2,eng.rear).down/6000])},
 {name:'Lap sensitivity · rear',color:C[0],data:Array.from({length:11},(_,i)=>[i*2,90+aero(250,eng.front,i*2).drag/1500-aero(250,eng.front,i*2).down/6000])}
 ],{xLabel:'Wing angle (°)',yLabel:'Illustrative index',xMin:0,xMax:20})):'' )+
 (eng.setupA||eng.setupB?card('Setup comparison','Save a setup, change the controls, then save another',
 '<div class="grid2">'+['A','B'].map(k=>{let q=eng['setup'+k];return '<div class="setup-snapshot"><b>SETUP '+k+'</b>'+ (q?'<strong>'+fmt(q.lap,2)+' s</strong><span>Front '+q.front+'° · rear '+q.rear+'° · '+TY[q.tyre].name+'</span><button class="ghost" data-action="eng_setup'+k+'">Load setup '+k+'</button>':'<span>Not saved yet</span>')+'</div>'}).join('')+'</div>'+
 '<div class="playrow"><button class="ghost" data-action="eng_saveA">Save current as A</button><button class="ghost" data-action="eng_saveB">Save current as B</button></div>'):'' )+
 note('The illustration and equations are simplified teaching tools. They do not use confidential F1 car specifications or measured aero data. Lap time is an assumed sensitivity estimate.');
};
window.stopEngineering=()=>{if(engRAF)cancelAnimationFrame(engRAF);engRAF=0;engLast=0};
window.engineAction=a=>{
 if(a.startsWith('eng_view_'))state.engView=a.slice(9).replace('_',' ');
 else if(a==='eng_render_studio'||a==='eng_render_geometry')eng.render=a.endsWith('studio')?'studio':'geometry';
 else if(a==='eng_reset'){Object.assign(eng,{front:8,rear:12,susp:5,brake:56,pressure:22,wet:0,tyre:'M',wind:250,windAngle:0,trackTemp:32,yaw:-.55,pitch:.35,wMode:'streamlines',camera:'3/4 front'});controls()}
 else if(a==='eng_play')eng.playing=!eng.playing;
 else if(a.startsWith('eng_rate_'))eng.rate=+a.slice(9);
 else if(a.startsWith('eng_mode_'))eng.wMode=a.slice(9);
 else if(a.startsWith('eng_camera_')){eng.camera=a.slice(11).replace('_',' ');eng.customCamera=false}
 else if(a==='eng_saveA'){eng.setupA={front:eng.front,rear:eng.rear,susp:eng.susp,brake:eng.brake,pressure:eng.pressure,wet:eng.wet,tyre:eng.tyre,lap:engModel().lap}}
 else if(a==='eng_saveB'){eng.setupB={front:eng.front,rear:eng.rear,susp:eng.susp,brake:eng.brake,pressure:eng.pressure,wet:eng.wet,tyre:eng.tyre,lap:engModel().lap}}
 else if(a==='eng_setupA'||a==='eng_setupB'){let x=a.endsWith('A')?eng.setupA:eng.setupB;if(x){Object.assign(eng,x);controls()}}
 else if(a==='eng_restart'){Object.assign(eng,{clock:0,dist:0,lap:1,fuel:100,wear:0,history:[]})}
 render()
};
const box=(x,y,z,l,h,w,col)=>{let v=[[x-l/2,y-h/2,z-w/2],[x+l/2,y-h/2,z-w/2],[x+l/2,y+h/2,z-w/2],[x-l/2,y+h/2,z-w/2],[x-l/2,y-h/2,z+w/2],[x+l/2,y-h/2,z+w/2],[x+l/2,y+h/2,z+w/2],[x-l/2,y+h/2,z+w/2]];return mesh(v,[[0,1,2,3],[4,7,6,5],[0,4,5,1],[3,2,6,7],[0,3,7,4],[1,5,6,2]],col)};
function mesh(v,f,col){return f.map(ids=>({v:ids.map(i=>v[i]),col}))}
function loft(rings,col){let v=rings.flat(),n=rings[0].length,f=[];for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++)f.push([j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i]);f.push(Array.from({length:n},(_,i)=>i));f.push(Array.from({length:n},(_,i)=>(rings.length-1)*n+i));return mesh(v,f,col)}
function bodyRing(x,y,w,h){return Array.from({length:12},(_,i)=>{let a=i*Math.PI/6;return [x,y+Math.cos(a)*h,w*Math.sin(a)]})}
function wheel(x,y,z){
 let f=[],n=28;
 // Rounded black slick casing with inset dark rim and metallic hub.
 let outer=[-.18,-.145,.145,.18].map(d=>Array.from({length:n},(_,i)=>{let a=i*2*Math.PI/n,bulge=d===-.145||d===.145?1.015:1;return [x+.43*Math.cos(a)*bulge,y+.43*Math.sin(a)*bulge,z+d]}));
 f.push(...loft(outer,'#151b22'));
 let rim=[-.185,-.19,.19,.185].map(d=>Array.from({length:20},(_,i)=>{let a=i*2*Math.PI/20;return [x+.265*Math.cos(a),y+.265*Math.sin(a),z+d]}));f.push(...loft(rim,'#697782'));
 f.push(...loft([-.195,.195].map(d=>Array.from({length:16},(_,i)=>{let a=i*2*Math.PI/16;return [x+.12*Math.cos(a),y+.12*Math.sin(a),z+d]})),'#aebbc5'));
 for(let i=0;i<8;i++){let a=i*Math.PI/4;f.push(...tube([x+.11*Math.cos(a),y+.11*Math.sin(a),z-.197],[x+.245*Math.cos(a+.08),y+.245*Math.sin(a+.08),z-.197],.012,'#c0cbd3'))}
 return f
}
function tube(a,b,r,col){
 let d=b.map((v,i)=>v-a[i]),len=Math.hypot(...d);d=d.map(v=>v/len);
 let u=Math.abs(d[1])<.9?[-d[2],0,d[0]]:[0,d[2],-d[1]],ul=Math.hypot(...u);u=u.map(v=>v/ul);
 let v=[d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]];
 let rings=[a,b].map(p=>Array.from({length:8},(_,j)=>p.map((n,i)=>n+r*(u[i]*Math.cos(j*Math.PI/4)+v[i]*Math.sin(j*Math.PI/4)))));
 return loft(rings,col)
}
function wingBox(x,y,z,l,h,w,col,angle){
 let a=angle*Math.PI/180,co=Math.cos(a),si=Math.sin(a);
 return box(x,y,z,l,h,w,col).map(f=>({...f,v:f.v.map(p=>[x+(p[0]-x)*co-(p[1]-y)*si,y+(p[0]-x)*si+(p[1]-y)*co,p[2]])}))
}
function aerofoilWing(x,y,z,span,chord,sweep,col,angle=0){
 let f=[],sections=14,theta=angle*Math.PI/180;
 for(let j=0;j<sections;j++){
  let a=-span/2+span*j/sections,b=-span/2+span*(j+1)/sections;
  let sa=Math.sqrt(Math.max(.1,1-(2*a/span)**2)),sb=Math.sqrt(Math.max(.1,1-(2*b/span)**2));
  let xa=x+sweep*Math.abs(a)/(span/2),xb=x+sweep*Math.abs(b)/(span/2);
  let va=[[xa,y,z+a],[xa+chord*sa,y+.025*sa+Math.sin(theta)*chord*.12,z+a],[xa+chord*.85*sa,y+.015*sa+Math.sin(theta)*chord*.10,z+a],[xa,y+.018*sa,z+a]];
  let vb=[[xb,y,z+b],[xb+chord*sb,y+.025*sb+Math.sin(theta)*chord*.12,z+b],[xb+chord*.85*sb,y+.015*sb+Math.sin(theta)*chord*.10,z+b],[xb,y+.018*sb,z+b]];
  for(let k=0;k<3;k++)f.push({v:[va[k],vb[k],vb[k+1],va[k+1]],col});
 }
 return f
}
function carFaces(){let f=[],red='#e84440',dark='#28323d',white='#d5e0e9';
 // Flat floor, shaped chassis and long, tapered nose.
 f.push(...box(-.02,.18,0,3.45,.10,1.52,'#121a22'));
 let profile=[[-2.13,.075,.07],[-1.95,.105,.09],[-1.70,.135,.11],[-1.38,.18,.13],[-1.02,.23,.16],[-.62,.29,.19],[-.18,.34,.21],[.28,.38,.21],[.72,.35,.19],[1.08,.29,.16],[1.37,.20,.12]],smooth=[];
 for(let i=0;i<profile.length-1;i++)for(let j=0;j<3;j++){let t=j/3;smooth.push(profile[i].map((v,k)=>v+(profile[i+1][k]-v)*t))}smooth.push(profile[profile.length-1]);
 f.push(...loft(smooth.map(([x,w,h])=>bodyRing(x,.43,w,h)),red));
 // Glossy dark spine with a narrow scarlet nose stripe, echoing modern team liveries.
 f.push(...loft(smooth.map(([x,w,h])=>bodyRing(x,.43+h*.64,w*.43,h*.34)),dark));
 f.push(...loft(smooth.filter(([x])=>x<-.64).map(([x,w,h])=>bodyRing(x,.43+h*.91,w*.13,h*.12)),'#ed4b48'));
 // Sidepods taper sharply into the rear bodywork; dark lower floor edge gives separation.
 for(let s of [-1,1]){
  f.push(...loft([[-.55,.38,.48,.13],[ -.2,.43,.59,.19],[.28,.45,.63,.20],[.70,.42,.58,.17],[1.12,.39,.43,.12]].map(([x,y,z,w],i)=>{
   let r=bodyRing(x,y,w,[.09,.16,.18,.16,.10][i]);return r.map(p=>[p[0],p[1],p[2]+s*z])
  }),red));
  // suspension wishbones and mirrors
  for(let [a,b] of [[[-1.35,.42,s*.94],[-.25,.48,s*.49]],[[1.2,.42,s*.94],[.45,.45,s*.58]],[[.02,.63,s*.64],[-.22,.68,s*.76]]])f.push(...tube(a,b,.018,'#8998a5'));
  f.push(...tube([-.34,.78,s*.37],[-.42,.81,s*.70],.025,dark));
  f.push(...box(-.42,.81,s*.70,.16,.055,.10,dark));
  // Fine livery strip and a dark cooling inlet break up the sidepod mass.
  f.push(...tube([-.15,.47,s*.78],[.69,.44,s*.73],.014,'#f2f0e8'));
  f.push(...box(.48,.55,s*.72,.34,.055,.025,'#19232c'));
 }
 // Front and rear wing planes have swept edges and a separate flap element.
 f.push(...aerofoilWing(-2.18,.19,0,2.08,.37,.20,white,eng.front),...aerofoilWing(-2.03,.27,0,1.72,.18,.12,red,eng.front+5));
 for(let s of [-1,1])f.push(...loft([[[ -2.38,.15,s*.86],[-1.97,.15,s*.86],[-1.93,.39,s*.86],[-2.28,.37,s*.86]]],dark));
 f.push(...aerofoilWing(1.63,.91,0,1.48,.34,.10,red,eng.rear),...aerofoilWing(1.72,1.12,0,1.36,.30,.08,white,eng.rear+2));
 for(let s of [-1,1]){
  let z=s*.72,outline=[[1.45,.84,z],[1.91,.84,z],[1.91,1.25,z],[1.80,1.29,z],[1.58,1.24,z],[1.48,1.10,z]];
  f.push({v:outline,col:red});
 }
 // Wheels, compact cockpit, driver helmet, air intake and realistic halo loop.
 for(let x of [-1.35,1.20])for(let z of [-.97,.97])f.push(...wheel(x,.43,z));
 f.push(...loft([bodyRing(-.48,.65,.20,.08),bodyRing(-.25,.67,.26,.12),bodyRing(.17,.67,.24,.12),bodyRing(.39,.62,.18,.08)],dark));
 f.push(...loft([bodyRing(-.12,.77,.10,.10),bodyRing(.02,.81,.14,.13),bodyRing(.18,.77,.10,.10)],'#f3ad4c'));
 f.push(...loft([bodyRing(-.48,.73,.12,.10),bodyRing(-.35,.77,.17,.12),bodyRing(-.20,.73,.14,.10)],'#263540'));
 f.push(...tube([.03,.82,-.27],[.03,1.07,-.27],.035,'#cbd5de'),...tube([.03,.82,.27],[.03,1.07,.27],.035,'#cbd5de'),...tube([.03,1.07,-.27],[.03,1.07,.27],.035,'#cbd5de'),...tube([.03,1.07,0],[.03,.86,0],.04,'#cbd5de'));
 f.push(...loft([bodyRing(.55,.79,.12,.12),bodyRing(.67,.82,.16,.14)],dark));
 return f
}
let faces=carFaces(),faceKey=eng.front+':'+eng.rear;
const parts=[
 ['Front wing',[-2.12,.27,.65],'Shapes airflow near the front wheels and contributes front downforce.'],
 ['Rear wing',[1.68,1.04,.45],'Adds rear downforce and drag. Its angle affects aerodynamic balance.'],
 ['Sidepod',[.35,.62,.68],'Houses cooling and other systems while shaping airflow along the body.'],
 ['Halo',[-.05,1.18,0],'Protects the cockpit area and provides a structural safety element.'],
 ['Floor',[.25,.20,.84],'The underfloor shapes airflow beneath the car and contributes downforce.'],
 ['Tyre',[-1.35,.43,.98],'The tyre transmits braking, acceleration and cornering forces to the track.']
];
let hits=[];
function canvasSize(c){let r=c.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1),w=Math.max(1,r.width),h=Math.max(1,r.height);if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}let ctx=c.getContext('2d');ctx.setTransform(d,0,0,d,0,0);return [ctx,w,h]}
function drawStudioCar(c,t){
 let [g,w,h]=canvasSize(c);g.clearRect(0,0,w,h);g.save();g.scale(w/1000,h/440);
 let metal=g.createLinearGradient(0,80,0,340);metal.addColorStop(0,'#f2f4f6');metal.addColorStop(.22,'#7a8791');metal.addColorStop(.46,'#202b35');metal.addColorStop(.7,'#080d13');metal.addColorStop(1,'#55616b');
 let carbon=g.createLinearGradient(0,150,0,310);carbon.addColorStop(0,'#45525d');carbon.addColorStop(.18,'#171f27');carbon.addColorStop(.62,'#080d13');carbon.addColorStop(1,'#35414a');
 let scarlet=g.createLinearGradient(0,130,0,320);scarlet.addColorStop(0,'#ff8b80');scarlet.addColorStop(.22,'#f04c48');scarlet.addColorStop(.65,'#a91e25');scarlet.addColorStop(1,'#4d1219');
 function p(d,fill,stroke=null,lw=1){g.beginPath();g.moveTo(d[0][0],d[0][1]);for(let i=1;i<d.length;i++){let v=d[i];if(v.length===6)g.bezierCurveTo(...v);else g.lineTo(v[0],v[1])}g.closePath();g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=lw;g.stroke()}}
 function line(points,color='#98a4ac',width=3){g.beginPath();points.forEach((v,i)=>i?g.lineTo(...v):g.moveTo(...v));g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.stroke()}
 // Soft contact shadow keeps the car grounded like a studio product render.
 let glow=g.createRadialGradient(510,328,35,510,328,410);glow.addColorStop(0,'rgba(224,57,53,.18)');glow.addColorStop(.48,'rgba(70,29,31,.10)');glow.addColorStop(1,'rgba(5,8,12,0)');g.fillStyle=glow;g.fillRect(0,0,1000,440);
 g.save();g.filter='blur(13px)';g.beginPath();g.ellipse(510,310,365,31,0,0,Math.PI*2);g.fillStyle='rgba(0,0,0,.8)';g.fill();g.restore();
 // Floor and undertray.
 p([[235,285],[758,286],[802,303],[245,304]],'#101820');line([[248,286],[760,286]],'#707d86',2);
 // Slick tyres with sidewall sheen, rim barrels, hubs and fine spokes.
 for(let [x,y,r] of [[315,249,65],[688,249,65]]){
  let tg=g.createRadialGradient(x-r*.28,y-r*.32,r*.08,x,y,r);tg.addColorStop(0,'#343c44');tg.addColorStop(.58,'#171d24');tg.addColorStop(.88,'#070a0e');tg.addColorStop(1,'#343d45');
  g.beginPath();g.ellipse(x,y,r,r*1.08,0,0,Math.PI*2);g.fillStyle=tg;g.fill();g.strokeStyle='#53606a';g.lineWidth=2;g.stroke();
  g.beginPath();g.ellipse(x,y,r*.52,r*.55,0,0,Math.PI*2);g.fillStyle='#131a21';g.fill();g.strokeStyle='#929da5';g.lineWidth=3;g.stroke();
  g.beginPath();g.ellipse(x,y,r*.34,r*.36,0,0,Math.PI*2);let hub=g.createRadialGradient(x-7,y-8,2,x,y,r*.35);hub.addColorStop(0,'#d8dfe3');hub.addColorStop(.55,'#67747d');hub.addColorStop(1,'#25303a');g.fillStyle=hub;g.fill();
  for(let k=0;k<10;k++){let a=k*Math.PI/5;line([[x+Math.cos(a)*r*.14,y+Math.sin(a)*r*.15],[x+Math.cos(a+.16)*r*.48,y+Math.sin(a+.16)*r*.5]],'#7f8b94',2)}
  g.beginPath();g.arc(x,y,4,0,Math.PI*2);g.fillStyle='#e94c4a';g.fill();
 }
 // Rear wing, sculpted endplates and flap stack.
 let ra=eng.rear*.008;
 p([[190,107],[258,105],[258,178],[238,181],[226,151],[194,147]],scarlet,'#85272c',2);
 p([[226,114],[300,115+ra*20],[300,128+ra*20],[226,127]],metal,'#59636b',1.5);
 p([[231,132+ra*12],[301,133+ra*12],[300,142+ra*12],[230,141+ra*12]],scarlet,'#8c3237',1);
 line([[251,176],[251,216]],'#aab3b9',4);line([[289,177],[280,215]],'#9ba7af',4);
 // Rear engine cover and sidepod volumes; smooth bezier silhouettes.
 p([[276,236],[284,204,296,177,333,165],[365,150,407,151,434,165],[468,178,491,198,503,223],[491,246,463,258,429,265],[365,269,321,263,276,253]],carbon,'#19232c',1.4);
 p([[317,238],[338,205,365,190,405,186],[440,185,468,203,483,230],[456,248,421,254,375,251],[345,251,329,246,317,238]],scarlet);
 // Sidepod, undercut and flowing red edge line.
 p([[357,220],[400,198,450,193,491,205],[523,215,547,234,574,244],[590,250,602,255,613,258],[609,271,587,278,554,277],[494,276,437,266,389,263],[365,256,354,242,357,220]],metal,'#111820',1);
 p([[372,226],[414,208,453,207,485,215],[515,225,535,242,565,251],[541,264,498,259,466,252],[424,244,395,246,372,238]],scarlet);
 p([[486,223],[518,231,543,247,567,251],[548,260,526,258,503,249]],carbon);
 // Cockpit surround, steering fairing and driver helmet.
 p([[449,194],[457,172,477,156,504,155],[527,158,540,176,540,198],[525,216,487,222,462,212]],'#070c12','#737e87',2);
 p([[477,175],[484,158,499,151,512,158],[523,166,521,181,510,186],[492,187,480,184]],scarlet,'#f68e7e',1.5);
 p([[489,165],[505,162],[516,170],[495,174]],'#16212a');
 // Halo: curved titanium structure with a dark central pillar.
 g.beginPath();g.moveTo(458,207);g.bezierCurveTo(469,166,486,147,503,147);g.bezierCurveTo(528,147,548,166,557,204);g.strokeStyle='#aab4bc';g.lineWidth=8;g.lineCap='round';g.stroke();
 line([[503,148],[503,207]],'#87939c',6);line([[493,210],[514,210]],'#4f5c66',4);
 // Long, tapered nose and front suspension arms.
 p([[515,205],[558,205,589,207,615,214],[660,226,713,238,773,251],[822,260,851,266,859,271],[849,280,815,283,779,277],[719,267,671,257,623,251],[578,245,546,238,521,231]],carbon,'#090e13',1);
 p([[538,214],[577,213,603,217,630,224],[678,237,727,248,781,260],[825,269,841,272,849,274],[829,278,802,273,779,270],[717,256,676,246,626,239],[582,233,556,228,538,225]],scarlet);
 p([[626,224],[674,235,722,245,779,258],[822,268,839,271,849,274],[813,273,777,265,725,254],[674,243,645,235,626,230]],'#202b34');
 for(let [a,b] of [[[315,249],[452,214]],[[315,249],[475,250]],[[688,249],[581,214]],[[688,249],[596,256]],[[315,249],[430,205]],[[688,249],[604,204]]])line([a,b],'#7d8992',3);
 // Front wing carries separate main plane and flap; angle follows the wing control.
 let fa=eng.front*.55;
 p([[759,268],[868,278+fa],[892,275+fa],[894,286+fa],[778,283]],metal,'#7a858d',1.4);
 p([[770,282+fa],[886,289+fa],[883,298+fa],[763,291+fa]],scarlet,'#8b3034',1.2);
 p([[791,295+fa],[873,299+fa],[869,307+fa],[782,302+fa]],metal,'#69757d',1.2);
 p([[866,268],[889,265],[891,307],[878,308],[870,294]],scarlet,'#8c3034',1.2);
 line([[792,275],[823,261]],'#a8b2ba',3);line([[807,280],[841,266]],'#a8b2ba',3);
 // Fine dark sidepod intake, livery stripe and a restrained fictional team mark.
 line([[399,233],[466,230],[514,239]],'#f4e9e5',3);line([[397,238],[458,237]],'#e44945',2);
 g.fillStyle='#e7edf0';g.font='700 12px Segoe UI, sans-serif';g.fillText('SECTOR',420,251);g.fillStyle='#8a959d';g.font='8px Segoe UI, sans-serif';g.fillText('RACING',430,261);
 hits=[{x:827,y:283,name:'Front wing',desc:parts[0][2]},{x:248,y:140,name:'Rear wing',desc:parts[1][2]},{x:466,y:236,name:'Sidepod',desc:parts[2][2]},{x:509,y:148,name:'Halo',desc:parts[3][2]},{x:515,y:292,name:'Floor',desc:parts[4][2]},{x:688,y:249,name:'Tyre',desc:parts[5][2]}];
 g.restore();
 // Small inspection targets, kept outside the silhouette for clear hit testing.
 let sx=w/1000,sy=h/440;for(let q of hits){q.x*=sx;q.y*=sy;g.beginPath();g.arc(q.x,q.y,3.5,0,Math.PI*2);g.fillStyle='#46d7df';g.fill();g.strokeStyle='#eaffff';g.lineWidth=1;g.stroke()}
}
function drawCar(c,t){
 let [g,w,h]=canvasSize(c);g.clearRect(0,0,w,h);
 let sc=Math.min(w/7.1,h/3.25)*(eng.zoom||1),cy=h*.66,cx=w*.5;
 let yaw=eng.yaw,pitch=eng.pitch;if(state.engView==='Wind tunnel'){yaw=eng.camera==='side'?0:eng.camera==='top'?.02:eng.camera==='rear'?2.5:-.55;pitch=eng.camera==='top'?1.35:eng.camera==='side'?.12:.35}
 function project(p){let [x,y,z]=p,co=Math.cos(yaw),si=Math.sin(yaw),u=x*co-z*si,d=x*si+z*co,yy=y*Math.cos(pitch)-d*Math.sin(pitch),zz=y*Math.sin(pitch)+d*Math.cos(pitch);return [cx+u*sc,cy-yy*sc,zz]}
 function path(v,close=true){g.beginPath();v.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));if(close)g.closePath()}
 if(state.engView==='Garage'){
  let floor=g.createRadialGradient(cx,cy+sc*.36,sc*.06,cx,cy+sc*.36,sc*1.9);
  floor.addColorStop(0,'rgba(225,62,56,.17)');floor.addColorStop(.42,'rgba(128,39,39,.09)');floor.addColorStop(1,'rgba(8,12,18,0)');
  g.fillStyle=floor;g.fillRect(0,0,w,h);
  g.save();g.translate(cx,cy+sc*.47);g.scale(1,.18);g.filter='blur(12px)';g.beginPath();g.ellipse(0,0,sc*1.95,sc*.34,0,0,Math.PI*2);g.fillStyle='rgba(0,0,0,.62)';g.fill();g.restore();
 }
 if(state.engView==='Wind tunnel'){
  g.lineWidth=1;g.strokeStyle='#354555';
  for(let i=-6;i<=6;i++){path([project([i*.65,0,-3.5]),project([i*.65,0,3.5])],false);g.stroke();path([project([-4,0,i*.55]),project([4,0,i*.55])],false);g.stroke()}
 }
 if(state.engView==='Wind tunnel'){
  let wind=eng.wind,phase=t*.001*(.2+wind/180);
  if(eng.wMode!=='forces'){
   for(let i=0;i<16;i++){
    let z=-1.65+i*.22,y=.24+(i%4)*.27;
    g.beginPath();
    for(let j=0;j<=34;j++){
     let x=-4.5+j*.255,fade=Math.max(0,(x+.8)/2.4),camber=Math.sin((x+1.4)*1.5+z*1.8)*fade*(.025+eng.rear*.003);
     let cross=Math.sin(eng.windAngle*Math.PI/180)*x*.23;
     let p=project([x,y+camber,z+cross]);j?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]);
    }
    g.strokeStyle=eng.wMode==='smoke'?'#d9e4ed50':'#46d7df73';g.lineWidth=eng.wMode==='smoke'?1.7:1.1;g.stroke();
    let x=-4.5+((phase+i*.61)%8.2),fade=Math.max(0,(x+.8)/2.4),camber=Math.sin((x+1.4)*1.5+z*1.8)*fade*(.025+eng.rear*.003);
    let p=project([x,y+camber,z+Math.sin(eng.windAngle*Math.PI/180)*x*.23]);
    g.beginPath();g.arc(p[0],p[1],eng.wMode==='smoke'?2.4:1.8,0,Math.PI*2);g.fillStyle=eng.wMode==='smoke'?'#eff7ffbb':'#b0fbff';g.fill();
   }
  }
  if(eng.wMode==='forces'){
   let f=aero(eng.wind);
   function arrow(a,b,label,val,col){
    let p=project(a),q=project(b);g.strokeStyle=col;g.fillStyle=col;g.lineWidth=3;path([p,q],false);g.stroke();
    let ang=Math.atan2(q[1]-p[1],q[0]-p[0]);g.beginPath();g.moveTo(q[0],q[1]);g.lineTo(q[0]-10*Math.cos(ang-.55),q[1]-10*Math.sin(ang-.55));g.lineTo(q[0]-10*Math.cos(ang+.55),q[1]-10*Math.sin(ang+.55));g.closePath();g.fill();
    g.font='bold 11px Consolas';g.fillText(label+' '+fmt(val,0)+' N',q[0]+6,q[1]-7)
   }
   arrow([-.2,1.55,-.5],[-.2,.64,-.5],'FRONT',f.down*.48,C[1]);
   arrow([1.4,.55,.2],[.44,.55,.2],'DRAG',f.drag,C[0]);
   arrow([.65,1.5,.6],[.65,.61,.6],'REAR',f.down*.52,C[2]);
  }
 }
 let key=eng.front+':'+eng.rear;if(key!==faceKey){faces=carFaces();faceKey=key}
 let projected=faces.map(f=>({v:f.v.map(project),col:f.col}));projected.sort((a,b)=>a.v.reduce((s,p)=>s+p[2],0)/a.v.length-b.v.reduce((s,p)=>s+p[2],0)/b.v.length);
 for(let f of projected){
  path(f.v);
  let a=f.v[0],b=f.v[1],c=f.v[2],nx=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),nz=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  let facing=(ny*.65+nz*.55+nx*.35)/(Math.hypot(nx,ny,nz)||1),light=.78+.22*Math.max(0,facing);
  let rgb=parseInt(f.col.slice(1),16),base=[rgb>>16,(rgb>>8)&255,rgb&255];
  g.fillStyle='rgb('+base.map(v=>Math.max(0,Math.min(255,Math.round(v*light)))).join(',')+')';g.fill()
 }
 hits=[];
 if(state.engView==='Garage'){
  for(let [name,pos,desc] of parts){let p=project(pos);hits.push({x:p[0],y:p[1],name,desc});g.beginPath();g.arc(p[0],p[1],4,0,Math.PI*2);g.fillStyle='#46d7df';g.fill();g.strokeStyle='#eaffff';g.lineWidth=1;g.stroke()}
 }
}
function drawCircuit(c,t){
 let [g,w,h]=canvasSize(c);g.clearRect(0,0,w,h);
 let pts=Array.from({length:240},(_,i)=>{let a=i/240*2*Math.PI;return [w*.5+w*.34*Math.cos(a)*(1+.13*Math.cos(3*a)),h*.5+h*.33*Math.sin(a)*(1+.16*Math.cos(2*a))]});
 function line(){g.beginPath();pts.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath()}
 line();g.strokeStyle='#536577';g.lineWidth=35;g.stroke();line();g.strokeStyle='#273543';g.lineWidth=29;g.stroke();line();g.strokeStyle='#8699ac';g.lineWidth=1;g.setLineDash([5,7]);g.stroke();g.setLineDash([]);
 let idx=Math.floor(eng.dist*240)%240,p=pts[idx],q=pts[(idx+1)%240],angle=Math.atan2(q[1]-p[1],q[0]-p[0]);g.save();g.translate(...p);g.rotate(angle);g.fillStyle='#ff514c';g.beginPath();g.moveTo(12,0);g.lineTo(-9,-6);g.lineTo(-7,6);g.closePath();g.fill();g.restore();
}
let eng3d=null;
function initThreeCar(c){
 if(!window.THREE||!c)return null;
 if(eng3d&&eng3d.canvas===c)return eng3d;
 if(eng3d){eng3d.renderer.dispose();eng3d=null}
 const T=window.THREE,renderer=new T.WebGLRenderer({canvas:c,alpha:true,antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));renderer.setClearColor(0x000000,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.1,100);scene.add(new T.HemisphereLight(0xbfd4e7,0x161b24,1.05));
 const key=new T.DirectionalLight(0xffe8df,2.8);key.position.set(-3,7,5);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.camera.left=-5;key.shadow.camera.right=5;key.shadow.camera.top=5;key.shadow.camera.bottom=-5;key.shadow.bias=-.0002;scene.add(key);
 const fill=new T.DirectionalLight(0x7da5d2,.9);fill.position.set(4,3,-5);scene.add(fill);const rim=new T.DirectionalLight(0xff4b43,1.0);rim.position.set(1,4,4);scene.add(rim);
 const car=new T.Group();scene.add(car);
 const mat=(color,rough=.34,metal=.35)=>new T.MeshPhysicalMaterial({color,roughness:rough,metalness:metal,clearcoat:.55,clearcoatRoughness:.2});
 const carbon=mat('#10161c',.29,.62),red=mat('#e83b3e',.25,.46),dark=mat('#090e13',.38,.25),silver=mat('#aeb9c1',.25,.75),rubber=mat('#101419',.48,.02),rimMat=mat('#8b989f',.22,.82),accent=mat('#d83c3d',.3,.5),glass=new T.MeshPhysicalMaterial({color:'#263a47',metalness:.25,roughness:.18,transparent:true,opacity:.66,clearcoat:1});
 function add(geo,m,parent=car){let o=new T.Mesh(geo,m);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
 function bodyPart(x0,x1,m){
  const profile=[[-2.24,.07,.10],[-2.05,.10,.14],[-1.72,.14,.19],[-1.35,.18,.23],[-.95,.23,.26],[-.48,.28,.31],[0,.31,.36],[.48,.29,.34],[.92,.25,.30],[1.30,.19,.23],[1.58,.12,.16]];
  function interp(x,k){let i=0;while(i<profile.length-2&&profile[i+1][0]<x)i++;let u=(x-profile[i][0])/(profile[i+1][0]-profile[i][0]);u=u*u*(3-2*u);return profile[i][k]+(profile[i+1][k]-profile[i][k])*u}
  const N=90,M=32,positions=[],indices=[];
  for(let i=0;i<=N;i++){let x=x0+(x1-x0)*i/N,w=interp(x,1),h=interp(x,2);for(let j=0;j<=M;j++){let a=j/M*Math.PI*2;positions.push(x,.48+Math.cos(a)*h,Math.sin(a)*w)}}
  for(let i=0;i<N;i++)for(let j=0;j<M;j++){let a=i*(M+1)+j,b=a+M+1;indices.push(a,a+1,b,a+1,b+1,b)}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();return add(geo,m)
 }
 bodyPart(-.79,1.58,carbon);bodyPart(-2.24,-.80,red);
 // Flat floor and narrow side skirts.
 add(new T.BoxGeometry(3.75,.10,1.38),dark).position.set(-.15,.20,0);
 for(const s of [-1,1]){
  const pod=add(new T.SphereGeometry(1,48,32),red);pod.scale.set(.78,.235,.38);pod.position.set(.27,.43,s*.54);
  const rear=add(new T.SphereGeometry(1,40,28),carbon);rear.scale.set(.63,.29,.30);rear.position.set(.82,.58,0);
  const inlet=add(new T.SphereGeometry(1,32,18),dark);inlet.scale.set(.23,.055,.025);inlet.position.set(.44,.53,s*.83);
 }
 // Cockpit bath and driver.
 const seat=add(new T.SphereGeometry(1,40,28),dark);seat.scale.set(.43,.12,.26);seat.position.set(-.22,.72,0);
 const helmet=add(new T.SphereGeometry(1,32,24),accent);helmet.scale.set(.145,.17,.14);helmet.position.set(-.27,.88,0);
 const visor=add(new T.SphereGeometry(1,24,16),glass);visor.scale.set(.11,.055,.145);visor.position.set(-.19,.90,0);
 // Smooth tubing for the halo and suspension arms.
 function tube(points,r,m,parent=car){const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));return add(new T.TubeGeometry(curve,32,r,10,false),m,parent)}
 tube([[-.53,.72,-.26],[-.42,1.07,-.24],[-.12,1.13,0],[-.42,1.07,.24],[-.53,.72,.26]],.035,silver);tube([[-.42,1.07,-.24],[-.42,1.07,.24]],.032,silver);
 function rod(a,b,r=.018,m=silver){let A=new T.Vector3(...a),B=new T.Vector3(...b),d=new T.Vector3().subVectors(B,A);let o=add(new T.CylinderGeometry(r*.75,r,d.length(),10),m);o.position.copy(A).add(B).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o}
 // Four complete slick wheel assemblies with rims, hubs, spoke and brake details.
 const wheels=[];for(const x of [-1.30,1.20])for(const s of [-1,1]){
  const z=s*.93,wheel=new T.Group();car.add(wheel);wheel.position.set(x,.46,z);wheel.userData.part='Tyre';
  const tire=add(new T.CylinderGeometry(.43,.43,.34,64,1),rubber,wheel);tire.rotation.x=Math.PI/2;
  for(const side of [-1,1]){
   const zz=side*.176;const disc=add(new T.CylinderGeometry(.27,.27,.018,48),dark,wheel);disc.rotation.x=Math.PI/2;disc.position.z=zz;
   const ring=add(new T.TorusGeometry(.235,.018,10,48),rimMat,wheel);ring.position.z=zz+side*.012;
   const hub=add(new T.CylinderGeometry(.065,.065,.025,24),silver,wheel);hub.rotation.x=Math.PI/2;hub.position.z=zz+side*.024;
   for(let i=0;i<10;i++){let a=i*Math.PI/5;rod([x+.08*Math.cos(a),.46+.08*Math.sin(a),z+zz],[x+.22*Math.cos(a+.10),.46+.22*Math.sin(a+.10),z+zz],.009,rimMat)}
  }
  wheels.push(wheel);
 }
 // Aerofoil-like curved wing sections, adjustable from the setup sliders.
 function wing(parent,x,y,span,chord,m){let sh=new T.Shape();sh.moveTo(-chord*.58,0);sh.bezierCurveTo(-chord*.25,.045,chord*.25,.045,chord*.53,.018);sh.bezierCurveTo(chord*.38,-.018,-chord*.25,-.02,-chord*.58,0);let geo=new T.ExtrudeGeometry(sh,{depth:span,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.018,bevelThickness:.014});geo.translate(0,0,-span/2);let group=new T.Group();group.position.set(x,y,0);parent.add(group);add(geo,m,group);return group}
 const frontWing=new T.Group();frontWing.position.set(-2.04,.24,0);car.add(frontWing);wing(frontWing,0,0,2.05,.43,silver);wing(frontWing,.13,.075,1.72,.20,red);
 const rearWing=new T.Group();rearWing.position.set(1.62,1.08,0);car.add(rearWing);wing(rearWing,0,0,1.45,.40,red);wing(rearWing,.06,.17,1.30,.29,silver);
 for(const s of [-1,1]){
  const plate=new T.Shape();plate.moveTo(-.24,-.20);plate.lineTo(.24,-.18);plate.lineTo(.24,.16);plate.quadraticCurveTo(.10,.23,-.10,.20);plate.lineTo(-.20,.08);plate.closePath();const ep=add(new T.ExtrudeGeometry(plate,{depth:.035,bevelEnabled:true,bevelSize:.012,bevelThickness:.01,bevelSegments:2}),red);ep.position.set(1.62,.99,s*.70);
  for(const [a,b] of [[[ -1.30,.46,s*.94],[-.45,.53,s*.42]],[[-1.30,.46,s*.94],[-.22,.28,s*.48]],[[1.20,.46,s*.94],[.55,.45,s*.48]],[[1.20,.46,s*.94],[.20,.28,s*.54]]])rod(a,b,.018,silver);
 }
 for(const s of [-1,1]){const frontEnd=new T.Shape();frontEnd.moveTo(-.22,-.06);frontEnd.lineTo(.22,-.06);frontEnd.lineTo(.20,.18);frontEnd.lineTo(-.12,.16);frontEnd.closePath();let ep=add(new T.ExtrudeGeometry(frontEnd,{depth:.035,bevelEnabled:true,bevelSize:.01,bevelThickness:.01,bevelSegments:2}),red);ep.position.set(-2.10,.21,s*1.00)}
 const ground=add(new T.PlaneGeometry(200,200),new T.MeshBasicMaterial({color:'#0b1016'}),scene);ground.rotation.x=-Math.PI/2;ground.position.y=.035;ground.receiveShadow=true;
 const markerGroup=new T.Group();scene.add(markerGroup);const markerPositions=[[-2.03,.30,0],[1.64,1.19,.71],[.30,.53,.80],[-.35,1.13,0],[.15,.23,.65],[-1.30,.46,1.1]];
 parts.forEach((part,i)=>{const m=new T.Mesh(new T.SphereGeometry(.035,16,12),new T.MeshStandardMaterial({color:'#51e2e8',emissive:'#1595a0',emissiveIntensity:1.3}));m.position.set(...markerPositions[i]);m.userData.part=part[0];markerGroup.add(m)});
 const flowGroup=new T.Group();scene.add(flowGroup);let flowDots=[],flowStamp='';
 function flowPoint(u,lane){let x=-3.35+u*6.7,z0=(lane-7)*.19,y0=.33+(lane%4)*.30;let around=Math.exp(-Math.pow((x+.10)/1.5,2));let aeroShape=(eng.front+eng.rear)*.0025+(eng.pressure-22)*.004+(eng.susp-5)*.008+(eng.trackTemp-32)*.001;let compound={S:-.018,M:0,H:.012,I:.025,W:.04}[eng.tyre]||0;let wet=eng.wet/100*.09;let bend=around*(.035+aeroShape+wet+compound)*Math.sin(lane*1.7+eng.windAngle*.02);let cross=Math.sin(eng.windAngle*Math.PI/180)*x*.005;let rise=Math.sin(eng.windAngle*Math.PI/180)*.018*x;return new T.Vector3(x,y0+bend+rise,z0+cross)}
 function buildFlow(){for(const o of flowGroup.children){o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose()}flowGroup.clear();flowDots.length=0;for(let lane=0;lane<15;lane++){let pts=Array.from({length:54},(_,j)=>flowPoint(j/53,lane)),geo=new T.BufferGeometry().setFromPoints(pts),m=new T.LineBasicMaterial({color:eng.wMode==='smoke'?0xcbd5df:0x67dbe7,transparent:true,opacity:eng.wMode==='smoke'?.47:.56});flowGroup.add(new T.Line(geo,m));for(let bead=0;bead<3;bead++){let dot=new T.Mesh(new T.SphereGeometry(.032,12,10),new T.MeshBasicMaterial({color:eng.wMode==='smoke'?0xe5edf2:0x9bf6ff}));dot.userData.lane=lane;dot.userData.phase=bead/3;flowDots.push(dot);flowGroup.add(dot)}}flowStamp=[eng.wMode,eng.wind,eng.windAngle,eng.front,eng.rear,eng.pressure,eng.susp,eng.tyre,eng.trackTemp,eng.wet].join(':')}
 buildFlow();
 const forceGroup=new T.Group();scene.add(forceGroup);
 function forceArrow(dir,origin,length,color){let a=new T.ArrowHelper(dir,new T.Vector3(...origin),length,color,.20,.11);forceGroup.add(a);return a}
 const frontLoad=forceArrow(new T.Vector3(0,-1,0),[-1.75,1.22,0],.70,0x51dce8),rearLoad=forceArrow(new T.Vector3(0,-1,0),[1.30,1.35,0],.66,0xf2ae51),dragLoad=forceArrow(new T.Vector3(1,0,0),[-.25,.82,0],.70,0xf05b55);
 const target=new T.Vector3(0,.55,0);let yaw=2.45,pitch=.30,radius=6.9;
 eng3d={canvas:c,renderer,scene,camera,car,frontWing,rearWing,markerGroup,flowGroup,flowDots,flowPoint,buildFlow,forceGroup,frontLoad,rearLoad,dragLoad,target,get flowStamp(){return flowStamp},set flowStamp(v){flowStamp=v},get yaw(){return yaw},set yaw(v){yaw=v},get pitch(){return pitch},set pitch(v){pitch=v},get radius(){return radius},set radius(v){radius=v}};
 return eng3d;
}
function renderThreeCar(t=0){if(!eng3d)return;const r=eng3d.renderer,c=eng3d.canvas,w=c.clientWidth,h=c.clientHeight;if(!w||!h)return;if(c.width!==Math.round(w*r.getPixelRatio())||c.height!==Math.round(h*r.getPixelRatio()))r.setSize(w,h,false);eng3d.camera.aspect=w/h;eng3d.camera.updateProjectionMatrix();
 if(state.engView==='Wind tunnel'&&!eng.customCamera){let presets={side:[Math.PI/2,.025], '3/4 front':[2.45,.30],rear:[.04,.10],top:[2.45,1.54]},q=presets[eng.camera]||presets['3/4 front'];eng3d.yaw=q[0];eng3d.pitch=q[1]}else{eng3d.yaw=eng.yaw3d??eng3d.yaw;eng3d.pitch=eng.pitch3d??eng3d.pitch}
 eng3d.radius=eng.zoom3d??eng3d.radius;eng3d.camera.position.set(eng3d.target.x+eng3d.radius*Math.cos(eng3d.pitch)*Math.cos(eng3d.yaw),eng3d.target.y+eng3d.radius*Math.sin(eng3d.pitch),eng3d.target.z+eng3d.radius*Math.cos(eng3d.pitch)*Math.sin(eng3d.yaw));eng3d.camera.lookAt(eng3d.target);eng3d.frontWing.rotation.z=eng.front*Math.PI/180*.55;eng3d.rearWing.rotation.z=eng.rear*Math.PI/180*.55;eng3d.markerGroup.visible=state.engView==='Garage'&&eng.render==='studio';
 if(eng3d.flowStamp!==[eng.wMode,eng.wind,eng.windAngle,eng.front,eng.rear,eng.pressure,eng.susp,eng.tyre,eng.trackTemp,eng.wet].join(':'))eng3d.buildFlow();eng3d.flowGroup.visible=state.engView==='Wind tunnel'&&eng.wMode!=='forces';eng3d.forceGroup.visible=state.engView==='Wind tunnel'&&eng.wMode==='forces';
 if(eng3d.flowGroup.visible){let speed=.5+eng.wind/200;eng3d.flowDots.forEach(p=>p.position.copy(eng3d.flowPoint(((t*.0001*speed+p.userData.lane*.071+p.userData.phase)%1+1)%1,p.userData.lane)))}let f=aero(eng.wind),scale=Math.min(1.55,Math.max(.45,eng.wind/250));eng3d.frontLoad.setLength(.42+f.down/10000*scale,.2,.11);eng3d.rearLoad.setLength(.40+f.down/11000*scale,.2,.11);eng3d.dragLoad.setLength(.38+f.drag/7000*scale,.2,.11);r.render(eng3d.scene,eng3d.camera)}
function drawTrace(){let c=$('trace');if(!c)return;let [g,w,h]=canvasSize(c);g.clearRect(0,0,w,h);g.strokeStyle='#344556';for(let i=1;i<4;i++){g.beginPath();g.moveTo(0,h*i/4);g.lineTo(w,h*i/4);g.stroke()}
 for(let [k,col,max] of [[0,C[1],350],[1,C[2],100],[2,C[0],100]]){g.beginPath();eng.history.forEach((r,i)=>{let x=i/119*w,y=h-8-r[k]/max*(h-16);i?g.lineTo(x,y):g.moveTo(x,y)});g.strokeStyle=col;g.lineWidth=2;g.stroke()}}
window.initEngineering=()=>{
 let duplicates=[...document.querySelectorAll('.eng-canvas #scene3d')];duplicates.slice(1).forEach(x=>x.remove());let canvas2d=$('scene'),canvas3d=$('scene3d');if(!canvas2d)return;
 let use3d=(state.engView==='Garage'||state.engView==='Wind tunnel')&&!!window.THREE,resume3d=use3d&&!!engRAF&&eng3d?.canvas===canvas3d;if(!resume3d)window.stopEngineering();
 canvas2d.style.display=use3d?'none':'block';if(canvas3d)canvas3d.style.display=use3d?'block':'none';
 let c=use3d?canvas3d:canvas2d;if(use3d)initThreeCar(canvas3d);if(!c)return;
 let dragging=false,px=0,py=0,moved=false;
 c.onpointerdown=e=>{if(state.engView==='Circuit')return;dragging=true;moved=false;px=e.clientX;py=e.clientY;c.setPointerCapture(e.pointerId)};
 c.onpointermove=e=>{if(!dragging)return;if(Math.abs(e.clientX-px)+Math.abs(e.clientY-py)>2)moved=true;if(use3d){eng.customCamera=true;eng.yaw3d=(eng.yaw3d??eng3d.yaw)+(e.clientX-px)*.008;eng.pitch3d=Math.max(-.05,Math.min(1.35,(eng.pitch3d??eng3d.pitch)+(e.clientY-py)*.005))}else{eng.yaw+=(e.clientX-px)*.009;eng.pitch=Math.max(.05,Math.min(1.1,eng.pitch+(e.clientY-py)*.005))}px=e.clientX;py=e.clientY};
 c.onpointerup=e=>{
  if(dragging&&!moved&&state.engView==='Garage'){
   let name='';
   if(use3d&&eng.render==='studio'){
    const rect=c.getBoundingClientRect(),mouse=new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),ray=new THREE.Raycaster();ray.setFromCamera(mouse,eng3d.camera);name=ray.intersectObjects(eng3d.markerGroup.children,false)[0]?.object.userData.part||''
   }else{let r=c.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,hit=hits.slice().sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];if(hit&&Math.hypot(hit.x-x,hit.y-y)<24)name=hit.name}
   let hit=parts.find(v=>v[0]===name);if(hit&&$('partInfo'))$('partInfo').innerHTML='<b>'+esc(hit[0])+'</b> · '+esc(hit[2]);
  }dragging=false
 };c.onpointercancel=()=>dragging=false;
 c.onwheel=e=>{if(state.engView==='Circuit')return;e.preventDefault();if(use3d)eng.zoom3d=Math.max(5.0,Math.min(9.5,(eng.zoom3d??eng3d.radius)+e.deltaY*.004));else eng.zoom=Math.max(.65,Math.min(1.5,(eng.zoom||1)-e.deltaY*.001))};
 function frame(t){
 if(!c.isConnected)return;
 let dt=engLast?Math.min(.05,(t-engLast)/1000):0;engLast=t;
 if(state.engView==='Circuit'){
 let a=eng.dist*2*Math.PI,corner=(Math.sin(a*3)+1)/2,grip=1-eng.wet/250,aeroGrip=Math.min(1.20,Math.max(.72,1+(aero(250).down-aero(250,8,12).down)/50000)),sp=Math.max(55,(310-185*corner)*grip*aeroGrip-engModel().delta*2),thr=Math.max(0,100-corner*130),br=Math.max(0,(corner-.65)*230);
 if(eng.playing){eng.clock+=dt*eng.rate;eng.dist+=dt*eng.rate*sp/3600/5;if(eng.dist>=1){eng.dist%=1;eng.lap++}eng.fuel=Math.max(0,100-eng.clock*.09);eng.wear=Math.min(100,eng.clock*.12*(eng.tyre==='S'?1.5:1))}
 if(t-engChart>120){engChart=t;eng.history.push([sp,thr,br]);if(eng.history.length>120)eng.history.shift();
 let gear=Math.max(1,Math.min(8,Math.ceil(sp/40))),rpm=6500+sp*15;
 let vals={dialSpeed:fmt(sp,0),liveGear:gear,liveRPM:fmt(rpm,0),liveLap:eng.lap,liveFuel:fmt(eng.fuel,1)+' kg'};
 for(let [k,v] of Object.entries(vals))if($(k))$(k).textContent=v;
 if($('speedArc'))$('speedArc').setAttribute('stroke-dasharray',Math.min(100,sp/350*100)+' 100');
 if($('liveThr'))$('liveThr').style.width=thr+'%';
 if($('liveBrk'))$('liveBrk').style.width=br+'%';
 if($('liveFuelBar'))$('liveFuelBar').style.width=eng.fuel+'%';
 if($('liveTyres'))$('liveTyres').innerHTML=['FL','FR','RL','RR'].map((x,i)=>'<span>'+x+' <b>'+fmt(eng.trackTemp+48+corner*15+i*2-eng.wet*.12,0)+'°</b><small>'+fmt(100-eng.wear,0)+'%</small></span>').join('');
 drawTrace()}
 drawCircuit(c,t)
 }else if(use3d)renderThreeCar(t);else drawCar(c,t);
 engRAF=requestAnimationFrame(frame)
 }if(!resume3d)engRAF=requestAnimationFrame(frame)
};


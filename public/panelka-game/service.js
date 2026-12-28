import * as T from './three.js';
import {shell,coachwork,lights,wheel,axle,tyreRadius,track,finishMaterial,fadeAtEnds} from './vehicles.js';

const {smoothstep:step,euclideanModulo:mod}=T.MathUtils;
const blue=0x1c69ff,red=0xfe3127,amber=0xffa020;
let audio;
// Called synchronously by the opt-in switch. A gain envelope always returns to
// silence, even if a background tab stops requesting animation frames.
export function unlockSirens(enabled){
  if(!enabled){
    if(audio){audio.ctx.close().catch(()=>{});audio=null;}
    return;
  }
  const Context=window.AudioContext||window.webkitAudioContext;
  if(!Context)return;
  try{
    if(!audio){
      const ctx=new Context(),osc=ctx.createOscillator(),gain=ctx.createGain();
      osc.type='triangle';gain.gain.value=0;
      osc.connect(gain);gain.connect(ctx.destination);
      osc.start();audio={ctx,osc,gain};
    }
    audio.ctx.resume().catch(()=>{});
  }catch{ /* Sound is optional, including on devices with blocked audio. */ }
}

function siren(enabled,x,t,police){
  if(!audio)return;
  const {ctx,osc,gain}=audio,now=ctx.currentTime;
  const volume=enabled&&!document.hidden ? .027*(1-step(Math.abs(x),6,62)):0;
  osc.frequency.setTargetAtTime(770+225*Math.sin(t*(police?6:3.9)),now,.045);
  gain.gain.cancelScheduledValues(now);
  gain.gain.setTargetAtTime(volume,now,.08);
  gain.gain.setTargetAtTime(0,now+.12,.06);
}

// A virtual 540 m loop. Each stop has a quadratic braking ramp, a dwell
// and a matching restart. Lost phase is recovered gradually past the stop.
// Sampling by time avoids simulation drift and large jumps after a tab sleeps.
function stop(q,at,hold,recover){
  const u=q-at;
  if(u<=-10)return q;
  if(u<10)return at-(10-u)**2/40;
  if(u<10+hold)return at;
  if(u<30+hold)return at+(u-10-hold)**2/40;
  return q-(20+hold)*(1-step(u,30+hold,recover));
}
const wrap=q=>mod(q+270,540)-270;
// Include the lateral travel of the service van for tyre rotation. Integrate
// the slope of the turn with a small midpoint rule, independent of frame time.
function arcLength(u,approach){
  const step=Math.min(2,Math.max(0,u+1))/24;
  let extra=0;
  for(let i=0;i<24;i++){
    const slope=7.8*Math.PI/(2*approach)*Math.sin(Math.PI*((i+.5)*step-1));
    extra+=Math.hypot(1,slope)-1;
  }
  return extra*step*approach;
}
export function lanes(s,width){
  const area=s.district, court=width/2+12;
  // Keep the van's two turn-in points clear of poles on the 24 m grid.
  const pole=Math.abs(mod(court-Math.min(width*.37,10)+12,24)-12);
  const approach=pole<6.4?15:7.1;
  const rows=[[],[]],cars=[];
  for(let i=0;i<24;i++){
    const slot=i%12,sign=i<12?1:-1;
    let kind='';
    if(sign<0&&slot===1)kind=['ambulance','delivery','','plough'][area];
    if(sign>0&&slot===1)kind=['','police','','bus'][area];
    const car={i,sign,kind,slot,z:0,x:0,speed:0,length:kind==='bus'?9:kind?6:4.6};
    rows[sign===1?0:1].push(car);cars.push(car);
  }
  const response={kind:'response',sign:1,z:0,length:4.6};
  if(area===2)cars.push(response);
  const entrance=s.entrances%2?0:width/s.entrances*.5;
  function sample(time){
    const rush=area===2;
    const emergencyTime=time-(response.delay||0),emergency=wrap(emergencyTime*12-51);
    if(rush)Object.assign(response,{x:emergency,q:emergency,angle:0,distance:emergencyTime*12,brake:false});
    for(const row of rows){
      for(const car of row){
        const t=time-(car.delay||0);
        const {slot,sign,kind}=car;
        let phase=sign>0?-17:-47;
        if(area===1&&sign<0)phase=-court-17-45;
        if(area===3&&sign>0)phase=-70;
        if((area===1&&sign>0)||(area===3&&sign<0))phase=-65;
        // A service slot cannot overtake the adjacent regular slots.
        const q=wrap(phase+45*slot+t*8);
        car.q=q;car.stop=-court;
        let p=q;
        if(kind==='ambulance')p=stop(q,entrance,44,220);
        else if(kind==='delivery')p=stop(q,-court,36,199);
        else if(kind==='bus'){
          p=stop(q,0,29,235);
          p=stop(p,33,29,206);
        }else if(area===0){
          const line=sign*15-5;
          if(slot%4===3)p=stop(q,line,50,218);
          else{
            const crossing=q-sign*15;
            p-=9*(step(crossing,-18,1)-step(crossing,19,63));
          }
        }else if(rush){
          // A moving compression wave reaches each successive car later.
          const wave=q+9*Math.sin(.53*t)-4;
          p-=12*(step(wave,-23,10)-step(wave,28,92));
        }
        car.p=p;
      }
      row.sort((a,b)=>b.q-a.q);
      let lead;
      for(const car of row){
        const {sign,kind,slot}=car,t=time-(car.delay||0);
        if(lead){
          const limit=lead.p-(lead.length+car.length)/2-3;
          // Smooth minimum starts braking before the safety envelope.
          car.p=Math.min(car.p,limit)-Math.max(0,11-Math.abs(car.p-limit))**2/44;
        }
        lead=car;
        const x=sign*car.p;
        let offset=1.91,yaw=0;
        if(kind==='delivery'){
          const u=(x-court)/approach;
          if(Math.abs(u)<1){
            offset+=7.8*Math.cos(u*Math.PI/2)**2;
            yaw=-Math.atan(7.8*Math.PI/(2*approach)*Math.sin(u*Math.PI));
          }
        }else if(rush){
          const giveWay=1-step(Math.abs(x-emergency),6,32);
          const merging=slot%3===0?1-step(car.p,-40,-7):0;
          offset+=.79*Math.max(giveWay,merging);
          if(merging>0&&merging<1&&merging>giveWay)yaw=.03;
        }
        car.x=x;car.z=sign*offset;car.angle=(sign<0?Math.PI:0)+yaw;
        car.distance=car.p-car.q+t*8;
        if(kind==='delivery'){
          const laps=Math.floor((-court-17+t*8+270)/540);
          car.distance+=arcLength((court-x)/approach,approach)+laps*arcLength(1,approach);
        }
      }
    }
  }
  // Estimate instantaneous speed by sampling the same path one fixed step
  // earlier. Brake lights and doors don't depend on frame rate.
  let lastTime;
  return {cars,court,tick(t,walker,streetZ=0){
    // Slow the path clock rather than pinning the body after movement.
    // The existing following-distance constraint then queues cars behind it,
    // with doors, turning wheels and brakes all using the same actual pose.
    const elapsed=t-(lastTime??t);
    const dt=elapsed>0&&elapsed<=.11?elapsed:0;
    lastTime=t;
    for(const c of cars){
      c.yielding=false;
      if(walker&&dt){
        const dz=walker.z-streetZ-c.z;
        const ahead=(walker.x-c.x)*c.sign;
        const stopAt=c.length/2+1.04;
        const lateral=c.kind==='delivery'?4.4:c.kind?2.54:2.26;
        if(ahead>0 && ahead<stopAt+10 && Math.abs(dz)<lateral){
          const drive=step(ahead,stopAt,stopAt+10);
          c.delay=(c.delay||0)+dt*(1-drive);
          c.yielding=true;
        }
      }
      if(!c.yielding&&c.delay)c.delay=Math.max(0,c.delay-.14*dt);
    }
    // A long wait must also stop the virtual clock of every follower.
    // Otherwise its slot passes the stopped slot and reverses the sort
    // order, even though its bumper never reached the crossing. Reserve
    // at least 21 m between phases on the closed loop (45 - 3*8).
    for(const row of rows){
      let lead=row.at(-1);
      for(const car of row){
        car.delay=Math.max(car.delay||0,(lead.delay||0)-3);
        lead=car;
      }
    }
    sample(t-.05);
    for(const c of cars)c.last=c.distance;
    sample(t);
    for(const c of cars){
      c.speed=dt && c.previous!=null ? (c.distance-c.previous)/dt : (c.distance-c.last)*20;
      c.previous=c.distance;
      c.brake=c.speed<6.7;
    }
  }};
}

function van(kind){
  const bus=kind==='bus',plough=kind==='plough',ambulance=kind==='ambulance';
  const {box,quad,finish}=shell(),half=bus?4.5:2.79,w=bus?1.18:1.04;
  const trim=0x252932,glass=0x273c48;
  const base=bus?0x4898b1:plough?0xe37920:0xebece5;
  const stripe=ambulance?0xce3032:bus?0xd4e7e9:plough?0xffbd30:0x529057;
  const h=bus?3.11:2.57,r=bus?.44:.365,a=bus?2.75:1.74;
  box(trim,0,.53,0,half*2,.46,w*1.52);
  // Separate bonnet, cargo body and cab. High side panels leave the
  // wheels and their body-coloured surrounds clear of the skirt.
  const front=bus?half-.19:half-.71, sill=bus?1.31:1.33, crown=h-(bus?.27:.24);
  box(base,0,1.015,0,2*half,.33,2*w);
  box(base,(front-half)*.5,(h+1.18)*.5,0,front+half,h-1.18,w*2);
  // A continuous raked windscreen with rolled corners and a roof brow.
  const wind=(u,t,off=0)=>[half-.093+(front-half+.093)*t-.064*u*u*(1-t)+off,sill+t*(crown-sill),u*w];
  for(let i=0;i<8;i++){
    const u=i*.25-1,U=u+.25;
    const ring=q=>[[half,1.18,q*w],wind(q,0),wind(q,.095),wind(q,.63),wind(q,.87),wind(q,.96),wind(q,1),[front+.07,h-.088,q*w],[front,h,q*w]];
    const A=ring(u),B=ring(U);
    for(let n=0;n<8;n++){
      const c=[base,trim,glass,0x405969,0x577281,trim,base,0xf2eee6][n];
      quad(c,B[n],A[n],A[n+1],B[n+1],0,1.05-.23*u*u);
    }
    quad(trim,wind(U,.12,.012),wind(u,.13,.012),wind(u,.15,.012),wind(U,.14,.012));
  }
  // Driver inset behind the windscreen tint, following the rake of the glass.
  const head=bus?.486:.565;
  for(let i=0;i<10;i++){
    const pt=(j,k)=>wind(-.449+.112*k*Math.cos(j*Math.PI/5),head+.122*k*Math.sin(j*Math.PI/5),.016);
    quad(i<4?0x1d2c35:0x514b49,pt(i,1),pt(i,.005),pt(i+1,.005),pt(i+1,1));
  }
  quad(0x1e2b34,wind(-.224,.156,.016),wind(-.674,.156,.016),wind(-.62,head-.117,.016),wind(-.28,head-.117,.016));
  for(const d of [-1,1]){
    const L=d<0?-1:.919,R=d<0?-.919:1;
    quad(base,wind(R,0,.01),wind(L,0,.01),wind(L,1,.01),wind(R,1,.01));
    const ps=[[front,1.18,d*w],[half,1.18,d*w],wind(d,0),wind(d,1)];
    if(d<0)ps.reverse();
    quad(base,...ps);
    const top=[wind(d,1),[front+.07,h-.088,d*w],[front,h,d*w],[front,crown,d*w]];
    if(d<0)top.reverse();
    quad(base,...top);
  }
  box(0xe4e7e1,(front-half)*.5,h+.015,0,front+half-.15,.046,w*1.86);
  box(trim,-half-.016,1.53,0,.044,1.8,.029);
  box(0xecebe0,-half-.039,.78,0,.043,.15,.57);
  // Narrow, retroreflective digits drawn directly on the vehicle skin.
  function digits(text,x,y,height,col){
    const d=Math.sign(x),s=height/7;
    const glyphs=['1110111','0010010','1011101','1011011','0111010','1101011','1101111','1010010','1111111','1111011'];
    for(let i=0;i<text.length;i++)for(let j=0;j<7;j++){
      if(glyphs[text[i]][j]==='0')continue;
      const hor=j%3===0;
      const z=5.1*(i-(text.length-1)/2)+(hor?0:j%3===1?-1.5:1.5);
      const h=hor?.5:1.5,w=hor?2:.5,Y=hor?3-j:j<3?1.5:-1.5;
      const point=(u,v)=>[x,y+(Y+h*v)*s,-d*(z+w*u)*s];
      quad(col,point(-1,-1),point(1,-1),point(1,1),point(-1,1));
    }
  }
  const fleet=bus?'0038077':ambulance?'0103199':plough?'2007077':'0165199';
  digits(fleet,-half-.063,.78,.101,trim);
  for(const d of [-1,1]){
    box(glass,-half-.022,h-.69,.48*d,.028,.75,.78);
    box(trim,-half-.04,1.25,d*.134,.047,.046,.148);
  }
  box(0xe4e7e1,(front-half)*.5,h,0,front+half-.08,.09,w*1.93);
  box(trim,0,h+.08,0,1.43,.13,1.38);
  if(bus){
    box(0xb9c4c6,-2.14,h+.16,0,2.52,.26,1.54);
    for(let i=0;i<13;i++)box(trim,-3.17+i*.17,h+.294,0,.069,.015,1.17);
    box(trim,front+.096,h-.146,0,.067,.228,1.87);
    digits('38',front+.134,h-.146,.174,0xffcb65);
  }
  for(const side of [-1,1]){
    const z=side*w;
    box(base,0,.61,z*.96,a*2-1,.57,.14);
    for(const d of [-1,1])box(base,d*(half+a+.5)/2,.61,z*.96,half-a-.5,.57,.14);
    box(stripe,0,1.08,z,half*2,.22,.025);
    box(trim,(front-half)*.5,h-.05,z,front+half,.047,.02);
    box(trim,0,.92,z,.9*half*2,.06,.027);
    box(trim,front-1.29,1.53,z,.028,h-.82,.028);
    box(trim,front-1.11,1.25,z,.22,.047,.061);
    for(const d of [-1,1]){
      box(trim,d*a,.887,z,.966,.054,.03);
      for(const q of [-1,1])box(trim,d*a+.49*q,.627,z,.035,.561,.03);
    }
    const sidePane=(c,y,Y,gap,offset)=>{
      const x=t=>wind(side,t)[0]-gap;
      const l=front-1.24+gap,Z=z+side*offset;
      const ps=[[l,y,Z],[x((y-sill)/(crown-sill)),y,Z],[x((Y-sill)/(crown-sill)),Y,Z],[l,Y,Z]];
      if(side<0)ps.reverse();
      quad(c,...ps);
    };
    sidePane(trim,sill,crown,.05,.009);
    sidePane(glass,sill+.053,crown-.043,.103,.012);
    sidePane(0x425969,crown-.31,crown-.043,.103,.016);
    box(trim,front-.29,(sill+crown)/2,z,.031,crown-sill,.04);
    box(0xb1babc,front-1.12,1.269,z+.047*side,.172,.022,.03);
    box(trim,0,.369,z,2*a-1,.084,.093);
    for(const d of [-1,1]){
      box(0xf89722,d*(half-.179),.564,z+.043*side,.129,.054,.03);
      box(trim,d*a-.49,.297,z*.94,.052,.281,.224);
      for(let j=0;j<8;j++){
        const angle=j*Math.PI/8;
        const arc=(t,R)=>[d*a+Math.cos(t)*R,.41+Math.sin(t)*R,z+side*.065];
        const ps=[arc(angle,.50),arc(angle+Math.PI/8,.50),arc(angle+Math.PI/8,.444),arc(angle,.444)];
        if(side<0)ps.reverse();
        quad(trim,...ps);
      }
    }
    box(trim,front+.09,h-.72,z*1.12,.14,.29,.12);
    box(trim,front-.05,h-.58,z*1.07,.42,.045,.18);
    if(bus){
      for(let j=0;j<6;j++){
        if(j===4 && side===1)continue;
        const x=-3.65+j*1.28;
        box(glass,x,2.1,z,1.245,1.29,.033);
        box(0x446172,x,2.595,z,1.24,.306,.04);
        box(trim,x,2.44,z,1.24,.027,.046);
        box(trim,x-.604,2.13,z,.036,1.27,.048);
        for(let l=-1;l<=1;l++)box(0x3e5161,x+l*.343,1.773,z,.257,.398,.041);
        box(trim,x+.29,2.595,z,.037,.31,.04);
        box(0x485b69,x,1.62,z,.961,.184,.043);
      }
      if(side===1){
        box(trim,1.38,1.53,z,1.38,2.38,.051);
        for(let i=0;i<3;i++)box(0xffbf32,1.38,.38+i*.19,z+.04,1.26,.045,.07);
      }
    }else if(ambulance){
      box(stripe,-.89,1.85,z,.84,.21,.03);
      box(stripe,-.89,1.85,z,.21,.84,.031);
      box(0x99aab3,.7,1.77,z,.026,1.57,.026);
    }else{
      for(let i=0;i<4;i++){
        if(plough)box(0xaa5e27,-2.58+i*.89,1.76,z,.081,1.34,.073);
        else box(stripe,-2.36+i*.75,1.85,z,.37,.31+i*.113,.041);
      }
      if(plough)for(let i=0;i<4;i++)box(0xd88936,-1,1.34+i*.31,z,3.45,.059,.084);
    }
    box(trim,half+.023,.821,.69*side,.052,.235,.458);
    box(0xbac7c8,half+.054,.829,.69*side,.017,.163,.409);
    box(0xfff0cc,half+.069,.831,.627*side,.019,.119,.172);
    box(0xe89733,half+.071,.833,.866*side,.025,.136,.049);
    box(0xd52a1c,-half-.025,.78,.74*side,.055,.35,.19);
    box(0xffba39,-half-.061,.896,.74*side,.024,.062,.157);
    box(0xffe6d9,-half-.061,.661,.74*side,.024,.054,.157);
    box(trim,side*half,.429,0,.128,.21,w*2);
    box(0x636b70,side*(half+.064),.488,0,.024,.033,2*w-.12);
  }
  box(trim,half+.03,.92,0,.073,.53,.78);
  for(let j=0;j<4;j++)box(0x889096,half+.073,.74+j*.118,0,.021,.036,.71);
  box(trim,half+.093,.606,0,.024,.159,.59);
  box(0xe4e9e3,half+.12,.606,0,.035,.126,.54);
  digits(fleet,half+.14,.606,.096,trim);
  if(plough){
    box(trim,half+.41,.43,0,.9,.16,.75);
    for(let i=-5;i<=5;i++){
      box(0xe88c1b,half+.76+i*.057,.48,.245*i,.13,.8,.254);
      box(trim,half+.76+i*.057,.11,.245*i,.16,.17,.254);
    }
  }
  return {geo:finish(),r,a,w,h,half};
}

export function service(group,s,center,c,mask){
  const k=c.kind,small=k==='police'||k==='response';
  const warning=small||k==='plough'||k==='ambulance';
  const tint=k==='plough'?amber:blue;
  const rig=new T.Group();
  rig.name=k;
  group.add(rig);
  const model=small?{geo:coachwork(1),r:tyreRadius,a:axle,w:track+.104,h:1.55,half:2.28}:van(k);
  const {geo,r,a,w,h,half}=model;
  const add=(g,m,n=1)=>{
    const mesh=new T.InstancedMesh(g,fadeAtEnds(m,270),n);
    mesh.frustumCulled=false;rig.add(mesh);return mesh;
  };
  const regular=new T.MeshLambertMaterial({vertexColors:true});
  const body=add(geo,small?finishMaterial(s.night):regular);
  if(small){
    body.setColorAt(0,new T.Color(0xe5e8e8));
    add(lights(true),new T.MeshBasicMaterial({vertexColors:true}));
  }
  const fittings=shell(),m=new T.Matrix4();
  for(const d of [-1,1]){
    if(small){
      fittings.box(k==='police'?0x144db8:0xb62428,0,.81,.92*d,3.98,.193,.018);
      fittings.box(0xdac671,0,.78,.932*d,.2,.24,.02);
    }
    if(warning)fittings.box(0x282e39,.04,h+.111,d*.32,.3,.09,.69);
  }
  if(warning)add(fittings.finish(),regular);
  if(s.quality>1||k==='bus'){
    const plate=document.createElement('canvas');
    plate.width=384;plate.height=64;
    const pen=plate.getContext('2d');
    pen.fillStyle=small?k==='police'?'#134dae':'#bd302c':k==='bus'?'#191c1e':'#f1efe6';
    pen.fillRect(0,0,384,64);
    pen.fillStyle=k==='bus'?'#ffbf63':small?'white':k==='ambulance'?'#aa2621':'#254a35';
    pen.font='bold 47px sans-serif';pen.textAlign='center';
    pen.fillText(({bus:'38   СТАНЦИЯ',police:'ПОЛИЦИЯ',response:'МЧС   112',plough:'СНЕГ   07',delivery:'ДОСТАВКА',ambulance:'СКОРАЯ  103'})[k],192,49,360);
    const map=new T.CanvasTexture(plate);
    map.colorSpace=T.SRGBColorSpace;
    const scale=small?1.12:k==='bus'?1.91:1.55;
    const title=add(new T.PlaneGeometry(scale,scale/6),new T.MeshBasicMaterial({map}),2);
    for(const side of [-1,1]){
      m.makeRotationY(side===1?0:Math.PI).setPosition(small?0:-1,small?.81:k==='bus'?2.58:1.296,side*(small?.948:w+.054));
      title.setMatrixAt(side===1?0:1,m);
    }
  }
  const tyres=add(wheel(s.quality===1),regular,4);
  const doors=k==='bus'&&add(new T.BoxGeometry(.64,2.32,.08),new T.MeshPhongMaterial({color:0x334950}),2);
  const shadow=add(new T.PlaneGeometry(half*2+2,w*3.4).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:mask,color:0,depthWrite:false,transparent:true,opacity:.79}));
  shadow.position.y=.045;
  const beacon=(warning||k==='delivery')&&add(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),2);
  const tracks=[];
  if(k==='plough'&&s.season===2){
    for(const side of [-1,1]){
      const strip=new T.Mesh(new T.PlaneGeometry(1,.28).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:0x44484a}));
      strip.position.set(0,.026,center-1.91+side*.92);
      group.add(strip);tracks.push(strip);
    }
  }
  const projections=[];
  if(warning){
    for(const wall of [false,true]){
      const plane=new T.Mesh(new T.PlaneGeometry(1,1),
        new T.MeshBasicMaterial({map:mask,color:tint,blending:T.AdditiveBlending,depthWrite:false,transparent:true}));
      if(!wall)plane.rotation.x=-Math.PI/2;
      plane.scale.set(wall?7:9,wall?4:5,1);
      group.add(plane);projections.push(plane);
    }
  }
  const shade=new T.Color(),mirror=new T.Vector3(-1,1,-1),size=new T.Vector3().setScalar(r/tyreRadius);
  let open=0;
  return (t,night,wet)=>{
    const {x,z,angle,distance}=c;
    rig.position.set(x,c.lift||0,center+z);
    rig.rotation.y=angle;
    for(let i=0;i<4;i++){
      m.makeRotationZ(-distance/r);
      if(i>=2)m.scale(mirror);
      m.scale(size);
      m.setPosition(i%2?-a:a,r,(i<2?1:-1)*(w-.105));
      tyres.setMatrixAt(i,m);
    }
    tyres.instanceMatrix.needsUpdate=true;
    if(doors){
      open=c.speed<.05?step(c.q,10,16)*(1-step(c.q,33,39))+
        step(stop(c.q,0,29,235),43,49)*(1-step(stop(c.q,0,29,235),66,72)):0;
      for(let j=0;j<2;j++)doors.setMatrixAt(j,m.makeTranslation(1.38+(j?1:-1)*(.329+.62*open),1.53,w+.087));
      doors.instanceMatrix.needsUpdate=true;
      rig.userData.doorOpen=open;
    }
    for(const strip of tracks){
      const end=Math.max(-265,x-half);
      strip.scale.x=Math.max(.001,265-end);
      strip.position.x=(end+265)/2;
    }
    if(!beacon)return;
    const reduced=s.reducedFlash??matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pulse=reduced ? .42 : .5+.5*Math.sin(t*8);
    for(let i=0;i<2;i++){
      const p=i?1-pulse:pulse;
      if(warning){
        beacon.setMatrixAt(i,m.makeScale(.279,.156,.54).setPosition(0,h+.207,i?.34:-.34));
        shade.set(i&&small?red:tint).multiplyScalar(.16+p*1.77);
      }else{
        beacon.setMatrixAt(i,m.makeScale(.069,.14,.172).setPosition(half*(i?1:-1),.974,w*.835));
        shade.set(amber).multiplyScalar(x> -c.stop+2&&x< -c.stop+26 ? .18+1.42*pulse:.085);
      }
      beacon.setColorAt(i,shade);
    }
    beacon.instanceColor.needsUpdate=beacon.instanceMatrix.needsUpdate=true;
    if(!warning)return;
    for(const [j,plane] of projections.entries()){
      plane.position.set(x,j?2.16:.052,j?center-7.84:center+z);
      plane.material.color.set(tint);
      if(small)plane.material.color.lerp(shade.set(red),1-pulse);
      const power=small?.83:pulse;
      plane.material.opacity=(j?.17:.21+wet*.12)*(.24+.76*night)*power;
      plane.visible=Math.abs(x)<(j?s.entrances*7:250);
    }
    if(k!=='plough')siren(s.sirens&&c.speed>.1,x,t,small);
  };
}

export function fixtures(group,s,center,court){
  const {box,finish}=shell();
  let child;
  if(s.district===0){
    for(let i=-5;i<=5;i++) box(0xe9e6d6,15,.035,center+i*.665,3.12,.018,.35);
    for(const x of [8,22]){
      for(let i=-4;i<=4;i++)box(0x303335,x+i*.24,bump(x+i*.24)/2,center,.24,bump(x+i*.24),7.37);
      for(let i=-4;i<=4;i++)box(0xe4b34b,x,.137,center+i*.82,.59,.017,.32);
    }
    for(const side of [-1,1]){
      box(0x5d6266,15.9,1.42,center+side*4.06,.08,2.8,.08);
      box(0xb3d538,15.9,2.52,center+side*4.06,.055,.86,.86);
      box(0x145eab,15.9,2.52,center+side*4.06,.07,.698,.698);
      for(let i=0;i<6;i++)box(0xfdfdfb,15.9,2.29+i*.083,center+side*4.06,.077,.082,.55-i*.084);
    }
    child=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshLambertMaterial(),24);
    child.frustumCulled=false;
    child.instanceMatrix.setUsage(T.DynamicDrawUsage);
    child.name='schoolCrossing';
    group.add(child);
  }
  if(s.district===1){
    box(0x777470,court,-.024,center-9,24,.067,11);
    for(const d of [-1,1]){
      box(0xafa79b,court+4*d,.078,center-10,.075,.016,4.7);
      box(0x734a36,court+2*d,.51,center-13,1.5,1.02,1.03);
      box(0xddd2bb,court+2*d,1.32,center-13,.87,.61,.8);
    }
  }
  if(s.district===3){
    // Meet the station's three-metre pavement at x=32, eleven metres
    // from the road centre. Leave the shelter and both parking bays clear.
    box(0x9b948b,32,-.016,center+8.64,3,.037,5.08);
    box(0x9b948b,33,-.014,center+6.6,7,.037,1.52);
    for(const stop of [0,33]){
      const z=center+5.73;
      box(0x547684,stop,2.59,z,5.6,.126,1.58);
      box(0x8da2a5,stop,1.52,z+.69,5.3,1.79,.058);
      box(0x734933,stop,.62,z+.185,3.32,.116,.44);
      for(const d of [-1,1])box(0x415767,stop+d*2.52,1.36,z+.59,.115,2.46,.11);
      box(0x2d6c9e,stop-2.27,2.16,z+.2,.097,.87,.75);
      box(0xeeeee8,stop-2.27,2.16,z+.2,.111,.52,.57);
      for(let i=-4;i<=4;i++)box(0xe3b947,stop+i*1.32,.041,center+3.54,.97,.014,.101);
    }
  }
  const pose=new T.Object3D(),color=new T.Color();
  let painted=false;
  const mesh=new T.Mesh(finish(),new T.MeshLambertMaterial({vertexColors:true}));
  mesh.receiveShadow=true;group.add(mesh);
  return t=>{
    if(!child)return;
    const cycle=mod(t-10.45,22.5),progress=Math.min(1,cycle/5.81);
    const dir=mod(t-10.45,45)<22.5?1:-1;
    const z=dir*(progress*9.4-4.7);
    child.position.set(15,.045+.094*step(Math.abs(z),3.7,4.1),center+z);
    child.rotation.y=dir===1?0:Math.PI;
    // The pupil waits on dry pavement for the next pair of yielding cars.
    // The stride spans the same duration as the crossing reservation.
    const phase=progress*Math.PI*16, stride=Math.sin(phase), bounce=.037*stride**2;
    let used=0;
    function part(x,y,z,rx,ry,rz,tint,angle=0){
      pose.position.set(x,y+bounce,z);
      pose.rotation.x=angle;pose.scale.set(rx,ry,rz);
      pose.updateMatrix();
      child.setMatrixAt(used,pose.matrix);
      if(!painted)child.setColorAt(used,color.set(tint));
      used++;
    }
    const coat=0xb3432a,trousers=0x20344c,skin=0xd4a180,cap=0xedb34a;
    part(0,.914,0,.197,.318,.142,coat);
    part(0,.755,0,.18,.097,.124,trousers);
    part(0,1.284,.017,.106,.133,.105,skin);
    part(0,1.373,0,.122,.088,.126,cap);
    part(0,1.35,.094,.12,.021,.085,cap);
    part(0,.942,-.151,.155,.224,.103,0x293d5d);
    part(0,.924,-.239,.104,.018,.024,0xf5c873);
    for(const side of [-1,1]){
      const thigh=side*.51*stride;
      const shin=thigh-.52*Math.max(0,side*Math.cos(phase))*Math.abs(stride);
      const knee=.749-.332*Math.cos(thigh),forward=.332*Math.sin(thigh);
      const foot=knee-.329*Math.cos(shin),toe=forward+.329*Math.sin(shin);
      part(side*.083,(.749+knee)/2,forward/2,.081,.217,.078,trousers,-thigh);
      part(side*.083,(knee+foot)/2,(forward+toe)/2,.068,.207,.063,trousers,-shin);
      part(side*.083,foot-.028,toe+.033,.072,.062,.123,0x261f20);
      const arm=-thigh*.75;
      part(side*.188,.93,.165*Math.sin(arm),.061,.208,.065,coat,-arm);
      part(side*.193,.729,.339*Math.sin(arm),.054,.077,.056,skin);
    }
    child.count=used;
    child.instanceMatrix.needsUpdate=true;
    painted=true;
  };
}

export function bump(x){
  const d=Math.min(Math.abs(x-8),Math.abs(x-22));
  return .132*(1-step(d,.13,1.28));
}

import * as T from './three.js';
import { districts } from './geography.js';

const { clamp, lerp } = T.MathUtils;
const tau = 2*Math.PI;
const angle = a => Math.atan2(Math.sin(a),Math.cos(a));
const keys = {
  KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',ArrowUp:'up',ArrowDown:'down',
  ArrowLeft:'left',ArrowRight:'right',KeyQ:'turnLeft',KeyE:'turnRight',ShiftLeft:'run',ShiftRight:'run'
};
const letters = {w:'KeyW',ц:'KeyW',s:'KeyS',ы:'KeyS',a:'KeyA',ф:'KeyA',d:'KeyD',в:'KeyD',
  q:'KeyQ',й:'KeyQ',e:'KeyE',у:'KeyE',shift:'ShiftLeft'};

// Rasterise once per walk. Keep the OSM street layer in the same world axes
// as geography.js. The central lot, paths and river use the adapted 3D layout.
function districtPlan({district,width,depth}){
  const tile=document.createElement('canvas');
  tile.width=tile.height=1536;
  const data=districts[district],ctx=tile.getContext('2d');
  ctx.translate(768,768);
  ctx.scale(1.25,1.25);
  ctx.fillStyle='#283933';
  ctx.fillRect(-615,-615,1230,1230);
  ctx.lineCap=ctx.lineJoin='round';
  function line(a,start,width,color){
    ctx.beginPath();
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.moveTo(a[start],a[start+1]);
    for(let i=start+2;i<a.length;i+=2)ctx.lineTo(a[i],a[i+1]);
    ctx.stroke();
  }
  for(const a of data.water)line(a,1,a[0],'#27677e');
  for(const a of data.ground){
    const road=a.slice();
    for(let i=1;i<road.length;i+=2){
      road[i+1]+=(depth/2-7)*(1-T.MathUtils.smoothstep(Math.abs(road[i+1]-15),0,13))*
        (1-T.MathUtils.smoothstep(Math.abs(road[i]),270,290));
    }
    line(road,1,road[0]+1,road[0]>4?'#909792':'#56635f');
  }
  for(const a of data.bridges)line(a,1,a[0]+1,'#a4aaa8');
  ctx.fillStyle='#515960';
  for(const a of data.buildings){
    if(a[0]<=0)continue;
    ctx.beginPath();
    ctx.moveTo(a[1],a[2]);
    for(let i=3;i<a.length;i+=2)ctx.lineTo(a[i],a[i+1]);
    ctx.fill();
  }
  const front=depth/2;
  ctx.fillStyle='#334039';
  ctx.fillRect(-width/2-34,-front-17,width+68,depth+48);
  for(const side of [-1,1]){
    ctx.fillStyle='#5e6569';
    ctx.fillRect(side*(width/2+62)-25,-7.5,50,15);
  }
  // The mapped footprints leave a central area free for the editable lot.
  // Show its walkways, public facilities and the metro or train platform.
  const path='#79867a';
  ctx.fillStyle='#5e6569';
  ctx.fillRect(-width/2-77.5,district===2?-26:-35,39,14);
  ctx.fillRect(width/2+40,district===2?-26:-36,30,14);
  ctx.fillRect(-80,39,46,14);
  for(const side of [-1,1]){
    const x=side*(width/2+21);
    line([x,-front-12,x,front+8],0,2,path);
    line([side*39,33,side*143,33],0,2,path);
  }
  for(const x of [-25,32])line([x,front+16,x,front+35],0,3,path);
  line([-53,front+35,53,front+35],0,6,path);
  if(district!==3)ctx.fillRect(-31,front+40,14,10);
  if(district===1){
    ctx.fillRect(-6,-105,57,38);
    ctx.fillRect(17,front+40,32,5);
    ctx.fillRect(17,front+49,32,2);
  }
  if(district===2){
    line([-350,-53,350,-53],0,14,'#939a9b');
    for(const x of [16,39])ctx.fillRect(x,front+40,11,10);
  }
  line([-270,front+8,270,front+8],0,10,'#98a19e');
  line([-41,front+25.9,41,front+25.9],0,2,'#79867a');
  line([-74,-front-12,74,-front-12],0,3,'#79867a');
  ctx.fillStyle='#957858';
  ctx.fillRect(-5,front+15,22,10);
  if(district===3)line([-10,front+46,100,front+46],0,3,'#a2917d');
  ctx.fillStyle='#e49a70';
  ctx.fillRect(-width/2,-front,width,depth);
  return tile;
}

function createMap(spawn){
  const tile=districtPlan(spawn), canvas=document.getElementById('walkMap');
  const label=document.getElementById('walkMetres');
  const ctx=canvas.getContext('2d'), r=canvas.width/2;
  const rail=spawn.district===3, fromIntro=spawn.fromIntro??(document.body.dataset.step==='intro');
  const stationX=rail?32:-24,stationZ=spawn.depth/2+(rail?42:43);
  let previous='',previousX,previousZ,previousAngle,previousYaw;
  return (pose,heading)=>{
    if(Math.hypot(previousX-pose.x,previousZ-pose.z)<.18 && Math.abs(previousAngle-heading)<.005 && Math.abs(previousYaw-pose.yaw)<.02)return;
    previousX=pose.x;previousZ=pose.z;previousAngle=heading;previousYaw=pose.yaw;
    const dx=spawn.x-pose.x,dz=spawn.z-pose.z,dist=Math.hypot(dx,dz);
    const text=Math.round(dist)+' м';
    if(previous!==text)label.textContent=previous=text;
    ctx.save();
    ctx.translate(r,r);
    ctx.fillStyle='#283933';ctx.fillRect(-r,-r,r*2,r*2);
    ctx.save();
    ctx.rotate(heading+Math.PI);
    const radius=95;
    ctx.scale(r/radius,r/radius);
    ctx.drawImage(tile,768+pose.x*1.25-radius*1.25,768+pose.z*1.25-radius*1.25,
      2.5*radius,2.5*radius,-radius,-radius,radius*2,radius*2);
    const sx=stationX-pose.x,sz=stationZ-pose.z;
    if(Math.hypot(sx,sz)<radius-9 && Math.hypot(sx,sz)>14){
      ctx.save();
      ctx.translate(sx,sz);ctx.rotate(-heading-Math.PI);
      ctx.beginPath();ctx.arc(0,0,9,0,tau);ctx.fillStyle=rail?'#3385b4':'#c6493c';ctx.fill();
      ctx.fillStyle='#fff';
      if(rail){
        ctx.fillRect(-4.4,-5.7,8.8,9);
        ctx.fillStyle='#3385b4';ctx.fillRect(-3,-4.2,6,3.8);
        ctx.strokeStyle='#fff';ctx.lineWidth=1.3;
        ctx.beginPath();ctx.moveTo(-2,3);ctx.lineTo(-4,5);ctx.moveTo(2,3);ctx.lineTo(4,5);ctx.stroke();
      }else{
        ctx.strokeStyle='#fff';ctx.lineWidth=2.1;ctx.lineJoin='round';
        ctx.beginPath();ctx.moveTo(-5,4);ctx.lineTo(-3.6,-4);ctx.lineTo(0,2);
        ctx.lineTo(3.6,-4);ctx.lineTo(5,4);ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
    // Heading points up. The house stays on the rim when beyond map range.
    const bearing=heading-Math.atan2(dx,dz);
    const reach=clamp(dist*r/radius,39,r-20);
    if(dist>5){
      ctx.save();
      ctx.translate(Math.sin(bearing)*reach,-Math.cos(bearing)*reach);
      ctx.fillStyle='#fef5e7';ctx.beginPath();ctx.arc(0,0,17,0,tau);ctx.fill();
      ctx.fillStyle='#38211b';
      if(fromIntro){
        ctx.beginPath();ctx.arc(0,-3,8.5,Math.PI*.2,Math.PI*.8,true);
        ctx.lineTo(0,12);ctx.fill();
        ctx.fillStyle='#fef5e7';ctx.beginPath();ctx.arc(0,-3,3,0,tau);ctx.fill();
      }else{
        ctx.beginPath();ctx.moveTo(-11,0);ctx.lineTo(0,-10);ctx.lineTo(11,0);
        ctx.lineTo(8,0);ctx.lineTo(8,8);ctx.lineTo(2,8);ctx.lineTo(2,2);
        ctx.lineTo(-2,2);ctx.lineTo(-2,8);ctx.lineTo(-8,8);ctx.lineTo(-8,0);ctx.fill();
      }
      ctx.restore();
    }
    const cone=ctx.createRadialGradient(0,0,1,0,0,r*.85);
    cone.addColorStop(0,'#fff8df55');cone.addColorStop(1,'#fff8df00');
    ctx.fillStyle=cone;ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,r*.85,-2.14,-1);ctx.fill();
    ctx.rotate(heading-pose.yaw);
    ctx.fillStyle='#ff6c29';ctx.strokeStyle='#fff9ee';ctx.lineWidth=4;ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(12,12);ctx.lineTo(0,7);ctx.lineTo(-12,12);
    ctx.closePath();ctx.stroke();ctx.fill();
    ctx.restore();
  };
}

export function createRoam(canvas,camera){
  const stick=document.getElementById('walkStick'),run=document.getElementById('walkRun');
  const held=new Set(),look=new Map(),pivot=new T.Vector3(),eye=new T.Vector3();
  const profile={walking:false};
  const pose={x:0,y:0,z:0,yaw:0,speed:0,stride:0,running:false,arm:0};
  let spawn,drawMap,listeners,heading,pitch,zoom,stickId,analogX=0,analogY=0;
  let sprint=false,vx=0,vz=0,blocked=false,first=false;
  function sprintState(on){
    sprint=on;run.setAttribute('aria-pressed',String(on));
  }
  function releaseStick(){
    stickId=null;
    analogX=analogY=0;
    stick.firstElementChild.style.transform='';
    stick.classList.remove('moving');
  }
  function clear(){
    releaseStick();
    look.clear();held.clear();
    vx=vz=0;
    sprintState(false);
  }
  function reset(){
    if(!spawn)return;
    clear();
    first=true;
    heading=spawn.yaw;
    pitch=spawn.pitch??.17;
    zoom=1;
    Object.assign(pose,{x:spawn.x,y:spawn.y,z:spawn.z,yaw:heading,speed:0,stride:0,running:false,arm:0});
  }
  function leave(){
    listeners?.abort();
    listeners=null;
    clear();
    spawn=drawMap=null;
    profile.walking=false;
  }
  function enter(start){
    leave();
    spawn=start;
    drawMap=createMap(start);
    reset();
    profile.walking=true;
    listeners=new AbortController();
    const on=(node,type,handler)=>node.addEventListener(type,handler,
      {capture:true,passive:false,signal:listeners.signal});
    const eat=e=>{e.preventDefault();e.stopImmediatePropagation();};
    function key(e){
      if(e.type==='keydown' && (e.ctrlKey||e.altKey||e.metaKey||
        !document.getElementById('walkWeather').hidden))return;
      const code=keys[e.code]?e.code:letters[e.key.toLowerCase()]||e.key;
      if(!keys[code])return;
      eat(e);
      if(e.type==='keyup')held.delete(code);
      else if(!e.repeat)held.add(code);
    }
    on(window,'keydown',key);on(window,'keyup',key);
    on(window,'blur',clear);
    on(window,'pagehide',clear);
    on(window,'orientationchange',clear);
    on(document.getElementById('walkWeatherButton'),'click',clear);
    on(document,'visibilitychange',clear);
    on(run,'click',()=>sprintState(!sprint));
    function pad(e){
      if(e.pointerId!==stickId)return;
      eat(e);
      const rect=stick.getBoundingClientRect();
      const dx=e.clientX-rect.x-rect.width*.5,dy=e.clientY-rect.y-rect.height*.5;
      const reach=rect.width*.32;
      const length=Math.hypot(dx,dy);
      const factor=clamp((length/reach-.1)/.9,0,1)/Math.max(1,length);
      analogX=dx*factor;analogY=-dy*factor;
      stick.firstElementChild.style.transform='translate('+analogX*reach+'px,'+(-analogY*reach)+'px)';
    }
    on(stick,'pointerdown',e=>{
      if(stickId!=null)return;
      stickId=e.pointerId;
      if(e.isTrusted)stick.setPointerCapture(stickId);
      stick.classList.add('moving');
      pad(e);
    });
    on(stick,'pointermove',pad);
    for(const event of ['pointerup','pointercancel','lostpointercapture']){
      on(stick,event,e=>{if(e.pointerId===stickId)releaseStick();});
      on(canvas,event,e=>{look.delete(e.pointerId);eat(e);});
    }
    on(canvas,'pointerdown',e=>{
      eat(e);
      if(e.isTrusted)canvas.setPointerCapture(e.pointerId);
      look.set(e.pointerId,e);
    });
    const spread=()=>{
      const [a,b]=look.values();
      return Math.max(12,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY));
    };
    on(canvas,'pointermove',e=>{
      eat(e);
      const last=look.get(e.pointerId);
      if(!last)return;
      const before=look.size>1?spread():0;
      look.set(e.pointerId,e);
      if(before)zoom=clamp(zoom*before/spread(),.58,1.65);
      else{
        const speed=e.pointerType==='touch'?.008:.005;
        heading=angle(heading-(e.clientX-last.clientX)*speed);
        pitch=clamp(pitch+(e.clientY-last.clientY)*speed*.72,-.43,1.18);
      }
    });
    on(canvas,'wheel',e=>{eat(e);zoom=clamp(zoom*Math.exp(Math.sign(e.deltaY)*.11),.58,1.65);});
    on(canvas,'dblclick',eat);
  }

  function tick(dt,physics){
    dt=clamp(dt,0,.1);
    const pressed=action=>{
      for(const code of held)if(keys[code]===action)return 1;
      return 0;
    };
    heading=angle(heading+(pressed('turnLeft')-pressed('turnRight'))*dt*2.35);
    const forward=analogY+pressed('up')-pressed('down');
    const side=analogX+pressed('right')-pressed('left');
    const running=sprint||!!pressed('run');
    const pace=(running?4.85:1.88)/Math.max(1,Math.hypot(forward,side));
    const sn=Math.sin(heading),cs=Math.cos(heading);
    const accel=1-Math.exp(-dt*(forward||side?14:23));
    vx=lerp(vx,(sn*forward-cs*side)*pace,accel);
    vz=lerp(vz,(cs*forward+sn*side)*pace,accel);
    if(Math.hypot(vx,vz)<.012)vx=vz=0;
    const x0=pose.x,z0=pose.z;
    // Keep every test shorter than the capsule radius. A diagonal hit can
    // slide along a wall, but cannot take a shortcut through a corner.
    const steps=Math.max(1,Math.ceil(Math.hypot(vx,vz)*dt/.095));
    const dx=vx*dt/steps,dz=vz*dt/steps;
    let floor=physics.floor(x0,z0);
    function tryMove(x,z){
      if(Math.abs(x)>510||Math.abs(z)>510||physics.blocked(x,z,.31))return false;
      const level=physics.floor(x,z);
      if(Math.abs(level-floor)>.39)return false;
      pose.x=x;pose.z=z;floor=level;
      return true;
    }
    blocked=false;
    if(vx||vz)for(let i=0;i<steps;i++){
      if(tryMove(pose.x+dx,pose.z+dz))continue;
      blocked=true;
      if(dx && tryMove(pose.x+dx,pose.z))continue;
      if(dz)tryMove(pose.x,pose.z+dz);
    }
    pose.y=first?floor:lerp(pose.y,floor,1-Math.exp(-dt*23));
    const travelled=Math.hypot(pose.x-x0,pose.z-z0);
    pose.speed=dt?travelled/dt:0;
    pose.stride+=travelled;
    pose.running=running && pose.speed>2;
    if(travelled>.0001){
      const target=Math.atan2(pose.x-x0,pose.z-z0);
      pose.yaw=angle(pose.yaw+angle(target-pose.yaw)*(1-Math.exp(-dt*16)));
    }

    // Constrain the boom before rendering. Ease only on the way back out.
    const portrait=canvas.clientWidth<canvas.clientHeight;
    const arm=(portrait?4.05:4.48)*zoom;
    const reach=arm*Math.cos(pitch);
    pivot.set(pose.x,pose.y+1.23,pose.z);
    eye.set(pivot.x-sn*reach,pivot.y+Math.sin(pitch)*arm,pivot.z-cs*reach);
    eye.y=Math.max(eye.y,physics.floor(eye.x,eye.z)+.24);
    const maxLength=eye.distanceTo(pivot);
    const limit=clamp(physics.clearance(pivot,eye,.18),.06,maxLength);
    pose.arm=first?limit:Math.min(limit,lerp(pose.arm,limit,1-Math.exp(-dt*7)));
    camera.position.lerpVectors(pivot,eye,pose.arm/maxLength);
    camera.near=.045;
    camera.fov=portrait?62:52;
    camera.updateProjectionMatrix();
    camera.lookAt(pivot);
    camera.updateMatrixWorld();
    drawMap(pose,heading);
    Object.assign(profile,{walkX:pose.x,walkY:pose.y,walkZ:pose.z,walkYaw:pose.yaw,
      walkSpeed:pose.speed,walkArm:pose.arm,walkHeading:heading,walkPitch:pitch,
      walkDistance:pose.stride,walkRunning:pose.running,walkCharacter:spawn.character,walkBlocked:blocked});
    first=false;
    return pose;
  }
  return {enter,leave,reset,tick,profile,get active(){return !!spawn;}};
}

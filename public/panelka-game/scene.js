import { headlamps } from './headlamps.js';
import { createRoam } from './roam.js';
import { linkStation, populate } from './cast.js';
import { walkWorld } from './walk-world.js';
import { practicalLights } from './practical.js';
import { contactRays } from './rays.js';
import { climate, weather } from './climate.js';
import { streetCapture, reflections } from './lighting.js';
import * as T from './three.js';
import { building } from './building.js';
import { street } from './street.js';
import { district } from './district.js';
import { createScene as flat } from './fallback.js';

const clamp = T.MathUtils.clamp;
function remove(group) {
  if (!group) return;
  group.removeFromParent();
  const resources = new Set();
  group.traverse(o => {
    if (o.isInstancedMesh || o.isReflector) resources.add(o);
    if (o.geometry) resources.add(o.geometry);
    for (const m of [o.material].flat()) if (m) {
      resources.add(m);
      for (const t of Object.values(m)) if (t?.isTexture && !t.userData.shared) resources.add(t);
      for (const u of Object.values(m.uniforms || {})) if (u.value?.isTexture && !u.value.userData.shared) resources.add(u.value);
    }
  });
  for (const r of resources) r.dispose();
}

// The river and street lie within a few centimetres of the same plane.
// Reflect both strips in one render pass, including the moving Ring traffic.
function puddles(depth, quality, river, wet, env){
  const size=quality===3 ? 896 : 448;
  const shader=T.Reflector.ReflectorShader;
  const vertices=[],indices=[],zones=[];
  function strip(z,w,d,zone=0,x=0,y=0){
    const i=vertices.length/3;
    vertices.push(x-w/2,-z-d/2,y, x+w/2,-z-d/2,y, x+w/2,-z+d/2,y, x-w/2,-z+d/2,y);
    zones.push(zone,zone,zone,zone);
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  if(wet){
    const road=depth*.5+8;
    strip(road,540,7.56);
    for(const dir of [-1,1])strip(road+dir*5.01,420,1.99,2,0,.12);
    const site=env.centreStation;
    if(site)strip(site.z-site.depth*.5-3.36,18.3,6.6,2,site.x,.043);
  }
  if(river)strip(-35.5,280,14.75,1);
  const a=env.waterTriangles||[];
  for(let i=0;i<a.length;i+=2){
    indices.push(vertices.length/3);zones.push(1);
    vertices.push(a[i],-a[i+1],-.028);
  }
  const surface=new T.BufferGeometry();
  surface.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  surface.setAttribute('zone',new T.Float32BufferAttribute(zones,1));
  surface.setIndex(indices);
  const mirror=new T.Reflector(surface,{
    textureWidth:size,textureHeight:size,multisample:0,
    shader:{
      ...shader,
      uniforms:{...shader.uniforms,time:{value:0},gust:weather.cloudCover},
      vertexShader:'attribute float zone; varying float kind; varying vec2 ground;\n'+shader.vertexShader.replace('vUv = textureMatrix','kind=zone; ground=position.xy; vUv = textureMatrix'),
      fragmentShader:'varying float kind; varying vec2 ground; uniform float time,gust;\n'+shader.fragmentShader.replace(
      'vec4 base = texture2DProj( tDiffuse, vUv );',`
      vec2 uv=vUv.xy/vUv.w;
      bool river=kind>.5 && kind<1.5;
      vec2 p=ground;
      float grain=fract(sin(dot(floor(p*vec2(59.,208.)),vec2(12.9898,78.233)))*43758.54);
      float wave=sin(p.y*17.+sin(p.x*3.+time*1.6)+time)+.5*sin(p.y*43.-time*2.7+.86*p.x);
      float wetness=smoothstep(-.85,.78,sin(p.x*.91+p.y*.42)+cos(p.y*2.72+sin(p.x*.71)));
      uv.y+=river?(.006+.009*gust)*(wave+grain-.5):.024*(grain-.5);
      uv.x+=river?(.0013+.0017*gust)*wave:0.;
      vec4 base=texture2D(tDiffuse,clamp(uv,.001,.999));
      if(river)base.rgb*=vec3(.69,.85,.96);`).replace(
        'blendOverlay( base.rgb, color ), 1.0','base.rgb, river?.68:kind>1.5?.046+.36*wetness+.136*grain:.075+.34*wetness+.14*grain')
    }
  });
  mirror.rotation.x=-Math.PI/2;
  mirror.position.y=.015;
  mirror.material.transparent=true;
  mirror.material.depthWrite=false;
  mirror.renderOrder=-2;
  return mirror;
}

export function createScene(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:false, antialias:true});
  if (!gl) {
    document.documentElement.classList.add('flat');
    return flat(canvas);
  }
  const renderer=new T.WebGLRenderer({canvas,context:gl});
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.info.autoReset=false;
  const world=new T.Scene(), camera=new T.PerspectiveCamera(42,1,.08,1200);
  const render=contactRays(renderer,camera);
  const capture=streetCapture(renderer,world);
  const walk=createRoam(canvas,camera);
  const lamps=practicalLights(world);
  let headlights,physics,requestWalk=null,character=0,pose=null,shadowSpan=0;
  let savedFit=true;
  const target=new T.Vector3(), sun=new T.DirectionalLight(), ambient=new T.HemisphereLight();
  world.add(sun,sun.target,ambient);
  const viewport=document.getElementById('viewport');
  let preview=false,zoomOutLimit=110;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const studio=new T.Color(0xe5dfd3);
  const base=new T.Mesh(new T.BoxGeometry(),new T.MeshLambertMaterial({color:0xc2b7a3}));
  base.receiveShadow=true;
  base.visible=false;
  world.add(base);
  const contact=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;void main(){
      float d=length(max(abs(p)-vec2(.32,.23),vec2(0.)));
      gl_FragColor=vec4(.11,.08,.05,.32*exp(-120.*d*d));}`
  }));
  contact.rotation.x=-Math.PI/2;
  contact.position.set(.56,-.535,-.64);
  world.add(contact);
  let block,road,city,water,state,pending,yaw,pitch,distance,box;
  let autoFrame=true, resize=true, last=0, elapsed=0, frames=0, sample=0, fps=0;
  const mobile=matchMedia('(pointer:coarse)').matches || innerWidth<800;
  const profile=new URLSearchParams(location.search).has('profile');
  // Keep the requested zoom separate from the actual orbit radius. The
  // clear courtyard has different sightlines along its long and short axes.
  const direction=new T.Vector3(),eye=new T.Vector3();
  let cameraDistance=0,clearance=0;
  function place(fitting=false){
    const downward=Math.asin(clamp((1.25-target.y)/Math.max(distance,1.3),-.95,.95));
    direction.setFromSphericalCoords(1,Math.PI/2-Math.max(pitch,downward),yaw);
    const {width:w,depth:d,height:h}=block.userData;
    const px=w/2+2.6,pz=d/2+2.6,py=h+(state.type===13?9:5)*state.height/300;
    const reach=(v,lo,hi,origin)=>Math.abs(v)<1e-7?Infinity:((v>0?hi:lo)-origin)/v;
    // Ground clamp keeps the camera horizontal when looking up from below.
    const minRadius=Math.min(reach(direction.x,-px,px,target.x),
      reach(direction.z,-pz,pz,target.z),direction.y>0?(py-target.y)/direction.y:Infinity);
    let far=Infinity;
    if(!preview){
      const xLimit=w/2+31;
      const back=state.district===0?54:39;
      const boundary=Math.min(reach(direction.x,-xLimit,xLimit,target.x),
        reach(direction.z,-back,58,target.z));
      // Above the roofline there is room for a longer lens.
      const rise=target.y+boundary*direction.y;
      far=boundary+clamp((rise-39)/25,0,1)*200;
      for(const b of city.userData.obstacles||[]){
        // Slab intersection with padded model bounds including roof structures.
        const ox=target.x-b.x,oz=target.z-b.z;
        const vx=direction.x||1e-8,vz=direction.z||1e-8;
        const dx=(b.w/2+3)/Math.abs(vx),dz=(b.d/2+3)/Math.abs(vz);
        const tx=-ox/vx,tz=-oz/vz;
        const entry=Math.max(tx-dx,tz-dz);
        if(entry>0 && entry<far && entry<Math.min(tx+dx,tz+dz)
          && target.y+direction.y*entry<b.h+6)far=entry;
      }
    }
    const safe=Math.max(1.2,minRadius);
    const radius=Math.max(safe,Math.min(distance,far));
    // Ease back out after rounding a corner. Always respect the nearest wall.
    cameraDistance=fitting||!cameraDistance?radius:clamp(T.MathUtils.lerp(cameraDistance,radius,.19),safe,radius);
    if(Math.abs(cameraDistance-radius)<.005)cameraDistance=radius;
    eye.copy(target).addScaledVector(direction,cameraDistance);
    eye.y=Math.max(1.25,eye.y);
    cameraDistance=eye.distanceTo(target);
    camera.position.copy(eye);
    const gap=(x,z,halfX,halfZ,top)=>Math.hypot(Math.max(0,Math.abs(eye.x-x)-halfX),Math.max(0,Math.abs(eye.z-z)-halfZ),Math.max(0,eye.y-top));
    clearance=gap(0,0,w/2,d/2,py-2);
    if(profile)for(const b of city.userData.obstacles||[])
      clearance=Math.min(clearance,gap(b.x,b.z,b.w/2,b.d/2,b.h));
    // Broaden the lens on narrow screens so the whole model still fits
    // when an adjacent wall stops the camera moving farther away.
    const lens=Math.max(1,(distance- Math.min(cameraDistance*.65,w*.24))/Math.max(1,cameraDistance-Math.min(cameraDistance*.65,w*.24)));
    camera.fov=fitting?42:Math.min(149,Math.atan(.383864*lens)*360/Math.PI);
    camera.near=clamp(cameraDistance*.038,.045,2);
    camera.updateProjectionMatrix();
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }
  function fit(){
    const {width:w,depth:d,height:h}=block.userData;
    const wide=clamp((w-53)/70,0,1);
    yaw=preview?.49:.49-.405*wide;
    pitch=preview?.33:wide>.4?.31:state.district===2?.069:state.district===1?.148:.216;
    target.set(0,h*.48,preview?0:d*.11);
    distance=1;
    place(true);
    const inverse=camera.quaternion.clone().invert();
    const f=canvas.clientHeight/(2*Math.tan(camera.fov*Math.PI/360));
    for (const x of [-w/2,w/2]) for(const y of [0,h+(state.type===13?8:3)*state.height/300]) for(const z of [-d/2,d/2]) {
      const p=new T.Vector3(x,y,z).sub(target).applyQuaternion(inverse);
      distance=Math.max(distance,p.z+f*Math.max(Math.abs(p.x)/(.456*box.w),Math.abs(p.y)/(.44*box.h)));
    }
    if(preview)distance*=1.16;
    else if(!mobile)distance*=1.09;
    zoomOutLimit=distance*(preview?1.14:1.28);
    cameraDistance=0;
    place();
  }
  function layout(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const rect=viewport.getBoundingClientRect();
    const top=rect.top;
    const bottom=rect.bottom;
    box={w:rect.width,h:Math.max(80,bottom-top)};
    renderer.setPixelRatio(Math.min(devicePixelRatio,[0,1,1.5,2][state.quality],Math.sqrt([0,1050000,2400000,4800000][state.quality]/(w*h))));
    renderer.setSize(w,h,false);
    if(walk.active){
      camera.clearViewOffset();camera.aspect=w/h;
      camera.updateProjectionMatrix();resize=false;return;
    }
    camera.setViewOffset(w,h,(w-rect.left-rect.right)/2,(h-top-bottom)/2,w,h);
    if(autoFrame) fit();
    resize=false;
  }
  function update(s) {
    const changed=(...keys)=>keys.some(k=>state?.[k]!==s[k]);
    if(!changed(...Object.keys(s))) return;
    // Clock ticks update uniforms. Only dawn/dusk and weather changes need
    // different geometry, such as lit windows, snow and umbrellas.
    if(!changed(...Object.keys(s).filter(k=>!['minutes','running','autoWeather'].includes(k)))){
      state=s;
      return;
    }
    capture.refresh();
    if(!changed(...Object.keys(s).filter(k=>k!=='height'))){
      block.scale.y=s.height/300;
      block.userData.height=s.floors*s.height/100;
      renderer.shadowMap.needsUpdate=true;
      state=s;
      return;
    }
    const surroundings=changed('sirens','reducedFlash','preview','district','night','rain','season','type','entrances','quality');
    const framing=changed('preview','district','floors','entrances','type','quality');
    remove(block);
    block=building(s);
    world.add(block);
    const {width,depth,height}=block.userData;
    base.visible=contact.visible=preview;
    contact.scale.set((width+3)*1.32,(depth+3)*1.69,1);
    base.scale.set(width+3,.52,depth+3);
    base.position.y=-.26;
    if(surroundings){
      capture.invalidate();
      // Keep yielding and wheel position intact through weather changes.
      const traffic=walk.active&&!changed('preview','district','type','entrances')
        ? road?.userData.simulation : null;
      remove(road);remove(city);remove(water);
      const haze=new T.Color(s.night?(s.district===2?0x1d385d:0x1c2a43):s.season===2?0xd4e1eb:s.rain?0x9faeb9:s.season===1?0xf1d3ac:0xc2d5e0);
      world.fog=new T.FogExp2(haze,(s.rain?.008:.005)*Math.min(1,63/width));
      ambient.color.set(s.night?0x8db6ff:s.rain?0xd5e6f4:0xbad7ff);
      ambient.groundColor.set(s.night?0xa67662:s.season===2?0xd9e5ed:0xb99f85);
      ambient.intensity=s.night?.67:s.rain?2.18:1.54;
      sun.color.set(s.night?0x9ab8ed:s.rain?0xe4eeff:s.season===1?0xffd69a:0xffe9c7);
      sun.intensity=s.night?.49:s.rain?1.12:3.72;
      renderer.shadowMap.enabled=sun.castShadow=s.quality>1;
      sun.shadow.mapSize.setScalar(s.quality===3?3072:1536);
      sun.shadow.map?.dispose();
      sun.shadow.map=null;
      sun.shadow.normalBias=.032;
      sun.shadow.bias=-.00015;
      world.background=preview?studio:null;
      if(preview)world.fog=null;
      road=preview?new T.Group():street(s,width,depth,traffic);
      city=preview?new T.Group():district(s,width,depth);
      world.add(city,road);
      if(!preview){
        headlights=headlamps(road,city,s,depth);
        populate(city,s);
        linkStation(city,()=>{
          capture.refresh();
          renderer.shadowMap.needsUpdate=true;
        });
      }
      const river=s.district===2;
      const wet=s.rain||s.season===3;
      water=!preview && s.season!==2 && (wet||river||city.userData.waterTriangles?.length) && s.quality>1
        && (gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'))
        ? puddles(depth,s.quality,river,wet,city.userData) : null;
      if(water)world.add(water);
    }
    physics=null;
    const span=shadowSpan=Math.max(width*.72,height*.78,preview?32:51);
    sun.target.position.set(0,height*.4,0);
    sun.position.set(-112,98,93).add(sun.target.position);
    Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:1,far:420});
    sun.shadow.camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate=true;
    state=s;
    if(framing)autoFrame=resize=true;
    lamps.configure(s,city,block,road);
  }
  function shadows(insideWalk){
    const span=insideWalk?35:shadowSpan;
    Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span});
    if(!insideWalk)sun.target.position.set(0,block.userData.height*.4,0);
    sun.shadow.camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate=true;
  }
  function setWalk(enabled,who=0){
    requestWalk=enabled?who:null;
    pointers.clear();
    if(!enabled&&walk.active){
      walk.leave();
      physics=pose=null;
      resize=true;autoFrame=savedFit;
      shadows(false);
    }
  }
  function startWalk(){
    savedFit=autoFrame;
    character=requestWalk;requestWalk=null;
    physics=walkWorld(state,city,block,road);
    walk.enter({...physics.spawn,character,fromIntro:!!state.directWalk});
    resize=true;
    shadows(true);
  }
  const pointers=new Map();
  function edit(){autoFrame=false;place();}
  function zoom(step){distance=clamp(distance*1.25**(-step),1.2,zoomOutLimit);edit();}
  function pan(x,y){
    const scale=distance*.77/canvas.clientHeight;
    target.addScaledVector(new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0),-x*scale)
      .addScaledVector(new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1),y*scale);
    target.x=clamp(target.x,-block.userData.width*.5,block.userData.width*.5);
    target.z=clamp(target.z,-block.userData.depth*.5,block.userData.depth*.5);
    target.y=clamp(target.y,0,block.userData.height);edit();
  }
  function orbit(x,y){yaw-=x*.007;pitch=clamp(pitch+y*.006,-1.36,1.535);edit();}
  function resetCamera(){autoFrame=resize=true;}
  canvas.style.touchAction='none';
  canvas.oncontextmenu=e=>e.preventDefault();
  const span=()=>{
    const [a,b]=pointers.values();
    return b?Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY):0;
  };
  canvas.onpointerdown=e=>{
    if(walk.active||pointers.size>=2)return;
    if(e.isTrusted)canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
  };
  canvas.onpointermove=e=>{
    if(walk.active)return;
    const old=pointers.get(e.pointerId);
    if(!old)return;
    const x=e.clientX-old.clientX,y=e.clientY-old.clientY,before=span();
    pointers.set(e.pointerId,e);
    if(before && span()){zoom(Math.log(span()/before)/Math.log(1.25));pan(x/2,y/2);}
    else if(e.buttons===2||e.shiftKey)pan(x,y);
    else orbit(x,y);
  };
  canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=e=>pointers.delete(e.pointerId);
  window.addEventListener('blur',()=>pointers.clear());
  canvas.onwheel=e=>{e.preventDefault();if(!walk.active)zoom(-Math.sign(e.deltaY)*.45);};
  canvas.ondblclick=e=>{
    if(walk.active)return;
    const ray=new T.Raycaster();
    ray.setFromCamera({x:e.clientX/canvas.clientWidth*2-1,y:1-2*e.clientY/canvas.clientHeight},camera);
    const hit=ray.intersectObject(block)[0]||ray.intersectObject(road)[0];
    if(hit){
      target.copy(hit.point);
      target.x=clamp(target.x,-block.userData.width/2,block.userData.width/2);
      target.z=clamp(target.z,-block.userData.depth/2,block.userData.depth/2);
      target.y=clamp(target.y,0,block.userData.height);
      distance=Math.min(distance*.52,12);
      edit();
    }
  };
  canvas.onkeydown=e=>{
    if(walk.active)return;
    const move={ArrowLeft:[-24,0],ArrowRight:[24,0],ArrowUp:[0,-24],ArrowDown:[0,24]}[e.key];
    if(move){e.preventDefault();(e.shiftKey?pan:orbit)(...move);}
    if(e.key==='Home')resetCamera();
    if(['+','=','-'].includes(e.key))zoom(e.key==='-'?-1:1);
  };
  const observer=new ResizeObserver(()=>resize=true);
  for(const node of [viewport,canvas])observer.observe(node);
  canvas.addEventListener('webglcontextrestored',()=>{capture.invalidate();renderer.shadowMap.needsUpdate=resize=true;});
  function frame(now){
    requestAnimationFrame(frame);
    if(document.hidden||gl.isContextLost())return;
    if(!pending && !resize && now-last<(state?.quality===1?31:14))return;
    if(pending){update(pending);pending=null;}
    if(requestWalk!=null && !preview)startWalk();
    if(resize)layout();
    const dt=Math.max(.001,Math.min(.1,(now-last)/1000));
    elapsed+=dt;
    last=now;
    if(walk.active){
      if(!physics){physics=walkWorld(state,city,block,road);shadows(true);}
      pose=walk.tick(dt,physics);
      cameraDistance=pose.arm;
      if(Math.hypot(sun.target.position.x-pose.x,sun.target.position.z-pose.z)>8||
          Math.abs(sun.target.position.y-pose.y-3)>6){
        sun.target.position.set(pose.x,pose.y+3,pose.z);
        renderer.shadowMap.needsUpdate=true;
      }
    }else place();
    if(preview){
      if(autoFrame&&!reduced.matches&&!pointers.size){
        yaw+=state.quality===1?.005:.0025;
        place();
      }
    }else{
      if(climate(state,elapsed,sun,ambient,world.fog))renderer.shadowMap.needsUpdate=true;
      const {nightFactor,wetness,cloudCover}=climate.profile;
      if(water)water.material.uniforms.time.value=elapsed;
      // Start on a clear pavement between the scheduled service calls.
      road.userData.tick(elapsed+17.6,nightFactor,wetness,pose);
      city.userData.cast.begin(camera,elapsed+17.6,pose,character);
      city.userData.tick(camera,elapsed+17.6,block.userData.height,climate.profile.minutes,block.userData.entry,state.height);
      headlights.tick(nightFactor,wetness,pose);
      world.fog.density=(.00375-.00035*nightFactor+.00255*cloudCover)*Math.min(1,70/cameraDistance);
    }
    lamps.tick(camera,preview?0:climate.profile.nightFactor,pose,elapsed);
    capture.capture(state,block.userData.depth,water);
    renderer.info.reset();
    const raySteps=render(world,sun,preview ? 0 : state.quality,climate.profile.nightFactor,climate.profile.cloudCover,water&&state.district===2?elapsed:-1);
    if(profile){
      frames++;
      if(now-sample>=1000){fps=Math.round(frames*1000/(now-sample));sample=now;frames=0;}
      const car=road.userData.car;
      canvas.dataset.profile=JSON.stringify({fps,raySteps,quality:state.quality,calls:renderer.info.render.calls,
        triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures,
        ...climate.profile,...city.userData.mapStats,...walk.profile,...lamps.stats,...headlights?.stats,waterRays:water&&state.district===2&&raySteps?20:0,yielding:road.userData.yielding,
        traffic:road.userData.traffic?.filter(c=>c.kind).map(({kind,x,z,speed})=>({kind,x,z,speed})),
        sirens:state.sirens,reducedFlash:state.reducedFlash,...block.userData,neighbours:city.userData.neighbours,season:state.season,yaw,pitch,distance,cameraDistance,clearance,preview,district:state.district,zoomOutLimit,...city.userData.stats,parked:road.userData.parked,x:car?.position.x,angle:car?.userData.wheel.rotation.z,probe:!!reflections.probeReady.value,reflection:!!water});
    }
  }
  requestAnimationFrame(frame);
  return {setWalk,respawn:()=>walk.reset(),setPreview(value){preview=value;resetCamera();},update(s){pending={...s,preview,quality:s.quality||(mobile?1:3)};},resetCamera,zoom};
}

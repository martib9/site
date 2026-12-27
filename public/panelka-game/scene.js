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
      for (const t of Object.values(m)) if (t?.isTexture) resources.add(t);
      for (const u of Object.values(m.uniforms || {})) if (u.value?.isTexture) resources.add(u.value);
    }
  });
  for (const r of resources) r.dispose();
}

function puddles(depth, quality) {
  const size=quality===3 ? 768 : 384;
  const shader=T.Reflector.ReflectorShader;
  const mirror=new T.Reflector(new T.PlaneGeometry(360,7.56),{
    textureWidth:size,textureHeight:size,multisample:0,
    shader:{...shader,fragmentShader:shader.fragmentShader.replace(
      'vec4 base = texture2DProj( tDiffuse, vUv );',`
      vec2 uv=vUv.xy/vUv.w;
      float grain=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.54);
      uv.y+=.018*(grain-.5);
      vec4 base=texture2D(tDiffuse,uv);`).replace('blendOverlay( base.rgb, color ), 1.0','base.rgb, .18+.32*grain')}
  });
  mirror.rotation.x=-Math.PI/2;
  mirror.position.set(0,.015,depth/2+8);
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
  const target=new T.Vector3(), sun=new T.DirectionalLight(), ambient=new T.HemisphereLight();
  world.add(sun,sun.target,ambient);
  const viewport=document.getElementById('viewport');
  const challenge=document.getElementById('challenge');
  let block,road,city,water,state,pending,yaw,pitch,distance,box;
  let autoFrame=true, resize=true, last=0, elapsed=0, frames=0, sample=0, fps=0;
  const mobile=matchMedia('(pointer:coarse)').matches || innerWidth<800;
  const profile=new URLSearchParams(location.search).has('profile');
  function place(){
    camera.position.setFromSphericalCoords(distance,Math.PI/2-pitch,yaw).add(target);
    camera.position.y=Math.max(.65,camera.position.y);
    // Keep the depth buffer precise enough for thin window frames on WebKit.
    camera.near=clamp(distance*.045,.055,28);
    camera.updateProjectionMatrix();
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }
  function fit(){
    const {width:w,depth:d,height:h}=block.userData;
    yaw=.49; pitch=.234;
    target.set(0,h*.48,d*.11);
    distance=1;
    place();
    const inverse=camera.quaternion.clone().invert();
    const f=canvas.clientHeight/(2*Math.tan(camera.fov*Math.PI/360));
    for (const x of [-w/2,w/2]) for(const y of [0,h+3]) for(const z of [-d/2,d/2]) {
      const p=new T.Vector3(x,y,z).sub(target).applyQuaternion(inverse);
      distance=Math.max(distance,p.z+f*Math.max(Math.abs(p.x)/(.456*box.w),Math.abs(p.y)/(.44*box.h)));
    }
    if(!mobile)distance*=1.09;
    place();
  }
  function layout(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const rect=viewport.getBoundingClientRect();
    const top=Math.max(rect.top,challenge.getBoundingClientRect().bottom+4);
    const bottom=Math.min(rect.bottom,document.querySelector('.camera').getBoundingClientRect().top);
    box={w:rect.width,h:Math.max(80,bottom-top)};
    renderer.setPixelRatio(Math.min(devicePixelRatio,[0,1,1.5,2][state.quality],Math.sqrt([0,1050000,2400000,4800000][state.quality]/(w*h))));
    renderer.setSize(w,h,false);
    camera.setViewOffset(w,h,(w-rect.left-rect.right)/2,(h-top-bottom)/2,w,h);
    if(autoFrame) fit();
    resize=false;
  }
  function update(s) {
    const changed=(...keys)=>keys.some(k=>state?.[k]!==s[k]);
    if(!changed(...Object.keys(s))) return;
    if(!changed(...Object.keys(s).filter(k=>k!=='height'))){
      block.scale.y=s.height/300;
      block.userData.height=s.floors*s.height/100;
      renderer.shadowMap.needsUpdate=true;
      state=s;
      return;
    }
    const surroundings=changed('night','rain','season','type','entrances','quality');
    const framing=changed('floors','entrances','type','quality');
    remove(block);
    block=building(s);
    world.add(block);
    const {width,depth,height}=block.userData;
    if(surroundings){
      remove(road);remove(city);remove(water);
      const haze=new T.Color(s.night?0x293950:s.rain?0x9ea8af:0xe8daca);
      world.fog=new T.FogExp2(haze,(s.rain?.008:.005)*Math.min(1,63/width));
      ambient.color.set(s.night?0x92b7ff:0xd9e6ff);
      ambient.groundColor.set(s.night?0x706568:0xbea58a);
      ambient.intensity=s.night?.56:s.rain?2.36:1.88;
      sun.color.set(s.night?0xadc7ff:s.rain?0xd4e1f4:0xffe2b9);
      sun.intensity=s.night?.24:s.rain?.95:2.33;
      renderer.shadowMap.enabled=sun.castShadow=s.quality>1;
      sun.shadow.mapSize.setScalar(s.quality===3?2048:1024);
      sun.shadow.map?.dispose();
      sun.shadow.map=null;
      sun.shadow.normalBias=.045;
      sun.shadow.bias=-.00015;
      road=street(s,width,depth);
      city=district(s,width,depth,haze);
      world.add(city,road);
      water=s.rain && s.quality>1 && gl.getExtension('EXT_color_buffer_float') ? puddles(depth,s.quality) : null;
      if(water)world.add(water);
    }
    const span=Math.max(width*.64,height*.75,32);
    sun.target.position.set(0,height*.4,0);
    sun.position.set(-112,138,84).add(sun.target.position);
    Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:1,far:420});
    sun.shadow.camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate=true;
    state=s;
    if(framing)resize=true;
  }
  const pointers=new Map();
  function edit(){autoFrame=false;place();}
  function zoom(step){distance=clamp(distance*1.25**(-step),1.2,550);edit();}
  function pan(x,y){
    const scale=distance*.77/canvas.clientHeight;
    target.addScaledVector(new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0),-x*scale)
      .addScaledVector(new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1),y*scale);
    target.y=clamp(target.y,0,145);edit();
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
    if(pointers.size>=2)return;
    if(e.isTrusted)canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
  };
  canvas.onpointermove=e=>{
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
  canvas.onwheel=e=>{e.preventDefault();zoom(-Math.sign(e.deltaY)*.45);};
  canvas.ondblclick=e=>{
    const ray=new T.Raycaster();
    ray.setFromCamera({x:e.clientX/canvas.clientWidth*2-1,y:1-2*e.clientY/canvas.clientHeight},camera);
    const hit=ray.intersectObject(block)[0]||ray.intersectObject(road)[0];
    if(hit){
      target.copy(hit.point);
      distance=Math.min(distance*.52,12);
      edit();
    }
  };
  canvas.onkeydown=e=>{
    const move={ArrowLeft:[-24,0],ArrowRight:[24,0],ArrowUp:[0,-24],ArrowDown:[0,24]}[e.key];
    if(move){e.preventDefault();(e.shiftKey?pan:orbit)(...move);}
    if(e.key==='Home')resetCamera();
    if(['+','=','-'].includes(e.key))zoom(e.key==='-'?-1:1);
  };
  const observer=new ResizeObserver(()=>resize=true);
  for(const node of [viewport,canvas,challenge])observer.observe(node);
  canvas.addEventListener('webglcontextrestored',()=>{renderer.shadowMap.needsUpdate=resize=true;});
  function frame(now){
    requestAnimationFrame(frame);
    if(document.hidden||gl.isContextLost())return;
    if(!pending && !resize && now-last<(state?.quality===1?31:14))return;
    if(pending){update(pending);pending=null;}
    if(resize)layout();
    elapsed+=Math.min(.1,(now-last)/1000);
    last=now;
    road.userData.tick(elapsed);
    city.userData.tick(camera,elapsed,block.userData.height);
    world.fog.density=(state.rain?.007:.0048)*Math.min(1,70/distance);
    renderer.info.reset();
    renderer.render(world,camera);
    if(profile){
      frames++;
      if(now-sample>=1000){fps=Math.round(frames*1000/(now-sample));sample=now;frames=0;}
      const car=road.userData.car;
      canvas.dataset.profile=JSON.stringify({fps,quality:state.quality,calls:renderer.info.render.calls,
        triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures,
        ...block.userData,neighbours:city.userData.neighbours,season:state.season,yaw,pitch,distance,x:car.position.x,angle:car.userData.wheel.rotation.z,reflection:!!water});
    }
  }
  requestAnimationFrame(frame);
  return {update(s){pending={...s,quality:s.quality||(mobile?1:3)};},resetCamera,zoom};
}

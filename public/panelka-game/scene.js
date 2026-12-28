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
    const surroundings=changed('preview','district','night','rain','season','type','entrances','quality');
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
      remove(road);remove(city);remove(water);
      const haze=new T.Color(s.night?(s.district===2?0x344c72:0x293950):s.season===2?0xe5d6d7:s.rain?0x9ea8af:0xe9d5bd);
      world.fog=new T.FogExp2(haze,(s.rain?.008:.005)*Math.min(1,63/width));
      ambient.color.set(s.night?0x92b7ff:0xd9e6ff);
      ambient.groundColor.set(s.night?0x706568:0xbea58a);
      ambient.intensity=s.night?.68:s.rain?2.36:1.72;
      sun.color.set(s.night?0xadc7ff:s.rain?0xd4e1f4:0xffe2b9);
      sun.intensity=s.night?.37:s.rain?.95:2.87;
      renderer.shadowMap.enabled=sun.castShadow=s.quality>1;
      sun.shadow.mapSize.setScalar(s.quality===3?2048:1024);
      sun.shadow.map?.dispose();
      sun.shadow.map=null;
      sun.shadow.normalBias=.045;
      sun.shadow.bias=-.00015;
      world.background=preview?studio:null;
      if(preview)world.fog=null;
      road=preview?new T.Group():street(s,width,depth);
      city=preview?new T.Group():district(s,width,depth,haze);
      world.add(city,road);
      water=!preview && s.season!==2 && s.rain && s.quality>1 && gl.getExtension('EXT_color_buffer_float') ? puddles(depth,s.quality) : null;
      if(water)world.add(water);
    }
    const span=Math.max(width*.64,height*.75,32);
    sun.target.position.set(0,height*.4,0);
    sun.position.set(-112,98,93).add(sun.target.position);
    Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:1,far:420});
    sun.shadow.camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate=true;
    state=s;
    if(framing)autoFrame=resize=true;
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
      target.x=clamp(target.x,-block.userData.width/2,block.userData.width/2);
      target.z=clamp(target.z,-block.userData.depth/2,block.userData.depth/2);
      target.y=clamp(target.y,0,block.userData.height);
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
  for(const node of [viewport,canvas])observer.observe(node);
  canvas.addEventListener('webglcontextrestored',()=>{renderer.shadowMap.needsUpdate=resize=true;});
  function frame(now){
    requestAnimationFrame(frame);
    if(document.hidden||gl.isContextLost())return;
    if(!pending && !resize && now-last<(state?.quality===1?31:14))return;
    if(pending){update(pending);pending=null;}
    if(resize)layout();
    elapsed+=Math.min(.1,(now-last)/1000);
    last=now;
    place();
    if(preview){
      if(autoFrame&&!reduced.matches&&!pointers.size){
        yaw+=state.quality===1?.005:.0025;
        place();
      }
    }else{
    road.userData.tick(elapsed);
    city.userData.tick(camera,elapsed,block.userData.height);
    world.fog.density=(state.rain?.007:.0048)*Math.min(1,70/cameraDistance);
    }
    renderer.info.reset();
    renderer.render(world,camera);
    if(profile){
      frames++;
      if(now-sample>=1000){fps=Math.round(frames*1000/(now-sample));sample=now;frames=0;}
      const car=road.userData.car;
      canvas.dataset.profile=JSON.stringify({fps,quality:state.quality,calls:renderer.info.render.calls,
        triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures,
        ...block.userData,neighbours:city.userData.neighbours,season:state.season,yaw,pitch,distance,cameraDistance,clearance,preview,district:state.district,zoomOutLimit,...city.userData.stats,parked:road.userData.parked,x:car?.position.x,angle:car?.userData.wheel.rotation.z,reflection:!!water});
    }
  }
  requestAnimationFrame(frame);
  return {setPreview(value){preview=value;resetCamera();},update(s){pending={...s,preview,quality:s.quality||(mobile?1:3)};},resetCamera,zoom};
}

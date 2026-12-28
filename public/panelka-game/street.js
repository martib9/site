import * as THREE from './three.js';
import { lanes, fixtures, service, bump } from './service.js';
export { unlockSirens } from './service.js';
import { fadeAtEnds, axle, track, tyreRadius as radius, coachwork, lights, wheel, finishMaterial } from './vehicles.js';

// Keep the road surface in world metres. Its two worn wheel tracks per lane
// stay aligned with the cars, independent of the building's footprint.
const length = 540;

const roads=new Map();
function asphalt(wet,winter) {
  const key=Number(wet)+2*Number(winter);
  if(!roads.has(key))roads.set(key,makeSurface(wet,winter));
  const map=new THREE.CanvasTexture(roads.get(key));
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.repeat.x=36;
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

function makeSurface(wet,winter) {
  const tile = document.createElement('canvas');
  tile.width = 1024;
  tile.height = 512;
  const ctx = tile.getContext('2d');
  let seed = 858;
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const pixels = ctx.createImageData(1024, 512);
  for (let y = 0; y < 512; y++) {
    const track = Math.min(...[76, 180, 332, 436].map(t => Math.abs(t - y)));
    const stripe = 9 * Math.exp(-track * track / 330) + 20 * Math.exp(-Math.min(y, 511 - y) / 13);
    for (let x = 0; x < 1024; x++) {
      const grit = (random() + random() - 1) * 46 + (random() < .015 ? 45 : 0);
      const distance=Math.min(y,511-y);
      const snow=winter?Math.max(0,93-1.6*distance+17*Math.sin(x*.019)+grit)+Math.min(43,track*.71):0;
      const n = (wet ? 49 : 78) - stripe + grit + snow + 3 * Math.sin(y * .27 + Math.sin(x * .03));
      const i = (1024 * y + x) * 4;
      pixels.data[i] = n;
      pixels.data[i+1] = n + 2;
      pixels.data[i+2] = n + 4;
      pixels.data[i+3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  for (let j = 0; j < 65; j++) {
    let x = random() * 1024, y = random() * 512;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const slope = random() * 12 - 6;
    for (let k = 0; k < 18; k++) ctx.lineTo(x += random()*9, y += slope + random()*12 - 6);
    ctx.strokeStyle = 'rgba(25,22,18,.28)';
    ctx.lineWidth = .4 + random() * 1.4;
    ctx.stroke();
  }
  for (const r of [23, 21, 17, 12, 8, 3]) {
    ctx.beginPath();
    ctx.arc(160, 46, r, 0, 2*Math.PI);
    ctx.strokeStyle = r === 21 ? '#85817a' : '#2c2d2b';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  return tile;
}

// One vertex-coloured geometry per repeating assembly.
function batch() {
  const vertices = [], colors = [], indices = [];
  const color = new THREE.Color();
  function quad(c, a, b, d, e, topColor=c) {
    const i = vertices.length / 3;
    vertices.push(...a, ...b, ...d, ...e);
    indices.push(i,i+1,i+2,i,i+2,i+3);
    for (let j=0; j<4; j++) {
      color.set(j<2 ? c : topColor);
      colors.push(color.r, color.g, color.b);
    }
  }
  function box(c, x,y,z, w,h,d, tilt=0) {
    const a=x-w/2, b=x+w/2, l=y-h/2, u=y+h/2, f=z+d/2, r=z-d/2;
    quad(c,[a,l,f],[b,l,f],[b,u,f+tilt],[a,u,f+tilt]);
    quad(c,[b,l,r],[a,l,r],[a,u,r+tilt],[b,u,r+tilt]);
    quad(c,[b,l,f],[b,l,r],[b,u,r+tilt],[b,u,f+tilt]);
    quad(c,[a,l,r],[a,l,f],[a,u,f+tilt],[a,u,r+tilt]);
    quad(c,[a,u,f+tilt],[b,u,f+tilt],[b,u,r+tilt],[a,u,r+tilt]);
    quad(c,[a,l,r],[b,l,r],[b,l,f],[a,l,f]);
  }
  function finish() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  return {box, quad, finish};
}

export function street(s, width, depth, previousTraffic) {
  const group = new THREE.Group();
  const center = depth/2 + 8;
  const winter=s.season===2,wet=s.rain&&!winter;
  const asphaltMaterial = new THREE.MeshPhongMaterial({
    map:asphalt(wet,winter), specular:wet ? 0x51565b : 0x111111, shininess:wet ? 28 : 5
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(length,7.6),asphaltMaterial);
  road.rotation.x = -Math.PI/2;
  road.position.z = center;
  road.receiveShadow = true;
  group.add(road);

  const lambert = new THREE.MeshLambertMaterial({vertexColors:true});
  const luminous = new THREE.MeshBasicMaterial({vertexColors:true});
  const paint = finishMaterial(s.night,24,Math.min(width*.37,10));
  function repeat(geometry,material,count,moving=false) {
    const mesh = new THREE.InstancedMesh(geometry,moving?fadeAtEnds(material,length/2):material,count);
    if (moving) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
    }
    group.add(mesh);
    return mesh;
  }
  const verge = batch(), poles=batch(),light = batch();
  const bulb = s.night ? 0xffe6ab : 0xdcdccb;
  // 24 metre prefabricated sections. Slight tone changes break up the curb.
  for (const sign of [-1,1]) {
    const edge = 3.8*sign;
    for (let j=0; j<12; j++) {
      const x = -11+2*j;
      const shade = s.season===2 ? 0xb9c0c6 : [0x88847b,0x848078,0x8c877f][j%3];
      verge.box(shade,x,.022,edge+sign*1.18,1.993,.216,2.04);
      verge.box(0xada99f,x,.031,edge+sign*.08,1.988,.238,.16);
    }
    verge.box(0xbab8ac,0,.022,sign*3.47,24,.006,.094);
  }
  for (let k=0;k<4;k++) verge.box(0xd0cec0,6*k-10,.022,0,2.25,.006,.12);
  for (let k=0;k<5;k++) verge.box(0x292c2c,-8+k*.135,.024,-3.65,.093,.01,.208);
  poles.box(0x484944,0,.53,-4.21,.31,.8,.31);
  poles.box(0x676758,0,3.8,-4.21,.128,6.6,.128);
  poles.box(0x606465,0,7.37,-4.21,.103,.75,.112,1.45);
  poles.box(0x454947,0,7.73,-2.61,.39,.148,.91);
  light.box(bulb,0,7.63,-2.61,.33,.083,.77);
  const blocks = 18;
  // One projected canvas texture adds grit to concrete, lane paint and
  // curb faces without introducing a second overlay mesh.
  const pavement=verge.finish(),pos=pavement.attributes.position;
  const uv=[];
  for(let i=0;i<pos.count;i++)uv.push(pos.getX(i)/7.6,(pos.getZ(i)+pos.getY(i))/4.1);
  pavement.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const aggregate=asphalt(false,false);
  aggregate.repeat.set(1,1);
  const pavingMaterial=new THREE.MeshLambertMaterial({vertexColors:true,map:aggregate});
  pavingMaterial.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 chips=texture2D(map,vMapUv).rgb;
      diffuseColor.rgb*=clamp(vec3(.72)+chips*3.1,.69,1.29);
    `);
  };
  const paving = repeat(pavement,pavingMaterial,blocks);
  paving.receiveShadow = true;
  const lamps = repeat(light.finish(),luminous,blocks);
  const lampPosts=repeat(poles.finish(),lambert,blocks);
  lampPosts.castShadow=s.quality>1;
  const lampX=k=>Math.max(-209.6,(k-9)*24+Math.min(width*.37,10));
  paving.castShadow=s.quality>1;
  const matrix = new THREE.Matrix4();
  const glow = document.createElement('canvas');
  glow.width = glow.height = 64;
  const ctx = glow.getContext('2d');
  const gradient = ctx.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,'white');
  gradient.addColorStop(.52,'rgba(255,255,255,.62)');
  gradient.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,64,64);
  const mask = new THREE.CanvasTexture(glow);
  const decal = new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  function pool(color,opacity,count,moving=false) {
    return repeat(decal,new THREE.MeshBasicMaterial({
      map:mask,color,opacity,transparent:true,depthWrite:false,
      blending:color ? THREE.AdditiveBlending : THREE.NormalBlending
    }),count,moving);
  }
  const sodium = pool(0xffb76b,.51,blocks);
  const pavementLight=pool(0xffbc75,.27,blocks);
  for (let k=0; k<blocks; k++) {
    // Finish curbs at the intersection approaches (±210 m). Asphalt
    // continues to ±270 m, overlapping both entrances to the road network.
    const span=420/blocks,x=lampX(k);
    paving.setMatrixAt(k,matrix.makeScale(span/24,1,1).setPosition((k+.5)*span-210,0,center));
    matrix.makeTranslation(x,0,center);
    lamps.setMatrixAt(k,matrix);
    lampPosts.setMatrixAt(k,matrix);
    if(pavementLight)pavementLight.setMatrixAt(k,matrix.makeScale(14,1,6).setPosition(x,.154,center-5.22));
    if(sodium) sodium.setMatrixAt(k,matrix.makeScale(14,1,11).setPosition(x,.033,center-2.45));
  }

  if(s.night){
    const glowMaterial=new THREE.SpriteMaterial({map:mask,color:0xffb661,opacity:.19,
      transparent:true,blending:THREE.AdditiveBlending,depthWrite:false});
    for(let k=0;k<blocks;k++){
      const halo=new THREE.Sprite(glowMaterial);
      halo.scale.set(2.7,2.7,1);
      halo.position.set(lampX(k),7.58,center-2.61);
      group.add(halo);
    }
  }

  const perLane = 12, count = 2*perLane;
  const simulation=previousTraffic||lanes(s,width);
  group.userData.simulation=simulation;
  const furniture=fixtures(group,s,center,simulation.court);
  const services=simulation.cars.filter(c=>c.kind).map(c=>service(group,s,center,c,mask));
  group.userData.traffic=simulation.cars;
  const brakeLights=repeat(new THREE.BoxGeometry(.046,.115,.296),new THREE.MeshBasicMaterial({color:0xff200b}),count*2,true);
  const palette=[0x813426,0xacb5b7,0x283e51,0xdedacb,0x405249,0x292a30,0x76665a,0x8e999f,0x40303a,0x725336];
  const bodies = [0,1,2,3].map(model=>repeat(coachwork(model),paint,count/4,true));
  for(let i=0;i<count;i++){
    bodies[i%4].setColorAt(i>>2,new THREE.Color(palette[(i*3+Math.floor(i/6))%palette.length]));
  }
  const signals = repeat(lights(s.night||s.rain),luminous,count,true);
  const wheels = repeat(wheel(s.quality===1),lambert,count*4,true);
  const shadows = pool(0,.84,count,true);
  const glints=repeat(new THREE.PlaneGeometry(1,1).rotateY(Math.PI/2),
    new THREE.MeshBasicMaterial({map:mask,color:0xffe6c6,transparent:true,opacity:.64,
      blending:THREE.AdditiveBlending,depthWrite:false}),count*2,true);
  const tails = pool(0xf72318,.35,count,true);

  const traffic = Array.from({length:count}, (_,i) => {
    const car = new THREE.Group();
    const right = i < perLane;
    car.rotation.y = right ? 0 : Math.PI;
    car.position.z = center + (right ? 1.91 : -1.91);
    car.userData.wheel = new THREE.Object3D();
    car.userData.wheel.position.set(axle,radius,track);
    car.add(car.userData.wheel);
    car.userData.speed = right ? 7.3 : 8.6;
    car.userData.radius = radius;
    group.add(car);
    return car;
  });
  group.userData.car = traffic[0];
  const local = new THREE.Matrix4(), mirror = new THREE.Matrix4().makeRotationY(Math.PI);
  // Parallel bays along the play street and a second row behind the house.
  const bays=[];
  for(const side of [-1,1]){
    for(let i=0;i<5;i++)bays.push([side*(side>0?22:10)+side*i*5.95+(s.district===3&&side>0&&i>0?12:0),center+8.1]);
    for(let i=0;i<4;i++)bays.push([side*(4.4+i*6.2),-depth/2-3.85]);
  }
  group.userData.parked=bays.length;
  group.userData.walkWalls=bays.map(([x,z])=>({x,z,w:4.7,d:1.98,h:1.55}));
  const stationary=bodies.map(item=>repeat(item.geometry,paint,bays.length));
  stationary.forEach(mesh=>{mesh.count=0;mesh.castShadow=true;});
  const tyres=repeat(s.quality===1?wheel(true):wheels.geometry,lambert,bays.length*4);
  const contact=pool(0,.84,bays.length);
  const bayMap=asphalt(wet,winter);
  bayMap.repeat.set(.5,.8);
  const slab=repeat(new THREE.BoxGeometry(),new THREE.MeshLambertMaterial({color:0xe9e3da,map:bayMap}),bays.length);
  const boundaries=batch();
  for(const z of [-1.6,1.6]){
    boundaries.box(0xd0cec2,0,.022,z,5.86,.008,.075);
    for(const x of [-2.895,2.895])boundaries.box(0xd0cec2,x,.022,z*.76,.08,.008,.78);
  }
  const lines=repeat(boundaries.finish(),lambert,bays.length);
  slab.receiveShadow=lines.receiveShadow=true;
  const parkedLamps=repeat(lights(false,true),lambert,bays.length);
  bays.forEach(([x,z],i)=>{
    const pose=new THREE.Matrix4().makeRotationY((i%3?0:Math.PI)+Math.sin(i*12)*.038).setPosition(x,.018,z);
    const body=stationary[[2,1,3,0,1,2,0,3,2,1,3,0,1,2,3,0,2,1][i]];
    body.setColorAt(body.count,new THREE.Color(palette[(i*7+1)%palette.length]));
    body.setMatrixAt(body.count++,pose);
    parkedLamps.setMatrixAt(i,pose);
    slab.setMatrixAt(i,matrix.makeScale(5.95,.052,3.8).setPosition(x,-.013,z));
    lines.setMatrixAt(i,matrix.makeTranslation(x,0,z));
    contact.setMatrixAt(i,matrix.makeScale(6.7,1,3.2).setPosition(x,.035,z));
    for(let j=0;j<4;j++){
      local.makeRotationY(j<2?0:Math.PI).setPosition(j%2?-axle:axle,radius,j<2?track:-track);
      tyres.setMatrixAt(4*i+j,matrix.multiplyMatrices(pose,local));
    }
  });
  group.userData.tick = (seconds,nightFactor=Number(s.night),wetness=Number(wet),walker=null) => {
    simulation.tick(seconds,walker,center);
    group.userData.yielding=simulation.cars.filter(c=>c.yielding).length;
    furniture(seconds);
    sodium.material.opacity=.51*nightFactor;
    pavementLight.material.opacity=.27*nightFactor;
    glints.material.opacity=.64*nightFactor;
    tails.material.opacity=.35*nightFactor*wetness;
    for(const obj of [sodium,pavementLight,glints,tails])obj.visible=obj.material.opacity>.01;
    asphaltMaterial.specular.setScalar(.006+.075*wetness);
    for(const c of simulation.cars){
      c.lift=s.district===0?(bump(c.x+axle)+bump(c.x-axle))*.5:0;
      if(c.kind==='delivery'){
        const d=Math.abs(c.z);
        c.lift=.13*THREE.MathUtils.smoothstep(d,3.4,4.7)*(1-THREE.MathUtils.smoothstep(d,5.4,7.2));
      }
    }
    for(const update of services)update(seconds,nightFactor,wetness);
    let braking=0;
    for(let i=0;i<count;i++) {
      const car = traffic[i], c=simulation.cars[i], {sign,distance}=c;
      car.position.set(c.x,c.lift,center+c.z);
      car.rotation.y=c.angle;
      car.scale.setScalar(c.kind?0:1);
      car.userData.speed=c.speed;
      car.updateMatrix();
      bodies[i%4].setMatrixAt(i>>2,car.matrix);
      signals.setMatrixAt(i,car.matrix);
      const hub = car.userData.wheel;
      hub.rotation.z = -(distance % (2*Math.PI*radius))/radius;
      hub.updateMatrix();
      local.copy(hub.matrix);
      for(let j=0;j<4;j++) {
        if(j===2) local.multiply(mirror);
        local.setPosition(j%2 ? -axle : axle,radius,j<2 ? track : -track);
        wheels.setMatrixAt(i*4+j,matrix.multiplyMatrices(car.matrix,local));
      }
      const {x,z} = car.position;
      if(c.brake&&!c.kind){
        for(const side of [-1,1]){
          local.makeTranslation(-2.282,.671,side*.553);
          brakeLights.setMatrixAt(braking++,matrix.multiplyMatrices(car.matrix,local));
        }
      }
      shadows.setMatrixAt(i,matrix.makeScale(c.kind?0:6.7,1,3.06).setPosition(x,.04,z));
      for(let j=0;j<2;j++) {
        local.makeScale(.72,.37,1).setPosition(2.297,.654,j*1.12-.56);
        glints.setMatrixAt(i*2+j,matrix.multiplyMatrices(car.matrix,local));
      }
      if(tails) tails.setMatrixAt(i,matrix.makeScale(c.kind?0:3,1,2).setPosition(x-sign*2.35,.03,z));
    }
    brakeLights.count=braking;
    for(const mesh of [...bodies,signals,wheels,shadows,glints,tails,brakeLights]) {
      if(mesh) mesh.instanceMatrix.needsUpdate = true;
    }
  };
  if(!previousTraffic)group.userData.tick(0);
  return group;
}

import * as THREE from './three.js';

// Keep the road surface in world metres. Its two worn wheel tracks per lane
// stay aligned with the cars, independent of the building's footprint.
const length = 360;
const radius = .32;

function asphalt(wet) {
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
      const n = (wet ? 49 : 78) - stripe + grit + 3 * Math.sin(y * .27 + Math.sin(x * .03));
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
  const map = new THREE.CanvasTexture(tile);
  map.wrapS = THREE.RepeatWrapping;
  map.repeat.x = 24;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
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

function coachwork(paint, wagon) {
  const {box, quad, finish} = batch();
  const trim = 0x232527, glass = 0x2d4556, chrome = 0xadaea8;
  box(trim,0,.37,0,4.21,.22,1.58);
  box(paint,0,.655,0,4.22,.47,1.69);
  box(paint,0,.91,0,4.08,.06,1.6);
  box(trim,0,.439,0,4.38,.14,1.72);
  box(chrome,0,.512,0,4.35,.025,1.72);
  box(trim,2.117,.73,0,.025,.225,.84);
  for (let i=0; i<3; i++) box(chrome,2.135,.66+i*.064,0,.02,.014,.77);
  // Taper the glasshouse laterally as well as along the car.
  const back = wagon ? -1.99 : -1.52;
  const top = wagon ? -1.78 : -.96;
  const roof = wagon ? 1.52 : 1.405;
  box(paint,(top+.53)/2,roof,0,.61-top,.079,1.37);
  quad(0x25313b,[1.22,.93,.8],[1.22,.93,-.8],[.53,roof,-.67],[.53,roof,.67],0x75889a);
  quad(0x222930,[back,.93,-.8],[back,.93,.8],[top,roof,.67],[top,roof,-.67],0x425769);
  box(trim,-2.116,.88,0,.022,.035,1.55);
  for (const side of [-1,1]) {
    const panel = (c,l,r,L,R,dz=0) => {
      const low=side*(.8+dz), high=side*(.67+dz);
      const points=[[l,.93,low],[r,.93,low],[R,roof,high],[L,roof,high]];
      const [a,b,d,e] = points;
      quad(c,...(side===1 ? points : [b,a,e,d]), c===glass ? 0x141d2a : c);
    };
    panel(glass,back,1.22,top,.53);
    panel(paint,back,back+.12,top,top+.11,.006);
    panel(paint,1.145,1.22,.47,.53,.006);
    panel(trim,-.22,-.13,-.24,-.15,.006);
    if(wagon) panel(paint,-1.13,-1.04,-1.12,-1.03,.006);
    box(trim,-.12,.668,.85*side,.019,.43,.015);
    box(trim,.02,.6,.85*side,4.08,.044,.02);
    box(chrome,0,.884,.847*side,4.11,.019,.02);
    for (const x of [-1.03,.01]) box(chrome,x,.81,.865*side,.17,.036,.035);
    box(trim,.91,.98,.89*side,.15,.106,.23);
    box(paint,.935,.997,.9*side,.131,.099,.206);
    box(trim,1.195,.961,.34*side,.024,.021,.58);
    box(0xe3983c,2.105,.748,.78*side,.045,.176,.107);
    box(0xb06825,1.73,.763,.853*side,.108,.054,.017);
    box(trim,-2.116,.739,.584*side,.034,.24,.455);
    const plate = side===1 ? .571 : .724;
    box(0xddd8bf,2.121*side,plate,0,.055,.092,.454);
    for(let i=0;i<6;i++) {
      const x=2.15*side, z=i*.06-.15, dz=.015*side;
      quad(0x303131,[x,plate-.026,z+dz],[x,plate-.026,z-dz],[x,plate+.026,z-dz],[x,plate+.026,z+dz]);
    }
  }
  return finish();
}

function wheel() {
  const {quad, finish} = batch();
  const point = (r,a,z) => [r*Math.cos(a),r*Math.sin(a),z];
  for(let i=0;i<20;i++) {
    const a=i*Math.PI/10, b=(i+1)*Math.PI/10;
    quad(0x141619,point(radius,a,-.11),point(radius,b,-.11),point(radius,b,.11),point(radius,a,.11));
    quad(0x232527,point(radius,a,.11),point(radius,b,.11),point(.205,b,.115),point(.205,a,.115));
    quad(0xbfc4c6,point(.205,a,.115),point(.205,b,.115),point(.18,b,.117),point(.18,a,.117));
    quad(0x28282a,point(.18,a,.117),point(.18,b,.117),point(.01,b,.117),point(.01,a,.117));
    if(i%4===0) quad(i===0 ? 0x878988 : 0xe3e4de,point(.19,a,.12),point(.19,b,.12),point(.008,b,.12),point(.008,a,.12));
  }
  return finish();
}

export function street(s, width, depth) {
  const group = new THREE.Group();
  const center = depth/2 + 8;
  const asphaltMaterial = new THREE.MeshPhongMaterial({
    map:asphalt(s.rain), specular:s.rain ? 0x51565b : 0x111111, shininess:s.rain ? 28 : 5
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(length,7.6),asphaltMaterial);
  road.rotation.x = -Math.PI/2;
  road.position.z = center;
  road.receiveShadow = true;
  group.add(road);

  const lambert = new THREE.MeshLambertMaterial({vertexColors:true});
  const luminous = new THREE.MeshBasicMaterial({vertexColors:true});
  const paint = new THREE.MeshPhongMaterial({vertexColors:true, specular:0x393e41, shininess:32});
  function repeat(geometry,material,count,moving=false) {
    const mesh = new THREE.InstancedMesh(geometry,material,count);
    if (moving) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
    }
    group.add(mesh);
    return mesh;
  }
  const verge = batch(), light = batch();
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
  verge.box(0x484944,0,.53,-4.21,.31,.8,.31);
  verge.box(0x676758,0,3.8,-4.21,.128,6.6,.128);
  verge.box(0x606465,0,7.37,-4.21,.103,.75,.112,1.45);
  verge.box(0x454947,0,7.73,-2.61,.39,.148,.91);
  light.box(bulb,0,7.63,-2.61,.33,.083,.77);
  const blocks = length/24;
  const paving = repeat(verge.finish(),lambert,blocks);
  paving.receiveShadow = true;
  const lamps = repeat(light.finish(),luminous,blocks);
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
  const sodium = s.night && pool(0xffaf55,.44,blocks);
  for (let k=0; k<blocks; k++) {
    const x = (k-7)*24 + Math.min(width*.37,10);
    matrix.makeTranslation(x,0,center);
    paving.setMatrixAt(k,matrix);
    lamps.setMatrixAt(k,matrix);
    if(sodium) sodium.setMatrixAt(k,matrix.makeScale(14,1,11).setPosition(x,.033,center-2.45));
  }

  if(s.night){
    const glowMaterial=new THREE.SpriteMaterial({map:mask,color:0xffb661,opacity:.43,
      transparent:true,blending:THREE.AdditiveBlending,depthWrite:false});
    for(let k=0;k<blocks;k++){
      const halo=new THREE.Sprite(glowMaterial);
      halo.scale.set(2.7,2.7,1);
      halo.position.set((k-7)*24+Math.min(width*.37,10),7.58,center-2.61);
      group.add(halo);
    }
  }

  const perLane = 8, count = 2*perLane;
  const bodies = [0x913e32,0xb7bdbe,0x344c61,0xe5d6ae].map((c,i) =>
    repeat(coachwork(c,i%2===1),paint,count/4,true));
  const lights = batch();
  for (const sign of [-1,1]) {
    lights.box(s.night||s.rain ? 0xfff8d7 : 0xefe9d4,2.125,.748,.581*sign,.05,.18,.291);
    lights.box(s.night ? 0xff3523 : 0xa82b19,-2.14,.745,.58*sign,.035,.194,.407);
  }
  const signals = repeat(lights.finish(),luminous,count,true);
  const wheels = repeat(wheel(),lambert,count*4,true);
  const shadows = pool(0,.84,count,true);
  const beams = s.night && pool(0xffdfac,.36,count*2,true);
  const tails = s.night && s.rain && pool(0xf72318,.35,count,true);
  const offsets = [-8,35,72,129,161,-149,-87,-51];
  const traffic = Array.from({length:count}, (_,i) => {
    const car = new THREE.Group();
    const right = i < perLane;
    car.rotation.y = right ? 0 : Math.PI;
    car.position.z = center + (right ? 1.91 : -1.91);
    car.userData.wheel = new THREE.Object3D();
    car.userData.wheel.position.set(1.34,radius,.79);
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
    for(let i=0;i<5;i++)bays.push([side*(side>0?22:10)+side*i*5.95,center+8.1]);
    for(let i=0;i<4;i++)bays.push([side*(4.4+i*6.2),-depth/2-3.85]);
  }
  group.userData.parked=bays.length;
  const stationary=bodies.map(item=>repeat(item.geometry,paint,bays.length));
  stationary.forEach(mesh=>{mesh.count=0;mesh.castShadow=true;});
  const tyres=repeat(wheels.geometry,lambert,bays.length*4);
  const contact=pool(0,.84,bays.length);
  const slab=repeat(new THREE.BoxGeometry(),new THREE.MeshLambertMaterial({color:s.season===2?0xa9b3bf:0x62615b}),bays.length);
  const parkedLamps=repeat(signals.geometry,new THREE.MeshBasicMaterial({vertexColors:true,color:0x67696a}),bays.length);
  bays.forEach(([x,z],i)=>{
    const pose=new THREE.Matrix4().makeRotationY((i%3?0:Math.PI)+Math.sin(i*12)*.038).setPosition(x,.018,z);
    const body=stationary[[2,1,3,0,1,2,0,3,2,1,3,0,1,2,3,0,2,1][i]];
    body.setMatrixAt(body.count++,pose);
    parkedLamps.setMatrixAt(i,pose);
    slab.setMatrixAt(i,matrix.makeScale(5.96,.052,3.8).setPosition(x,-.013,z));
    contact.setMatrixAt(i,matrix.makeScale(6.7,1,3.2).setPosition(x,.035,z));
    for(let j=0;j<4;j++){
      local.makeRotationY(j<2?0:Math.PI).setPosition(j%2?-1.34:1.34,radius,j<2?.79:-.79);
      tyres.setMatrixAt(4*i+j,matrix.multiplyMatrices(pose,local));
    }
  });
  group.userData.tick = seconds => {
    for(let i=0;i<count;i++) {
      const car = traffic[i], sign = i<perLane ? 1 : -1;
      const distance = seconds * car.userData.speed;
      // Preserve following distance by giving each lane one cruising speed.
      const start = offsets[i%perLane] + (sign===1 ? 0 : -20);
      car.position.x = sign*(THREE.MathUtils.euclideanModulo(start+distance+length/2,length)-length/2);
      car.updateMatrix();
      bodies[i%4].setMatrixAt(i>>2,car.matrix);
      signals.setMatrixAt(i,car.matrix);
      const hub = car.userData.wheel;
      hub.rotation.z = -(distance % (2*Math.PI*radius))/radius;
      hub.updateMatrix();
      local.copy(hub.matrix);
      for(let j=0;j<4;j++) {
        if(j===2) local.multiply(mirror);
        local.setPosition(j%2 ? -1.34 : 1.34,radius,j<2 ? .79 : -.79);
        wheels.setMatrixAt(i*4+j,matrix.multiplyMatrices(car.matrix,local));
      }
      const {x,z} = car.position;
      shadows.setMatrixAt(i,matrix.makeScale(6.7,1,3.06).setPosition(x,.04,z));
      if(beams) for(let j=0;j<2;j++) {
        beams.setMatrixAt(i*2+j,matrix.makeScale(6.9,1,1.85).setPosition(x+sign*4.31,.03,z+j*1.16-.58));
      }
      if(tails) tails.setMatrixAt(i,matrix.makeScale(3,1,2).setPosition(x-sign*2.35,.03,z));
    }
    for(const mesh of [...bodies,signals,wheels,shadows,beams,tails]) {
      if(mesh) mesh.instanceMatrix.needsUpdate = true;
    }
  };
  group.userData.tick(0);
  return group;
}

import { dressed } from './joinery.js';
import { weather } from './climate.js';
import { stonework } from './surfaces.js';
import { reflections, probeGLSL } from './lighting.js';
import * as T from './three.js';
import { ringTraffic } from './vehicles.js';

// Scenic interpretations in the strip behind the editable block. Repeated
// masonry, piers, windows, trees and railings share primitive batches.
const textures=new Map();
function canvasMap(key,w,h,draw){
  if(!textures.has(key)){
    const c=document.createElement('canvas');
    c.width=w;c.height=h;draw(c.getContext('2d'));
    textures.set(key,c);
  }
  const map=new T.CanvasTexture(textures.get(key));
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

function workshop(group,s,obstacle){
  const batches=new Map(),tmp=new T.Object3D(),up=new T.Vector3(0,1,0);
  const generators={
    block:()=>new T.BoxGeometry(),
    round:()=>new T.CylinderGeometry(1,1,1,12),
    conifer:()=>new T.ConeGeometry(1,1,7),
    spire:()=>new T.ConeGeometry(1,1,8,1,false,Math.PI/8),
    orb:()=>new T.SphereGeometry(1,10,7),
    beam:()=>new T.CylinderGeometry(1,1,1,5)
  };
  function piece(kind,c,glow=false){
    const key=kind+Number(glow);
    if(!batches.has(key))batches.set(key,{kind,glow,matrices:[],colors:[]});
    const batch=batches.get(key);
    tmp.updateMatrix();
    tmp.matrix.toArray(batch.matrices,batch.matrices.length);
    new T.Color(c).toArray(batch.colors,batch.colors.length);
  }
  function shape(kind,x,y,z,w,h,d,c,lit=false,a=0){
    tmp.position.set(x,y,z);tmp.rotation.set(0,a,0);tmp.scale.set(w,h,d);
    piece(kind,c,lit);
  }
  function block(x,y,z,w,h,d,c,lit=false,a=0){
    shape('block',x,y,z,w,h,d,c,lit,a);
  }
  function column(x,y,z,r,h,c,lit=false){
    shape('round',x,y,z,r,h,r,c,lit);
  }
  function beam(a,b,r,c,lit=false){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),dir=end.clone().sub(start);
    tmp.position.copy(start.lerp(end,.5));
    tmp.scale.set(r,dir.length(),r);
    tmp.quaternion.setFromUnitVectors(up,dir.normalize());
    piece('beam',c,lit);
  }
  function finish(){
    for(const {kind,matrices,colors,glow} of batches.values()){
      const material=glow?new T.MeshBasicMaterial():new T.MeshLambertMaterial();
      if(!glow)stonework(material,s.rain && s.season!==2,s.district===1);
      if(!glow&&kind==='block')dressed(material,s.quality===1,s.district===1);
      const mesh=new T.InstancedMesh(generators[kind](),material,colors.length/3);
      mesh.instanceMatrix.array.set(matrices);
      mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(colors),3);
      mesh.receiveShadow=!glow;
      group.add(mesh);
    }
  }
  return {group,obstacle,shape,block,column,beam,finish,night:s.night,winter:s.season===2,
    snow:s.season===2?0xd4e0ea:null,economy:s.quality===1};
}

function centralMoscow({group,obstacle,wall,shape,block,column,beam,night,snow,economy}){
  const red=0x9b4838,cream=0xecd9b1,green=snow||0x25574c,brass=0xc5994b;
  block(0,-.038,-88,220,.065,87,snow||0xa49d90);
  for(let i=-11;i<=11;i++)block(i*10,.001,-88,.12,.02,87,0x776e60);
  for(let i=0;i<9;i++)block(0,.001,-46-i*10,220,.02,.12,0x776e60);
  const dial=canvasMap('clock',256,256,c=>{
    c.fillStyle='#182328';c.fillRect(0,0,256,256);
    c.translate(128,128);c.strokeStyle='#e7c56e';
    for(const r of [78,117,124]){
      c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.lineWidth=r===117?6:3;c.stroke();
    }
    c.fillStyle='#f8dc91';c.font='bold 23px Georgia';c.textAlign='center';
    for(let i=0;i<12;i++){
      c.fillText(['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][i],0,-88);
      c.rotate(Math.PI/6);
    }
    c.strokeStyle='#ffe9ae';c.lineWidth=7;
    c.beginPath();c.moveTo(-44,-36);c.lineTo(0,0);c.lineTo(61,-58);c.stroke();
  });
  const dialMat=new T.MeshBasicMaterial({map:dial}),dialGeo=new T.CircleGeometry(3.55,32);
  function tower(x,z,k,clock){
    obstacle(x,z,15*k,15*k,55*k);
    const rect=(y,w,h,d,c)=>block(x,y*k,z,w*k,h*k,d*k,c);
    rect(10,14,20,14,red);
    rect(19.2,15,.9,15,cream);
    rect(23,12,7,12,red);
    rect(26.65,13.4,.85,13.4,cream);
    rect(30,10.3,6.6,10.3,red);
    rect(33.55,11.3,.73,11.3,cream);
    for(let face=0;face<4;face++){
      const a=face*Math.PI*.5;
      const place=(dx,y,d)=>[x+k*(Math.sin(a)*d+Math.cos(a)*dx),y*k,z+k*(Math.cos(a)*d-Math.sin(a)*dx)];
      const detail=(dx,y,d,w,h,b,c,lit=false)=>block(...place(dx,y,d),w*k,h*k,b*k,c,lit,a);
      detail(0,4.52,7.03,4.7,9.04,.2,0x29211c);
      // Recessed, iron-bound timber gates beneath a radial stone surround.
      for(let j=-5;j<=5;j++){
        const dx=j*.41,h=6.9+Math.sqrt(5.2-dx*dx);
        detail(dx,h/2,7.15,.39,h,.09,j%2?0x513b2c:0x493225);
      }
      for(const y of [.6,2.1,4.8,6.6])detail(0,y,7.24,4.62,.159,.117,0x2b2a25);
      detail(0,4.53,7.22,.136,9.03,.22,0x292428);
      for(let j=0;j<20;j++){
        const p=j*Math.PI/20,q=(j+1)*Math.PI/20;
        beam(place(2.42*Math.cos(p),6.95+2.42*Math.sin(p),7.29),
          place(2.42*Math.cos(q),6.95+2.42*Math.sin(q),7.29),.23*k,cream);
      }
      for(const hand of [-1,1]){
        detail(hand*2.39,.83,7.21,.86,1.66,.59,0x887468);
        detail(hand*2.39,6.89,7.23,.83,.44,.74,cream);
        detail(hand*3.71,4.33,7.15,.68,1.82,.33,0x30271d);
      }
      for(const side of [-1,1]){
        detail(side*5.25,10,7.08,.88,20,.62,0x864030);
        detail(side*4.85,23,6.09,.7,7,.6,cream);
        detail(side*4.26,30,5.23,.52,6,.47,cream);
        detail(side*2.35,7,7.09,.27,12,.32,cream);
      }
      for(let j=0;j<7;j++){
        detail((j-3)*2.1,20.44,6.73,1.02,1.73,1.02,red);
        detail((j-3)*2.1,21.32,6.73,1.14,.16,1.12,cream);
      }
      for(let j=-1;j<=1;j++){
        detail(j*2.75,29.9,5.17,1.75,4.24,.22,night?0xe8a548:0x493423,night);
        detail(j*2.75,32.2,5.29,1.97,.28,.4,cream);
      }
      if(clock){
        const dialFace=new T.Mesh(dialGeo,dialMat);
        dialFace.position.set(...place(0,23.31,6.32));dialFace.rotation.y=a;
        dialFace.scale.setScalar(k);group.add(dialFace);
      }
    }
    for(const dx of [-4.6,4.6])for(const dz of [-4.6,4.6]){
      column(x+dx*k,35*k,z+dz*k,.92*k,2.4*k,cream);
      shape('spire',x+dx*k,37.65*k,z+dz*k,1.13*k,3.8*k,1.13*k,green);
    }
    shape('spire',x,42.23*k,z,5.58*k,17.1*k,5.58*k,green);
    for(let i=0;i<8;i++){
      const a=(i+.5)*Math.PI/4;
      beam([x+Math.sin(a)*5.58*k,33.75*k,z+Math.cos(a)*5.58*k],[x,50.8*k,z],.085*k,brass);
    }
    column(x,51.25*k,z,.16*k,2.6*k,brass);
    const star=new T.Shape();
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,r=i%2?.71:1.75;
      if(i)star.lineTo(Math.sin(a)*r,Math.cos(a)*r);else star.moveTo(0,r);
    }
    const cap=new T.Mesh(new T.ExtrudeGeometry(star,{depth:.23,bevelEnabled:false}),
      new T.MeshBasicMaterial({color:night?0xff5634:0xad2924}));
    cap.position.set(x,53.35*k,z);cap.rotation.y=.35;cap.scale.setScalar(k);
    group.add(cap);
  }
  const z=-90;
  obstacle(-46,z,128,5,12);
  block(-46,5.1,z,128,10.2,4,red);
  block(-46,10.22,z,128,.27,4.4,snow||0x652e25);
  for(let i=0;i<57;i++){
    const x=-109+i*2.24;
    block(x,11.05,z+1.5,1.4,1.65,.96,red);
    for(const side of [-1,1])block(x+side*.48,11.95,z+1.5,.46,.39,1.03,red);
    if(i%4===0){
      block(x,4.7,z+2.18,1.8,9.4,.64,0x84392d);
      block(x,8.35,z+2.55,.47,1.27,.22,0x271c19);
      if(night)block(x,1.05,z+2.71,1,.21,.23,0xffbb60,true);
    }
  }
  tower(-77,z,1.12,true);tower(-16,z,.63,false);
  // The mapped paths leave a triangular gap by the river. Fill it with a
  // compressed Kremlin ensemble. Bend the front wall behind the theatre.
  const walls=[[-110,z],[-161,-126],[-131,-223],[-87,-366],[-8,-326],[79,-248],
    [202,-117],[134,-107],[52,-122],[18,-122],[18,z]];
  walls.forEach(([x,z],i)=>{
    if(!i)return;
    const [x0,z0]=walls[i-1],len=Math.hypot(x-x0,z-z0);
    const yaw=-Math.atan2(z-z0,x-x0);
    wall((x+x0)/2,(z+z0)/2,len+.8,3.8,11,yaw);
    if(i<=7)wall(x,z,11.3,11.3,31);
    block((x+x0)/2,4.7,(z+z0)/2,len+.8,9.4,3.8,red,false,yaw);
    block((x+x0)/2,9.42,(z+z0)/2,len+.8,.47,4.1,snow||0x763a27,false,yaw);
    const n=Math.ceil(len/2.5);
    for(let k=0;k<n;k++){
      const t=(k+.5)/n;
      block(x0+(x-x0)*t,10.18,z0+(z-z0)*t,1.56,1.21,3.75,red,false,yaw);
    }
    if(i>7)return;
    const h=i%2?18:13;
    column(x,h/2,z,5.6,h,red);
    column(x,h,z,6.1,.94,cream);
    shape('spire',x,h+7,z,6,14,6,green);
    column(x,h+14.7,z,.14,2,brass);
  });
  // A belfry and grouped gilded domes above the inner square.
  function dome(x,y,z,r){
    column(x,y,z,r,r*1.82,cream);
    column(x,y+r*.73,z,r*1.11,.42,brass);
    shape('orb',x,y+r*1.45,z,r*1.15,r*1.21,r*1.15,0xe6b449,night);
    shape('spire',x,y+r*2.39,z,.84*r,r*1.48,.84*r,0xd79c2c,night);
    column(x,y+r*3.35,z,.084,2.7,brass,night);
    block(x,y+r*3.5,z,1.36,.15,.13,brass,night);
  }
  for(const [x,z] of [[-36,-188],[28,-220],[76,-169]]){
    wall(x,z,25,27,42);
    block(x,10.7,z,24,21.4,26,cream);
    block(x,21.35,z,25,.89,27,snow||0x647774);
    for(let j=-2;j<=2;j++){
      block(x+4.4*j,13.4,z+13.1,.98,7,.21,night?0xe4b560:0x433927,night);
      for(const k of [-1,1])column(x+4.4*j+1.85,11,z+13*k,.48,21.3,cream);
    }
    dome(x,25,z,4.65);
    for(const a of [-7,7])for(const b of [-8,8])dome(x+a,23,z+b,2.5);
  }
  wall(4,-188,15.2,15.2,61);
  for(let i=0;i<3;i++){
    const r=7.6-i*1.7,y=7.6+i*15;
    column(4,y,-188,r,15.2,cream);
    column(4,y+7.5,-188,r+.5,.8,brass);
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4;
      block(4+r*Math.sin(a),y+1,-188+r*Math.cos(a),1.52,5.1,.41,0x443425,false,a);
    }
  }
  dome(4,47,-188,3.82);
  // Theatre. Two pediments, eight freestanding columns and bronze horses.
  const x=22,b=-77,stone=0xe5cda2,pale=0xffedd0;
  obstacle(x,b-10,59,43,37);
  block(x,12,b-14,57,24,29,stone);
  block(x,21,b-20,44,18,18,stone);
  block(x,24.3,b-14,59,.9,30,snow||pale);
  block(x,30.1,b-20,46,.7,20,snow||pale);
  for(let j=-6;j<=6;j++){
    const dx=x+j*4.08;
    for(const h of [5,14,20]){
      block(dx,h,b+.52,2.29,h===5?7:3.64,.35,night?0xf9be73:0x4c4941,night);
      block(dx,h+.08,b+.77,.17,h===5?7:3.64,.17,0x4c392a);
      block(dx,h+(h===5?3.6:2),b+.77,2.74,.35,.47,pale);
    }
  }
  // Three recessed pairs of bronze theatre doors with illuminated fanlights.
  for(let j=-2;j<=2;j++){
    const u=x+j*4.08;
    block(u,3.15,b+.84,3.27,4.03,.49,0x715741);
    for(const a of [-1,1]){
      const v=u+.731*a;
      block(v,3.19,b+1.12,1.37,3.72,.126,0x332c28);
      block(v,3.51,b+1.2,1.12,2.54,.075,night?0xb87e43:0x45535b,night);
      block(v,1.83,b+1.18,1.12,.62,.11,0x8c704a);
      block(v-.39*a,2.81,b+1.29,.083,.82,.093,brass);
      block(u+1.68*a,3.26,b+1.12,.33,4.41,.63,pale);
      for(const y of [2.26,3.87,4.76])block(v,y,b+1.26,1.3,.069,.061,brass);
    }
    block(u,5.51,b+1.06,3.97,.25,.89,cream);
    for(let i=-2;i<=2;i++)block(u+i*.51,6.39,b+.73,.12,1.51,.22,brass);
  }
  for(const a of [-1,1]){
    for(let j=0;j<7;j++){
      const v=b-2.1-4.02*j;
      const face=(offset,y,w,h,d,c,lit)=>block(x+a*(28.52+offset),y,v,w,h,d,c,lit);
      face(.04,11.62,.31,22.4,3.46,stone);
      for(const y of [4,12.5,19]){
        face(.27,y,.24,4.6,2.24,cream);
        face(.38,y,.17,4.12,1.86,night?0xebbd83:0x46484a,night);
        face(.48,y,.16,4.22,.12,0x563d2e);
        face(.48,y+.52,.16,.13,1.94,0x563d2e);
        face(.33,y+2.37,.79,.34,2.72,pale);
      }
    }
    block(x+a*28.62,.55,b-14.11,.96,1.15,29.3,0xa18e7e);
  }
  for(let i=0;i<5;i++)block(x,i*.23+.13,b+5,42-i*.74,.28,13-i*.62,0xb9ac98);
  for(let j=0;j<8;j++){
    const dx=x+(j-3.5)*5.13;
    column(dx,9.6,b+8.9,.84,17.3,pale);
    // Fillets around the eight shafts catch grazing sunlight.
    for(let i=0;i<(economy?8:16);i++){
      const t=i*Math.PI/(economy?4:8);
      block(dx+Math.sin(t)*.826,9.3,b+8.9+.826*Math.cos(t),.086,15.46,.092,cream,false,t);
    }
    for(const y of [1.73,1.92,16.76,17.44])column(dx,y,b+8.9,.985,.124,cream);
    for(const j of [-1,1])block(dx+j*.97,17.53,b+9.624,.52,.52,.48,pale);
    for(const h of [1.32,17.12,17.79])column(dx,h,b+8.9,1.18,.54,cream);
    block(dx,18.15,b+8.9,2.59,.48,2.59,pale);
  }
  for(let i=-24;i<=24;i++)block(x+i*.79,20.52,b+10.72,.39,.42,.49,pale);
  block(x,19.5,b+5.25,39,2.46,10.75,stone);
  for(const h of [18.68,20.85])block(x,h,b+5.25,40,.38,11.2,pale);
  function pediment(z,y,w,h){
    const profile=new T.Shape();profile.moveTo(-w/2,0);profile.lineTo(0,h);profile.lineTo(w/2,0);profile.closePath();
    const g=new T.ExtrudeGeometry(profile,{depth:7,bevelEnabled:false});
    const m=new T.Mesh(g,new T.MeshLambertMaterial({color:stone}));
    m.position.set(x,y,z-7);group.add(m);
    for(const side of [-1,1]){
      beam([x,y+h,z],[x+side*w/2,y,z],.35,snow||pale);
      for(let j=1;j<7;j++)block(x+side*j*w/16,y+.83,z,.66,1.31,.45,pale);
    }
  }
  pediment(b+10.66,20.94,40,5.82);pediment(b-9.85,30.37,46,6.16);
  for(let j=-2;j<=2;j++){
    const dx=x+j*1.52;
    shape('orb',dx,27.44,b+9.62,.54,.73,1.26,0x393e30);
    beam([dx,27.6,b+9.78],[dx+j*.27,29,b+10.84],.29,0x393e30);
    shape('orb',dx+j*.27,29,b+11.13,.37,.31,.56,0x393e30);
  }
  // Period lamp standards with glass globes along the square.
  for(let i=0;i<17;i++){
    const dx=i*13-104;
    column(dx,2.5,-53,.12,5,0x344039);
    column(dx,.5,-53,.29,1,0x393b36);
    for(let j=-1;j<=1;j++){
      const h=5.1+(j===0?.81:0);
      beam([dx,4,-53],[dx+j*.81,h,-53],.069,0x384437);
      shape('orb',dx+j*.81,h,-53,.32,.38,.32,night?0xffdf8b:0xe9ddd0,night);
    }
  }
}

export function landmarks(parent,s,width,depth){
  if(!s.district)return ()=>{};
  const group=new T.Group();
  parent.add(group);
  const obstacles=parent.userData.obstacles??=[];
  const obstacle=(x,z,w,d,h,mapped=false)=>obstacles.push({x,z,w,d,h,mapped});
  const walkWalls=parent.userData.walkWalls??=[];
  const api=workshop(group,s,obstacle);
  api.wall=(x,z,w,d,h,angle=0)=>walkWalls.push({x,z,w,d,h,angle});
  let onFrame;
  if(s.district===1)centralMoscow(api);
  if(s.district===2)onFrame=businessDistrict(api);
  if(s.district===3)outskirts(api);
  api.finish();
  return (camera,time)=>{
    if(onFrame)onFrame(time,weather.nightFactor.value);
  };
}

function businessDistrict({group,obstacle,block,column,beam,night,snow,economy}){
  // UVs follow the rotating floor perimeter, so the spandrels, warm offices
  // and vertical lines stay registered even as the silhouette twists.
  const map=canvasMap('offices'+night,1024,2048,c=>{
    let seed=910;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const rect=(x,y,w,h,tint)=>{c.fillStyle=tint;c.fillRect(x,y,w,h);};
    for(let j=0;j<64;j++){
      const occupied=random()>.31;
      let lit=false, lamp='';
      for(let i=0;i<32;i++){
        const x=i*32,y=j*32;
        // An office usually occupies several neighbouring panes. Drop
        // ceilings, dark partitions, desks and blinds interrupt the light.
        if(i===0 || random()<.36){
          lit=night && random()<(occupied?.61:.10);
          lamp=['#ffe1a3','#f7a453','#bfdcf4','#fff4d9','#87a8c9'][Math.floor(random()*5)];
        }
        const shine=c.createLinearGradient(0,y,0,y+32);
        shine.addColorStop(0,lit?lamp:night?'#19293e':'#7491a4');
        shine.addColorStop(.71,lit?'#80654c':night?'#0c1826':'#34495b');
        shine.addColorStop(1,night?'#08121a':'#25313b');
        rect(x,y,32,32,shine);
        if(lit){
          rect(x+3,y+3,13,1.8,'#ffffe5');
          rect(x+19,y+3,11,1.8,'#fff6df');
          for(let k=0;k<2;k++){
            const l=x+k*15+2;
            rect(l,y+18,13,2,'#161925ad');
            rect(l+random()*5,y+12,7,5,'#18212dc1');
            rect(l+5,y+16,1,7,'#15141c');
          }
          if(random()<.36)rect(x+random()*18,y+4,7,20,'#1d1b25aa');
        }
        if(random()<.28){
          const h=7+random()*15;
          rect(x,y,32,h,night?'#111a2985':'#aec2ce61');
          for(let k=3;k<h;k+=2)rect(x,y+k,32,.7,'#c7cdbc4d');
        }
        rect(x,y,32,32,'rgba(9,18,28,'+(random()*.29)+')');
        rect(x,y+24,32,8,night?'#0b1724':'#233c52');
        rect(x,y+25,32,1,'#7892ac96');
        for(const dx of [0,15.5]){
          rect(x+dx,y,1.7,32,'#06101ad6');
          rect(x+dx+1.5,y,.79,32,'#a1cee884');
        }
      }
    }
  });
  map.wrapS=T.RepeatWrapping;
  map.anisotropy=4;
  const headlights=Array.from({length:8},()=>new T.Vector3());
  const material=new T.MeshPhongMaterial({map,emissiveMap:map,emissive:night?0xfff7f0:0x454954,
    vertexColors:true,side:T.DoubleSide,specular:0x7799aa,shininess:84});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,reflections,{headlights:{value:headlights},clockHour:weather.hour,nightFactor:weather.nightFactor});
    shader.vertexShader='varying vec3 towerPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      towerPoint=position;
    `);
    shader.fragmentShader=probeGLSL+'varying vec3 towerPoint;uniform float clockHour,nightFactor; uniform vec3 headlights[8];\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eyeRay=normalize(vViewPosition);
      vec3 r=inverseTransformDirection(reflect(-eyeRay,normal),viewMatrix);
      vec2 pane=fract(vMapUv*vec2(32.,64.))-.5;
      float storey=floor(towerPoint.y/3.14);
      vec2 waviness=.016*pane+.005*sin(15.*pane);
      r=normalize(r+vec3(waviness,0.));
      float fresnel=pow(1.-clamp(dot(normal,eyeRay),0.,1.),3.);
      float offset=fract(sin(72.31*storey+floor(towerPoint.x/24.))*329.28);
      float darken=smoothstep(19.8+2.5*offset,21.+2.5*offset,clockHour);
      if(clockHour<6.)darken=1.;
      outgoingLight*=1.-.73*darken*nightFactor;
      // A cleaning crew lights a moving group of rooms on one floor.
      float sweep=mod(clockHour*6.,42.);
      float cleaning=1.-smoothstep(.15,.83,abs(sweep-storey));
      cleaning*=1.-smoothstep(2.,6.,abs(mod(towerPoint.x-clockHour*9.+8.,16.)-8.));
      outgoingLight+=cleaning*vec3(.58,.68,.71)*nightFactor;
      float wash=sin(55.*pane.x+.13*pane.y+offset);
      outgoingLight*=1.-.13*smoothstep(.57,1.,wash);
      // Intersect the reflected view ray with each moving headlight plane.
      // Widen the lobe for slightly bowed glass and the headlight halo.
      if(nightFactor>.03 && r.z>.07 && towerPoint.y<50.){
        for(int i=0;i<8;i++){
          vec3 lamp=headlights[i];
          vec2 offsetToLamp=towerPoint.xy+r.xy*(lamp.z-towerPoint.z)/r.z-lamp.xy;
          offsetToLamp.x=abs(offsetToLamp.x)-.48;
          float d2=dot(offsetToLamp,offsetToLamp);
          outgoingLight+=nightFactor*vec3(.9,.62,.32)*(.05/(.11+d2)+.043*exp(-.15*d2));
        }
      }
      vec3 sky=mix(vec3(.16,.27,.39),vec3(.69,.85,.98),1.-smoothstep(.035,.41,abs(r.y)));
      float gleam=smoothstep(.03,.16,r.y)*(1.-smoothstep(.17,.28,r.y));
      sky=(sky+.35*gleam)*${night?'.08':'1.'};
      if(probeReady>.5)sky=mix(sky,textureCube(streetProbe,r,.25).rgb,.73);
      float glow=dot(totalEmissiveRadiance,vec3(.3,.6,.1));
      outgoingLight+=sky*(.32+.54*fresnel)*(1.-smoothstep(.02,.36,glow));
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey=()=> 'skyscrapers-'+night;
  const positions=[],indices=[],uv=[],colors=[];
  const silver=night?0xcadaf1:0xd9e6ed;
  function tower(x,z,w,d,floors,c,turn=0,sides=4){
    const floor=3.14,h=floors*floor,r=Math.PI*2/sides;
    obstacle(x,z,w*(turn?1.42:1),d*(turn?1.42:1),h+1);
    const vertex=(j,k)=>{
      const angle=(j+.5)*r,twist=k/floors*turn;
      const dx=Math.cos(angle)*w/(sides===4?Math.SQRT2:2);
      const dz=Math.sin(angle)*d/(sides===4?Math.SQRT2:2);
      return [x+dx*Math.cos(twist)-dz*Math.sin(twist),
        k*floor,z+dx*Math.sin(twist)+dz*Math.cos(twist)];
    };
    const tint=new T.Color(c);
    for(let j=0;j<sides;j++){
      const base=positions.length/3;
      for(let k=0;k<=floors;k++){
        const a=vertex(j,k),b=vertex(j+1,k);
        positions.push(...a,...b);
        const u=j*.25+Math.floor(x*.41)/32, v=1-(floors-k)/64;
        uv.push(u,v,u+Math.hypot(a[0]-b[0],a[2]-b[2])/96,v);
        colors.push(tint.r,tint.g,tint.b,tint.r,tint.g,tint.b);
        if(k===floors){
          beam(a,b,.19,silver,night);
          continue;
        }
        const start=base+2*k;
        indices.push(start,start+2,start+1,start+2,start+3,start+1);
        if(!turn && sides===4 && k%8===0)beam(a,b,.19,0x697f8b);
        if(turn){
          beam(a,vertex(j,k+1),.39,silver,true);
          if(!economy || k%2===0)beam(a,b,.125,silver,night);
        }
      }
      if(!turn && sides===4){
        beam(vertex(j,0),vertex(j,floors),.13,c===0xffb67d?0xffbc76:silver,night);
        const point=(k,t)=>vertex(j,k).map((v,n)=>T.MathUtils.lerp(v,vertex(j+1,k)[n],t));
        for(let l=1;l<8;l++)beam(point(0,l/8),point(floors,l/8),.079,0x90a7b6);
      }
    }
    if(!turn && sides===4)block(x,h-.16,z,w,.36,d,snow||0x364859);
    else if(sides!==4)column(x,h-.15,z,w*.5,.34,snow||0x374458);
    else block(x,h-.15,z,w,.34,d,snow||0x374458,false,-turn);
    block(x,h+.36,z,4,.72,4,0x596a76);
    block(x,h+.92,z,.62,.44,.62,0xff4840,night);
  }
  tower(-78,-83,21,21,22,0xc0d9eb,Math.PI*.79);
  tower(-49,-116,19,19,36,0x799ac3);
  tower(-35,-82,16,16,23,0xaabfd4,0,16);
  tower(-97,-122,18,19,28,0xffb67d);
  tower(-7,-109,24,23,40,0x98bcd5);
  tower(8,-80,20,20,18,0x90b9db);
  tower(31,-121,21,21,33,0x99a6ba);
  tower(52,-83,18,19,27,0xffb67d);
  tower(72,-119,22,22,23,0x9fc1db,0,16);
  tower(91,-84,22,18,17,0xacbfd4);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();group.add(new T.Mesh(geo,material));
  block(0,.01,-92,220,.065,95,snow||0x7d8383);
  block(0,.32,-44.5,220,.68,1.7,snow||0xc4b9a3);
  for(let i=-5;i<=5;i++){
    const x=i*19;
    block(x,4.59,-68,18.55,9.12,12,0x4c6375);
    block(x,9.21,-68,19,.28,12.55,snow||0x9a9d98);
    // A continuous two-level glazed podium beneath the office towers.
    for(let j=-3;j<=3;j++){
      const dx=x+j*2.52;
      block(dx,4.63,-61.94,2.38,7.77,.16,0x243547);
      for(let f=0;f<2;f++){
        const y=2.54+f*3.86;
        const lit=night && ((i+6)*29+j*5+f*3)%11<6;
        block(dx,y,-61.8,2.16,3.32,.16,lit?(f?0xb3ada0:0xc99756):0x3e5a69,lit);
        block(dx,y,-61.68,.083,3.34,.13,0x354858);
        block(dx,y+.9,-61.65,2.24,.099,.1,0x344656);
        block(dx,y-.95,-61.63,2.15,.84,.12,0x324252);
        if(lit)block(dx,y+1.37,-61.69,1.74,.052,.14,0xffebc3,true);
      }
    }
    block(x,4.46,-61.38,18.9,.26,1.34,0x475465);
    // A bronze threshold, steel outriggers, and paired lobby doors.
    for(const a of [-1,1]){
      const u=x+1.23*a;
      block(u,1.84,-61.45,2.37,3.61,.14,0x18272c);
      block(u,1.89,-61.34,2.24,3.18,.114,0x425e72);
      block(u,1.98,-61.27,.079,3.28,.116,0x9ca9b0);
      block(u,2.74,-61.21,2.32,.074,.11,0x9ca9b0);
      block(u,.24,-61.21,2.25,.25,.1,0x919392);
      for(const hand of [-1,1])block(u+hand*.14,1.26,-61.12,.048,.87,.084,0xd4bb94);
      beam([x+a*2.93,4.4,-59.68],[x+a*2.93,5.7,-61.58],.048,0xa3a5a9);
    }
    block(x,4.26,-60.72,7.16,.22,2.84,snow||0x72828c);
    block(x,4.14,-59.32,7.16,.062,.1,0xeaefff,night);
    block(x,.16,-61.12,6,.22,1.84,0x7d7772);
  }
  // Elevated roadway on pairs of concrete supports.
  const road=-53;
  obstacle(0,road,540,13,8,true);
  obstacle(0,-68,209,12,10);
  block(0,6.1,road,540,1.1,13,0x858784);
  block(0,6.68,road,540,.12,12.41,0x42474a);
  for(let i=-45;i<45;i++)for(const side of [-1,1]){
    block(6*i,6.75,road+side*3.03,2.7,.015,.11,0xdfd9c6);
    block(6*i,7.19,road+side*6.461,.31,.098,.013,0xffdca1,night);
    block(6*i,6.75,road+side*5.87,6,.015,.13,0xeee8cf);
  }
  for(const z of [-6.25,0,6.25])block(0,7.1,road+z,540,.81,.41,snow||0xb6b8b2);
  for(let i=-18;i<=18;i++){
    const x=i*15;
    for(const side of [-1,1]){
      column(x,3,road+side*3.59,.78,6,0x797d80);
      block(x,5.15,road+side*3.59,3.8,.99,4.5,0xa3a5a1);
      beam([x,11,road],[x,11.8,road+side*2.9],.087,0x71777a);
      block(x,11.77,road+side*2.88,.45,.25,1.41,0xffcf88,night);
    }
    column(x,9.2,road,.089,4,0x75797c);
  }
  // Descend from the viaduct into the two mapped embankment junctions.
  for(const sign of [-1,1]){
    const slope=Math.atan2(6.74,80);
    function ramp(offset,z,h,d,color){
      const deck=new T.Mesh(new T.BoxGeometry(Math.hypot(80,6.74)+.08,h,d),
        new T.MeshLambertMaterial({color}));
      deck.position.set(sign*310,3.37+offset,road+z);
      deck.rotation.z=-sign*slope;
      deck.receiveShadow=true;
      group.add(deck);
    }
    ramp(-.55,0,1.08,13,0x858784);
    ramp(-.06,0,.12,12.41,0x42474a);
    for(const z of [-6.25,0,6.25])ramp(.33,z,.74,.41,snow||0xb6b8b2);
    for(let i=1;i<=13;i++){
      const x=sign*(270+i*6),y=6.74*(1-i*6/80);
      for(const side of [-1,1]){
        beam([x-sign*1.35,y+.137,road+side*3.03],[x+sign*1.35,y-.092,road+side*3.03],.06,0xdfd9c6);
        if(i%2!==0)continue;
        beam([x,y+.6,road],[x,y+4.5,road],.079,0x535862);
        beam([x,y+4.5,road],[x,y+5,road+side*2.85],.09,0x777e84);
        block(x,y+5,road+side*2.88,.45,.25,1.41,0xffcf88,night);
      }
    }
    for(let i=1;i<=8;i++){
      const y=6.74*(1-i*.1);
      block(sign*(270+i*8),(y-1)*.5,road,1.14,Math.max(.15,y-1),10,0x797d80);
    }
  }
  const drive=ringTraffic(group,night,economy);
  const lamps=group.getObjectByName('ringLamps'),matrix=new T.Matrix4();
  const order=Array.from({length:lamps.count},(_,i)=>i);
  return (time,dark)=>{
    drive(time,dark);
    if(dark<.03)return;
    // The nearest eight vehicles supply the moving glass highlights.
    const a=lamps.instanceMatrix.array;
    order.sort((i,j)=>Math.abs(a[i*16+12])-Math.abs(a[j*16+12]));
    for(let i=0;i<headlights.length;i++){
      lamps.getMatrixAt(order[i],matrix);
      headlights[i].set(2.16,.62,0).applyMatrix4(matrix);
    }
  };
}

function outskirts({group,obstacle,wall,block,column,beam,night,snow,economy}){
  let seed=38172;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function stack(x,z,h){
    obstacle(x,z,7,7,h);
    for(let i=0;i<10;i++){
      const radius=3.33-i*.166;
      column(x,(i+.5)*h/10,z,radius,h/10,i%2?0xa94435:0xddd2bb);
      if(i%3===0)column(x,(i+.98)*h/10,z,radius+.39,.34,0x514b49);
    }
    column(x,h+.16,z,1.94,.37,0x484742);
    block(x,h+.61,z,.72,.56,.72,0xff4436,night);
  }
  function warehouse(x,z,w,d,h,c){
    obstacle(x,z,w,d,h+1.5);
    block(x,h/2,z,w,h,d,c);
    block(x,h+.19,z,w+.52,.44,d+.5,snow||0xa4a3a0);
    block(x,h-1,z+d/2,w,1.22,.16,0x8e4632);
    for(let i=-w/2+3;i<w/2;i+=6){
      block(x+i,2.4,z+d/2+.088,4.35,4.8,.22,0x575958);
      for(let j=0;j<(economy?5:10);j++)block(x+i,.23+j*(economy?.9:.46),z+d/2+.206,4.27,.042,.053,0x36393b);
      for(const a of [-1,1]){
        block(x+i+a*2.32,2.44,z+d/2+.18,.15,4.91,.37,0x6a6b69);
        block(x+i+a*2.46,.49,z+d/2+.61,.175,.99,.185,0xcd9337);
        block(x+i+a*2.46,.79,z+d/2+.61,.185,.16,.2,0x212327);
      }
      block(x+i,3.8,z+d/2+.24,3.8,.65,.14,night?0xffbc68:0x99a6a4,night);
      block(x+i,5.13,z+d/2+.52,4.88,.27,1.21,snow||0x303f40);
      block(x+i,h+.87,z,3.4,1.27,3,0x796f63);
    }
  }
  function crane(x,z,h,sign){
    obstacle(x,z,3,3,h+7);
    const yellow=0xc58930, iron=0x423e37;
    for(const a of [-1,1])for(const b of [-1,1])column(x+a,h/2,z+b,.125,h,yellow);
    for(let i=0;i<h-1;i+=2){
      for(const q of [-1,1]){
        beam([x-1,i,z+q],[x+1,i+2,z+q],.074,yellow);
        beam([x+q,i,z-1],[x+q,i+2,z+1],.074,yellow);
      }
    }
    for(let i=-12;i<35;i+=2){
      beam([x+i*sign,h,z],[x+(i+2)*sign,h+1.48,z],.086,yellow);
    }
    block(x+11.5*sign,h,z,47,.34,1.84,yellow);
    block(x+11.5*sign,h+1.48,z,47,.23,.27,yellow);
    block(x-9*sign,h+.92,z,5.15,2.67,2.19,0x7d7770);
    block(x+2*sign,h-1.42,z+1.04,2.02,2.8,1.91,yellow);
    block(x+2*sign,h-1,z+2.01,1.8,1.67,.08,night?0xffce81:0x41494b,night);
    for(const q of [-1,1])beam([x+q*1.1,h,z],[x,h+7,z],.16,yellow);
    for(const dx of [-12,19,35])beam([x,h+7,z],[x+dx*sign,h+1.48,z],.052,iron);
    const hook=x+sign*24;
    beam([hook,h,z],[hook,h-14,z],.046,iron);
    block(hook,h-14,z,.79,1.27,.85,0xb15732);
    block(x,h+7,z,.41,.42,.41,0xff3820,night);
  }
  stack(21,-118,52);stack(31,-120,48);stack(42,-120,46);
  warehouse(40,-93,57,29,13,0x989590);
  warehouse(-44,-108,61,24,12,0xb3ada1);
  warehouse(-92,-114,30,31,9,0x8d948e);
  // Partly erected core with exposed slabs and masonry infill.
  const x=-53,z=-78;
  obstacle(x,z,35,18,32);
  block(x,16,z,6,32,8,0x959392);
  for(let f=0;f<10;f++){
    block(x,f*3+.19,z,35,.38,18,snow||0x858585);
    for(let k=-15;k<=15;k+=5){
      for(const side of [-1,1])block(x+k,1.5+f*3,z+side*7.9,.61,3,.6,0x797875);
      if(f<6 && random()>.24)block(x+k,1.5+f*3,z+7.82,2.64,3,.78,0xa96b4a);
    }
  }
  crane(-79,-76,39,1);crane(-18,-92,34,-1);crane(91,-90,47,-1);
  const count=economy?70:126;
  // Needled boughs and snow painted at branch scale. Crossing alpha-cut
  // planes give each pine a full silhouette without modelling every twig.
  const pineMap=canvasMap('spruce'+Boolean(snow),512,768,c=>{
    let n=49;
    const r=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
    c.lineCap='round';
    function line(x1,y1,x2,y2,weight,color){
      c.strokeStyle=color;c.lineWidth=weight;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
    }
    line(256,768,256,98,14,'#41362c');
    line(256,186,256,13,5,'#352f27');
    for(let i=0;i<164;i++){
      const y=610-i*3.63+r()*6;
      const side=i%2?-1:1;
      const dx=side*(11+y*.37)*(.31+r()*.68);
      const dy=Math.abs(dx)*(.21+r()*.37);
      const light=13+r()*18+(side===-1?6:0);
      line(256,y,256+dx,y+dy,2.1,'#343329');
      for(let j=0;j<20;j++){
        const t=j/20;
        const x=256+t*dx,b=y+t*dy+Math.sin(t*3.14)*14;
        const l=(18+r()*53)*(1-t*.58)*(.21+y/830);
        const hue='hsl('+(120+r()*37)+',19%,'+light+'%)';
        line(x,b,x+side*l,b+l*.5,5,hue);
        for(let k=0;k<8;k++){
          const a=k/8,xx=x+side*a*l,yy=b+a*l*.5;
          const tip=(r()-.53)*l*.88;
          line(xx,yy,xx+side*(4+r()*l*.43),yy+tip,2+r()*2,hue);
        }
        if(snow && r()>.43){
          const v=135+r()*87;
          line(x,b-3,x+side*l*.78,b+l*.32,3+r()*5,'rgb('+v+','+(v+9)+','+(v+14)+')');
        }
      }
    }
  });
  const forest=new T.InstancedMesh(new T.PlaneGeometry(1,1),
    new T.MeshLambertMaterial({map:pineMap,alphaTest:.39,side:T.DoubleSide}),count*2);
  const object=new T.Object3D();
  for(let i=0;i<count;i++){
    const x=random()*213-106.5,z=-47-random()*17;
    const h=7+random()*15,angle=Math.PI*random();
    wall(x,z,.29,.29,h);
    object.position.set(x,h*.5-.05,z);
    object.scale.set(h*(.5+random()*.2),h,1);
    for(let j=0;j<2;j++){
      object.rotation.y=angle+j*Math.PI/2;
      object.updateMatrix();forest.setMatrixAt(i*2+j,object.matrix);
    }
  }
  group.add(forest);
}

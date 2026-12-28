import * as T from './three.js';

// Each facade tile spans 16 bays and 16 storeys. The night mask lights
// the panes independently of the concrete and its directional lighting.
const atlases = new Map();
function facade(night,area) {
  let seed=381;
  const random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const key=area*2+Number(night);
  if (!atlases.has(key)) {
    const surfaces = [0,1].map(() => {
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=1024;
      return canvas.getContext('2d');
    });
    const [c,lights]=surfaces;
    c.fillStyle='#504d4a'; c.fillRect(0,0,1024,1024);
    for(let i=0;i<16;i++) for(let j=0;j<16;j++){
      const x=i*64,y=j*64, balcony=i%5===1 || i%5===2;
      const lit=night && random()<.39;
      const shade=142+random()*54;
      c.fillStyle='rgb('+shade+','+(shade-5)+','+(shade-14)+')';
      c.fillRect(x+1,y+1,63,63);
      c.fillStyle='#0002';c.fillRect(x+8,y+13,45,37);
      c.fillStyle='#c2bcae';c.fillRect(x+11,y+12,42,35);
      c.fillStyle=random()<.35?'#38444b':'#536473';
      c.fillRect(x+13,y+14,38,31);
      if(lit){
        lights.fillStyle=['#ffd598','#ed8841','#fff1bb','#95afc0'][Math.floor(random()*4)];
        lights.fillRect(x+13,y+14,38,31);
        lights.fillStyle='#0006';lights.fillRect(x+13,y+14,random()*14,31);
      }
      for(const ctx of surfaces){
        ctx.fillStyle=ctx===c?'#bdb7ad':'black';
        ctx.fillRect(x+26,y+14,2,31);
        ctx.fillRect(x+13,y+22,13,2);
        if(balcony){
          ctx.fillStyle=ctx===c?'#353634':'black';ctx.fillRect(x,y+40,64,24);
          ctx.fillStyle=ctx===c?(random()<.4?'#90857b':'#758480'):'black';
          ctx.fillRect(x+1,y+42,62,15);
          ctx.fillStyle='#0004';ctx.fillRect(x+30,y+42,2,15);
        }
      }
      if(area===1){
        c.fillStyle='#efe1c7'; c.fillRect(x,y+53,64,5);
        c.fillStyle='#615345';c.fillRect(x,y+58,64,2);
        c.fillStyle='#eee1cb';c.fillRect(x+6,y+6,52,5);
        c.fillRect(x+7,y+11,4,36);c.fillRect(x+53,y+11,4,36);
        c.fillStyle='#c2ab8f';c.fillRect(x+6,y+46,52,4);
      }else if(area===2){
        c.fillStyle=i%4?'#365469':'#1c3545';c.fillRect(x,y,63,61);
        c.fillStyle='#9fb7c4';c.fillRect(x,y,2,64);c.fillRect(x,y+54,64,3);
        c.fillStyle='#b8d2de33';c.fillRect(x+2,y,random()*53,51);
      }else if(area===3 && i%5===0){
        c.fillStyle=j%6===0?'#384452':'#c56143';c.fillRect(x,y,10,64);
      }
      for(let k=0;k<12;k++){
        c.fillStyle='#3020000e';c.fillRect(x+random()*64,y+46,random()*4,random()*18);
      }
    }
    atlases.set(key,surfaces.map(ctx=>ctx.canvas));
  }
  return atlases.get(key).map(canvas=>{
    const texture=new T.CanvasTexture(canvas);
    texture.colorSpace=T.SRGBColorSpace;
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    return texture;
  });
}

export function neighbourhood(group,width,depth,s,random) {
  const {night,district:area}=s;
  const [map,emissiveMap]=facade(night,area);
  const wall=new T.MeshLambertMaterial({map,emissiveMap,emissive:night?0xc0ad98:0});
  wall.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      float span=abs(normal.x)>.5?length(instanceMatrix[2].xyz):length(instanceMatrix[0].xyz);
      vMapUv*=round(vec2(span,length(instanceMatrix[1].xyz))/3.)/16.;
      vMapUv.x+=floor(instanceMatrix[3].x)/16.;
      vEmissiveMapUv=vMapUv;
    `);
  };
  const buildings=[];
  function slab(x,z,w,d,h) {
    buildings.push({x,z,w,d,h,parts:[],color:new T.Color(
      [0xead8c7,0xf3f1df,0xe6bca9,0xc0cccc,0xeeddb7,0xc4c5bd][Math.floor(random()*6)])});
  }
  // Facing rows and perpendicular wings leave space for the street, the
  // playground and the variable-length centre block. All sizes are metres.
  for(const sign of [-1,1]){
    for(let i=0;i<6;i++) slab(sign*(width/2+62+64*i),0,51,15,area===1?18:area===2?54:3*(6+(i*3+sign+2)%8));
  }
  for(let row=-7;row<=7;row++){
    if(!row)continue;
    const z=Math.sign(row)*(84+(Math.abs(row)-1)*53);
    for(let col=-6;col<=6;col++){
      const x=col*61+(row%2)*18;
      const wing=(col+row)%4===0;
      const high=[5,7,9,12,14,16][Math.floor(random()*6)];
      if(area && z<0 && z>-165 && Math.abs(x)<136) continue;
      const floors=area===1?5+Math.abs(col%3):area===2?high+8:area===3?high+6:high;
      slab(x,z,wing?15:36+6*Math.floor(random()*3),wing?36:15,floors*3);
    }
  }
  const matrix=new T.Matrix4(), roof=new T.MeshLambertMaterial({color:s.season===2?0xe1e8ed:0x746e64});
  const shell=new T.InstancedMesh(new T.BoxGeometry(),[wall,wall,roof,roof,wall,wall],buildings.length);
  const trim=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),buildings.length*36);
  for(const mesh of [shell,trim]){mesh.frustumCulled=false;group.add(mesh);}
  for(const b of buildings){
    const {x,z,w,d,h,parts}=b;
    function part(dx,y,dz,sx,sy,sz,color){
      parts.push([new T.Matrix4().makeScale(sx,sy,sz).setPosition(x+dx,y,z+dz),new T.Color(color)]);
    }
    part(0,.35,0,w+.4,.7,d+.4,0x514f48);
    part(0,h,0,w+.6,.42,d+.6,0x554f48);
    const along=w>d, span=Math.max(w,d);
    for(let i=-span/2+6;i<span/2;i+=15){
      part(along?i:0,h+1,along?0:i,4,2,4,0x958f82);
      part(along?i:0,h+2,along?0:i,4.4,.22,4.4,0x484742);
      if(Math.hypot(x,z)>165) continue;
      for(const side of [-1,1]){
        const edge=side*7.7;
        part(along?i:edge,h/2,along?edge:i,along?1:.6,h,along?.6:1,0x94897c);
        part(along?i:edge,1.3,along?edge:i,along?2:1,2.6,along?1:2,0x353c3b);
        part(along?i:edge,2.7,along?edge:i,along?3:2,.2,along?2:3,0x89887f);
      }
    }
  }
  const obstacles=group.userData.obstacles??=[];
  for(const {x,z,w,d,h} of buildings)obstacles.push({x,z,w,d,h:h+2.25});
  // Static batches remain intact through a full orbit. Only the camera moves.
    shell.count=trim.count=0;
    for(const b of buildings){
      shell.setMatrixAt(shell.count,matrix.makeScale(b.w,b.h,b.d).setPosition(b.x,b.h/2,b.z));
      shell.setColorAt(shell.count++,b.color);
      for(const [m,c] of b.parts){
        trim.setMatrixAt(trim.count,m);
        trim.setColorAt(trim.count++,c);
      }
    }
    for(const mesh of [shell,trim]){
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    }
    group.userData.neighbours=shell.count;
}

// Non-interactive amenities occupy their own plots off the main street.
export function amenities(group,s,width,depth){
  const boxes=[],snow=s.season===2;
  const put=(x,y,z,w,h,d,c)=>boxes.push([new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z),c]);
  const service=snow?0x879098:0x5f605d;
  for(let row=-7;row<=7;row++){
    if(!row)continue;
    const z=Math.sign(row)*(61+(Math.abs(row)-1)*53);
    const gap=s.district && z<0 && z>-165?142:0;
    for(const side of [-1,1]){
      const x=side*(225+gap/2),span=450-gap;
      put(x,-.034,z,span,.043,5.2,service);
      put(x,-.026,z+3.16,span,.038,1.12,0x93918b);
      for(let j=gap;j<450;j+=9)put(side*(j+2),-.007,z,2.7,.01,.095,0xcac9b9);
    }
    const mid=z+Math.sign(row)*23;
    for(let col=-6;col<=6;col++){
      const x=col*61+(row%2)*18+30.5;
      if(Math.abs(x)<gap)continue;
      put(x,-.035,mid,4.2,.034,60,service);
      put(x-29,-.036,mid+11,58,.045,2.4,0x948e80);
    }
  }
  for(const sign of [-1,1]){
    const x=sign*(width/2+21);
    put(x,-.026,47,5,.048,28,service);
    put(x,-.025,-22,5,.05,60,service);
    put(x,-.02,0,1.2,.042,4,0xb7b5ab);
  }
  if(!s.district)put(0,-.021,-55,2,.042,18,0x898784);
  function venue(x,z,w,levels,kind){
    const mall=kind===2,face=z<0?1:-1;
    const h=levels*3.65,front=z+face*8;
    const tint=[0xa76850,0xecc775,0x536673][kind];
    group.userData.obstacles.push({x,z,w,d:19,h:h+1.5});
    put(x,h/2,z,w,h,16,tint);
    put(x,h+.26,z,w+.8,.52,16.8,snow?0xf9fcff:0x625e55);
    put(x,.32,z,w+.34,.64,16.34,0x504b43);
    for(let i=0;i<levels;i++){
      const y=2.14+i*3.65;
      put(x,y+1.38,front,w,.24,.31,0xcac1ae);
      for(let dx=2-w/2;dx<w/2-1;dx+=3.25){
        put(x+dx,y,front,2.85,2.27,.14,0xd1cdc3);
        put(x+dx,y,front+face*.09,2.62,2.04,.08,s.night && (dx+i)%3<.5?0xffc880:mall?0x284758:0x41525b);
        put(x+dx,y,front+face*.15,.1,2.07,.08,0xb6b8b2);
        if(kind===1)put(x+dx,y-1.22,front,2.85,.29,.4,[0x588f93,0xe9845b,0x8c9464][Math.floor(dx+w)%3]);
      }
    }
    put(x,1.42,front+face*.35,5,2.84,.85,0x20343c);
    put(x,2.98,front+face*1.35,7,.22,3.8,0xddd4c6);
    for(const dx of [-3,3])put(x+dx,1.49,front+face*2.83,.18,2.98,.18,0x6a716c);
    const canvas=document.createElement('canvas');
    canvas.width=512;canvas.height=80;
    const c=canvas.getContext('2d');
    c.fillStyle=['#7b3731','#316d72','#202a35'][kind]; c.fillRect(0,0,512,80);
    c.fillStyle='#fff3db';c.font='bold 54px Arial';c.textAlign='center';
    c.fillText(['ШКОЛА  № 24','ДЕТСКИЙ САД','ТЦ   ОРБИТА'][kind],256,60,482);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const sign=new T.Mesh(new T.PlaneGeometry(10,1.55),new T.MeshBasicMaterial({map}));
    sign.position.set(x,h-.65,front+face*.36);
    if(face<0)sign.rotation.y=Math.PI;
    group.add(sign);
    put(x,-.03,z+face*12,w+6,.052,8,0x87857c);
  }
  venue(-width/2-58,-28,39,3,0);
  venue(width/2+55,-29,30,2,1);
  venue(-57,46,46,3,2);
  // A small linear park behind the house, with paved paths, lawns and seats.
  const path=-depth/2-12;
  put(0,-.027,path,154,.05,3,0xa29987);
  for(let i=-3;i<=3;i++){
    const x=i*18;
    put(x,-.03,path,1.95,.05,18,0x969185);
    for(let k=0;k<4;k++)put(x+4,.47+k*.13,path-2,2.7,.1,.15,0x825131);
    put(x+4,.5,path-1.78,2.7,.14,.6,0x76472f);
    for(const dx of [3,5])put(x+dx,.24,path-1.75,.15,.55,.44,0x333139);
  }
  if(s.district===2){
    put(0,.01,-35.5,280,.09,15,0x254557);
    for(const z of [-27.9,-43.1])put(0,.21,z,280,.48,.56,0x968b79);
    for(let i=0;i<280;i++){
      const x=85*Math.sin(i*37),z=-35.5+7*Math.sin(i*16.52);
      put(x,.072,z,1.9+.75*Math.sin(i),.01,.16,i%7?0x486878:0xbaa37e);
    }
  }
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),boxes.length);
  boxes.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c));});
  mesh.receiveShadow=true;group.add(mesh);
}

import * as T from './three.js';

// Each facade tile spans 16 bays and 16 storeys. The night mask lights
// the panes independently of the concrete and its directional lighting.
const atlases = new Map();
function facade(night) {
  let seed=381;
  const random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  if (!atlases.has(night)) {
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
      for(let k=0;k<12;k++){
        c.fillStyle='#3020000e';c.fillRect(x+random()*64,y+46,random()*4,random()*18);
      }
    }
    atlases.set(night,surfaces.map(ctx=>ctx.canvas));
  }
  return atlases.get(night).map(canvas=>{
    const texture=new T.CanvasTexture(canvas);
    texture.colorSpace=T.SRGBColorSpace;
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    return texture;
  });
}

export function neighbourhood(group,width,depth,night,random) {
  const [map,emissiveMap]=facade(night);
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
    for(let i=0;i<6;i++) slab(sign*(width/2+34+64*i),0,51,15,3*(6+(i*3+sign+2)%8));
  }
  for(let row=-7;row<=7;row++){
    if(!row)continue;
    const z=Math.sign(row)*(depth/2+36+(Math.abs(row)-1)*53);
    for(let col=-6;col<=6;col++){
      const x=col*61+(row%2)*18;
      const wing=(col+row)%4===0;
      const high=[5,7,9,12,14,16][Math.floor(random()*6)];
      slab(x,z,wing?15:36+6*Math.floor(random()*3),wing?36:15,high*3);
    }
  }
  const matrix=new T.Matrix4(), roof=new T.MeshLambertMaterial({color:0x746e64});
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
  let previous='',lastX,lastY,lastZ;
  return camera=>{
    // Omit foreground neighbours along the sightline to the editable building.
    // Repack the batches only when the set changes during an orbit.
    const {x,z,y}=camera.position, radius=Math.hypot(x,z)||1;
    if(x===lastX && y===lastY && z===lastZ)return;
    lastX=x;lastY=y;lastZ=z;
    const u=x/radius,v=z/radius;
    const visible=buildings.filter(b=>{
      const along=b.x*u+b.z*v, ahead=(Math.abs(u)*b.w+Math.abs(v)*b.d)/2;
      if(along-ahead>radius+5)return false;
      if(along<=0 || (along-ahead)*y/radius>b.h+10)return true;
      const side=Math.abs(b.x*v-b.z*u);
      const half=(Math.abs(v)*b.w+Math.abs(u)*b.d)/2;
      return side>half+(.5*width*Math.abs(v)+(depth/2+12)*Math.abs(u))*Math.max(0,1-(along-ahead)/radius)+2;
    });
    const key=visible.map(b=>b.x+','+b.z).join('|');
    if(previous===key)return;
    previous=key;
    shell.count=trim.count=0;
    for(const b of visible){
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
  };
}

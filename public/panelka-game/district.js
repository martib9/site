import * as T from './three.js';

// The skyline, clouds, paving and vegetation use the same seeded textures on every visit.
function randomSource(seed) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
}

const cache=new Map();
function paint(size, draw, repeats=1, variation='') {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const key=String(draw)+repeats+variation;
  if(!cache.has(key)){
    draw(canvas.getContext('2d'), randomSource(423));
    cache.set(key,canvas);
  }
  const map = new T.CanvasTexture(cache.get(key));
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(repeats,repeats);
  return map;
}

function terrain(c,rand) {
  c.fillStyle='#777455';
  c.fillRect(0,0,512,512);
  for(let i=0;i<46000;i++){
    const r=1+22*Math.pow(rand(),12);
    c.fillStyle=rand()<.52?'#342f2350':'#b0a97040';
    c.fillRect(rand()*512,rand()*512,r,r*.65);
  }
}

function tree(c,r) {
  function branch(x,y,angle,length,n) {
    const a=x+Math.sin(angle)*length,b=y-Math.cos(angle)*length;
    c.lineWidth=Math.max(.85,n*n*.34);
    c.strokeStyle='#403a30';
    c.beginPath(); c.moveTo(x,y); c.lineTo(a,b); c.stroke();
    if(n>0){
      branch(a,b,angle*.78-r()*.84,length*(.63+r()*.24),n-1);
      branch(a,b,angle*.76+r()*.87,length*(.63+r()*.24),n-1);
      if(n===4 || n===6) branch(a,b,angle*.32,length*.88,n-1);
    }
    if(n<3) {
      for(let j=0;j<90;j++){
        const dx=(r()+r()-1)*49,dy=(r()+r()-1)*43;
        const light=18+15*r()-dy*.45-dx*.13;
        c.fillStyle='hsl('+(52+r()*24)+',30%,'+light+'%)';
        c.beginPath();c.ellipse(a+dx,b+dy,1+r()*5,1+r()*4,r()*3,0,Math.PI*2);c.fill();
      }
    }
  }
  c.translate(256,512);c.scale(.67,.83);c.translate(-256,-512);
  branch(256,512,.014,113,7);
}

function skyline(night) {
  return paint(512,(c,r)=>{
    for(let i=0;i<16;i++)for(let j=0;j<16;j++){
      const x=32*i,y=32*j;
      c.fillStyle='hsl(39,9%,'+(51+r()*13)+'%)';
      c.fillRect(x,y,31,31);
      c.fillStyle=night && r()<.32 ? ['#ffca7e','#eddaba','#bc8752'][Math.floor(r()*3)] : '#303743';
      c.fillRect(x+6,y+6,19,17);
      c.fillStyle='#696a64';
      c.fillRect(x+13,y+6,2,17);
      if(i%4===0){
        c.fillStyle='#4a4b49';c.fillRect(x,y+21,32,11);
        c.fillStyle='#85817a';c.fillRect(x,y+21,32,7);
      }
    }
  },1,night);
}

function sky(night,rain,fog) {
  const noise=paint(256,(c,r)=>{
    for(let i=0;i<65536;i++){
      c.fillStyle='hsl(0,0%,'+(100*r())+'%)';
      c.fillRect(i%256,i>>8,1,1);
    }
  });
  noise.colorSpace=T.NoColorSpace;
  return new T.Mesh(new T.SphereGeometry(860,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{tex:{value:noise}, haze:{value:fog}, zenith:{value:new T.Color(night?0x081126:rain?0x435563:0x507399)},
      light:{value:new T.Color(night?0x44567a:rain?0xb7c0c5:0xffe6c6)}},
    vertexShader:`varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 ray;
    uniform sampler2D tex; uniform vec3 haze,zenith,light;
    void main(){
      vec3 d=normalize(ray);
      vec2 uv=.026*d.xz/(max(d.y,0.)+.055);
      float n=.5*texture2D(tex,uv).r+.25*texture2D(tex,uv*2.15).r+
        .15*texture2D(tex,uv*4.4).r+.1*texture2D(tex,uv*9.2).r;
      float sun=max(0.,dot(d,normalize(vec3(-.72,.35,.64))));
      vec3 clouds=mix(zenith,light,.8*smoothstep(.35,.68,n));
      vec3 col=mix(haze,clouds,smoothstep(.0,.56,d.y))+light*(.42*pow(sun,12.)+1.5*pow(sun,130.));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
  }));
}

export function district({night,rain,quality},width,depth,fog) {
  const group=new T.Group(), rand=randomSource(992);
  const dome=sky(night,rain,fog);
  group.add(dome);
  const patch=(w,h,x,y,z,material)=>{
    const plane=new T.Mesh(new T.PlaneGeometry(w,h),material);
    plane.rotation.x=-Math.PI/2;
    plane.position.set(x,y,z);
    plane.receiveShadow=true;
    group.add(plane);
    return plane;
  };
  patch(1300,1300,0,-.045,0,new T.MeshLambertMaterial({map:paint(512,terrain,86)}));
  patch(width+5,depth+4,0,-.008,0,new T.MeshLambertMaterial({color:0x918d81,map:paint(256,(c,r)=>{
    c.fillStyle='#ccc9bf';c.fillRect(0,0,256,256);
    for(let i=0;i<13500;i++){
      c.fillStyle=r()<.5?'#332f251f':'#ffffff21';c.fillRect(r()*256,r()*256,2,2);
    }
    c.strokeStyle='#746e63';c.strokeRect(0,0,256,256);
  })}));
  const contact=patch(width+6,depth+6,0,.002,0,new T.ShaderMaterial({
    transparent:true,depthWrite:false, uniforms:{size:{value:new T.Vector2(width,depth)}},
    vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;uniform vec2 size;void main(){
      float dist=length(max(abs(p)-size*.5+vec2(.1,.8),vec2(0.)));
      gl_FragColor=vec4(.025,.025,.04,.68*exp(-1.28*dist));}`
  }));
  contact.receiveShadow=false;
  const windows=skyline(night);
  const wall=new T.MeshLambertMaterial({map:windows,emissiveMap:windows,emissive:night?0x999999:0});
  // Keep the surrounding blocks at a consistent storey scale.
  wall.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      float span=abs(normal.x)>.5?length(instanceMatrix[2].xyz):length(instanceMatrix[0].xyz);
      vMapUv*=floor(vec2(span,length(instanceMatrix[1].xyz))/3.)/16.;
      vMapUv.x+=floor(instanceMatrix[3].x)/16.;
      #ifdef USE_EMISSIVEMAP
        vEmissiveMapUv=vMapUv;
      #endif
    `);
  };
  const roof=new T.MeshLambertMaterial({color:0x5e5954});
  const blocks=new T.InstancedMesh(new T.BoxGeometry(),[wall,wall,roof,roof,wall,wall],70);
  const obj=new T.Object3D();
  for(let i=0;i<70;i++){
    const angle=i*2.4,radius=135+rand()*200+width*.76;
    const h=18+rand()*41;
    obj.position.set(Math.sin(angle)*radius,h/2,Math.cos(angle)*radius);
    obj.scale.set(30+rand()*38,h,14+rand()*12);
    obj.rotation.y=i%2*Math.PI/2;obj.updateMatrix();
    blocks.setMatrixAt(i,obj.matrix);
    blocks.setColorAt(i,new T.Color().setHSL(rand()*.14,.12,.58+rand()*.36));
  }
  group.add(blocks);
  const trees=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshLambertMaterial({
    map:paint(512,tree),alphaTest:.42,side:T.DoubleSide,emissive:night?0x030403:0x111305
  }),260);
  for(let i=0;i<130;i++){
    let x=(rand()-.5)*(width+170);
    const z=i<8?(i%2?1:-1)*3:i<65?-depth/2-7-rand()*45:depth/2+17+rand()*64;
    if(i>=65 && Math.abs(x-z*.53)<width*.58+8) x+=Math.sign(x-z*.53)*(width*.63+14);
    const h=5+rand()*8;
    obj.position.set(i<8?(i<4?-1:1)*(width/2+5+i*2):x,h/2-.05,z);
    obj.scale.set(h*(.95+rand()*.4),h,1);
    const a=rand()*Math.PI;
    for(let j=0;j<2;j++){
      obj.rotation.y=a+j*Math.PI/2;obj.updateMatrix();
      trees.setMatrixAt(2*i+j,obj.matrix);
      trees.setColorAt(2*i+j,new T.Color().setHSL(.11+rand()*.14,.32,.54+rand()*.34));
    }
  }
  trees.castShadow=quality>1;
  trees.receiveShadow=true;
  group.add(trees);
  let drops;
  if(rain){
    const points=[];
    for(let i=0;i<quality*650;i++){
      const x=rand()*58-29,y=rand()*45,z=rand()*58-29;
      points.push(x,y,z,x+.065,y-.5,z);
    }
    drops=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3)),
      new T.LineBasicMaterial({color:0xd9eaff,transparent:true,opacity:.23,depthWrite:false}));
    group.add(drops);
  }
  group.userData.tick=(camera,t)=>{
    dome.position.copy(camera.position);
    if(drops) drops.position.set(camera.position.x,camera.position.y-20-(t*15%9),camera.position.z);
  };
  return group;
}

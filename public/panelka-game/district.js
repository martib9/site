import { landmarks } from './landmarks.js';
import { neighbourhood, amenities } from './neighbourhood.js';
import { courtyard, residents } from './courtyard.js';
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

const groundMaps=new Map();
function material(name,repeatX,repeatY,color=0xffffff){
  if(!groundMaps.has(name)){
    const map=new T.TextureLoader().load('./'+(name==='snowPlay'?'snow':name)+'.webp');
    map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    map.userData.shared=true;
    groundMaps.set(name,map);
  }
  const map=groundMaps.get(name);
  map.repeat.set(repeatX,repeatY);
  return new T.MeshLambertMaterial({color,map});
}

const foliage=new T.TextureLoader().load('./foliage.webp');
foliage.colorSpace=T.SRGBColorSpace;
foliage.anisotropy=4;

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

export function district(s,width,depth,fog) {
  const {night,rain,quality,season}=s;
  const winter=season===2;
  const group=new T.Group(), rand=randomSource(992);
  const autumn=season===1;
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
  patch(1550,1550,0,-.045,0,material(winter?'snow':'lawn',180,180,
    winter?0xf0f6ff:autumn?0xf5bd84:0xd9e1c4));
  patch(width+5,depth+4,0,-.008,0,material('paving',(width+5)/4,(depth+4)/4));
  patch(21.9,9.95,6,-.004,depth/2+20,material(winter?'snowPlay':'sand',4,2));
  const contact=patch(width+6,depth+6,0,.002,0,new T.ShaderMaterial({
    transparent:true,depthWrite:false, uniforms:{size:{value:new T.Vector2(width,depth)}},
    vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;uniform vec2 size;void main(){
      float dist=length(max(abs(p)-size*.5+vec2(.1,.8),vec2(0.)));
      gl_FragColor=vec4(.025,.025,.04,.68*exp(-1.28*dist));}`
  }));
  contact.receiveShadow=false;
  neighbourhood(group,width,depth,s,randomSource(794));
  const animateDistrict=landmarks(group,s,width,depth);
  amenities(group,s,width,depth);
  const people=residents(group,s,depth);
  Object.assign(group.userData.stats,{wind:season===0,snow:winter && rain});
  const animate=courtyard(group,width,depth,quality,autumn,randomSource(73));
  const obj=new T.Object3D();
  const leafPiles=autumn && new T.InstancedMesh(new T.PlaneGeometry(1,1),
    new T.MeshLambertMaterial({alphaTest:.4,map:paint(256,(c,r)=>{
      for(let i=0;i<2400;i++){
        c.fillStyle='hsl('+(19+33*r())+',64%,'+(24+r()*28)+'%)';
        c.beginPath();c.ellipse(128+(r()+r()-1)*124,128+(r()+r()-1)*124,4,2,r()*3,0,Math.PI*2);c.fill();
      }
    })}),130);
  if(leafPiles)group.add(leafPiles);
  // Curved camera-facing tree cards with a trunk-anchored summer sway.
  const wind={value:0};
  const canopy=new T.MeshLambertMaterial({map:foliage,alphaTest:.43,
    side:T.DoubleSide,emissive:night?0x020304:0x0b0c09});
  // New scenes created before decoding share the same source.
  foliage.userData.shared=true;
  const geometry=new T.PlaneGeometry(1,1,3,5);
  const farTrees=[];
  // Shelter belts separate residential rows from service lanes.
  const belt=randomSource(183);
  for(let row=-4;row<=4;row++){
    if(!row)continue;
    const z=Math.sign(row)*(61+(Math.abs(row)-1)*53);
    for(let i=0;i<78;i++){
      const x=belt()*510-255;
      if(row<0 && s.district && z>-165 && Math.abs(x)<136)continue;
      if(row===1 && x<-31 && x>-84)continue;
      farTrees.push([x,z+(i%2?1:-1)*(3.9+belt()*2.9)]);
    }
  }
  if(!s.district)for(let i=0;i<74;i++)farTrees.push([belt()*236-118,-32-belt()*20]);
  const treeCount=170+farTrees.length;
  const cells=new T.InstancedBufferAttribute(new Float32Array(treeCount*2),2);
  geometry.setAttribute('cell',cells);
  canopy.onBeforeCompile=shader=>{
    shader.uniforms.wind=wind;
    shader.vertexShader='attribute vec2 cell; uniform float wind;\n'+shader.vertexShader
      .replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vMapUv=cell+(uv*0.486+0.007);
      `).replace('#include <project_vertex>',`
        vec3 centre=instanceMatrix[3].xyz;
        vec3 right=vec3(viewMatrix[0].x,0.,viewMatrix[2].x);
        float h=instanceMatrix[1].y;
        vec3 point=centre+right*position.x*instanceMatrix[0].x+vec3(0.,position.y*h,0.);
        float gust=sin(wind*1.6+centre.x*.2+centre.z*.36)+.32*sin(wind*3.6+uv.y*5.);
        point.x+=gust*pow(uv.y,2.)*h*${season===0?'0.043':'0.'};
        point.z+=sin(uv.x*3.14159)*uv.y*.105*h;
        vec4 mvPosition=viewMatrix*vec4(point,1.);
        gl_Position=projectionMatrix*mvPosition;
      `);
  };
  const trees=new T.InstancedMesh(geometry,canopy,treeCount);
  const shade=new T.InstancedMesh(new T.CircleGeometry(1,12).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0x191d19,transparent:true,opacity:.22,depthWrite:false}),treeCount);
  for(let i=0;i<treeCount;i++){
    let x=(rand()-.5)*(width+205);
    let z=i<80?-depth/2-(i%2?7:16)-rand()*3:depth/2+29+rand()*27;
    if(i<10){ x=(i%2?-1:1)*(width/2+4+rand()*6);z=-6+rand()*11; }
    if(i>=80 && Math.abs(x-z*.53)<width*.58+8)x+=Math.sign(x-z*.53)*(width*.65+14);
    if(i>=80 && Math.abs(x)<20)x+=x<0?-24:24;
    if(i>=80 && x< -32 && x> -82 && z<58)z=59;
    if(i<80 && Math.abs(x)>width/2+33)z=-depth/2-6;
    if(s.district===2 && z< -25)z=-24;
    if(i>=80 && z>31 && Math.abs(x)<width/2+6)z=31;
    if(i>=170)[x,z]=farTrees[i-170];
    const h=(6+rand()*8)*(s.district===1?.83:1);
    obj.position.set(x,h/2-.15,z);
    obj.scale.set(h*(.75+rand()*.32),h,1);
    obj.updateMatrix();
    trees.setMatrixAt(i,obj.matrix);
    cells.setXY(i,winter?(i%3?.5:0):autumn?.5:0,winter?0:.5);
    trees.setColorAt(i,new T.Color().setHSL(.12+rand()*.09,.16,.66+rand()*.28));
    shade.setMatrixAt(i,new T.Matrix4().makeScale(h*.31,1,h*.22).setPosition(x+.3,-.03,z));
    if(leafPiles && i<130)leafPiles.setMatrixAt(i,new T.Matrix4().makeRotationX(-Math.PI/2)
      .scale(new T.Vector3(5,5,1)).setPosition(x,-.012,z));
  }
  trees.receiveShadow=true;
  group.add(trees,shade);
  let drops;
  if(rain){
    const points=[];
    for(let i=0;i<quality*(winter?2000:650);i++){
      const x=rand()*58-29,y=rand()*45,z=rand()*58-29;
      points.push(x,y,z);
      if(!winter)points.push(x+.065,y-.5,z);
    }
    const particles=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3));
    drops=winter?new T.Points(particles,new T.PointsMaterial({color:0xffffff,size:.083,
      transparent:true,opacity:.86,depthWrite:false,fog:false})):
      new T.LineSegments(particles,new T.LineBasicMaterial({color:0xd9eaff,transparent:true,opacity:.23,depthWrite:false}));
    drops.material.onBeforeCompile=shader=>{
      shader.uniforms.weatherTime=wind;
      shader.vertexShader='uniform float weatherTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        transformed.y=mod(position.y-weatherTime*${winter?'1.46':'16.'},45.);
        transformed.x+=sin(position.z+weatherTime*.82)*${winter?'1.4':'0.'};
      `);
    };
    group.add(drops);
  }
  group.userData.tick=(camera,t,height)=>{
    wind.value=t;
    people(t);
    animateDistrict?.(camera,t);
    animate(camera,t,height);
    dome.position.copy(camera.position);
    if(drops)drops.position.set(camera.position.x,camera.position.y-20,camera.position.z);
  };
  return group;
}

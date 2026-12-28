import { foundations } from './lighting.js';
import { terrain } from './surfaces.js';
import { plantTrees } from './trees.js';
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
    map.name=name;
    map.userData.shared=true;
    groundMaps.set(name,map);
  }
  const map=groundMaps.get(name);
  map.repeat.set(repeatX,repeatY);
  return new T.MeshLambertMaterial({color,map});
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
    uniforms:{tex:{value:noise}, haze:{value:fog}, zenith:{value:new T.Color(night?0x040a18:rain?0x506075:0x32699a)},
      light:{value:new T.Color(night?0x293c58:rain?0xc2cbd3:0xfff4e3)}},
    vertexShader:`varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 ray;
    uniform sampler2D tex; uniform vec3 haze,zenith,light;
    void main(){
      vec3 d=normalize(ray);
      vec2 uv=.014*d.xz/(max(d.y,0.)+.085);
      float n=.5*texture2D(tex,uv).r+.25*texture2D(tex,uv*2.15).r+
        .15*texture2D(tex,uv*4.4).r+.1*texture2D(tex,uv*9.2).r;
      float sun=max(0.,dot(d,normalize(vec3(-.72,.63,.6))));
      vec3 clouds=mix(zenith,light,smoothstep(.45,.67,n)*(.68+.32*n));
      clouds+=light*.12*smoothstep(.58,.65,n);
      vec3 col=mix(haze,clouds,smoothstep(-.04,.45,d.y))+light*(.42*pow(sun,12.)+1.5*pow(sun,130.));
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
    const plane=new T.Mesh(new T.PlaneGeometry(w,h),material.map?terrain(material,material.map.name,s,depth):material);
    plane.rotation.x=-Math.PI/2;
    plane.position.set(x,y,z);
    plane.receiveShadow=true;
    group.add(plane);
    return plane;
  };
  patch(1550,1550,0,-.045,0,material(winter?'snow':'lawn',180,180,
    winter?0xf0f6ff:autumn?0xe8c491:0xd7e9c2));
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
  foundations(group,s,width,depth,s.floors*s.height/100);
  const people=residents(group,s,width,depth);
  Object.assign(group.userData.stats,{detailed:group.userData.detailed,wind:season===0,snow:winter && rain});
  const animate=courtyard(group,width,depth,quality,autumn,randomSource(73));
  const wind={value:0};
  plantTrees(group,s,width,depth,wind);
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
    group.userData.updateShade?.(height);
    people(t);
    animateDistrict?.(camera,t);
    animate(camera,t,height);
    dome.position.copy(camera.position);
    if(drops)drops.position.set(camera.position.x,camera.position.y-20,camera.position.z);
  };
  return group;
}

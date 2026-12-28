import { places } from './places.js';
import { sky, cover, weather } from './climate.js';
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
export function district(s,width,depth) {
  const {rain,quality,season}=s;
  const winter=season===2;
  const group=new T.Group(), rand=randomSource(992);
  const autumn=season===1;
  const dome=sky();
  group.add(dome);
  const patch=(w,h,x,y,z,material)=>{
    const plane=new T.Mesh(new T.PlaneGeometry(w,h),material.map?cover(terrain(material,material.map.name,s,depth),material.map.name,s):material);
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
  const animatePlaces=places(group,s,width,depth);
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
  group.userData.tick=(camera,t,height,minutes,entry,storeyHeight)=>{
    wind.value=t;
    group.userData.updateShade?.(height);
    animatePlaces(t,weather.nightFactor.value,weather.wetness.value,minutes);
    people(t,minutes,entry,storeyHeight);
    animateDistrict?.(camera,t);
    animate(camera,t,height);
    dome.position.copy(camera.position);
    if(drops){
      drops.material.opacity=(winter?.86:.23)*weather.cloudCover.value;
      drops.position.set(camera.position.x,camera.position.y-20,camera.position.z);
    }
  };
  return group;
}

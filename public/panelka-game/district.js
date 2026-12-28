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
  // Match the tile size of the builder lot on the station approach and quay.
  if(s.district===1||s.district===2){
    const embankment=s.district===2;
    const w=embankment?278:21,d=embankment?4.7:8.83;
    const paving=patch(w,d,embankment?0:-21.22,.012,embankment?-25.28:depth/2+26.89,
      material('paving',(width+5)/4,(depth+4)/4,winter?0xcad3dc:embankment?0xa9aea9:0xc2b7a5));
    const uv=paving.geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/(width+5),uv.getY(i)*d/(depth+4));
    if(embankment)quay(group,s);
  }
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
    const dot=document.createElement('canvas');
    dot.width=dot.height=32;
    const ctx=dot.getContext('2d'),flake=ctx.createRadialGradient(16,16,1,16,16,16);
    flake.addColorStop(0,'#ffffff');flake.addColorStop(.38,'#ffffffcb');flake.addColorStop(1,'#ffffff00');
    ctx.fillStyle=flake;ctx.fillRect(0,0,32,32);
    drops=winter?new T.Points(particles,new T.PointsMaterial({map:new T.CanvasTexture(dot),color:0xffffff,size:.098,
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

// Ribbed coping and recessed marker lights sit behind the parapet so
// the full four-metre walking strip stays clear.
function quay(group,s){
  const blocks=[],lamps=[],lights=group.userData.lights??=[];
  function box(x,y,z,w,h,d,c,lit=false){
    (lit?lamps:blocks).push([new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z),c]);
  }
  for(let i=-69;i<=69;i++){
    const x=i*2;
    box(x,.436,-27.9,1.99,.073,.68,0x948e80);
    box(x,.026,-27.26,1.992,.031,.28,0x787263);
    box(x,.022,-23.03,1.99,.027,.154,0x554f48);
    for(const z of [-27.37,-27.3,-27.23,-27.16])box(x,.047,z,1.938,.014,.028,0x454239);
    if(i%3===0){
      box(x,.717,-27.84,.22,.52,.176,0x33383a);
      box(x,.77,-27.745,.106,.25,.034,s.night?0xffdda1:0x9b947f,true);
      box(x,1.126,-27.858,.28,.089,.25,0x1e2529);
      if(i%6===0)lights.push({x,y:.91,z:-27.3,color:0xffcd86,power:4.7,radius:5.74});
    }
  }
  for(const items of [blocks,lamps]){
    const mesh=new T.InstancedMesh(new T.BoxGeometry(),items===blocks?
      new T.MeshStandardMaterial({roughness:.65,metalness:.18}):new T.MeshBasicMaterial(),items.length);
    items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c));});
    mesh.receiveShadow=true;group.add(mesh);
  }
}

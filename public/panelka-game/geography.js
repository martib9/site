import * as T from './three.js';
import sleeper from './map0.js';
import centre from './map1.js';
import city from './map2.js';
import outer from './map3.js';
import { weather } from './climate.js';
import { details } from './surfaces.js';

// © OpenStreetMap contributors, ODbL 1.0. Projected metre coordinates for
// these four adapted neighbourhoods are documented in map-data.html.
export const districts=[sleeper,centre,city,outer];
const extent=610;

let last;
function groundMap(area,quality){
  const size=quality===1?2048:3072;
  if(last?.area===area && last.size===size)return last;
  const data=districts[area],canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const c=canvas.getContext('2d'), scale=size/(2*extent);
  c.translate(size/2,size/2);
  c.scale(scale,scale);
  c.lineJoin=c.lineCap='round';
  function line(a,start,width,color){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(a[start],a[start+1]);
    for(let i=start+2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);
    c.stroke();
  }
  for(const a of data.rivers){
    if(area===2 && Math.abs(a[0])<210 && Math.abs(a.at(-2))<210)continue;
    line(a,0,area===3?39:28,'#35566b');
  }
  if(area===2){
    line([-220,-110,-177,-69,-149,-39,-130,-35,130,-35,162,-56,202,-90],0,15,'#34586a');
  }
  // Draw all shoulders before the entire carriageway layer so adjacent
  // ways share a junction instead of cutting through each other.
  for(const a of data.ground)line(a,1,a[0]+2.1,'#968f84');
  for(const a of data.ground)line(a,1,a[0],a[0]<=2?'#ada395':a[0]>5?'#464a4d':'#5d5c59');
  c.setLineDash([2.6,3.8]);
  for(const a of data.ground)if(a[0]>5)line(a,1,.34,'#d4d0bd');
  c.setLineDash([]);
  for(const [x,z] of data.turns){
    c.beginPath();c.arc(x,z,2.7,0,Math.PI*2);c.fillStyle='#5d5c59';c.fill();
  }
  // A small occupancy raster is sufficient to keep trees off the roads.
  const mask=document.createElement('canvas');mask.width=mask.height=610;
  const ctx=mask.getContext('2d');ctx.drawImage(canvas,0,0,610,610);
  const bytes=ctx.getImageData(0,0,610,610).data;
  const onRoad=(x,z)=>bytes[4*(Math.floor((z+610)/2)*610+Math.floor((x+610)/2))+3]>12;
  last={canvas,size,area,onRoad};
  return last;
}

export function mapDistrict(group,s,map,emissiveMap,width){
  const area=s.district,data=districts[area],{canvas,onRoad}=groundMap(area,s.quality);
  const paths=new T.CanvasTexture(canvas);
  paths.anisotropy=4;
  paths.colorSpace=T.SRGBColorSpace;
  const pavement=new T.MeshLambertMaterial({map:paths,alphaTest:.32});
  pavement.onBeforeCompile=shader=>{
    details(shader);
    Object.assign(shader.uniforms,weather);
    shader.fragmentShader='uniform float wetness,snowDepth;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float grit=surface(vec2(0.),vMapUv*302.).g;
      diffuseColor.rgb*=clamp(.24+1.93*grit,.51,1.43)*(1.-wetness*.32);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.67,.75),snowDepth*smoothstep(.22,.75,grit)*.61);
    `);
  };
  const plane=new T.Mesh(new T.PlaneGeometry(1220,1220),pavement);
  plane.rotation.x=-Math.PI/2;plane.position.y=-.018;plane.receiveShadow=true;
  group.add(plane);
  group.userData.onRoad=onRoad;
  const models=[],indices=new Set();
  const blocked=(x,z,w,d)=>Math.abs(z)<d/2+13 && Math.abs(x)<width/2+73+w/2;
  // Rectangular apartment plots receive the same parametric models as
  // the centre house. All other unreserved footprints keep their outline.
  const limit=[0,9,15,22][s.quality];
  for(const [id,x,z,w,d,a] of [...data.models].sort((a,b)=>Math.hypot(a[1],a[2])-Math.hypot(b[1],b[2]))){
    if(models.length>=limit || blocked(x,z,w,d))continue;
    indices.add(id);
    models.push({x,z,w,d,a,h:3*T.MathUtils.clamp(data.buildings[id][0],4,area===2?24:17)});
  }
  const pos=[],uv=[],rgb=[],roof=[],roofIdx=[],tint=new T.Color();
  let total=0;
  for(const [id,[levels,...ring]] of data.buildings.entries()){
    if(levels<=0 || indices.has(id))continue;
    const points=[];
    for(let i=0;i<ring.length;i+=2){
      const p=new T.Vector2(ring[i],ring[i+1]);
      if(!points.length||!points.at(-1).equals(p))points.push(p);
    }
    if(points.length<3)continue;
    const box=new T.Box2().setFromPoints(points),size=box.getSize(new T.Vector2());
    const {x,y:z}=box.getCenter(new T.Vector2());
    if(blocked(x,z,size.x,size.y))continue;
    const h=T.MathUtils.clamp(levels,1,area===2?34:21)*3;
    if(Math.hypot(x,z)<350)group.userData.obstacles.push({x,z,w:size.x,d:size.y,h});
    if(!T.ShapeUtils.isClockWise(points))points.reverse();
    const base=roof.length/3;
    for(const face of T.ShapeUtils.triangulateShape(points,[]))roofIdx.push(...face.map(j=>base+j));
    tint.set([0xc3b5a2,0xe3e1da,0xe0c2ae,0xbacacc,0xdfd2ab,0xcac9be][id%6]);
    for(let j=0;j<points.length;j++){
      const a=points[j],b=points[(j+1)%points.length];
      roof.push(a.x,h,a.y);
      const u=id%13/16,end=u+Math.max(1,Math.round(a.distanceTo(b)/3))/16,v=h/48;
      pos.push(a.x,0,a.y,b.x,0,b.y,b.x,h,b.y,a.x,0,a.y,b.x,h,b.y,a.x,h,a.y);
      uv.push(u,0,end,0,end,v,u,0,end,v,u,v);
      for(let k=0;k<6;k++)rgb.push(tint.r,tint.g,tint.b);
    }
    total++;
  }
  const facade=new T.BufferGeometry(),cap=new T.BufferGeometry();
  facade.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  facade.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  facade.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  facade.computeVertexNormals();
  cap.setAttribute('position',new T.Float32BufferAttribute(roof,3));
  cap.setIndex(roofIdx);cap.computeVertexNormals();
  const material=new T.MeshLambertMaterial({vertexColors:true,map,emissiveMap,
    emissive:s.night?0xeac498:0x735448,side:T.DoubleSide});
  group.add(new T.Mesh(facade,material),new T.Mesh(cap,new T.MeshLambertMaterial({
    color:s.season===2?0xd4e3ef:0x686966,side:T.DoubleSide})));
  group.userData.mapStats={footprints:total+indices.size,streets:data.streets.length};
  return {models,total};
}

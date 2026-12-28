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

// Fixed 24 m buckets avoid scanning hundreds of polygons on each touch step.
// Keep the original footprint (or the rotated replacement), not its AABB.
function navigation(data,area){
  const cells=new Map(),footways=new Map();
  const key=(x,z)=>x+z*100;
  const cell=x=>Math.floor(x/24);
  function register(ring){
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(let i=0;i<ring.length;i+=2){
      left=Math.min(left,ring[i]);right=Math.max(right,ring[i]);
      top=Math.min(top,ring[i+1]);bottom=Math.max(bottom,ring[i+1]);
    }
    for(let i=cell(left-2);i<=cell(right+2);i++)for(let j=cell(top-2);j<=cell(bottom+2);j++){
      const id=key(i,j);
      if(!cells.has(id))cells.set(id,[]);
      cells.get(id).push(ring);
    }
  }
  function squared(x,z,a,b,c,d){
    const u=c-a,v=d-b,t=T.MathUtils.clamp(((x-a)*u+(z-b)*v)/(u*u+v*v||1),0,1);
    return (x-a-t*u)**2+(z-b-t*v)**2;
  }
  function contains(ring,x,z,r){
    let inside=false;
    for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
      const a=ring[j],b=ring[j+1],c=ring[i],d=ring[i+1];
      if(squared(x,z,a,b,c,d)<=r*r)return true;
      if((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
    }
    return inside;
  }
  function nearLine(lines,x,z,padding){
    for(const a of lines){
      const r=a[0]/2+padding;
      for(let i=1;i+3<a.length;i+=2){
        if(squared(x,z,a[i],a[i+1],a[i+2],a[i+3])<r*r)return true;
      }
    }
    return false;
  }
  function blocked(x,z,r=.36){
    const bucket=cells.get(key(cell(x),cell(z)));
    if(bucket)for(const ring of bucket)if(contains(ring,x,z,r))return true;
    if(area===2){
      const span=Math.abs(x),dz=Math.abs(z+53);
      if(span>=270-r && span<=349.4+r && dz<6.55+r)return true;
      if(span<270+r && Math.hypot(x-15*Math.round(x/15),dz-3.59)<.79+r)return true;
    }
    if(!nearLine(data.water,x,z,r+.27))return false;
    return !nearLine(data.bridges,x,z,1.12-r);
  }
  // Register only rendered kerbs, so a dropped corner stays level.
  function footway(x,z,u,v,length,w){
    const path={x,z,u,v,length,w},margin=w+1.43;
    const b=x+u*length,d=z+v*length;
    for(let i=cell(Math.min(x,b)-margin);i<=cell(Math.max(x,b)+margin);i++)
      for(let j=cell(Math.min(z,d)-margin);j<=cell(Math.max(z,d)+margin);j++){
        const id=key(i,j);
        if(!footways.has(id))footways.set(id,[]);
        footways.get(id).push(path);
      }
  }
  function height(x,z){
    if(nearLine(data.bridges,x,z,1.18))return .135;
    const paths=footways.get(key(cell(x),cell(z)));
    if(paths)for(const p of paths){
      const dx=x-p.x,dz=z-p.z,t=dx*p.u+dz*p.v;
      if(t<0||t>p.length)continue;
      const offset=Math.abs(dx*p.v-dz*p.u)-p.w;
      if(offset>=0&&offset<=1.43)return .085;
    }
    return 0;
  }
  return {register,blocked,height,footway};
}

// One tessellated mesh for curb stones, paint and bridge parapets. Small
// markings stay sharp even on the economy tier's coarser district texture.
function waterfront(group,data){
  const triangles=[];
  for(const ring of data.basins||[]){
    const outline=[];
    for(let i=0;i<ring.length;i+=2)outline.push(new T.Vector2(ring[i],ring[i+1]));
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(outline,[])){
      // Earcut's positive XY area faces down after projection onto XZ.
      for(const id of [a,c,b])triangles.push(outline[id].x,outline[id].y);
    }
  }
  group.userData.waterTriangles=new Float32Array(triangles);
  group.userData.water=data.water;
}

function streetscape(group,s,roads,nodes,bridges,nav){
  const pos=[],rgb=[],idx=[],uv=[],tint=new T.Color();
  function quad(a,b,c,d,color,u=1,v=1){
    const base=pos.length/3;
    pos.push(...a,...b,...c,...d);idx.push(base,base+1,base+2,base,base+2,base+3);
    tint.set(color);
    for(let j=0;j<4;j++)rgb.push(tint.r,tint.g,tint.b);
    uv.push(0,0,u,0,u,v,0,v);
  }
  const junctions=new Set(nodes.map(([x,z])=>x*2000+z));
  const winter=s.season===2;
  for(const list of [roads,bridges])for(const line of list){
    const bridge=list===bridges,w=line[0],margin=w*.5;
    for(let k=1;k+3<line.length;k+=2){
      const x=line[k],z=line[k+1],b=line[k+2],d=line[k+3];
      const avenue=!bridge&&Math.max(Math.abs(x),Math.abs(b))<=270&&z===d&&z>=14&&z<=20;
      const len=Math.hypot(b-x,d-z);
      if(len<.1)continue;
      const u=(b-x)/len,v=(d-z)/len;
      const point=(t,y,r)=>[x+t*u-v*r,y,z+t*v+u*r];
      const strip=(start,end,y,left,right,color)=>{
        quad(point(start,y,left),point(end,y,left),point(end,y,right),point(start,y,right),color,end-start,Math.abs(right-left));
      };
      if(bridge){
        strip(0,len,.135,-margin-1.42,margin+1.42,0x555859);
        strip(0,len,.144,-.063,.063,0xe5dfc9);
        for(const sign of [-1,1]){
          const r=sign*(margin+1.26);
          strip(0,len,.153,sign*margin,r,0xaba8a0);
          for(const [lo,hi] of [[-.08,.37],[.79,.843],[1.04,1.12]])
            quad(point(0,lo,r),point(len,lo,r),point(len,hi,r),point(0,hi,r),lo<0?0x999389:0x435052);
          for(let t=0;t<len;t+=2.35)
            quad(point(t,.35,r),point(t+.096,.35,r),point(t+.096,1.12,r),point(t,1.12,r),0x445464);
        }
        continue;
      }
      const start=junctions.has(x*2000+z)?5.4:0;
      const end=len-(junctions.has(b*2000+d)?5.4:0);
      if(end-start<2.8||w<3.6)continue;
      nav.footway(x+start*u,z+start*v,u,v,end-start,margin);
      // Preserve step-free corners at all intersections.
      for(const sign of [-1,1]){
        const edge=sign*margin;
        strip(start,end,.085,edge,edge+sign*1.43,winter?0xc2c9cf:0x9a958b);
        strip(start,end,.09,edge,edge+sign*.17,winter?0xd4e0ea:0xbcbab1);
        quad(point(start,-.02,edge),point(end,-.02,edge),point(end,.09,edge),point(start,.09,edge),0x88847b);
        if(!avenue&&w>=6)strip(start,end,-.006,edge-sign*.27,edge-sign*.40,0xcac9b8);
      }
      if(!avenue&&w>=5.6){
        const marked=start>0&&end-start>22;
        for(let t=start+(marked?4:.3);t<end-.5;t+=6)
          strip(t,Math.min(end,t+2.55),-.004,-.072,.072,0xe1decb);
        if(marked)for(let y=-margin+.32;y<margin-.3;y+=.71)
          strip(start,start+2.85,.004,y,y+.36,0xe8e5ce);
      }
    }
  }
  // Concrete revetments with steel top rails. Use the actual shoreline
  // so parapets stop at both ends of each pedestrian bridge.
  for(const line of s.district===3?[]:districts[s.district].shores||[]){
    for(let i=0;i+3<line.length;i+=2){
      const x=line[i],z=line[i+1],b=line[i+2],d=line[i+3];
      const len=Math.hypot(b-x,d-z);
      if(len<.04)continue;
      const u=(b-x)/len,v=(d-z)/len;
      const point=(t,y,r)=>[x+t*u-v*r,y,z+t*v+u*r];
      const slab=(lo,hi,r,color)=>{
        for(const side of [-r,r])
          quad(point(0,lo,side),point(len,lo,side),point(len,hi,side),point(0,hi,side),color,len,hi-lo);
        quad(point(0,hi,r),point(len,hi,r),point(len,hi,-r),point(0,hi,-r),winter?0xcad3dc:color,len,2*r);
      };
      slab(-.12,.34,.23,0x938e86);
      slab(.63,.691,.04,0x343b3c);
      slab(.99,1.08,.06,0x303636);
      for(let t=0;t<len;t+=2.35)
        quad(point(t,.32,0),point(t+.085,.32,0),point(t+.085,1.035,0),point(t,1.035,0),0x343a3b);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(idx);geometry.computeVertexNormals();
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  material.onBeforeCompile=shader=>{
    details(shader);
    Object.assign(shader.uniforms,weather);
    shader.vertexShader='varying vec2 tile;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n tile=uv;');
    shader.fragmentShader='uniform float wetness;varying vec2 tile;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float seams=smoothstep(.002,.021+fwidth(tile.x),abs(fract(tile.x*.65)-.5));
      float grain=surface(vec2(0.),tile*.35).g;
      diffuseColor.rgb*=clamp(.36+grain*1.57,.62,1.33)*(.73+.27*seams)*(1.-wetness*.27);`);
  };
  const curbs=new T.Mesh(geometry,material);
  curbs.receiveShadow=true;group.add(curbs);
}

let last;
function groundMap(area,quality,depth){
  const size=quality===1?2048:3072;
  if(last?.area===area && last.size===size && last.depth===depth)return last;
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
  // Keep the entire junction apron on the active street for all fourteen
  // floor plans, then ease the approaches back to the mapped centreline.
  const shift=(x,z)=>z+(depth/2-7)*(1-T.MathUtils.smoothstep(Math.abs(z-15),0,13))*
    (1-T.MathUtils.smoothstep(Math.abs(x),270,290));
  const nodes=data.nodes.map(([x,z])=>[x,shift(x,z)]);
  const roads=[];
  for(const row of data.ground){
    const a=row.slice();
    for(let i=1;i<a.length;i+=2)a[i+1]=shift(a[i],a[i+1]);
    // The central 420 m already have full-resolution paving and kerbs.
    if(a.length===5&&Math.abs(a[1])===218&&a[1]===-a[3]&&row[2]===15)continue;
    roads.push(a);
  }
  for(const a of data.water){
    line(a,1,a[0]+2.5,'#938879');
    line(a,1,a[0],'#34586a');
  }
  // Draw all sidewalks before laying asphalt across shared intersections.
  for(const a of roads)line(a,1,a[0]+3,'#9b968b');
  for(const a of roads)line(a,1,a[0],a[0]<3?'#ac9e88':a[0]>5?'#464a4d':'#5d5c59');
  for(const [x,z] of data.turns){
    c.beginPath();c.arc(x,shift(x,z),5.2,0,Math.PI*2);c.fillStyle='#a6a196';c.fill();
    c.beginPath();c.arc(x,shift(x,z),4.04,0,Math.PI*2);c.fillStyle='#555655';c.fill();
  }
  // A small occupancy raster is sufficient to keep trees off the roads.
  const mask=document.createElement('canvas');mask.width=mask.height=610;
  const ctx=mask.getContext('2d');ctx.drawImage(canvas,0,0,610,610);
  const bytes=ctx.getImageData(0,0,610,610).data;
  const onRoad=(x,z)=>Math.abs(x)<271 && Math.abs(z-depth/2-8)<6.4 || bytes[4*(Math.floor((z+610)/2)*610+Math.floor((x+610)/2))+3]>12;
  last={canvas,size,area,onRoad,depth,roads,nodes};
  return last;
}

// The same facade atlas is shared with the housing rows. Keep joints at
// physical scale, fade fine seams at distance, and remove luminous plinths.
function finishWalls(material,area){
  material.onBeforeCompile=shader=>{
    details(shader);
    Object.assign(shader.uniforms,weather);
    shader.vertexShader='varying vec3 site;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      site=position;
    `);
    shader.fragmentShader='varying vec3 site; uniform float nightFactor,wetness;uniform vec3 horizon;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 bay=fract(vMapUv*16.);
        float level=fract(site.y/3.);
        vec2 grid=abs(bay-.5);
        float edge=min(.5-grid.x,.5-grid.y);
        float grain=surface(vec2(0.,1.),vec2(site.x+site.z,site.y)*.21).g;
        float shade=surface(vec2(1.,0.),site.xz*.099).g;
        float glass=step(.02,diffuseColor.b-diffuseColor.r);
        float joint=1.-smoothstep(.0,.009+min(.04,fwidth(level)*.28),edge);
        float damp=1.-smoothstep(.1,.38+shade*.9,site.y);
        float plinth=1.-smoothstep(.39,.45,site.y);
        diffuseColor.rgb*=clamp(.19+grain*1.29,.50,1.34)*(1.-.33*joint);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.132,.126,.115)*(.51+grain),plinth);
        diffuseColor.rgb*=(1.-damp*(.32+.25*wetness))*(.63+.37*smoothstep(0.,2.55,site.y));
      `).replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance*=mix(.12,1.15,nightFactor)*(1.-plinth);
      `).replace('#include <opaque_fragment>',`
        vec3 dir=normalize(cameraPosition-site);
        float rim=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));
        float fresnel=.14+.46*rim*rim;
        outgoingLight+=glass*(1.-plinth)*fresnel*horizon*mix(.32,.08,nightFactor)*
           smoothstep(-.7,.32,-dir.y+.08*shade);
        #include <opaque_fragment>
      `);
  };
  material.customProgramCacheKey=()=> 'district-walls-'+area;
}

function entrances(group,plots,area){
  // One front door on the longest suitable edge, with the local X axis
  // following the wall. The opposing normal therefore remains outside.
  const metal=[0x304842,0x563e32,0x344351,0x484644][area];
  const body=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),plots.length*8);
  const position=new T.Matrix4(),basis=new T.Matrix4(),temp=new T.Matrix4(),color=new T.Color();
  body.count=0;
  function box(x,y,z,w,h,d,c){
    position.makeScale(w,h,d).setPosition(x,y,z);
    body.setColorAt(body.count,color.set(c));
    body.setMatrixAt(body.count++,temp.multiplyMatrices(basis,position));
  }
  for(const [a,b,size] of plots){
    const u=(b.x-a.x)/size,v=(b.y-a.y)/size;
    const bays=Math.max(1,Math.round(size/3));
    const offset=(Math.floor(bays*.5)+.5)*size/bays;
    basis.makeRotationY(-Math.atan2(v,u)).setPosition(a.x+u*offset,0,a.y+v*offset);
    box(0,1.24,.032,2.14,2.48,.065,0x6f6b61);
    box(0,1.23,.077,1.76,2.4,.046,metal);
    box(0,1.71,.105,1.39,.82,.023,0x1d3038);
    box(.11,1.23,.131,.044,2.46,.043,0x91968e);
    box(-.07,1.08,.157,.046,.45,.048,0xc0c6c3);
    box(0,.092,.34,2.35,.17,.72,0x979586);
    box(0,2.59,.66,2.66,.19,1.38,0x534f49);
    box(0,2.7,.65,2.76,.054,1.41,0x99978e);
  }
  body.receiveShadow=true;
  group.add(body);
}

export function mapDistrict(group,s,map,emissiveMap,width,depth=14){
  const area=s.district,data=districts[area],{canvas,onRoad,roads,nodes}=groundMap(area,s.quality,depth);
  const nav=navigation(data,area);
  group.userData.mapBlocked=nav.blocked;
  group.userData.mapHeight=nav.height;
  waterfront(group,data);
  streetscape(group,s,roads,nodes,data.bridges,nav);
  const paths=new T.CanvasTexture(canvas);
  paths.anisotropy=4;
  paths.colorSpace=T.SRGBColorSpace;
  const pavement=new T.MeshLambertMaterial({map:paths,alphaTest:.32});
  pavement.onBeforeCompile=shader=>{
    details(shader);
    Object.assign(shader.uniforms,weather);
    shader.fragmentShader='uniform float wetness,snowDepth,windTime,nightFactor;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 p=(vMapUv-.5)*1220.;
      float river=step(.082,diffuseColor.b-diffuseColor.r);
      float path=step(.21,diffuseColor.r);
      float grit=surface(vec2(0.),p*.25).g;
      float variance=surface(vec2(1.,0.),p*.056).r;
      diffuseColor.rgb*=clamp(.24+1.93*grit,.51,1.43)*(.86+.41*variance)*(1.-wetness*.32);
      vec2 joint=abs(fract(p*vec2(.82,.58))-.5);
      float seam=smoothstep(.0,.017+fwidth(p.x),min(joint.x,joint.y));
      diffuseColor.rgb*=mix(1.,.80+.20*seam,path);
      float ripple=sin(p.x*3.1+sin(p.y*8.+windTime*.7)+windTime*.5);
      vec3 water=vec3(.027,.081,.12)*(.68+variance+.11*ripple);
      water+=vec3(.1,.13,.16)*smoothstep(.59,.87,grit+.18*ripple);
      diffuseColor.rgb=mix(diffuseColor.rgb,water,river);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.67,.75),snowDepth*smoothstep(.22,.75,grit+variance*.13)*.61);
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
    const cos=Math.cos(a),sin=Math.sin(a);
    nav.register([[1,1],[-1,1],[-1,-1],[1,-1]].flatMap(([u,v])=>
      [x+(w*u*cos-d*v*sin)/2,z+(w*u*sin+d*v*cos)/2]));
    models.push({x,z,w,d,a,mapped:true,h:3*T.MathUtils.clamp(data.buildings[id][0],4,area===2?24:17)});
  }
  const pos=[],uv=[],rgb=[],roof=[],roofIdx=[],tint=new T.Color();
  const plots=[];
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
    nav.register(ring);
    if(Math.hypot(x,z)<350)group.userData.obstacles.push({x,z,w:size.x,d:size.y,h,mapped:true});
    if(!T.ShapeUtils.isClockWise(points))points.reverse();
    const base=roof.length/3;
    for(const face of T.ShapeUtils.triangulateShape(points,[]))roofIdx.push(...face.map(j=>base+j));
    tint.set([0xc3b5a2,0xe3e1da,0xe0c2ae,0xbacacc,0xdfd2ab,0xcac9be][id%6]);
    let entry;
    for(let j=0;j<points.length;j++){
      const a=points[j],b=points[(j+1)%points.length];
      const len=a.distanceTo(b);
      if(len>=7&&(!entry||len>entry[2]))entry=[a,b,len];
      roof.push(a.x,h,a.y);
      const u=id%13/16,end=u+Math.max(1,Math.round(a.distanceTo(b)/3))/16,v=h/48;
      pos.push(a.x,0,a.y,b.x,0,b.y,b.x,h,b.y,a.x,0,a.y,b.x,h,b.y,a.x,h,a.y);
      uv.push(u,0,end,0,end,v,u,0,end,v,u,v);
      for(let k=0;k<6;k++)rgb.push(tint.r,tint.g,tint.b);
    }
    if(entry&&Math.max(Math.abs(x),Math.abs(z))<540)plots.push(entry);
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
    emissive:0xeac498,side:T.DoubleSide});
  finishWalls(material,area);
  entrances(group,plots,area);
  group.add(new T.Mesh(facade,material),new T.Mesh(cap,new T.MeshLambertMaterial({
    color:s.season===2?0xd4e3ef:0x686966,side:T.DoubleSide})));
  group.userData.mapStats={footprints:total+indices.size,streets:data.ground.length,bridges:data.bridges.length};
  return {models,total};
}

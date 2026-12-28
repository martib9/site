import * as T from './three.js';

// Compact, local Meshy assets. The uncompressed header is followed by packed
// positions, normals, UVs and indices. A resident also carries its rig clips.
const assets=new Map();
const loader=new T.TextureLoader();
const url=name=>new URL(name,import.meta.url).href;
async function loadAsset(name,actor){
  const res=await fetch(url(name+'.bin'));
  if(!res.ok)throw Error('Missing '+name);
  let bytes=new Uint8Array(await res.arrayBuffer());
  if(bytes[0]===31 && bytes[1]===139){
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    bytes=new Uint8Array(await new Response(stream).arrayBuffer());
  }
  let ptr=bytes.indexOf(10)+1;
  const meta=JSON.parse(new TextDecoder().decode(bytes.subarray(0,ptr)));
  const {n,count,bones,frames}=meta;
  const read=(type,size)=>{
    const start=ptr;
    ptr+=type.BYTES_PER_ELEMENT*size;
    return new type(bytes.slice(start,ptr).buffer);
  };
  const geometry=new T.BufferGeometry();
  const attr=(key,array,size,norm=true)=>geometry.setAttribute(key,new T.BufferAttribute(array,size,norm));
  attr('position',read(Int16Array,n*3),3);
  attr('normal',read(Int8Array,n*3),3);
  attr('uv',read(Uint16Array,n*2),2);
  geometry.setIndex(new T.BufferAttribute(read(Uint16Array,count),1));
  let poses;
  if(actor){
    attr('joints',read(Uint8Array,n*4),4,false);
    attr('weights',read(Uint8Array,n*4),4);
    poses=new T.DataTexture(read(Uint16Array,bones*12*frames),bones*3,frames,T.RGBAFormat,T.HalfFloatType);
    poses.magFilter=poses.minFilter=T.LinearFilter;
    poses.needsUpdate=poses.userData.shared=true;
  }
  if(ptr!==bytes.length)throw Error('Asset version mismatch');
  const [map,normalMap,orm]=await Promise.all((actor?['']:['','-n','-orm']).map(async suffix=>{
    const tex=await loader.loadAsync(url(name+suffix+'.webp'));
    tex.flipY=false;tex.anisotropy=actor?4:8;tex.userData.shared=true;
    if(!suffix)tex.colorSpace=T.SRGBColorSpace;
    return tex;
  }));
  return {geometry,meta,map,poses,normalMap,orm};
}
function asset(name,actor=false){
  if(!assets.has(name))assets.set(name,loadAsset(name,actor).catch(err=>{
    // A blocked or interrupted request leaves the original procedural rig visible.
    console.warn('Panelka asset unavailable',name,err.message);
    assets.delete(name);return null;
  }));
  return assets.get(name);
}

export function linkStation(city,ready){
  const site=city.userData.centreStation;
  if(!site)return;
  asset('vorota').then(data=>{
    if(!data||!city.parent)return;
    const {map,normalMap,orm}=data;
    const material=new T.MeshStandardMaterial({map,normalMap,roughnessMap:orm,metalnessMap:orm,
      normalScale:new T.Vector2(.97,.97),roughness:.89,metalness:.65,side:T.DoubleSide});
    const mesh=new T.Mesh(data.geometry.clone(),material);
    mesh.name='Krasniye Vorota';
    mesh.rotation.y=Math.PI;
    mesh.scale.set(site.width/.521972,site.height/.541504,site.depth/.999512);
    mesh.position.set(site.x,site.y+site.height*.5+.038,site.z);
    mesh.castShadow=mesh.receiveShadow=true;
    site.fallback.visible=false;
    city.add(mesh);
    city.userData.stats.stationModel=true;
    ready();
  });
}

const palettes=[0x415878,0x92745f,0x6d775a,0x375050,0x9b4435,0x3c393d,0x885230,0x675577,0xc0ad95,0x382f37];
const tint=new T.Color(),mx=new T.Matrix4(),v=new T.Vector3(),poseMatrix=new T.Matrix4();
const offset=new T.Matrix4();
const tau=Math.PI*2;
function animatedRig(data,sex,parent,s,capacity){
  const {geometry,meta,map,poses}=data;
  const g=geometry.clone();
  const clip=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  g.setAttribute('clipData',clip);
  const material=new T.MeshStandardMaterial({map,roughness:.88});
  material.customProgramCacheKey=()=> 'resident-rig-'+sex+'-'+s.season;
  material.onBeforeCompile=shader=>{
    shader.uniforms.boneAtlas={value:poses};
    // Three RGBA texels form a bone. Filtering between rows blends adjacent
    // animation poses. There is one palette and draw per resident model.
    shader.vertexShader=`
      attribute vec4 clipData,joints,weights;
      uniform highp sampler2D boneAtlas;
      varying vec4 clothes;
      vec4 jointRow(float row){
        vec4 rowU=(joints*3.+row+.5)/${(meta.bones*3).toFixed(1)};
        float f=(clipData.x+.5)/${meta.frames.toFixed(1)};
        return (weights.x*texture2D(boneAtlas,vec2(rowU.x,f))+
                weights.y*texture2D(boneAtlas,vec2(rowU.y,f))+
                weights.z*texture2D(boneAtlas,vec2(rowU.z,f))+
                weights.w*texture2D(boneAtlas,vec2(rowU.w,f)))/max(.01,dot(weights,vec4(1.)));
      }
    `+shader.vertexShader.replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      vec4 X=jointRow(0.),Y=jointRow(1.),Z=jointRow(2.);
      objectNormal=normalize(vec3(dot(X.xyz,normal),dot(Y.xyz,normal),dot(Z.xyz,normal)));
      float coat=smoothstep(.454,.52,position.y)*(1.-smoothstep(.751,.805,position.y))*
        (1.-smoothstep(.322,.393,abs(position.x)));
      clothes=vec4(clipData.yzw,coat);
    `).replace('#include <begin_vertex>',`
      vec4 body=vec4(position + normal*coat*${s.season===2?'.008':s.season===0?'-.003':'0.'},1.);
      vec3 transformed=vec3(dot(X,body),dot(Y,body),dot(Z,body));
      // Relax outstretched wrists in the blended standing pose. The feet
      // retain separate contacts through the walk and run cycles.
      float idle=step(25.,clipData.x)*(1.-step(26.01,clipData.x));
      float wrist=smoothstep(.183,.435,abs(position.x));
      transformed.x-=idle*sign(position.x)*wrist*.027;
      transformed.z+=idle*wrist*(.019+.013*sign(position.x));
    `);
    shader.fragmentShader='varying vec4 clothes;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 fabric=diffuseColor.rgb;
      float shade=dot(fabric,vec3(.30,.58,.12));
      float dye=(1.-smoothstep(.27,.53,shade))*clothes.a;
      diffuseColor.rgb=mix(fabric,clothes.rgb*(.18+shade*${sex?'2.6':'4.2'}),dye*.78);
      float rim=pow(1.-clamp(dot(normalize(vViewPosition),normalize(vNormal)),0.,1.),3.);
      diffuseColor.rgb+=vec3(.033,.039,.045)*rim;
      float weave=fract(sin(dot(floor(vMapUv*1664.),vec2(12.61,78.33)))*43758.);
      diffuseColor.rgb*=1.+(weave-.5)*.11*dye;
    `);
  };
  const make=(shape,mat)=>{
    const model=new T.InstancedMesh(shape,mat,capacity);
    model.instanceMatrix.setUsage(T.DynamicDrawUsage);
    model.count=0;model.frustumCulled=false;model.receiveShadow=true;
    parent.add(model);return model;
  };
  const bodies=make(g,material);
  const hats=s.season===2&&make(new T.SphereGeometry(1,14,9,0,tau,0,1.88),
    new T.MeshStandardMaterial({roughness:.95,side:T.DoubleSide}));
  const collars=s.season===2&&make(new T.TorusGeometry(.051,.019,7,18).rotateX(Math.PI/2),
    new T.MeshLambertMaterial());
  const frameData=poses.image.data;
  function followBone(id,frame){
    const i=Math.floor(frame), t=frame-i, base=(meta.bones*i+id)*12;
    const elems=poseMatrix.elements, f=T.DataUtils.fromHalfFloat;
    for(let k=0;k<12;k++){
      const a=f(frameData[base+k]),b=f(frameData[base+meta.bones*12+k]??frameData[base+k]);
      elems[4*(k%4)+Math.floor(k/4)]=a+(b-a)*t;
    }
  }
  const sets=[bodies,hats,collars].filter(Boolean);
  return {
    reset(){bodies.count=0;},
    put(id,x,y,z,yaw,scale,phase,moving,run,time,hero){
      const k=bodies.count;
      if(k>=capacity)return false;
      const [first,steps]=run?meta.running:meta.walking;
      const frame=moving ? first+((phase%1+1)%1)*steps : meta.idle+.5+.49*Math.sin(time*1.94+id);
      const size=(sex?1.812:1.923)*scale;
      const build=hero?1:.91+(id%7)*.036;
      mx.makeRotationY(yaw).scale(v.set(size*build,size,size*build)).setPosition(x,y,z);
      bodies.setMatrixAt(k,mx);bodies.count++;
      tint.set(hero?(sex?[0xa04831,0x913823,0x763729,0x844039]:[0x5c7587,0x363f50,0x263344,0x474f50])[s.season]:palettes[(id*3+Math.floor(id/4))%palettes.length]);
      clip.setXYZW(k,frame,tint.r,tint.g,tint.b);
      if(hats){
        followBone(5,frame);
        offset.makeScale(.059,.062,.066).setPosition(0,sex?.878:.904,sex?-.012:.001);
        hats.setMatrixAt(k,poseMatrix.multiply(offset).premultiply(mx));
        hats.setColorAt(k,tint.multiplyScalar(.47));
        followBone(4,frame);
        offset.makeScale(1,1.22,1.12).setPosition(0,sex?.775:.805,.001);
        collars.setMatrixAt(k,poseMatrix.multiply(offset).premultiply(mx));
        collars.setColorAt(k,tint.set(id%2?0xa57d5f:0x813f32));
      }
      return true;
    },
    finish(){
      clip.needsUpdate=true;
      for(const m of sets){
        m.count=bodies.count;m.visible=m.count>0;
        m.instanceMatrix.needsUpdate=true;
        if(m.instanceColor)m.instanceColor.needsUpdate=true;
      }
      return bodies.count;
    }
  };
}

export function populate(city,s){
  const rigs=[],limit=s.quality===1?6:s.quality===2?11:17;
  for(let i=0;i<2;i++)asset('resident-'+i,true).then(data=>{
    if(data && city.parent)rigs[i]=animatedRig(data,i,city,s,limit);
  });
  const stats=city.userData.stats;
  let time,eye,player,character;
  return city.userData.cast={
    begin(camera,t,hero,which){
      time=t;eye=camera.position;player=hero;character=which;
      stats.riggedPlayer=false;
      for(const rig of rigs)rig?.reset();
    },
    actor(id,x,y,z,yaw,scale,phase,walking,hero){
      const i=hero?character:(id+(id>>2))%2;
      if(!rigs[i])return false;
      const dx=x-eye.x,dz=z-eye.z;
      const reach=s.quality===1?19:45;
      if(!hero&&dx*dx+dz*dz>reach*reach)return false;
      const drawn=rigs[i].put(id,x,y,z,yaw,scale,phase,walking>.05,hero&&player.running,time,hero);
      if(hero)stats.riggedPlayer=drawn;
      return drawn;
    },
    // A passing stranger must not completely cover the follow camera.
    inCamera(x,z,r){
      const vx=eye.x-player.x,vz=eye.z-player.z;
      const t=((x-player.x)*vx+(z-player.z)*vz)/Math.max(.001,vx*vx+vz*vz);
      if(t<.12||t>1.28)return false;
      const dx=x-player.x-t*vx,dz=z-player.z-t*vz;
      return dx*dx+dz*dz<r*r*Math.min(1,t*1.35);
    },
    get player(){return player;},
    end(){stats.riggedResidents=(rigs[0]?.finish()||0)+(rigs[1]?.finish()||0);}
  };
}

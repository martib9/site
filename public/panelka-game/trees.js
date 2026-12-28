import * as T from './three.js';
import { weather } from './climate.js';

// Four cutouts share one decoded image across district changes. The first
// two bases sit a few pixels off centre, so align every trunk before mirroring.
const foliage=new T.TextureLoader().load('./foliage.webp');
foliage.colorSpace=T.SRGBColorSpace;
foliage.anisotropy=4;
foliage.userData.shared=true;

function randomSource(seed) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
}

function planting(s,width,depth,obstacles,onRoad,mapBlocked) {
  const rand=randomSource(992), trees=[];
  const keepClear=(x,z)=>obstacles.some(b=>Math.abs(x-b.x)<b.w/2+1.5 && Math.abs(z-b.z)<b.d/2+1.5);
  function plant(x,z,height,near=true){
    // Leave the plaza and the view from the playground to each entrance clear.
    if(x> -37 && x< -11 && z>depth/2+17 && z<depth/2+43)return;
    if(s.district===2 && z< -23 && z> -44 && Math.abs(x)<140)return;
    if(onRoad?.(x,z)||mapBlocked?.(x,z,1.3)||keepClear(x,z))return;
    if(Math.abs(x)<65&&Math.abs(z-depth/2-16.1)<2.8)return;
    if(Math.abs(x-32)<3.5&&z>depth/2+11&&z<depth/2+43)return;
    if(Math.abs(x+25)<3&&z>depth/2+11&&z<depth/2+43)return;
    if(s.district===1 && Math.abs(x-width/2-12)<12 && z>depth/2-7 && z<depth/2+6)return;
    if(x>-36 && x<(s.district===3?104:55) && z>depth/2+33 && z<depth/2+54)return;
    if(near){
      const edge=width/2+21;
      if(Math.abs(Math.abs(x)-edge)<3 && (z<9 || z>32))return;
      if(z<0 && Math.abs(x)<74 && Math.abs(x-18*Math.round(x/18))<1.6)return;
      if(trees.some(t=>(t.x-x)**2+(t.z-z)**2<6.25))return;
    }
    trees.push({x,z,height,near});
  }
  // Alternate mature trees and smaller specimens alongside the entrances.
  for(const side of [-1,1]){
    for(const [offset,z,size] of [[5,3,7],[10,-3,12],[13,4,8],[6,-5,9],[26,1,11]]){
      plant(side*(width/2+offset),z+rand(),size*(.84+rand()*.28));
    }
  }
  // Keep the open space between the playground and the camera.
  for(const [x,z,h] of [[-11,21,6.6],[-15,26,10],[-8,24,4.2],[24,22,6],[32,24,8]]){
    plant(x,depth/2+z,h);
  }
  for(let i=0;i<190;i++){
    let x=(rand()-.5)*(width+205);
    let z=i<100?-depth/2-(i%2?6.5:15.5)-rand()*3:depth/2+28+rand()*22;
    if(i>=100 && Math.abs(x-z*.53)<width*.58+8)x+=Math.sign(x-z*.53)*(width*.65+14);
    if(i>=100 && (Math.abs(x)<20 || (x< -32 && x> -82)))continue;
    if(i<100 && Math.abs(x)>width/2+33)z=-depth/2-6;
    if(s.district===2 && z< -25)z=-24;
    if(i>=100 && z>31 && Math.abs(x)<width/2+6)z=31;
    plant(x,z,(6+rand()*8)*(s.district===1?.83:1));
  }
  if(!s.district)for(let i=0;i<74;i++)plant(rand()*236-118,-32-rand()*20,6+rand()*8);
  const localCount=trees.length;
  // A single, simpler canopy layer follows the distant service lanes.
  for(let row=-4;row<=4;row++){
    if(!row)continue;
    const z=Math.sign(row)*(61+(Math.abs(row)-1)*53);
    for(let i=0;i<78;i++){
      const x=rand()*510-255;
      if(row<0 && s.district && z>-165 && Math.abs(x)<136)continue;
      if(row===1 && x<-31 && x>-84)continue;
      plant(x,z+(i%2?1:-1)*(3.9+rand()*2.9),6+rand()*8,false);
    }
  }
  // Planted avenues and irregular groups break up the bare edges of
  // the walking district. Keep the ring deck and all walkways unobstructed.
  for(const sign of [-1,1]){
    for(let i=0;i<32;i++){
      const z=8*i-(s.district===0?102:169)+rand()*1.3;
      plant(sign*(208+rand()*2),z,6+rand()*7,false);
    }
    for(let i=0;i<34;i++){
      const x=sign*(148+rand()*53),z=rand()*122-54;
      plant(x,z,6+rand()*7,false);
    }
  }
  for(let i=0;i<530;i++){
    const x=rand()*1100-550,z=rand()*1100-550;
    if(Math.abs(x)<220&&Math.abs(z)<200)continue;
    for(let j=0;j<3;j++)
      plant(x+rand()*11-5,z+rand()*13-6,5+rand()*9,false);
  }
  return {trees,localCount};
}

function canopyMaterial(s,wind) {
  const mat=new T.MeshLambertMaterial({map:foliage,alphaTest:.39,
    side:T.DoubleSide,emissive:s.night?0x020304:0x070806});
  mat.customProgramCacheKey=()=> 'canopy-'+s.season;
  mat.onBeforeCompile=shader=>{
    shader.uniforms.wind=wind;
    shader.vertexShader='attribute vec4 crown; uniform float wind;varying float alternate,treeDistance;\n'+shader.vertexShader
      .replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vMapUv=crown.xy+uv*.489+.0055;
        alternate=crown.x;
        vec3 root=instanceMatrix[3].xyz;
        treeDistance=length(cameraPosition.xz-root.xz);
        vec3 right=normalize(vec3(viewMatrix[0].x,0.,viewMatrix[2].x));
        vec3 front=vec3(-right.z,0.,right.x);
        float side=(uv.x-crown.w)*crown.z;
        float cap=smoothstep(.12,.48,uv.y);
        float tilt=smoothstep(.23,.98,viewMatrix[1].z);
        float lift=uv.y-.60;
        float pulse=wind*1.52+root.x*.18+root.z*.31;
        float gust=sin(pulse)+.29*sin(2.4*pulse+uv.y*5.2);
      `).replace('#include <beginnormal_vertex>',`
        // Round the light response over the crown, independent of orbit yaw.
        vec3 objectNormal=normalize(front*.43+right*side*1.42+vec3(0.,.42+uv.y*.6,0.));
      `).replace('#include <begin_vertex>',`
        // Tilt the upper leaves into view as the camera rises. The bottom
        // remains fixed to the trunk and the lit side retains parallax.
        float curve=(.18-.55*side*side)*cap;
        float rise=uv.y + tilt*cap*(curve-.68*lift);
        float lean=smoothstep(.0,.27,uv.y);
        float rim=max(.08,.35-1.10*side*side);
        float bulge=mix(curve,min(rim,-lift)*lean,tilt);
        vec3 transformed=right*side+vec3(0.,rise,0.)+front*bulge;
        transformed.x+=gust*uv.y*uv.y*${s.season===0?'0.038':s.season===3?'0.025':'0.'};
      `);
    shader.uniforms.snowDepth=weather.snowDepth;
    shader.uniforms.wetness=weather.wetness;
    shader.fragmentShader='uniform float snowDepth,wetness; varying float alternate,treeDistance;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        // Fade only the leaf card when the walking camera brushes past
        // a crown. The solid trunk below stays visible and collidable.
        float coverage=smoothstep(.35,2.1,treeDistance);
        if(coverage<1. && coverage<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))))discard;
        vec3 rgb=diffuseColor.rgb;
        float luma=dot(rgb,vec3(.29,.57,.14));
        // Recolour leaves on the second species without tinting pale bark.
        float chroma=smoothstep(.02,.10,max(rgb.g,rgb.r)-rgb.b);
        ${s.season===0?`if(alternate>.25)diffuseColor.rgb=mix(rgb,luma*vec3(.63,.91,.26),chroma);`:
          s.season===1?`if(alternate<.25)diffuseColor.rgb=mix(rgb,luma*vec3(2.0,1.15,.23),chroma);`:
          s.season===3?`
            vec3 spring=mix(vec3(.79,1.31,.31),vec3(1.33,1.06,.43),step(.25,alternate));
            diffuseColor.rgb=mix(rgb,luma*spring,chroma);
            diffuseColor.a*=.72+.28*smoothstep(.04,.26,luma);
          `:`
            float frost=smoothstep(.105,.5,luma)*snowDepth;
            diffuseColor.rgb=mix(rgb,vec3(.87,.91,.94),frost*.65);
          `}
        diffuseColor.rgb*=1.-wetness*.21;
      `);
  };
  return mat;
}

// The root contact is independent of sun direction. Project the crown alpha
// along the sun vector, with a higher mip level for the distant penumbra.
function shadeMaterial(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{foliage:{value:foliage},...weather},
    vertexShader:`
      attribute vec4 crown;
      uniform vec3 sunDirection;
      varying vec2 ground;
      varying vec2 treeUV;
      varying vec2 cell;
      void main(){
        ground=vec2(uv.x-.5,uv.y*1.93-.38);
        vec2 axis=normalize(-sunDirection.xz);
        ground.y*=clamp(.65/sunDirection.y,.78,1.67);
        vec2 offset=axis*ground.y+vec2(-axis.y,axis.x)*ground.x*1.13;
        vec3 p=instanceMatrix[3].xyz+vec3(offset.x,.0,offset.y)*instanceMatrix[1].y;
        p.y=-.018;
        treeUV=vec2(ground.x*1.13/crown.z+crown.w,ground.y*.655/clamp(.65/sunDirection.y,.78,1.67));
        cell=crown.xy;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D foliage;
      uniform float cloudCover,nightFactor;
      varying vec2 ground;
      varying vec2 treeUV;
      varying vec2 cell;
      void main(){
        float d=dot(ground,ground);
        float contact=.53*exp(-680.*d)+.27*exp(-19.*d);
        vec2 sampleUv=cell+clamp(treeUV,.01,.99)*.489+.0055;
        float fade=smoothstep(0.,.08,min(min(treeUV.x,treeUV.y),min(1.-treeUV.x,1.-treeUV.y)));
        float strength=mix(.29,.055,nightFactor)*(1.-.62*cloudCover);
        float sun=texture2D(foliage,sampleUv,2.4).a*strength*fade;
        gl_FragColor=vec4(.04,.05,.075,contact+sun);
      }`
  });
}

let scatter;
function autumnLeaves(){
  if(!scatter){
    const c=document.createElement('canvas'),random=randomSource(421);
    c.width=c.height=256;
    const ctx=c.getContext('2d');
    for(let i=0;i<1440;i++){
      const a=random()*Math.PI*2,r=118*random(),x=128+r*Math.cos(a),y=128+r*Math.sin(a);
      ctx.fillStyle='hsl('+(18+30*random())+',65%,'+(18+35*random())+'%)';
      ctx.beginPath();ctx.ellipse(x,y,1+random()*3,1+random(),random()*3,0,Math.PI*2);ctx.fill();
    }
    scatter=new T.CanvasTexture(c);
    scatter.colorSpace=T.SRGBColorSpace;
    scatter.userData.shared=true;
  }
  return new T.MeshLambertMaterial({alphaTest:.35,map:scatter});
}

export function plantTrees(group,s,width,depth,wind) {
  const {trees,localCount}=planting(s,width,depth,group.userData.obstacles||[],group.userData.onRoad,group.userData.mapBlocked);
  const rand=randomSource(873);
  const crown=new T.InstancedBufferAttribute(new Float32Array(trees.length*4),4);
  const nearGeometry=new T.PlaneGeometry(1,1,s.quality===1?4:6,7);
  const farGeometry=new T.PlaneGeometry(1,1,2,3);
  const shadowGeometry=new T.PlaneGeometry(1,1);
  // All seasonal tiers instance the same four atlas regions. Nearby trunks
  // have real thickness, while the shelter belts use simpler silhouettes.
  const mat=canopyMaterial(s,wind);
  const near=new T.InstancedMesh(nearGeometry,mat,localCount);
  const far=new T.InstancedMesh(farGeometry,mat,trees.length-localCount);
  const shadows=new T.InstancedMesh(shadowGeometry,shadeMaterial(),localCount);
  const bark=new T.MeshLambertMaterial();
  bark.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 wood;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      wood=uv+vec2(instanceMatrix[3].x,0.);
      transformed.xz*=1.+.32*pow(1.-uv.y,8.);
    `);
    shader.fragmentShader='varying vec2 wood;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float y=wood.y;
      float wrinkles=sin(y*11.+cos(wood.x*49.));
      float splits=sin(wood.x*145.+wrinkles*2.)*cos(wood.x*79.+wrinkles);
      float streaks=sin(y*151.+3.*wrinkles+cos(wood.x*59.));
      float birch=step(.24,diffuseColor.g);
      float grain=mix(splits,streaks,birch);
      float root=smoothstep(.03,.46,y+.08*wrinkles);
      diffuseColor.rgb*=mix(.34,.95,root)*(.91+.17*grain);
      diffuseColor.rgb*=1.-.78*step(.67,grain)*step(.15,wrinkles);
    `);
  };
  const walls=group.userData.walkWalls??=[];
  const trunks=new T.InstancedMesh(new T.CylinderGeometry(.56,1,1,8,5,true),bark,localCount);
  const stems=new T.InstancedMesh(new T.CylinderGeometry(.56,1,1,5,1,true),bark,trees.length-localCount);
  const leaves=(s.season===1 || s.season===3) && new T.InstancedMesh(new T.PlaneGeometry(1,1),autumnLeaves(),localCount);
  if(s.season===3)leaves.material.color.set(0x9b816c);
  const m=new T.Matrix4(),tint=new T.Color();
  trees.forEach(({x,z,height:h,near:local},i)=>{
    const choice=rand();
    const evergreen=s.season===2 && choice<.34;
    const second=s.season===2?evergreen:s.season===0?choice<.38:s.season===3?choice<.23:choice<.64;
    const cx=s.season===2?.5:second?.48:.462;
    const aspect=(.66+.31*rand())*(evergreen?.74:1);
    crown.setXYZW(i,second?.5:0,s.season===2?0:.5,rand()<.5?aspect:-aspect,cx);
    const mesh=local?near:far,index=local?i:i-localCount;
    mesh.setMatrixAt(index,m.makeScale(h,h,h).setPosition(x,-.1,z));
    const light=.71+.34*rand();
    tint.setRGB(light*(s.season===1?.84+.43*rand():.86+.25*rand()),light,light*(.74+.28*rand()));
    mesh.setColorAt(index,tint);
    const radius=h*(second?.026:.019);
    if(Math.max(Math.abs(x),Math.abs(z))<512)
      walls.push({x,z,w:radius*1.94,d:radius*1.94,h:h*.35,angle:0});
    if(local)shadows.setMatrixAt(i,m);
    const trunk=local?trunks:stems;
    trunk.setMatrixAt(index,m.makeScale(radius,h*.35,radius).setPosition(x,h*.175-.07,z));
    trunk.setColorAt(index,tint.set(!second && s.season!==2?0xa9a59a:0x51483c));
    if(!local)return;
    if(leaves)leaves.setMatrixAt(i,m.makeRotationX(-Math.PI/2)
      .scale(new T.Vector3(h*.53,h*.42,1)).setPosition(x,-.025,z));
  });
  const nearCells=new T.InstancedBufferAttribute(crown.array.subarray(0,localCount*4),4);
  nearGeometry.setAttribute('crown',nearCells);
  shadowGeometry.setAttribute('crown',nearCells);
  farGeometry.setAttribute('crown',new T.InstancedBufferAttribute(crown.array.subarray(localCount*4),4));
  near.receiveShadow=trunks.receiveShadow=true;
  group.add(near,far,shadows,trunks,stems);
  if(leaves)group.add(leaves);
  if(s.season!==2)meadow(group,s,width,depth,rand,wind);
}

// A fringe of tapered blades breaks up the hard boundary between paths and
// lawn. Use one mesh without alpha blending, and avoid the play equipment.
function meadow(group,s,width,depth,random,wind){
  const blades=[],colors=[],tint=new T.Color();
  const park=-depth/2-12;
  const count=s.quality===1?260:890;
  for(let i=0;i<count;i++){
    const side=i%2?1:-1;
    let x=(random()-.5)*122,z=park+side*(1.71+random()**3*3.1);
    if(Math.abs(x-18*Math.round(x/18))<1.24)continue;
    if(i%3===0){
      x=side*(width/2+2.88+random()**2*5.7);
      z=(random()-.5)*(depth+3.4);
      if(z<0 && Math.abs(x-18*Math.round(x/18))<1.3)continue;
    }else if(i%3===1){
      x=(random()-.5)*64;
      z=depth/2+27+random()*2;
    }
    if(s.district===2&&z< -22.66&&z> -28)continue;
    if(s.district===1&&x> -32&&x< -10.45&&z>depth/2+22&&z<depth/2+31.75)continue;
    const h=.085+random()*.22;
    tint.setHSL((s.season===1?.097:.185)+random()*.055,.28+random()*.22,.24+random()*.16);
    for(let k=0;k<11;k++){
      const a=random()*6.28,dx=Math.sin(a),dz=Math.cos(a);
      const px=x+random()*.39-.19,pz=z+random()*.34-.17;
      blades.push(px-.024*dx,-.051,pz-.024*dz,px+.024*dx,-.051,pz+.024*dz,
        px+dz*.087,h*(.45+.53*random()),pz+dx*.109);
      for(const shade of [.28,.38,1.18])colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(blades,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  if(s.season===0 || s.season===3)material.onBeforeCompile=shader=>{
    shader.uniforms.wind=wind;
    shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.x+=max(position.y,0.)*.29*sin(wind*2.7+position.z+position.x*.75);
    `);
  };
  const mesh=new T.Mesh(geo,material);
  mesh.receiveShadow=true;
  group.add(mesh);
}

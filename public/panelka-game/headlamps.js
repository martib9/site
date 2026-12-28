import * as T from './three.js';

// Each headlamp casts a fan of ground rays. Clip those rays against the
// nearest other vehicle, the kerb and the pedestrian before rasterising
// the pool of light. This also covers buses, service vehicles and taxis.
export function headlamps(road,city,s,depth){
  const ring=city.getObjectByName('ringLamps'),street=depth*.5+8;
  const traffic=road.userData.traffic,taxis=city.userData.taxis||[];
  const beams=2*(traffic.length+taxis.length+(ring?.count||0));
  const slices=[0,5,9,15][s.quality],stride=(slices+1)*2;
  const vertex=new T.BufferAttribute(new Float32Array(beams*stride*3),3).setUsage(T.DynamicDrawUsage);
  const coords=new T.BufferAttribute(new Float32Array(beams*stride*2),2).setUsage(T.DynamicDrawUsage);
  const indices=[];
  for(let i=0;i<beams;i++)for(let j=0;j<slices;j++){
    const a=i*stride+j*2;
    indices.push(a,a+1,a+2,a+2,a+1,a+3);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',vertex);geo.setAttribute('uv',coords);geo.setIndex(indices);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    uniforms:{power:{value:0},wetness:{value:0}},
    vertexShader:`varying vec2 tile; varying vec2 ground;
      void main(){tile=uv;ground=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 tile; varying vec2 ground;uniform float power,wetness;
      void main(){
        float dist=tile.x,edge=abs(tile.y);
        float beam=(1.-smoothstep(.45,1.,dist))*(1.-smoothstep(.08,1.,edge));
        float textureNoise=fract(sin(dot(floor(ground*vec2(23.,117.)),vec2(15.346,8.314)))*6932.);
        float core=exp(-19.*abs(dist-.29));
        float k=power*beam*smoothstep(.0,.17,dist)*(1.1-.66*dist+.37*core);
        vec3 col=mix(vec3(1.,.809,.55),vec3(.92,.93,1.),dist*.8);
        gl_FragColor=vec4(col,k*(.71+.34*textureNoise+wetness*.21));
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geo,material);
  mesh.name='headlight footprints';
  mesh.frustumCulled=false;mesh.renderOrder=1;mesh.material.forceSinglePass=true;road.add(mesh);
  const stats={headlightRays:0,occludedRays:0,headlamps:0};
  const fleet=Array.from({length:beams/2},()=>({}));
  const kerbs=[];
  for(const [i,car] of fleet.entries())car.id=i;
  // Analytic ray vs oriented vehicle footprint using two slab intervals.
  function hit(v,x,z,ux,uz,length){
    const dx=x-v.x,dz=z-v.z;
    const px=dx*v.c-dz*v.s,pz=dx*v.s+dz*v.c;
    const ax=(ux*v.c-uz*v.s)||1e-8,az=(ux*v.s+uz*v.c)||1e-8;
    const a=-px/ax,b=-pz/az,r=v.half/Math.abs(ax),p=v.width/Math.abs(az);
    const enter=Math.max(a-r,b-p),exit=Math.min(a+r,b+p);
    return exit>=Math.max(enter,0)?Math.max(0,Math.min(length,enter)):length;
  }
  let n=0,vtx=0;
  function add(x,z,h,c,s,half,width,axis){
    const v=fleet[n++];
    v.x=x;v.z=z;v.h=h;v.c=c;v.s=s;v.width=width;v.half=half;v.axis=axis;
  }
  function draw(car,side,walker){
    const {c,s,axis,h}=car;
    const reach=car.half>2.65?11:9.55;
    const x=car.x+c*(car.half+.055)+s*side*.57;
    const z=car.z-s*(car.half+.055)+c*side*.57;
    const roadHalf=h>3?6.13:3.765;
    for(let i=0;i<=slices;i++){
      const u=i*2/slices-1;
      const slope=.306*u+.017*side;
      const vx=c+s*slope,vz=-s+c*slope;
      let d=reach;
      if(axis!==null&&Math.abs(z-axis)<roadHalf && Math.abs(vz)>.0001){
        d=Math.min(d,(axis+Math.sign(vz)*roadHalf-z)/vz);
      }
      if(walker&&h<3){
        const dx=walker.x-x,dz=walker.z-z,l=1+slope*slope;
        const to=(vx*dx+vz*dz)/l;
        const discriminant=.086-(dx*dx+dz*dz-to*to*l);
        if(to>0&&discriminant>0)d=Math.min(d,Math.max(0,to-Math.sqrt(discriminant/l)));
      }
      for(const other of kerbs)d=hit(other,x,z,vx,vz,d);
      if(d<reach-.1)stats.occludedRays++;
      const spread=.098*u;
      vertex.setXYZ(vtx,x+s*spread,h,z+c*spread);
      coords.setXY(vtx++,0,u);
      vertex.setXYZ(vtx,x+vx*d+s*spread,h,z+vz*d+c*spread);
      coords.setXY(vtx++,d/reach,u);
    }
  }
  function tick(night,wet,walker){
    const strength=night+.37*wet*(1-night);
    mesh.visible=strength>.025;
    stats.headlightRays=stats.occludedRays=stats.headlamps=0;
    if(!mesh.visible)return;
    n=vtx=0;
    for(const a of traffic){
      const large=a.kind && !['response','police'].includes(a.kind);
      add(a.x,street+a.z,.055+Math.max(0,a.lift||0),Math.cos(a.angle),Math.sin(a.angle),
        a.kind==='bus'?4.5:large?2.79:2.28,large?1.12:.9,street);
    }
    for(const a of taxis)add(a.x,a.z,a.y+.047,a.c,a.sn,2.28,.9,null);
    if(ring){
      const m=ring.instanceMatrix.array;
      for(let i=0;i<ring.count;i++){
        const a=i*16;
        add(m[a+12],m[a+14],m[a+13]+.043,m[a],m[a+8],2.28,.9,-53);
      }
    }
    for(const car of fleet){
      kerbs.length=0;
      for(const v of fleet)if(v!==car&&Math.abs(v.h-car.h)<2.8&&Math.abs(v.x-car.x)<20&&Math.abs(v.z-car.z)<20)kerbs.push(v);
      draw(car,-1,walker);draw(car,1,walker);
    }
    stats.headlamps=beams;
    stats.headlightRays=beams*(slices+1);
    vertex.needsUpdate=coords.needsUpdate=true;
    material.uniforms.power.value=.33*strength;
    material.uniforms.wetness.value=wet;
  }
  return {stats,tick};
}

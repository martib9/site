import * as T from './three.js';
import { coachwork, finishMaterial, shell, wheel, axle, track, tyreRadius } from './vehicles.js';

// Keep the original vehicle rig. Roof lamps, chequered strips, headlamps,
// tail lamps and the underbody contact patch share a single small batch.
function taxiTrim(night){
  const {box,finish}=shell();
  const amber=night?0xffbd43:0xf9a624, ink=0x202021;
  box(ink,0,-.013,0,4.12,.011,1.61);
  box(ink,-.22,1.456,0,.39,.066,.79);
  box(amber,-.22,1.563,0,.31,.16,.71);
  for(const side of [-1,1]){
    for(let i=-2;i<=2;i++)
      box(ink,-.22+side*.159,1.55+(i%2?.03:-.03),i*.082,.013,.063,.078);
    box(ink,-.22,1.566,.357*side,.19,.075,.014);
    box(0xe9a31d,.015,.565,side*.911,1.82,.188,.014);
    for(let i=-7;i<=7;i++)
      box(ink,i*.101,.565+(i%2?.045:-.045),side*.921,.1,.09,.009);
    box(night?0xfff9df:0xe9edf3,2.26,.65,side*.555,.043,.085,.324);
    box(night?0xff3d24:0xad2921,-2.263,.66,side*.54,.043,.105,.339);
  }
  return finish();
}

export function taxiBay(group,s,origin,scale,box,traveller,stats){
  const offices=s.district===2;
  const count=offices?1:3;
  function batch(geometry,material,n){
    const mesh=new T.InstancedMesh(geometry,material,n);
    if(offices){
      mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    }
    group.add(mesh);
    return mesh;
  }
  const paint=batch(coachwork(0,s.quality===1),finishMaterial(s.night),count);
  const trim=batch(taxiTrim(s.night),new T.MeshBasicMaterial({vertexColors:true}),count);
  const tyres=batch(wheel(s.quality===1),new T.MeshLambertMaterial({vertexColors:true}),4*count);
  const car=new T.Matrix4(),local=new T.Matrix4(),m=new T.Matrix4();
  const mirror=new T.Matrix4().makeRotationY(Math.PI);
  const tint=new T.Color(),yellow=0xe7bd43;
  const taxis=group.userData.taxis=Array.from({length:count},()=>({}));
  function place(i,x,y,z,yaw,distance){
    Object.assign(taxis[i],{x,y,z,c:Math.cos(yaw),sn:Math.sin(yaw)});
    car.makeRotationY(yaw).setPosition(x,y,z);
    paint.setMatrixAt(i,car);
    trim.setMatrixAt(i,car);
    local.makeRotationZ(-distance/tyreRadius);
    for(let j=0;j<4;j++){
      if(j===2)local.multiply(mirror);
      local.setPosition(j%2?-axle:axle,tyreRadius,j<2?track:-track);
      tyres.setMatrixAt(4*i+j,m.multiplyMatrices(car,local));
    }
  }
  for(let i=0;i<count;i++)paint.setColorAt(i,tint.set([0xffb923,0xf5ebca,0xe89c0e][i]));
  stats.taxis=count;
  if(!offices){
    for(let i=0;i<count;i++)place(i,22+(i-1)*5.13,.061,-50.5,0,0);
    return ()=>{
      // Parallel to the square, clear of the globe lamps along z=-53.
      box(22,.015,-49,38,.037,5.75,0x474848);
      for(const side of [-1,1])box(22,.045,-50.5+side*1.14,15.39,.018,.071,yellow);
      for(let j=0;j<4;j++)box(22+(j-1.5)*5.13,.046,-50.5,.075,.018,2.32,yellow);
    };
  }

  // This is the short access lane between the offices. Back into the
  // marked bay on red. The rear bumper clears the zebra before green
  // (9–21 s), even where a long building compresses the office forecourt.
  const bayX=35.48,bayZ=origin+3.05*scale+3.04;
  const start=origin-3.32, length=bayZ-start, shift=1.73;
  const samples=[0];
  const ease=t=>t*t*(3-2*t);
  for(let i=1;i<=64;i++){
    const dx=shift*(ease(i/64)-ease((i-1)/64));
    samples.push(samples[i-1]+Math.hypot(length/64,dx));
  }
  let last=0,delay=0;
  return t=>{
    const walker=group.userData.cast?.player;
    const car=taxis[0];
    if(walker&&Math.abs(walker.x-car.x)<1.92&&Math.abs(walker.z-car.z)<3.46)
      delay+=Math.min(.1,t-last);
    last=t;
    const phase=(t-delay)%28;
    const u=T.MathUtils.smoothstep(phase,0,7)-T.MathUtils.smoothstep(phase,21.5,28);
    const x=bayX-shift*(1-ease(u)),z=start+length*u;
    const yaw=Math.atan2(length,-6*shift*u*(1-u));
    const i=Math.min(63,Math.floor(64*u));
    const distance=T.MathUtils.lerp(samples[i],samples[i+1],64*u-i);
    place(0,x,.092,z,yaw,-distance);
    for(const mesh of [paint,trim,tyres])mesh.instanceMatrix.needsUpdate=true;
    stats.taxiInBay=u===1;
    stats.taxiZ=z;
    stats.taxiWheel=distance/tyreRadius;
    // Extend the access apron to the waiting position, preserving the
    // raised zebra markings and existing roadside bollards.
    box(33,.031,origin-2.85,7.84,.044,5.91,0x44484c);
    box(33,.06,origin+.24*scale,7.74,.005,.87*scale,0x44484c);
    for(const side of [-1,1]){
      box(33+side*3.86,.065,origin-2.84,.12,.026,5.8,0xb6b8b2);
      box(33+side*3.39,.065,origin-.94,.72,.018,.12,0xe5e2ce);
    }
    for(const dz of [1.73,4.52])box(33,.058,origin-dz,.098,.007,1.41,0xe5e2ce);
    box(bayX,.046,bayZ,2.72,.051,5.51,0x43484d);
    for(const side of [-1,1]){
      box(bayX+side*1.31,.078,bayZ,.086,.009,5.42,yellow);
      box(bayX,.078,bayZ+side*2.7,2.69,.009,.092,yellow);
    }
    // A passenger gets out on the pavement side. Wait for the first
    // rush of pedestrians to pass before heading towards the lobby.
    if(phase>=9 && phase<21){
      const curb=T.MathUtils.smoothstep(phase,9,10);
      const walk=T.MathUtils.clamp((phase-11.6)/4,0,1);
      const lobby=T.MathUtils.clamp((phase-15.6)/5.4,0,1);
      const px=bayX+1.1+.2*curb-.16*walk+7.61*lobby;
      const pz=T.MathUtils.lerp(bayZ+.63,origin+.1*scale,walk);
      traveller(11,px,.092,pz,Math.PI-T.MathUtils.smoothstep(phase,15.3,15.95)*Math.PI/2,
        t,phase>=10 && phase<11.6?0:1,'passenger');
    }
  };
}

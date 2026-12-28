import * as T from './three.js';

// Keep a stable light count while walking. Fades at each influence radius
// hide changes in the nearest lights without recompiling city materials.
export function practicalLights(world){
  let state,city,road,block,fixtures=[],pool=[],tram;
  const stats={};
  function configure(s,env,main,lane){
    state=s;city=env;road=lane;block=main;
    fixtures=[];
    const total=s.preview?0:[0,2,4,7][s.quality];
    while(pool.length>total)pool.pop().removeFromParent();
    while(pool.length<total){
      const lamp=new T.PointLight(0xffcc88,0,6,2);
      pool.push(lamp);world.add(lamp);
    }
    if(!total)return;
    const add=(x,y,z,tint,power,radius,base=0,interior=false)=>
      fixtures.push({x,y,z,tint,power,radius,base,interior});
    const {entry,depth,width}=block.userData;
    let stair=0;
    for(const light of entry?.lights||[]){
      const {x,y,z,kind}=light;
      if(kind==='stair'){
        if(stair++)add(x,y,z,0xffd996,2.4,2.85,1.3,true);
        else add(x,y,z,0xffcb82,6.6,3.8,2.75,true);
      }else if(kind==='shop')add(x,y,z,0xffce8d,2.8,3.7,1.75,true);
      else add(x,y,z,0xffce97,4.35,5.08,.12,true);
    }
    if(entry){
      add(entry.x-.42,1.12,entry.z+2.01,0xffbb7d,1.29,3.1,0,true);
      if(!entry.lights?.length)add(entry.x,2.27,entry.z+.97,0xffc284,3.95,5.1,.2,true);
    }
    const site=city.userData.centreStation;
    if(site){
      const front=site.z-site.depth*.5;
      for(const side of [-1,1]){
        add(site.x+side*3.77,2.1,front-1.24,0xffc68e,21,8.5,4.7);
        add(site.x+side*2.94,.94,front-.65,0xffc690,3.5,4.46);
      }
      add(site.x,3.54,front+.18,0xffb058,37,8,2.1);
      add(site.x,7.83,front-1.09,0xffb46a,7.1,6.8);
      add(site.x,9.54,front+.75,0xf53218,1.8,3.6);
      add(site.x+3.1,4.62,front-5,0xffdb9a,11.63,12,16);
    }
    const base=depth/2;
    for(let i=-6;i<=6;i++)add(Math.min(width*.37,10)+i*24,7.48,base+5.39,0xffcf96,26,12);
    if(s.district===3)for(let i=0;i<7;i++)add(18.41+4.83*i,4.38,base+40.81,0xffebce,6,7);
    for(const l of city.userData.lights||[])add(l.x,l.y,l.z,l.color,l.power,l.radius);
    tram=base+8;
  }
  function tick(camera,night,walker,t){
    if(!pool.length)return;
    const height=block.scale.y;
    const eye=camera.position;
    const candidates=[];
    for(const f of fixtures){
      const y=f.y*(f.interior?height:1);
      const dx=eye.x-f.x,dz=eye.z-f.z;
      const score=walker?dx*dx+dz*dz+(eye.y-y)**2:
        f.interior?(f.z-block.userData.entry.z)**2+Math.abs(f.x-block.userData.entry.x):50+dx*dx+dz*dz;
      const power=T.MathUtils.lerp(f.base,f.power,night);
      if(power>.01 && score<2600)candidates.push({...f,y,score,power});
    }
    // A warm bounce from the nearest fixture lights clothing and faces.
    if(walker)candidates.push({score:.08,power:1.1+night*2.7,radius:5.7,tint:night>.51?0xffd0a6:0xffe6c6,
      x:walker.x+1.58,y:walker.y+3.56,z:walker.z+1.36});
    if(night>.03){
      let nearest=null;
      for(const car of road.userData.traffic){
        const x=car.x+Math.cos(car.angle)*(car.length*.5+.32),z=tram+car.z-Math.sin(car.angle)*(car.length*.5+.32);
        const distance=(x-eye.x)**2+(z-eye.z)**2;
        if(distance<169&&(!nearest||distance<nearest.distance))nearest={x,z,distance};
      }
      if(nearest)candidates.push({...nearest,y:.78,tint:0xffecd4,score:nearest.distance*.23,
        radius:5.83,power:night*3.2*(1-T.MathUtils.smoothstep(nearest.distance,48,169))});
    }
    candidates.sort((a,b)=>a.score-b.score);
    for(let i=0;i<pool.length;i++){
      const l=pool[i],f=candidates[i];
      if(!f){l.intensity=0;continue;}
      l.position.set(f.x,f.y,f.z);
      l.color.set(f.tint);l.distance=f.radius;
      l.intensity=f.power*(1-T.MathUtils.smoothstep(f.score,490,2600));
    }
    stats.localLights=Math.min(candidates.length,pool.length);
  }
  return {configure,tick,stats};
}

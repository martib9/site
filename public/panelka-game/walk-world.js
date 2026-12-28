import { bump } from './service.js';

// The camera and the pedestrian use the same metre-space geometry. Index
// static shapes once per edit rather than testing the drawn triangles.
export function walkWorld(s,city,block,road){
  const {width,depth}=block.userData,front=depth/2,street=front+8,origin=front+40;
  const scale=Math.min(1,(58-origin)/10.75),area=s.district,env=city.userData;
  const cell=p=>Math.floor(p/12),key=(i,j)=>i*2048+j,bins=new Map();
  function wall(x,z,w,d,h,angle=0){
    const c=Math.cos(angle),sn=Math.sin(angle);
    const dx=Math.abs(w*c/2)+Math.abs(d*sn/2)+.55,dz=Math.abs(w*sn/2)+Math.abs(d*c/2)+.55;
    const rect={x,z,w:w*.5,d:d*.5,h,c,sn};
    for(let i=cell(x-dx);i<=cell(x+dx);i++)for(let j=cell(z-dz);j<=cell(z+dz);j++){
      const n=key(i,j);
      if(!bins.has(n))bins.set(n,[]);
      bins.get(n).push(rect);
    }
  }
  wall(0,0,width,depth,block.userData.height+4);
  for(const a of [env.obstacles,env.walkWalls,block.userData.walkWalls,road.userData.walkWalls]){
    for(const b of a||[])if(!b.mapped&&!b.walkThrough)wall(b.x,b.z,b.w,b.d,b.h,b.angle);
  }
  for(const x of [-1,11])wall(x,front+24,2.89,.81,1.18);
  wall(0,front+20,4.14,1.86,1.93);
  for(const x of [8,13])wall(x,front+20,.22,2.69,3.05);
  for(const x of [9.35,11.65])wall(x,front+20,1.12,.51,2.99);
  for(let i=-9;i<=8;i++){
    const x=Math.max(-209.6,Math.min(width*.37,10)+i*24);
    for(const d of [4.3,-4.21])wall(x,street+d,.26,.26,7.63);
  }
  if(area===0)for(const d of [-4.06,4.06])wall(15.9,street+d,.13,.13,2.86);
  if(area===1)for(const pos of [-2,2])wall(width/2+12+pos,street-13,1.5,1.03,1.83);
  if(area===3)for(const pos of [0,33]){
    wall(pos,street+6.42,5.46,.17,2.69);
    wall(pos,street+5.9,3.37,.54,.73);
  }
  function floor(x,z){
    const u=(z-origin)/scale;
    if(area===2&&Math.abs(z+25.28)<2.35&&Math.abs(x)<139)return .014;
    if(area===1&&Math.abs(z-front-26.89)<4.415&&Math.abs(x+21.22)<10.5)return .014;
    if(area===3){
      if(u>=.155&&u<=4.27&&x>=16.17&&x<=49.83)return 1.465;
      if(u>=-2.157&&u<=.242&&x>=29.36&&x<=34.64)return .182+.18*Math.min(7,Math.floor((u+2.157)/.298));
    }
    if(area===1){
      if(x>=36.25&&x<=38.57&&u>=6.66&&u<=9.17)return 3.76;
      if(x>=29.43&&x<=36.275&&u>=6.71&&u<=8.31)return .206+.169*Math.min(21,Math.floor((x-29.43)/.31));
    }
    if(Math.abs(x)<210){
      const offset=Math.abs(z-street);
      if(offset>=3.8&&offset<=6)return .136;
      if(offset<3.8)return Math.max(.028,area===0?bump(x):0);
    }
    if(Math.abs(x)<width*.5+2.5&&Math.abs(z)<front+2)return .002;
    if(Math.abs(z-front-21)<1.9&&Math.abs(x-5)<1.9)return .19;
    return env.mapHeight?.(x,z)??0;
  }
  function blocked(x,z,r,y=0){
    const bucket=bins.get(key(cell(x),cell(z)));
    if(bucket)for(const b of bucket){
      if(y>b.h+r)continue;
      const dx=x-b.x,dz=z-b.z;
      const a=Math.max(0,Math.abs(b.c*dx-b.sn*dz)-b.w),d=Math.max(0,Math.abs(b.sn*dx+b.c*dz)-b.d);
      if(a*a+d*d<r*r)return true;
    }
    if(Math.abs(z-street)<12 && y<3.42){
      for(const car of road.userData.traffic){
        const dx=x-car.x,dz=z-street-car.z;
        if(Math.abs(dx)>7||Math.abs(dz)>6||y>(car.kind?3.1:1.55)+r)continue;
        const sn=Math.sin(car.angle),c=Math.cos(car.angle);
        if(Math.abs(dx*c-dz*sn)<car.length*.5+r+.11&&Math.abs(dz*c+dx*sn)<r+(car.kind?1.17:.96))return true;
      }
    }
    for(const car of env.taxis||[]){
      const dx=x-car.x,dz=z-car.z;
      if(y<1.6+r&&Math.abs(dx*car.c-dz*car.sn)<2.33+r&&Math.abs(dz*car.c+dx*car.sn)<1+r)return true;
    }
    return !!env.mapBlocked?.(x,z,r);
  }
  function clearance(from,to,r){
    const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z;
    const length=Math.hypot(dx,dy,dz),steps=Math.ceil(length/.135);
    for(let i=1;i<=steps;i++){
      const u=i/steps,x=from.x+dx*u,z=from.z+dz*u,y=from.y+dy*u;
      if(y<floor(x,z)+r||blocked(x,z,r,y))return (i-1)*length/steps;
    }
    return length;
  }
  const spawn={district:area,width,depth,x:3.1,z:front+3.26,yaw:-1.84};
  if(s.directWalk){
    // Leave the active builder on its own pavement. Direct walks open
    // towards the pavilion, across the water or along the station approach.
    if(area===1)Object.assign(spawn,{x:-17.87,z:origin-16.2,yaw:-.275,pitch:-.052});
    if(area===2)Object.assign(spawn,{x:32.34,z:-25.21,yaw:-2.043,pitch:.062});
    if(area===3)Object.assign(spawn,{x:28.2,z:origin-10.95,yaw:.37,pitch:.092});
  }
  const startX=spawn.x;
  for(let i=0;i<60;i++){
    const x=startX+Math.ceil(i*.5)*(i%2?-.74:.74);
    if(!blocked(x,spawn.z,.48)){spawn.x=x;break;}
  }
  spawn.y=floor(spawn.x,spawn.z);
  return {blocked,floor,clearance,spawn};
}

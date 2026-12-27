import * as T from './three.js';

// Share geometry across playground components and overhead line supports.
export function courtyard(group,width,depth,quality,autumn,random) {
  const posts=[],boards=[],rings=[];
  const red=0xad422e,blue=0x266177,cream=0xe0b75b,steel=0x454947;
  const up=new T.Vector3(0,1,0);
  function tube(a,b,r,color){
    const from=new T.Vector3(...a),to=new T.Vector3(...b);
    const delta=to.clone().sub(from);
    const m=new T.Matrix4().compose(from.lerp(to,.5),
      new T.Quaternion().setFromUnitVectors(up,delta.clone().normalize()),
      new T.Vector3(r,delta.length(),r));
    posts.push([m,color]);
  }
  function box(x,y,z,w,h,d,color){
    boards.push([new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z),color]);
  }
  const z=depth/2+20;
  box(1,-.032,z,22,.046,10,autumn?0x9c8356:0x958867);
  box(1,-.028,z+5.9,82,.046,1.8,0x868379);
  for(const x of [-9,11])box(x,-.025,z-1,2,.046,13.8,0x878478);
  // Two A-frames, truss, chains and a pair of timber seats.
  for(const x of [3,8])for(const side of [-1,1]){
    tube([x,0,z+side*1.35],[x,2.95,z],.085,blue);
    tube([x,1.15,z-.83],[x,1.15,z+.83],.04,cream);
  }
  tube([2.8,2.95,z],[8.2,2.95,z],.09,red);
  for(const x of [4.35,6.65]){
    for(const side of [-1,1]){
      const dx=x+side*.44;
      tube([dx,.62,z],[dx,2.93,z],.025,steel);
      tube([dx,.62,z],[dx,1.22,z],.045,red);
    }
    box(x,.62,z,1.09,.12,.48,cream);
    box(x,.85,z-.19,1.04,.4,.09,red);
  }
  // Arched climbing ladder.
  let previous;
  for(let i=0;i<=12;i++){
    const a=i*Math.PI/12,x=-5+2.05*Math.cos(a),y=1.86*Math.sin(a);
    for(const edge of [z-.85,z+.85]) if(previous)
      tube([previous.x,previous.y,edge],[x,y,edge],.066,red);
    tube([x,y,z-.85],[x,y,z+.85],.042,i%2?blue:cream);
    previous={x,y};
  }
  box(0,.08,z+1,3.8,.18,3.8,0xc0a779);
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    rings.push([new T.Matrix4().makeRotationY(a).setPosition(Math.sin(a)*2,.1,z+1+Math.cos(a)*2),[blue,red,cream,steel][i%4]]);
  }
  for(const x of [-6,6]){
    for(const dx of [-1,1])box(x+dx,.38,z+4,.12,.82,.55,steel);
    for(let i=0;i<3;i++)box(x,.5,z+3.83+i*.2,2.8,.08,.18,0x916044);
    box(x,.94,z+4.24,2.8,.37,.09,0x995033);
  }

  // Shift the play area away from the camera toolbar in the opening view.
  for(const items of [boards,posts,rings])for(const [m] of items)m.elements[12]+=5;
  const road=depth/2+8, start=Math.min(width*.37,10);
  const cables=[];
  function sag(x1,y1,z1,x2,y2,z2,sagDepth){
    const steps=quality===1?6:14;
    let last=[x1,y1,z1];
    for(let k=1;k<=steps;k++){
      const t=k/steps;
      const next=[x1+(x2-x1)*t,y1+(y2-y1)*t-4*t*(1-t)*sagDepth,z1+(z2-z1)*t];
      cables.push(...last,...next);
      last=next;
    }
  }
  for(let k=-7;k<=7;k++){
    const x=start+k*24;
    tube([x,0,road+4.3],[x,7.3,road+4.3],.072,steel);
    sag(x,7,road-4.21,x,7,road+4.3,.27);
    for(const lane of [-1.85,1.85])for(const offset of [-.32,.32]){
      const zz=road+lane+offset;
      tube([x,6.41,zz],[x,6.82,zz],.024,steel);
      tube([x,6.53,zz],[x,6.68,zz],.067,0xd1c4a4);
      if(k<7)sag(x,6.41,zz,x+24,6.41,zz,.21);
    }
  }
  const wires=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(cables,3)),
    new T.LineBasicMaterial({color:0x252928,transparent:true,opacity:.6,depthWrite:false}));
  group.add(wires);
  for(const [items,geometry] of [[boards,new T.BoxGeometry()],[posts,new T.CylinderGeometry(1,1,1,8)],[rings,new T.TorusGeometry(.34,.115,6,14)]]){
    const mesh=new T.InstancedMesh(geometry,new T.MeshLambertMaterial(),items.length);
    items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c));});
    mesh.receiveShadow=true;mesh.castShadow=quality>1;
    group.add(mesh);
  }

  // A single flock, with individually phased wing beats and banking.
  const count=quality===1?9:17;
  const body=new T.InstancedMesh(new T.SphereGeometry(1,7,5),new T.MeshLambertMaterial({color:0x3c4149}),count);
  const wing=new T.BufferGeometry();
  wing.setAttribute('position',new T.Float32BufferAttribute([
    0,0,.1, .24,.015,.1, .46,-.04,-.11, 0,0,.1, .46,-.04,-.11, .13,0,-.12
  ],3));
  wing.computeVertexNormals();
  const wings=new T.InstancedMesh(wing,new T.MeshLambertMaterial({color:0x585965,side:T.DoubleSide}),count*2);
  group.add(body,wings);
  for(const mesh of [body,wings]){
    mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  const birds=Array.from({length:count},()=>[random()*7-3.5,random()*2,random()*4]);
  const bodyScale=new T.Vector3(.085,.085,.20),wingScale=new T.Vector3();
  const pose=new T.Object3D(),m=new T.Matrix4(),rotation=new T.Matrix4();
  return (camera,time,height)=>{
    wires.material.opacity=T.MathUtils.clamp(1.05-camera.position.length()*.006,.12,.73);
    const phase=time%23;
    birds.forEach(([dx,dy,lag],i)=>{
      const t=Math.max(0,phase-lag*.24);
      const a=t/22*Math.PI*2;
      const lift=Math.min(1,t/2,(22-t)/2);
      const spread=Math.max(0,Math.min(1,lift));
      pose.position.set(dx+23*Math.sin(a)+dx*spread,
        height+.53+(dy+6+4*Math.sin(a*2))*spread,
        depth/2-1.6+20*(1-Math.cos(a))+lag*spread);
      if(t>=22)pose.position.set(dx,height+.53,depth/2-1.6);
      pose.rotation.set(0,Math.PI/2-a,.28*spread);
      pose.updateMatrix();
      body.setMatrixAt(i,m.copy(pose.matrix).scale(bodyScale));
      for(const side of [0,1]){
        const flap=.9*Math.sin(t*29+i)*spread;
        rotation.makeRotationZ(flap).scale(wingScale.set(.15+.85*spread,1,1));
        if(side)rotation.premultiply(m.makeRotationY(Math.PI));
        wings.setMatrixAt(2*i+side,m.multiplyMatrices(pose.matrix,rotation));
      }
    });
    body.instanceMatrix.needsUpdate=wings.instanceMatrix.needsUpdate=true;
  };
}

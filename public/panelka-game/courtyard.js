import { taxiBay } from './taxi-bay.js';
import { stonework } from './surfaces.js';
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
    const mesh=new T.InstancedMesh(geometry,stonework(new T.MeshLambertMaterial()),items.length);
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

// A small articulated rig in metres. Clothing, hands, shoes and faces share
// one instanced mesh. Each figure follows a path at its own stride cadence.
export function residents(group,s,width,depth) {
  const mobile=s.quality===1, count=mobile?20:36;
  const capacity=count+24+(mobile?10:18);
  const forms=new T.InstancedMesh(new T.SphereGeometry(1,mobile?6:8,mobile?4:6),
    new T.MeshLambertMaterial(),capacity*32);
  forms.frustumCulled=false;
  forms.instanceMatrix.setUsage(T.DynamicDrawUsage);
  if(s.night){
    forms.material.onBeforeCompile=shader=>{
      shader.uniforms.street={value:new T.Vector2(depth/2+5.4,Math.min(width*.37,10))};
      shader.vertexShader='uniform vec2 street; varying float lamp;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec2 delta=instanceMatrix[3].xz-street.yx;
        delta.x=mod(delta.x+12.,24.)-12.;
        lamp=exp(-dot(delta,delta)*.023)*(.6+.4*normal.y);
      `);
      shader.fragmentShader='varying float lamp;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight+=diffuseColor.rgb*vec3(.92,.56,.27)*lamp;
        #include <opaque_fragment>
      `);
    };
  }
  group.add(forms);
  const shadows=new T.InstancedMesh(new T.CircleGeometry(1,12).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0x151423,transparent:true,opacity:.27,depthWrite:false}),capacity);
  const shade=document.createElement('canvas');
  shade.width=shade.height=96;
  const pen=shade.getContext('2d'),g=pen.createRadialGradient(48,48,1,48,48,48);
  for(const [p,c] of [[0,'#ffffff'],[.3,'#ffffffb0'],[.72,'#ffffff31'],[1,'#ffffff00']])g.addColorStop(p,c);
  pen.fillStyle=g;pen.fillRect(0,0,96,96);
  shadows.material.map=new T.CanvasTexture(shade);
  shadows.material.opacity=.79;
  shadows.renderOrder=2;
  shadows.frustumCulled=false;
  group.add(shadows);
  const cloth=[0x903d32,0x354651,0xd39844,0x455448,0x292b37,0x9b7c65,0x738a97,0x5d4558];
  const skin=[0xc99471,0xe3b48e,0x976548,0xd9a17c];
  const hair=[0x33231a,0x5d4035,0xa4845e,0x292728];
  const root=new T.Matrix4(),local=new T.Matrix4(),pose=new T.Object3D();
  const color=new T.Color(), play=depth/2+20;
  const origin=depth/2+40, scale=Math.min(1,(58-origin)/10.75);
  const wet=s.rain && s.season!==2;
  const props=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),112);
  props.frustumCulled=false;
  props.setColorAt(0,new T.Color(0xffffff));
  group.add(props);
  const canopies=wet && new T.InstancedMesh(new T.SphereGeometry(1,10,3,0,Math.PI*2,0,Math.PI/2),
    new T.MeshLambertMaterial({side:T.DoubleSide,flatShading:true}),capacity);
  if(canopies){
    canopies.frustumCulled=false;
    group.add(canopies);
  }
  let index=0,umbrellas=0,objects=0,actors=0;
  function box(x,y,z,w,h,d,c,turn=0){
    pose.position.set(x,y,z);
    pose.rotation.set(0,turn,0);
    pose.scale.set(w,h,d);
    pose.updateMatrix();
    props.setMatrixAt(objects,local.multiplyMatrices(root,pose.matrix));
    props.setColorAt(objects++,color.set(c));
  }
  function umbrella(i){
    pose.position.set(.13,1.97,.16);
    pose.rotation.set(.05,0,.08);
    pose.scale.set(.615,.27,.615);
    pose.updateMatrix();
    canopies.setMatrixAt(umbrellas,local.multiplyMatrices(root,pose.matrix));
    canopies.setColorAt(umbrellas++,color.set([0x304966,0xb64037,0x243330,0xdd9c2c,0x443545][i%5]));
    part(.214,1.75,.175,.014,.525,.014,0x222226);
  }
  function part(x,y,z,rx,ry,rz,c,tilt=0){
    pose.position.set(x,y,z);
    pose.rotation.set(tilt,0,0);
    pose.scale.set(rx,ry,rz);
    pose.updateMatrix();
    forms.setMatrixAt(index,local.multiplyMatrices(root,pose.matrix));
    forms.setColorAt(index,color.set(c));
    index++;
  }
  function person(i,x,y,z,yaw,scale,phase,child=false,kick=0,walking=1,action='') {
    const hero=action==='player';
    const player=group.userData.cast?.player;
    if(!hero&&player&&group.userData.cast.inCamera(x,z,.58))return;
    if(!hero&&player&&Math.abs(player.y-y)<1.2){
      const dx=x-player.x,dz=z-player.z,dist=Math.hypot(dx,dz);
      if(dist<1.46){
        // Keep a consistent passing side for the whole approach.
        const side=(i%2?1:-1)*.84*(1-T.MathUtils.smoothstep(dist,.38,1.46));
        if(Math.abs(Math.cos(yaw))>.7)x+=side;
        else z+=side;
        const sep=Math.hypot(x-player.x,z-player.z);
        if(sep<.65){
          x=player.x+(x-player.x)*.65/Math.max(.001,sep);
          z=player.z+(z-player.z)*.65/Math.max(.001,sep);
        }
      }
    }
    const stride=Math.sin(phase)*walking,lift=Math.abs(Math.cos(phase))*walking;
    const cover=wet && !child && !action && i%3!==0;
    const shirt=child?[0xdd5242,0xf6c02f,0x497dbf,0xca4565,0x248278][i-count]:cloth[(i*3)%8];
    const pants=i%2?0x22334b:0x343338, face=skin[i%4];
    root.makeRotationY(yaw).setPosition(x,y+.028*scale*lift,z);
    root.scale(pose.scale.setScalar(scale));
    shadows.setMatrixAt(actors++,local.makeScale(.45*scale,1,.42*scale).setPosition(x,y+.015,z));
    const cast=group.userData.cast;
    if(!child && cast?.actor(i,x,y,z,yaw,scale,hero?phase:phase/(2*Math.PI),walking,hero)){
      if(cover)umbrella(i);
      if(action==='bag'){
        box(-.308,.604,.04,.235,.313,.32,0xc09760);
        for(const zOff of [-.066,.12])box(-.308,.805,zOff,.014,.194,.015,0x927966);
      }
      return;
    }
    const heavy=s.season===2;
    part(0,1.18,0,heavy?.265:.227,.365,heavy?.181:.148,shirt);
    part(0,1.39,.015,.254,.142,.144,shirt);
    part(0,.965,0,.207,.142,.14,pants);
    part(0,1.53,0,.078,.115,.08,face);
    part(0,1.67,.02,.114,.146,.119,face);
    const crown=heavy?cloth[(i+2)%8]:hair[i%4];
    part(0,1.763,-.004,.127,.087,.139,crown);
    if(!mobile){
      // Keep brows, nose and the hairline legible when the camera is at
      // shoulder height. The low tier uses the head silhouette alone.
      part(0,1.685,-.056,.116,i%4===1?.146:.087,.089,hair[i%4]);
      for(const side of [-1,1])part(side*.048,1.687,.124,.021,.011,.014,0x42322b);
      part(0,1.655,.135,.021,.035,.025,face);
    }
    if(cover)umbrella(i);
    if(i%3===0)part(0,1.24,-.174,.17,.22,.077,0x473b32);
    if(heavy)part(0,1.49,0,.154,.075,.148,cloth[(i+3)%8]);
    for(const side of [-1,1]){
      const thigh=side*stride*.43+(side===1?kick:0);
      const shin=thigh-.62*walking*Math.max(0,side*Math.cos(phase));
      const ax=side*.105,knee=.94-.425*Math.cos(thigh),kz=.425*Math.sin(thigh);
      part(ax,(.94+knee)/2,kz/2,.103,.257,.107,pants,-thigh);
      const foot=Math.max(.083,knee-.432*Math.cos(shin)),fz=kz+.432*Math.sin(shin);
      part(ax,(knee+foot)/2,(kz+fz)/2,.077,.251,.082,pants,-shin);
      part(ax,foot-.01,fz+.047,.086,.073,.15,i%3?0x242329:0xc2bbb1);
      const holding=action==='hold' && side===1;
      const carrying=action==='bag' && side===-1;
      const raised=cover && side===1;
      const arm=holding?1.1:raised?.15:-side*stride*(carrying?.12:.43);
      const ex=side*.255,ey=1.39-.3*Math.cos(arm),ez=.3*Math.sin(arm);
      part(ex,1.39-(1.39-ey)*.5,ez*.5,.076,.187,.079,shirt,-arm);
      const elbow=raised?2.54:carrying?.14:arm+.38;
      const hy=ey-.266*Math.cos(elbow),hz=ez+.266*Math.sin(elbow);
      part(ex,(hy+ey)/2,(hz+ez)/2,.062,.157,.068,s.season===0?face:shirt,-elbow);
      part(ex,hy,hz,.054,.072,.054,face);
      if(carrying){
        for(const zOff of [-.095,.095])part(-.32,hy-.1,hz+zOff,.017,.155,.018,0xa78358);
        box(-.335,hy-.32,hz,.237,.34,.382,0xbb925c);
        part(-.335,hy-.11,hz-.09,.06,.23,.055,0xe3aa54,-.22);
        part(-.338,hy-.113,hz+.09,.103,.106,.102,0x629143);
        part(-.365,hy-.104,hz+.019,.062,.061,.071,0xca4f37);
      }
    }
  }
  const stats=group.userData.stats={walkers:count,children:5};
  const {lerp,clamp,smoothstep}=T.MathUtils;
  function traveller(i,x,y,z,yaw,t,walking=1,action=''){
    person(count+5+i,x,y,z,yaw,.89+.031*(i%6),t*6.02+i,false,0,walking,action);
  }

  const taxis=s.district===1 || s.district===2
    ? taxiBay(group,s,origin,scale,box,traveller,stats) : null;

  // On the landing a neighbour draws the door outwards, holds it for a
  // shopper and walks away. A manually opened door always stays open.
  function shopping(t,entry,storeyHeight){
    const cycle=t%22, level=storeyHeight/300;
    const x=entry?.x??(s.entrances%2?0:width/s.entrances*.5);
    const z=entry?.z??depth/2-1.15;
    const approach=depth/2+1.49;
    const arrived=clamp((cycle-6)/(approach-z+.22),0,1);
    const done=6+approach-z+.22;
    const hold=smoothstep(cycle,4.7,6)-smoothstep(cycle,done+.4,done+1.85);
    const step=h=>level*(.13*(1-smoothstep(h,1.52,1.71))+.11*(1-smoothstep(h,1.24,1.46)));
    if(hold>0 && !entry?.open){
      const turn=hold*1.19;
      root.makeScale(1,level,1).setPosition(x,0,z);
      box(0,1.27,.335,1.42,2.035,.053,s.night?0xe5a05c:0x493729);
      box(0,1.99,.375,1.23,.31,.024,0xefcb87);
      const leafX=.71-.71*Math.cos(turn),leafZ=.431+.71*Math.sin(turn);
      box(leafX,1.27,leafZ,1.42,2.05,.072,0x284746,turn);
      box(leafX-.54*Math.cos(turn),1.25,leafZ+.54*Math.sin(turn)+.071,.066,.46,.075,0xb6b9b1,turn);
    }
    const route=lerp(approach,z-.14,arrived);
    if(arrived<1)traveller(0,x-.205-Math.max(0,6-cycle)*1.25,step(route-z),route,
      Math.PI/2+smoothstep(cycle,5.75,6.18)*Math.PI/2,t,1,'bag');
    const leaving=Math.max(0,cycle-done-1.5);
    const along=Math.max(0,leaving-(approach-z-1.26));
    const landing=Math.min(approach,z+1.26+leaving);
    const reach=hold>.1?'hold':'stand';
    traveller(1,x+.87+along*1.26,step(landing-z),landing,
      -Math.PI*.5+Math.PI*.5*smoothstep(leaving,0,.4)+Math.PI*.5*smoothstep(along,0,.42),t,
      smoothstep(leaving,0,.22),reach);
    stats.holdingDoor=hold>.8;
    stats.groceries=arrived<1;
  }

  // Follow the gaps between the eight columns and descend all five steps.
  // Pairs pause to talk in the square, then leave to either side.
  function theatre(t,minutes){
    const groups=(mobile?3:5)+(minutes>=1020 && minutes<1350?(mobile?2:4):0);
    for(let i=0;i<groups;i++){
      const side=i%2?1:-1, bay=(i+2)%7-3;
      const phase=(t+i*5.36)%49;
      const out=smoothstep(phase,19,24);
      const toTaxi=i<3;
      const pickup=smoothstep(phase,21,29);
      if(toTaxi && phase>30.4)continue;
      const z=toTaxi?lerp(lerp(-75.82,-60,Math.min(1,phase/14)),-51.87,pickup)
        :lerp(lerp(-75.82,-62.2+(i%3)*1.6,Math.min(1,phase/14)),-56+side*1.38,out);
      const exit=Math.max(0,phase-23);
      let y=.018;
      for(let j=0;j<5;j++)y+=(j?.23:.26)*(1-smoothstep(z,-65.62-j*.31,-65.39-j*.31));
      for(const partner of [-1,1]){
        const x=22+bay*5.13+partner*.67+(toTaxi?(bay===1?.26:-.28)*pickup:side*exit*1.16);
        const chat=smoothstep(phase,13,14)*(1-smoothstep(phase,toTaxi?20.5:18.64,toTaxi?21.1:19.1));
        const yaw=-partner*Math.PI*.48*chat+(toTaxi?0:side*Math.PI*.5*smoothstep(phase,22.64,23.32));
        traveller(i*2+(partner+1)/2,x,y,z,yaw+.06*Math.sin(t+i),t,toTaxi && phase>29?0:1-chat,
          z< -66?'shelter':'');
      }
    }
    stats.theatreVisitors=actors-count-5;
  }

  // The crossing links the two office lobbies across their service lane.
  // Separate lanes let the two queues empty without entering ring traffic.
  function crossing(t){
    root.identity();
    const phase=t%28, green=phase>=9 && phase<21, n=mobile?3:5;
    for(let j=-5;j<=5;j++)box(33+j*.702,.069,origin+1.67*scale,.35,.013,2.63*scale,0xe3ded3);
    for(const side of [-1,1]){
      const pole=33+side*4.44;
      box(pole,1.12,origin+3.24*scale,.09,2.22,.09,0x3e4543);
      box(pole,2.16,origin+3.24*scale,.29,.49,.28,0x202426);
      box(pole,green?2.05:2.27,origin+3.24*scale,.31,.145,.297,green?0x24de87:0xea4d31);
    }
    let waiting=0;
    for(const side of [-1,1])for(let i=0;i<n;i++){
      const a=phase-i*.96;
      if(a<0 || phase>20+i*.94)continue;
      const queue=4.61+i*.92;
      const approach=Math.min(1,a/5.5);
      const progress=clamp((phase-9-i*.18)/(11+i*.76),0,1);
      const dx=lerp(lerp(11.25,queue,approach),-11.25,progress);
      const lane=1.36+side*.76;
      const z=lerp(.13,lane,1-smoothstep(Math.abs(dx),5.41,6.37));
      const stopped=approach===1 && progress===0;
      if(stopped)waiting++;
      traveller(i*2+(side+1)/2,33+side*dx,.076,origin+z*scale,-side*Math.PI/2,
        t,stopped?0:1,Math.abs(dx)>6?'shelter':'');
    }
    stats.officeQueue=waiting;
    stats.pedestrianGreen=green;
  }

  // Same 52-second timetable as the two-car train. Use both inner doors,
  // pass inside the yellow line and fan out after the central stairs.
  function commuters(t){
    let active=0;
    for(let i=0;i<(mobile?8:14);i++){
      const side=i%2?1:-1;
      const elapsed=(t-15-i*.81)%52;
      if(elapsed<0 || elapsed>34)continue;
      const start=i%2?36.3:29.7;
      const lane=32+side*.72;
      const turn=2.2+Math.abs(lane-start)/1.31;
      let x=start,z=4.49,y=1.48,yaw=Math.PI,action='shelter';
      if(elapsed<2.2)z=lerp(4.49,1.48,elapsed/2.2);
      else if(elapsed<turn){
        x=lerp(start,lane,(elapsed-2.2)/(turn-2.2));
        yaw=-side*Math.PI/2;
        z=1.48;
      }else{
        const down=elapsed-turn;
        x=lane;
        z=1.48-1.19*down;
        y=.034+1.44*clamp((z+2.15)/2.35,0,1);
        if(z< -2.15){
          action='';
          const distance=(-2.15-z)*1.18;
          z=-2.15-Math.min(21,distance)/scale;
          x+=smoothstep(distance,0,4);
          if(distance>21){
            x+=side*(distance-21);
            yaw=side*Math.PI/2;
          }
        }
      }
      traveller(i,x,y,origin+z*scale,yaw,t,1,action);
      active++;
    }
    stats.commuters=active;
  }


  return (time,minutes=s.minutes,entry,storeyHeight=s.height)=>{
    index=umbrellas=actors=objects=0;
    const player=group.userData.cast?.player;
    if(player && player.arm>.76){
      const {x,y,z,yaw,stride,running,speed}=player;
      person(count+55,x,y,z,yaw,1,stride/(running?2.54:1.55),false,0,Math.min(1,speed*3),'player');
    }
    for(let i=0;i<count;i++){
      const side=i%2?1:-1, direction=i%4<2?1:-1;
      const speed=1.02+((i*13)%7)*.09;
      const distance=time*speed;
      const x=direction*((i*37.19+distance+62)%124-62);
      const z=depth/2+8+side*(4.62+(direction+1)*.43);
      // Keep away from the back of the bus shelter and the waiting area.
      const pavement=s.district===3 && side>0?
        lerp(z,depth/2+12.42,1-smoothstep(Math.min(Math.abs(x),Math.abs(x-33)),3,6)):z;
      person(i,x,.135,pavement,direction*Math.PI/2,.89+(i%6)*.035,distance*4.55+i,
        false,0,1,s.district===0 && i%7===0?'bag':'');
    }
    if(s.district===2){
      // A pair of uninterrupted pedestrian lanes along the promenade.
      for(let k=0;k<(mobile?7:13);k++){
        const d=k%2?-1:1, dist=time*(.87+(k%4)*.123);
        const x=d*((dist+19.73*k+114)%228-114);
        person(count+27+k,x,.014,-25.5+d*.776,d*Math.PI/2,.917+(k%5)*.032,dist*4.32+k);
      }
    }else if(s.district===1){
      for(let k=0;k<(mobile?3:6);k++){
        const dir=k%2?-1:1,dist=time*(1.11+(k%3)*.131);
        const x=dir*((dist+k*13.82+38)%76-38);
        const z=depth/2+25.8+dir*.42;
        person(count+27+k,x,.014,z,dir*Math.PI/2,.92+(k%4)*.041,dist*4.31+k);
      }
    }
    // Two children trade a ball, three follow a loop around the sandpit.
    const ball=Math.sin(time*1.78);
    for(let i=0;i<2;i++){
      const side=i?1:-1;
      person(count+i,5+side*2.35,0,play-2.95,-side*Math.PI/2,.68,
        .15*Math.sin(time*4),true,.78*Math.pow(Math.max(0,side*ball),18));
    }
    for(let i=0;i<3;i++){
      const a=time*.82+i*2.094;
      person(count+2+i,5+2.55*Math.cos(a),0,play+1+2.4*Math.sin(a),-a,.62+i*.036,time*11+i,true);
    }
    root.identity();
    part(5+1.98*ball,.145+.34*(1-ball*ball),play-2.94,.145,.145,.145,0xe0ded2);
    taxis?.(time);
    if(s.district===0)shopping(time,entry,storeyHeight);
    if(s.district===1)theatre(time,minutes);
    if(s.district===2)crossing(time);
    if(s.district===3){
      if(minutes<60 || minutes>=300)commuters(time);
      else stats.commuters=0;
    }
    stats.umbrellas=umbrellas;
    group.userData.cast?.end();
    forms.count=index;shadows.count=actors;props.count=objects;
    forms.instanceMatrix.needsUpdate=shadows.instanceMatrix.needsUpdate=true;
    forms.instanceColor.needsUpdate=true;
    props.instanceMatrix.needsUpdate=true;
    if(props.instanceColor)props.instanceColor.needsUpdate=true;
    if(canopies){
      canopies.count=umbrellas;
      canopies.instanceMatrix.needsUpdate=canopies.instanceColor.needsUpdate=true;
    }
  };
}

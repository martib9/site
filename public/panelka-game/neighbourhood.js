import { casing, dressed } from './joinery.js';
import { building, roomMaterial } from './building.js';
import { mapDistrict } from './geography.js';
import { stonework } from './surfaces.js';
import * as T from './three.js';

// Each facade tile spans 16 bays and 16 storeys. The night mask lights
// the panes independently of the concrete and its directional lighting.
const atlases = new Map();
function facade(night,area) {
  let seed=381;
  const random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const key=area*2+Number(night);
  if (!atlases.has(key)) {
    const surfaces = [0,1].map(() => {
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=1024;
      return canvas.getContext('2d');
    });
    const [c,lights]=surfaces;
    c.fillStyle='#504d4a'; c.fillRect(0,0,1024,1024);
    for(let i=0;i<16;i++) for(let j=0;j<16;j++){
      const x=i*64,y=j*64, balcony=i%5===1 || i%5===2;
      const lit=random()<(night?.39:.18);
      const shade=177+random()*51;
      c.fillStyle='rgb('+shade+','+(shade-5)+','+(shade-14)+')';
      c.fillRect(x+1,y+1,63,63);
      c.fillStyle='#0002';c.fillRect(x+8,y+13,45,37);
      c.fillStyle='#c2bcae';c.fillRect(x+11,y+12,42,35);
      c.fillStyle=random()<.35?'#38444b':'#536473';
      c.fillRect(x+13,y+14,38,31);
      // At skyline distances a baked curtain, pelmet and threshold
      // approximate the interior shader at a few pixels per window.
      c.fillStyle=random()>.48?'#eedbc13d':'#d6dde144';
      c.fillRect(x+13,y+14,random()*12,31);c.fillRect(x+44,y+14,7,31);
      c.fillStyle='#14192263';c.fillRect(x+13,y+14,38,5);
      c.fillRect(x+13,y+14,3,31);
      if(random()<.18){
        c.fillStyle='#131b2599';c.fillRect(x+35,y+49,19,12);
        c.fillStyle='#ddd9cb';c.fillRect(x+34,y+48,17,10);
        c.fillStyle='#564e43';c.fillRect(x+41,y+49,8,7);
      }
      if(lit){
        lights.fillStyle=['#ffd598','#ed8841','#fff1bb','#95afc0'][Math.floor(random()*4)];
        lights.fillRect(x+13,y+14,38,31);
        lights.fillStyle='#0006';lights.fillRect(x+13,y+14,random()*14,31);
        lights.fillRect(x+13,y+36,38,9);lights.fillRect(x+22,y+32,9,6);
      }
      for(const ctx of surfaces){
        ctx.fillStyle=ctx===c?'#bdb7ad':'black';
        ctx.fillRect(x+26,y+14,2,31);
        ctx.fillRect(x+13,y+22,13,2);
        if(balcony && area!==1 && area!==2){
          ctx.fillStyle=ctx===c?'#353634':'black';ctx.fillRect(x,y+40,64,24);
          ctx.fillStyle=ctx===c?(random()<.4?'#90857b':'#758480'):'black';
          ctx.fillRect(x+1,y+42,62,15);
          ctx.fillStyle='#0004';
          for(let k=1;k<5;k++)ctx.fillRect(x+12*k,y+42,1.3,15);
          ctx.fillStyle='#0f11142e';ctx.fillRect(x,y,64,7);
          ctx.fillRect(x+55,y,8,43);
        }
      }
      if(area===1){
        c.fillStyle='#efe1c7'; c.fillRect(x,y+53,64,5);
        c.fillStyle='#615345';c.fillRect(x,y+58,64,2);
        c.fillStyle='#eee1cb';c.fillRect(x+6,y+6,52,5);
        c.fillRect(x+7,y+11,4,36);c.fillRect(x+53,y+11,4,36);
        c.fillStyle='#c2ab8f';c.fillRect(x+6,y+46,52,4);
      }else if(area===2){
        c.fillStyle=i%4?'#365469':'#1c3545';c.fillRect(x,y,63,61);
        c.fillStyle='#9fb7c4';c.fillRect(x,y,2,64);c.fillRect(x,y+54,64,3);
        c.fillStyle='#b8d2de33';c.fillRect(x+2,y,random()*53,51);
      }else if(area===3 && i%5===0){
        c.fillStyle=j%6===0?'#384452':'#c56143';c.fillRect(x,y,10,64);
      }
      for(let k=0;k<12;k++){
        c.fillStyle='#3020000e';c.fillRect(x+random()*64,y+46,random()*4,random()*18);
      }
    }
    atlases.set(key,surfaces.map(ctx=>ctx.canvas));
  }
  return atlases.get(key).map(canvas=>{
    const texture=new T.CanvasTexture(canvas);
    texture.colorSpace=T.SRGBColorSpace;
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    return texture;
  });
}

export function neighbourhood(group,width,depth,s,random) {
  const {night,district:area}=s;
  const [map,emissiveMap]=facade(night,area);
  const obstacles=group.userData.obstacles??=[];
  const {models:buildings,total}=mapDistrict(group,s,map,emissiveMap,width,depth);
  // Keep the central lot resizable. Its flanking blocks sit between the
  // courtyard street, park and school, inside the reserved site.
  for(const sign of [-1,1]){
    const h=area===1?18:area===2?54:3*(9+sign*2);
    buildings.push({x:sign*(width/2+62),z:0,w:51,d:15,h,a:0});
    if(width<90)buildings.push({x:sign*125,z:0,w:31,d:14,h:h*.8,a:0});
    if(area!==3 || sign<0)buildings.push({x:sign*111,z:46,w:38,d:14,h,a:0});
  }
  const series=[
    [2,0,6,1,4,7,5,8,3],
    [12,13,12,12,13],
    [10,10,11,10,11],
    [9,1,6,5,2,7]
  ][area];
  const finishes=[
    [0,1,2,10,3,14,11],
    [0,8,10,3,14],
    [6,11,1,14,5,13],
    [1,14,10,9,3]
  ][area];
  for(const [i,b] of buildings.entries()){
    const {x,z,w,d,h,a}=b;
    const r=Math.hypot(x,z);
    const type=series[(i*7+Math.round(Math.abs(x+z)*.11))%series.length];
    const entrances=Math.max(1,Math.round(w/(area===2?19:16)));
    const neighbour=building({...s,type,entrances,neighbour:i+1,
      simplifyTrim:r>105 || s.quality===2,open:0,shop:s.quality>1&&Math.abs(z)<3&&r<110,
      lights:night?34+(i*13)%31:12+(i*19)%23,worn:area!==2 && i%4!==1,
      finish:finishes[(i*11+Math.abs(Math.round(z/4)))%finishes.length],
      floors:Math.round(h/3),height:area===1?346:300});
    neighbour.position.set(x,0,z);
    neighbour.rotation.y=-a+(z>0?Math.PI:0);
    neighbour.scale.x=w/neighbour.userData.width;
    neighbour.scale.z=d/neighbour.userData.depth;
    group.add(neighbour);
    obstacles.push({x,z,mapped:!!b.mapped,w:Math.abs(w*Math.cos(a))+Math.abs(d*Math.sin(a))+1,
      d:Math.abs(w*Math.sin(a))+Math.abs(d*Math.cos(a))+1,h:neighbour.userData.height+(area===1?9:5)});
  }
  group.userData.neighbours=buildings.length+total;
  group.userData.detailed=buildings.length;
}

// Non-interactive amenities occupy their own plots off the main street.
export function amenities(group,s,width,depth){
  const panes=[],frames=[],boxes=[],snow=s.season===2;
  const put=(x,y,z,w,h,d,c)=>boxes.push([new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z),c]);
  // Continuous pavements join the station, plaza, park and service
  // doors. The live carriageway occupies the centre of its own strip.
  for(const side of [-1,1]){
    put(side*(width/2+21),-.03,-2,2,.054,29,0x93938b);
    put(side*59,-.03,34,2,.054,33,0x989588);
    put(side*91,-.029,33,108,.052,2.3,0x928d82);
  }
  put(0,-.029,depth/2+35,107,.052,8,0x958f84);
  put(-25,-.028,depth/2+26,3,.054,14,0x8e8c85);
  put(32,-.028,depth/2+26,3,.054,14,0x8e8c85);
  function venue(x,z,w,levels,kind){
    const mall=kind===2,face=z<0?1:-1;
    const h=levels*3.65,front=z+face*8;
    const tint=[0xa76850,0xecc775,0x536673][kind];
    const lights=group.userData.lights??=[];
    for(const side of [-1,1])lights.push({x:x+side*2.08,y:2.68,z:front+face*2.11,
      color:mall?0xc2e3ff:0xffdfaa,power:4.7,radius:5.24});
    group.userData.obstacles.push({x,z,w,d:19,h:h+1.5});
    put(x,h/2,z,w,h,16,tint);
    put(x,h+.26,z,w+.8,.52,16.8,snow?0xf9fcff:0x625e55);
    put(x,.32,z,w+.34,.64,16.34,0x504b43);
    put(x,.71,z,w+.4,.14,16.4,0xb7b2ab);
    put(x,h-.16,z,w+.58,.18,16.58,0x3c4748);
    const frame=mall?0x303f49:kind===1?0xeee9d9:0xd9d3c4;
    for(const a of [-1,1])for(const b of [-1,1]){
      const u=x+a*(w*.5-.19),v=z+b*8.15;
      put(u,h*.5,v,.42,h,.45,frame);
      put(u,h*.5,v+b*.27,.128,h,.118,0x535e5e);
      for(let f=0;f<levels;f++)put(u,f*3.65+1,v+b*.27,.172,.07,.19,0x2d3034);
    }
    // Returns, window reveals and projecting sills also cover the end
    // elevations, visible from the street when looking past either corner.
    for(let side=0;side<4;side++){
      const angle=Math.PI*side/2, nx=Math.sin(angle),nz=Math.cos(angle);
      const span=side%2?16:w, bays=Math.round(span/3.25);
      const windowWidth=span/bays-.44;
      const place=(dx,y,d)=>[x+dx*nz+(side%2?w/2:8)*nx+d*nx,y,z-dx*nx+(side%2?w/2:8)*nz+d*nz];
      const detail=(dx,y,d,sw,sh,sd,c)=>put(...place(dx,y,d),side%2?sd:sw,sh,side%2?sw:sd,c);
      for(let f=0;f<levels;f++){
        const y=2.14+f*3.65;
        detail(0,y+1.38,.04,span,.24,.31,0xcac1ae);
        for(let j=0;j<bays;j++){
          const dx=span*((j+.5)/bays-.5);
          const id=side*71+f*37+j*11+kind*113;
          detail(dx,y,.06,windowWidth+.23,2.38,.17,0xc4c1b6);
          detail(dx,y-1.16,.19,windowWidth+.31,.11,.44,snow?0xf9fcff:0x8e8d85);
          if((!f&&(s.quality>1||side===(face===1?0:2)))||s.quality===3){
            const rim=new T.Matrix4().makeRotationY(angle)
              .scale(new T.Vector3(windowWidth*1.059,2.273,.165)).setPosition(...place(dx,y,.164));
            frames.push([rim,frame]);
            detail(dx,y+.58,.239,windowWidth,.067,.117,frame);
            detail(dx,y,.263,.071,2.1,.12,frame);
            if(!mall)for(const d of [-1,1])detail(dx+d*windowWidth*.239,y,.243,.059,2.08,.09,frame);
          }
          if(mall)detail(dx-span/bays*.49,y-.23,.22,.21,3.65,.53,frame);
          const lit=!f?5+kind:Number(s.night && (id%11<(mall?8:2)));
          const m=new T.Matrix4().makeRotationY(angle)
            .scale(new T.Vector3(windowWidth,2.14,1)).setPosition(...place(dx,y,.16));
          panes.push([m,new T.Color().setRGB(lit,(id%13)/13,(id%7)/7)]);
          if(kind===1)detail(dx,y-1.42,.09,windowWidth+.15,.39,.2,[0x588f93,0xe9845b,0x8c9464][j%3]);
        }
      }
    }
    for(let j=0;j<3;j++){
      const dx=x+(j-1)*w*.31;
      put(dx,h+1,z,3.8,1.16,2.2,0x797976);
      put(dx,h+1.61,z,4.1,.14,2.42,snow?0xf9fcff:0x484847);
      for(let k=0;k<4;k++)put(dx,h+.68+k*.19,z+1.12,2.65,.094,.1,0x464646);
    }
    const entry=(dx,y,d,w,h,b,c)=>put(x+dx,y,front+face*d,w,h,b,c);
    entry(0,1.42,.35,5,2.84,.85,0x20343c);
    // Glazed vestibule, kick plates, push rails and cantilevered canopy.
    for(let i=0;i<4;i++){
      const u=(i-1.5)*1.156;
      entry(u,1.48,.806,1.135,2.6,.126,frame);
      entry(u,1.57,.867,.98,2.19,.084,0x2c363d);
      entry(u,1.68,.915,.919,1.92,.039,0x516875);
      const pane=new T.Matrix4().makeRotationY(face===1?0:Math.PI).scale(new T.Vector3(.914,1.88,1))
        .setPosition(x+u,1.68,front+face*.942);
      panes.push([pane,new T.Color().setRGB(kind+8,(face===1?i:3-i)*.25,.11*i+.28)]);
      entry(u,.46,.932,1,.256,.068,0x828887);
      entry(u,2.24,.963,1,.058,.068,frame);
      entry(u,1.15,.968,1,.08,.096,frame);
      entry(u+(i%2?.39:-.39),1.27,1.018,.047,.51,.093,0xd1cdc1);
      entry(u,1.76,.964,.28,.18,.054,kind===1?0xe9b756:0xc2b59b);
    }
    for(const side of [-1,1]){
      entry(side*2.7,1.45,.66,.36,2.98,.61,frame);
      entry(side*3,.326,2.84,.39,.69,.38,0x51565a);
      entry(side*2.65,.91,2.57,.074,.059,3.14,0x353c3e);
      for(const d of [1.32,2.58,3.99])entry(side*2.65,.49,d,.071,.91,.071,0x373f43);
    }
    for(let i=0;i<3;i++){
      entry(0,.044+.08*i,2.26-i*.165,6.42-.2*i,.09,3.65-i*.33,0x9c998f);
      entry(0,.087+.08*i,4.059-i*.33,6.32-.2*i,.026,.057,0x44484b);
    }
    entry(0,3.09,3.22,7.14,.36,.19,mall?0x36434c:0x8e5140);
    entry(0,3.235,3.32,7.19,.043,.059,0xbfb8ab);
    for(const a of [-1,1]){
      const u=a*3.13;
      entry(u,1.68,.61,.654,.892,.119,0x3e494b);
      entry(u,1.68,.679,.573,.819,.057,mall?0xc0ad76:0xc2cbcd);
      for(let j=0;j<6;j++)entry(u,1.84-j*.072,.716,.413,.023,.019,0x344047);
      entry(u,1.981,.716,.46,.065,.022,0x245467);
      entry(u,2.77,.84,.59,.16,.28,0x696963);
      entry(u,2.648,.839,.48,.095,.21,0xffe2b9);
    }
    entry(0,3.31,1.62,7.2,.095,3.59,snow?0xf9fcff:0x707475);
    for(let i=-1;i<=1;i++)entry(i*2,2.842,2.13,1.45,.082,.22,0xffe6bf);
    if(!mall){
      // A low school fence, inset gates and safety colours at playgroup.
      for(const side of [-1,1]){
        const count=kind===1?6:8,spacing=(w/2-3.68)/count;
        for(let j=0;j<count;j++){
          const u=side*(3.68+j*spacing);
          entry(u,.75,6.34,.116,1.52,.118,0x3a4b4c);
          entry(u,1.51,6.34,.162,.09,.16,0x798573);
          for(let k=1;k<7;k++)entry(u+side*spacing*k/7,.694,6.34,.047,1.19,.063,
            kind===1?[0x437585,0xcc6c45,0xdeb756][k%3]:0x445456);
        }
        for(const y of [.24,1.12])entry(side*(w*.25+1.84),y,6.34,w*.5-3.68,.052,.086,0x384343);
        const walls=group.userData.walkWalls??=[];
        walls.push({x:x+side*(w*.25+1.84),z:front+face*6.34,w:w*.5-3.68,d:.16,h:1.55,angle:0});
      }
    }else{
      for(let i=-4;i<=4;i++)if(Math.abs(i)>1){
        entry(i*4.29,3.61,.64,4.31,.49,1.37,0x394550);
        entry(i*4.29,3.77,1.34,4.3,.092,.088,0xc0c6c6);
      }
    }
    put(x,2.98,front+face*1.35,7,.22,3.8,0xddd4c6);
    for(const dx of [-3,3])put(x+dx,1.49,front+face*2.83,.18,2.98,.18,0x6a716c);
    const canvas=document.createElement('canvas');
    canvas.width=512;canvas.height=80;
    const c=canvas.getContext('2d');
    c.fillStyle=['#7b3731','#316d72','#202a35'][kind]; c.fillRect(0,0,512,80);
    c.lineWidth=1.6;c.strokeStyle='#e7d4a9';c.strokeRect(4,4,504,72);
    c.fillStyle='#fff3db';c.font='bold 50px Arial';c.textAlign='center';
    c.fillText(['ШКОЛА  № 24','ДЕТСКИЙ САД','ТЦ   ОРБИТА'][kind],256,60,482);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const sign=new T.Mesh(new T.PlaneGeometry(10,1.55),new T.MeshBasicMaterial({map}));
    sign.position.set(x,h-.65,front+face*.588);
    entry(0,h-.65,.388,10.32,1.82,.38,0x413b35);
    entry(0,h+.279,.415,10.53,.1,.61,snow?0xf9fcff:0x817462);
    if(face<0)sign.rotation.y=Math.PI;
    group.add(sign);
    put(x,-.03,z+face*12,w+6,.052,8,0x87857c);
  }
  venue(-width/2-58,s.district===2?-18.7:-28,39,3,0);
  venue(width/2+55,s.district===2?-18.7:-29,30,2,1);
  venue(-57,46,46,3,2);
  // A small linear park behind the house, with paved paths, lawns and seats.
  const path=-depth/2-12;
  const walls=group.userData.walkWalls??=[];
  put(0,-.027,path,154,.05,3,0xa29987);
  for(let i=-3;i<=3;i++){
    const x=i*18;
    put(x,-.03,path,1.95,.05,18,0x969185);
    const u=x+4,v=path-2.23;
    // The full path width remains clear, including the junctions where
    // paths turn towards the central building.
    walls.push({x:u,z:v,w:2.73,d:.72,h:.98,angle:0});
    put(u,-.005,v,3.31,.064,1.22,snow?0xd4dce4:0x79736a);
    for(let k=0;k<4;k++){
      put(u,.542+k*.132,v-.32-k*.034,2.71,.106,.114,snow&&k===3?0xe4e9e9:0x885738);
      put(u,.469,v-.197+k*.146,2.71,.073,.131,snow?0xdedede:0x774832);
    }
    for(const dx of [-1.09,1.09]){
      put(u+dx,.498,v-.306,.088,.961,.086,0x293638);
      put(u+dx,.394,v,.106,.071,.685,0x364043);
      put(u+dx,.342,v+.268,.084,.646,.077,0x283336);
      put(u+dx,.737,v-.054,.074,.063,.583,0x31383e);
    }
    if(i%2===0){
      const bx=u+1.98;
      walls.push({x:bx,z:v,w:.58,d:.58,h:.934,angle:0});
      put(bx,.463,v,.495,.849,.498,0x25312d);
      for(let j=0;j<5;j++)put(bx-.196+j*.097,.424,v+.257,.073,.64,.04,0x636e63);
      put(bx,.803,v+.256,.377,.115,.054,0x101715);
      put(bx,.931,v,.58,.092,.58,snow?0xe1e7eb:0x424642);
      put(bx,.605,v+.302,.204,.149,.024,0xb7bd9e);
    }
  }
  if(s.district===2){
    put(0,-.045,-35.5,280,.092,15,snow?0xa9bbc4:0x23475b);
    for(const z of [-27.9,-43.1]){
      put(0,.21,z,280,.48,.56,0x968b79);
      put(0,1.08,z,280,.101,.079,0x273440);
      put(0,.71,z,280,.053,.055,0x415157);
      for(let x=-139;x<=139;x+=2)put(x,.72,z,.073,.81,.073,0x25343c);
    }
    if(!snow){
      for(let i=0;i<560;i++){
        const x=139*Math.sin(i*37),z=-35.5+7*Math.sin(i*16.52);
        put(x,.006,z,1.2+.65*Math.sin(i),.006,.052,i%7?0x365a72:0x9ca5ae);
      }
    }
  }
  const glass=new T.InstancedMesh(new T.PlaneGeometry(),roomMaterial(s.night,s.rain,snow,true),panes.length);
  panes.forEach(([m,c],i)=>{glass.setMatrixAt(i,m);glass.setColorAt(i,c);});
  group.add(glass);
  const rims=new T.InstancedMesh(casing(),new T.MeshLambertMaterial({vertexColors:true}),frames.length);
  frames.forEach(([m,c],i)=>{rims.setMatrixAt(i,m);rims.setColorAt(i,new T.Color(c))});
  rims.receiveShadow=true;group.add(rims);
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),dressed(stonework(new T.MeshLambertMaterial(),s.rain&&!snow),s.quality===1,true),boxes.length);
  boxes.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c));});
  mesh.receiveShadow=true;group.add(mesh);
}

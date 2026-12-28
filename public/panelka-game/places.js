import { dressed } from './joinery.js';
import * as T from './three.js';
import { stonework } from './surfaces.js';
import { reflections, probeGLSL } from './lighting.js';

// The facing pavements share a local datum at the outer edge of the playground.
// On exceptionally deep plots compress returns only, clear of the service road.
export function places(group,s,width,depth){
  const origin=depth/2+40,scale=Math.min(1,(58-origin)/10.75);
  const local=z=>origin+scale*z;
  const obstacles=group.userData.obstacles??=[];
  const fixtures=group.userData.lights??=[];
  const fixture=(x,y,z,color,power,radius)=>fixtures.push({x,y,z:local(z),color,power,radius});
  const solid=(x,z,w,d,h,walkThrough=false)=>obstacles.push({x,z:local(z),w,d:d*scale,h,walkThrough});
  const walkWalls=group.userData.walkWalls??=[];
  const wall=(x,z,w,d,h)=>walkWalls.push({x,z:local(z),w,d:d*scale,h,angle:0});
  const batches=new Map(),tmp=new T.Object3D(),color=new T.Color();
  const winter=s.season===2,snow=winter?0xe4e9ed:null;
  const dusk={value:s.night?1:0},wet={value:s.rain?1:0},seconds={value:0};
  function shape(x,y,z,w,h,d,c,kind='stone',a=0,world=false){
    if(!batches.has(kind))batches.set(kind,{matrix:[],rgb:[]});
    const {matrix,rgb}=batches.get(kind);
    tmp.position.set(x,y,world?z:local(z));
    tmp.scale.set(w,h,world?d:d*scale);
    tmp.rotation.set(0,0,a);
    tmp.updateMatrix();
    tmp.matrix.toArray(matrix,matrix.length);
    color.set(c).toArray(rgb,rgb.length);
  }
  const lamp=(x,y,z,w,h,d,c)=>shape(x,y,z,w,h,d,c,'lamp');
  const glass=(x,y,z,w,h,d)=>shape(x,y,z,w,h,d,0x709ab4,'glass');
  const glow=(x,z,w,d,c,water=false)=>shape(x,water?.044:.083,z,w,1,d,c,water?'wave':'spill',0,water);
  function bar(x,y,u,v,z,w,d,c,kind){
    shape((x+u)/2,(y+v)/2,z,Math.hypot(u-x,v-y),w,d,c,kind,Math.atan2(v-y,u-x));
  }
  function arc(x,y,z,r,w,d,c,steps=34){
    for(let i=0;i<steps;i++){
      const a=(i+.5)*Math.PI/steps;
      shape(x+r*Math.cos(a),y+r*Math.sin(a),z,w,(r+w*.51)*Math.PI/steps+.015,d,c,'stone',a);
    }
  }

  // Pack all station and commercial lettering into a single draw. Text faces
  // the courtyard (-Z), so its left edge is the larger world X coordinate.
  const cards=[];
  let atlas;
  function sign(x,y,z,w,h,text,ink,paper,font='bold 76px Arial'){
    cards.push({x,y,z:local(z),w,h,text,ink,paper,font});
  }
  function lettering(target){
    const canvas=document.createElement('canvas');
    canvas.width=768;canvas.height=128*cards.length;
    const c=canvas.getContext('2d'),points=[],uv=[],indices=[];
    function paint({ink,paper,font},i,text){
      c.save();c.translate(0,i*128);c.beginPath();c.rect(0,0,768,128);c.clip();
      if(paper){c.fillStyle=paper;c.fillRect(0,0,768,128);}
      c.fillStyle=ink;c.font=font;c.textAlign='center';c.textBaseline='middle';
      c.shadowColor=ink;c.shadowBlur=6;
      if(text.length===1){c.translate(384,0);c.scale(6,1);c.fillText(text,0,68,118)}
      else c.fillText(text,384,68,722);
      c.restore();
    }
    const clock=cards.findIndex(card=>card.text==='clock');
    cards.forEach((card,i)=>{
      const {x,y,z,w,h,text}=card;
      paint(card,i,i===clock?'00:00':text);
      const p=points.length/3,top=1-i/cards.length,bottom=1-(i+1)/cards.length;
      points.push(x+w/2,y-h/2,z,x-w/2,y-h/2,z,x-w/2,y+h/2,z,x+w/2,y+h/2,z);
      uv.push(0,bottom,1,bottom,1,top,0,top);
      indices.push(p,p+1,p+2,p,p+2,p+3);
    });
    const map=atlas=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);
    const panel=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
    const mesh=new T.Mesh(geo,panel);mesh.renderOrder=2;
    target.add(mesh);
    let last;
    return minutes=>{
      const m=Math.floor(minutes);
      if(clock<0||m===last)return;
      last=m;
      const two=n=>String(n).padStart(2,'0');
      paint(cards[clock],clock,two(Math.floor(m/60))+':'+two(m%60));
      map.needsUpdate=true;
    };
  }

  const metal=0x46525c,chrome=0xc2cbcd,iron=0x252930,brass=0xc79552,stone=0xc9bba5;
  function doors(x,z,n=6){
    // Glass swing doors with a second ticket barrier behind them.
    for(let i=0;i<n;i++){
      const u=x+(i-(n-1)/2)*1.03;
      shape(u,1.07,z+1.93,.84,1.12,.47,metal);
      shape(u,1.63,z+1.93,.87,.086,.51,chrome);
      lamp(u,1.57,z+1.677,.45,.057,.032,i<n/2?0xa7312b:0x28ce89);
      lamp(u,2.54,z+3.1,.87,.116,.067,0xffdba6);
    }
    for(let j=0;j<n;j++){
      const u=x+(j-(n-1)/2)*1.03;
      shape(u,1.49,z+.24,.077,2.78,.42,metal);
      lamp(u,2.36,z+.51,.87,.1,.05,0xf5ebca);
      glass(u,1.47,z,.95,2.59,.05);
      for(const y of [.23,1.08,2.6])shape(u,y,z-.04,1.05,y===.23?.17:.067,.095,chrome);
      shape(u-.49,1.44,z,.062,2.54,.12,chrome);
      shape(u+.35,1.24,z-.12,.062,.5,.052,iron);
      for(const y of [1.01,1.47])shape(u+.35,y,z-.067,.062,.051,.14,iron);
      shape(u,.36,z-.034,.913,.21,.057,0x909795);
      shape(u,1.82,z-.037,.84,.025,.021,chrome);
      lamp(u,1.63,z-.04,.32,.107,.04,j<n/2?0xa13328:0x49845c);
    }
    shape(x,2.78,z,n*1.03,.22,.21,metal);
    shape(x,.09,z-.27,n*1.03+.74,.19,.96,stone);
  }
  function metroMark(x,y,z,k){
    const red=0xff2038;
    if(s.district===2&&k>1)for(const a of [-1,1])shape(x+a*.89*k,6.19,z,.11,.84,.16,metal);
    for(const a of [-1,1]){
      bar(x+a*.89*k,y-.51*k,x+a*.49*k,y+.69*k,z,.234*k,.23,red,'lamp');
      bar(x+a*.49*k,y+.69*k,x,y-.34*k,z,.24*k,.23,red,'lamp');
      lamp(x+a*.89*k,y-.51*k,z,.54*k,.18*k,.25,red);
    }
    lamp(x,y-.32*k,z,.22*k,.22*k,.24,red);
  }
  function hall(){
    const x=-24;
    if(s.district===1){
      // A sculpted limestone portal remains available offline while the
      // textured pavilion streams. Its bounds match the replacement model.
      const cream=0xe6d7bd,bronze=0x664a2f;
      shape(x,.39,4.52,10,.78,12.35,iron);
      for(let j=0;j<5;j++)shape(x,.078+j*.155,-3.44+j*.38,9.95-j*.14,.16,.47,0x535052);
      shape(x,3.8,5.08,9.45,6.1,10.96,cream);
      shape(x,1.1,5.11,9.63,.69,11.06,0x4c4946);
      shape(x,6.81,5.13,9.77,.36,11.14,stone);
      arc(x,5.12,5.08,3.15,.58,11.15,0x594d42);
      shape(x,6.1,5.11,5.76,3.81,11.14,cream);
      for(const a of [-1,1]){
        for(let i=0;i<3;i++){
          const z=2.41+i*2.7;
          shape(x+a*4.74,4,z,.15,4.54,1.99,stone);
          shape(x+a*4.83,4,z,.074,4.34,1.75,0x1e2326);
          for(let k=-2;k<=2;k++)shape(x+a*4.91,4,z+.39*k,.083,4.3,.063,bronze);
          for(const y of [2.72,4.46,5.52])shape(x+a*4.92,y,z,.067,.083,1.64,brass);
          shape(x+a*4.86,1.74,z,.28,.14,2.1,cream);
        }
        shape(x+a*4.17,4.11,-.77,1.18,6.84,1.32,cream);
        shape(x+a*4.17,7.53,-.78,1.37,.27,1.45,stone);
        shape(x+a*4.17,1.17,-.78,1.39,.86,1.5,iron);
      }
      for(let j=0;j<3;j++){
        const r=3.68-j*.43,z=-1.52+j*.32;
        arc(x,5.09,z,r,.46,.91,cream);
        for(const a of [-1,1])shape(x+a*r,2.92,z,.46,4.39,.91,cream);
      }
      shape(x,4.39,-.54,5.64,7.27,.14,0x262727);
      for(let j=0;j<=16;j++){
        const a=j*Math.PI/16;
        bar(x,5.12,x+2.67*Math.cos(a),5.12+2.67*Math.sin(a),-.64,.046,.09,brass);
      }
      for(let j=-2;j<=2;j++){
        const u=x+j*.98;
        shape(u,2.62,-.69,.99,3.59,.23,bronze);
        glass(u,2.48,-.829,.78,2.96,.053);
        lamp(u,3.55,-.812,.72,.24,.051,0x806248);
        shape(u+.29,2.06,-.93,.047,.61,.094,brass);
      }
      shape(x,4.74,-.77,5.8,.85,.39,stone);
      sign(x,4.72,-.99,5.55,.76,'ОХОТНЫЙ РЯД','#60432c','#e3d3b6');
      metroMark(x,9.52,-1.34,.81);
      shape(x,8.94,-1.32,2.27,.32,1.11,cream);
    }else{
      const city=s.district===2,h=city?5.81:4.38,w=city?17.6:15.8;
      solid(x,5.46,w+.92,10.4,h+2.35);
      shape(x,.29,5.65,w,.62,8.8,0x454340);
      shape(x,h*.5,9.92,w,h,.47,city?0xc1b3a0:0xa8a7a1);
      for(const a of [-1,1]){
        glass(x+a*(w*.5-.07),h*.5,5.7,.095,h-.33,8.27);
        for(let i=0;i<8;i++)shape(x+a*w/2,h*.5,1.65+1.12*i,.145,h,.1,chrome);
        shape(x+a*(w/2-.69),h*.5,1.64,1.38,h,.84,city?0xd4c4a9:0x8e9694);
        for(let i=0;i<7;i++)shape(x+a*(w/2-.11-.184*i),h*.5,1.18,.042,h,.1,city?stone:chrome);
        for(let j=0;j<4;j++){
          const u=x+a*(3.74+j*1.21);
          shape(u,h*.5,5.14,.28,h,.36,metal);
          lamp(u,2.45,6.45,.96,2.35,.13,city?0xc3cfce:0xe3c989);
        }
      }
      for(const side of [-1,1]){
        // An orange validator and cash terminal at each end of the hall.
        const u=x+side*(w*.5-2.25);
        shape(u,1.37,3.45,1.08,1.62,.75,0x9b3631);
        shape(u,1.94,3.31,1.08,.76,.41,iron);
        lamp(u,1.93,3.07,.91,.53,.071,0x85abcd);
        shape(u,1.16,3.04,.58,.087,.042,iron);
        shape(u,1.51,3.02,.92,.076,.044,chrome);
        for(let i=0;i<3;i++)shape(u,1.94-i*.115,3.026,.62,.034,.027,0xe7eeed);
      }
      for(let j=0;j<4;j++)lamp(x,h-.31,2.98+j*1.8,w-2,.076,.207,0xffecc9);
      // Ribbed stainless steel canopy, recessed soffit and threshold.
      shape(x,.108,1.58,w-.94,.174,1.26,0x646665);
      for(let j=0;j<5;j++)shape(x,.203,1.061+j*.083,5.84,.017,.041,0x32383b);
      for(const a of [-1,1]){
        const u=x+a*(w*.5-.72);
        shape(u,.32,1.07,1.49,.62,.49,0x504e49);
        shape(u,h-.48,1.01,1.62,.21,.76,metal);
        shape(u,1.74,1.01,.71,.99,.17,0x212f35);
        shape(u,1.74,.911,.63,.89,.047,0xe2dfcc);
        shape(u,2.053,.877,.605,.155,.037,city?0x2a5462:0x295a94);
        for(let l=0;l<7;l++)shape(u,1.913-l*.077,.877,.52,.021,.036,0x686b68);
        shape(u,3.019,.946,.803,.823,.183,0x12171c);
        sign(u,3.019,.832,.745,.744,a===1?'1':'2','#fff9ed','#20262c','bold 92px Arial');
      }
      for(let i=0;i<8;i++){
        shape(x,h-.16,2.6+i*.878,w-.6,.174,.046,metal);
        if(i%2)shape(x,h+.37,2.6+i*.878,w-.9,.18,.29,city?0x35434d:snow||0x818b8c);
      }
      for(const side of [-1,1]){
        const u=x+side*w*.274;
        shape(u,h+.472,8.07,2.42,.825,1.8,0x727675);
        shape(u,h+.914,8.07,2.57,.087,1.99,snow||0x464e53);
        for(let j=0;j<5;j++)shape(u,h+.231+j*.122,7.145,2.11,.079,.086,0x303a3f);
      }
      for(const sign of [-1,1]){
        fixture(x+sign*3.48,3.54,.53,city?0xc0e8ff:0xffe6bc,8.6,6.3);
        fixture(x+sign*4.82,3.25,4.88,0xffdb9e,6.2,5.46);
      }
      fixture(x,city?6.59:5.86,.22,0xff3420,2.4,2.5);
      const top=city?5.65:3.85;
      glass(x,top/2,2.15,w-.36,top,.09);
      for(let j=-6;j<=6;j++)shape(x+j*1.13,top/2,2.055,.084,top,.14,chrome);
      shape(x,2.83,2,w-.4,.135,.17,chrome);
      doors(x,1.84);
      shape(x,h,5.34,w+.8,.43,9.95,snow||chrome);
      shape(x,h-.38,.45,w+.8,city?.31:.72,.19,city?iron:0x949c9d);
      if(!city)for(let i=-54;i<=54;i++)shape(x+i*.151,h-.39,.331,.042,.7,.1,chrome);
      for(let j=-3;j<=3;j++)lamp(x+2.12*j,h-.25,1.23,1.78,.09,.18,0xffefcd);
      if(city){
        for(let j=-6;j<=6;j++){
          shape(x+j*1.27,h+.39,5.25,.16,.41,10,metal);
          lamp(x+j*1.27,h+.48,.24,.135,.12,.14,0xa0efff);
        }
        shape(x,3.57,1.64,13.4,1.15,.42,0x2a333c);
        sign(x,3.61,1.405,10.34,1.06,'ДЕЛОВОЙ ЦЕНТР','#faf4e5','#283341');
        metroMark(x+5.73,3.52,1.35,.68);
        lamp(x,5.41,.335,w+.8,.068,.07,0x5edadf);
        glow(x-6,.33,4,5,0x08d9ff);
        metroMark(x,h+1.33,1.14,1.38);
      }else{
        shape(x,3.28,1.63,8.08,.76,.35,iron);
        sign(x,3.28,1.42,7.7,.78,'МОЛОДЁЖНАЯ','#fff9ec','#16315e');
        shape(x,4.93,1.17,4.25,.85,.58,metal);
        sign(x,4.93,.853,4,.79,'clock','#ff7959','#101818','bold 92px monospace');
        metroMark(x,6.17,1.19,1.32);
      }
    }

  }

  function sleeper(){
    solid(-10.95,4,5.25,5,4.35);
    solid(-5.96,2.4,4.34,2,2.86);
    shape(-8.68,.005,1.8,11,.055,9,snow||0x948f88);
    shape(-11,1.52,4.14,4.9,3.04,4.87,0x40574d);
    glass(-11,1.32,1.6,4.5,2.06,.08);
    for(let i=-1;i<=1;i++)shape(-11+i*1.14,1.35,1.52,.092,2.28,.13,chrome);
    sign(-11,2.74,1.55,4.7,.76,'АПТЕКА','#c5ffcf','#067b51');
    shape(-11,3.13,4,5.16,.22,5.33,snow||metal);
    for(let j=0;j<2;j++)lamp(-9.24,3.91,1.52,j?.42:1.41,j?1.41:.42,.2,0x16ff88);
    glow(-9.24,.8,4,5.86,0x00ff74);
    fixture(-9.24,3.51,.94,0x42ff9c,4.8,4.1);
    glass(-6,1.4,3.24,4.13,2.35,.04);
    for(const x of [-7.97,-4.05])shape(x,1.31,3.13,.14,2.62,.21,metal);
    shape(-7.74,1.73,2.62,.73,1.08,.1,iron);
    shape(-7.74,1.75,2.54,.65,.94,.06,0xdedbc8);
    for(let i=0;i<6;i++)shape(-7.74,1.45+i*.104,2.5,.51,.015,.04,metal);
    shape(-6,2.68,2.38,4.34,.14,2.03,snow||metal);
    shape(-6,.48,2.8,3.3,.114,.52,0x945f3c);
    for(const x of [-7,-5])shape(x,.24,2.8,.07,.5,.5,iron);
    sign(-6,2.51,1.305,3.61,.39,'Ельнинская ул.','#f1f0eb','#245f95');
    // Ribbed steel garage leaves with individual door locks and rain caps.
    solid(22.65,6.65,13.18,7.2,3.15);
    shape(22.7,-.02,3.5,13.7,.09,14,snow||0x87857c);
    for(let j=0;j<4;j++){
      const x=17.8+3.26*j,c=[0x865948,0x586e68,0x698095,0x90594b][j];
      shape(x,1.39,6.77,3.23,2.8,6.76,0x555552);
      shape(x,2.81,6.62,3.25,.17,7.18,snow||0x666766);
      shape(x,1.33,3.33,3.09,2.53,.1,c);
      for(let k=-6;k<=6;k++)shape(x+k*.228,1.34,3.236,.047,2.39,.11,k===0?metal:c);
      shape(x+.16,1.18,3.18,.33,.2,.11,iron);
      for(const a of [-1,1])for(const y of [.53,2.11])shape(x+a*1.48,y,3.18,.24,.14,.12,metal);
    }
    const x=39.72,z=5.39,red=0xbc3d34,blue=0x34659a;
    solid(x,z,19.5,10.36,2.66,true);
    wall(x,z+4.97,19.3,.19,1.21);
    for(const a of [-1,1]){
      wall(x+a*5.4,z-4.97,8.5,.19,1.21);
      wall(x+a*9.54,z,.15,9.95,1.21);
      wall(x+a*8,z,.85,1.96,1.34);
    }
    shape(x,.002,z,19.3,.119,9.96,snow||0x9ead9d);
    for(const a of [-1,1]){
      for(const [y,h,c] of [[.59,1.08,0xe9e9d8],[1.16,.084,blue],[.16,.14,red]]){
        if(a>0)shape(x,y,z+4.97,19.29,h,.13,c);
        else for(const side of [-1,1])shape(x+side*5.4,y,z-4.97,8.5,h,.13,c);
        shape(x+a*9.54,y,z,.15,h,9.95,c);
      }
      for(let j=-4;j<=4;j++)if(j!==0||a>0)shape(x+j*2.35,.65,z+a*5.06,.089,1.27,.1,metal);
      shape(x+a*3.93,.067,z,.143,.01,9.84,blue);
      shape(x+a*7.64,.067,z,.083,.01,9.84,red);
      for(const b of [-1,1]){
        shape(x+a*7.64,.67,z+b*.92,.082,1.22,.082,red);
        for(let i=0;i<5;i++)shape(x+a*(7.68+i*.155),.62,z+b*.92,.026,1.11,.03,chrome);
      }
      shape(x+a*7.64,1.27,z,.087,.085,1.94,red);
      for(let i=-5;i<=5;i++)shape(x+a*8.39,.67,z+i*.176,.032,1.21,.03,chrome);
      for(let i=0;i<6;i++)shape(x+a*8.4,.15+i*.196,z,.03,.036,1.83,chrome);
      for(const b of [-1,1])shape(x+a*8.01,1.26,z+b*.91,.78,.08,.08,red);
    }
    shape(x,.067,z,.084,.013,9.89,red);
    for(let j=0;j<32;j++){
      const a=j*Math.PI/16;
      const m=new T.Matrix4().makeRotationY(-a).scale(new T.Vector3(.08,.013,.342))
        .setPosition(x+Math.cos(a)*1.61,.069,local(z)+1.61*Math.sin(a));
      const b=batches.get('stone');m.toArray(b.matrix,b.matrix.length);color.set(red).toArray(b.rgb,b.rgb.length);
    }
  }

  function oldTown(){
    const x=33;
    solid(x,2.4,33,4.34,9.76,true);
    for(const a of [-1,1])wall(x+a*9.31,2.53,13.82,4.72,9.46);
    wall(x+.97,6.74,9.15,.079,4.76);
    wall(x-.1,8.29,6.79,.079,4.76);
    solid(x,9.86,32.5,1.45,8.9);
    shape(x,-.018,3,34,.11,15,snow||0x998e7e);
    const ochre=0xc38d66,cream=0xead8b4;
    shape(x,4.16,9.82,32,8.36,1.4,ochre);
    shape(x,8.46,9.78,32.7,.39,1.84,snow||metal);
    for(const a of [-1,1]){
      shape(x+a*9.41,4.44,2.81,13.35,8.89,4.05,ochre);
      shape(x+a*9.41,2.27,2.68,13.35,4.6,4.1,cream);
      for(let j=1;j<=9;j++)shape(x+a*9.41,j*.466,.593,13.36,.026,.13,0xb49f80);
      for(let j=0;j<5;j++){
        const u=x+a*(3.25+j*3.07);
        shape(u,4.32,.485,.44,8.72,.45,cream);
        for(const y of [.32,4.33,8.38])shape(u,y,.427,.72,.44,.55,stone);
      }
      for(const b of [0,1]){
        const u=x+a*(5.17+b*5.97);
        shape(u,1.91,.533,3.56,3.58,.27,metal);
        // Recessed shop displays with a backlit plaster wall, cabinet
        // shelves and small pendant shades behind the storefront glass.
        lamp(u,1.95,.391,3.24,3.08,.013,a<0?0xf9af58:0x77938d);
        for(let l=-1;l<=1;l++){
          const v=u+l*.86;
          shape(v,2.9,.37,.025,.75,.023,iron);
          shape(v,2.52,.37,.39,.18,.025,iron);
          lamp(v,2.397,.364,.31,.06,.02,0xffeea7);
          shape(v,1.23,.37,.73,.11,.032,iron);
          shape(v+.28,1.51,.373,.107,.46,.023,0x413d35);
          shape(v-.16,1.4,.373,.31,.23,.023,stone);
        }
        shape(u,.662,.37,3.23,.87,.027,0x392824);
        glass(u,1.95,.339,3.31,3.22,.018);
        for(let j=-1;j<=1;j++)shape(u+j*.856,1.96,.28,.072,3.33,.091,brass);
        shape(u,2.64,.258,3.3,.091,.13,brass);
      }
      shape(x+a*2.76,1.42,2.57,.62,2.83,4.57,cream);
      if(a>0)arc(x,2.78,2.59,2.72,.58,4.52,cream);
      const u=x+a*3.17;
      shape(u,3.48,.077,.72,.13,.69,iron);
      shape(u,2.64,.077,.53,.14,.56,iron);
      lamp(u,3.06,.077,.44,.74,.46,0xffd88b);
      for(const b of [-1,1])shape(u+b*.21,3.05,-.16,.046,.74,.047,iron);
      glow(u,-.28,3.8,6,0xffb13b);
      fixture(u,3.01,-.36,0xffd284,3.7,4.12);
    }
    // Masonry spandrels above the vault, clear of the stair sightline.
    for(let i=-12;i<=12;i++){
      const u=i*.221,bottom=2.76+Math.sqrt(2.72**2-u*u);
      if(bottom<5.4)shape(x+u,(bottom+5.4)/2,2.7,.224,5.4-bottom,4.19,ochre);
    }
    shape(x,7.14,2.7,6,3.68,4.23,ochre);
    for(const y of [5.47,8.46,8.8,9.07])shape(x,y,2.63,32.54,y===8.8?.36:.18,4.64,cream);
    shape(x,9.28,2.55,32.6,.24,4.76,snow||0x61746a);
    for(let i=-5;i<=5;i++){
      const u=x+i*2.94;
      for(const z of [.48,8.98]){
        const y=z<1?6.96:5.72;
        shape(u,y,z,1.65,2.45,.24,cream);
        shape(u,y,z-.13,1.37,2.17,.14,iron);
        if((i+10)%3===1){
          lamp(u,y,z-.201,1.27,2.01,.026,0xe39e50);
          shape(u+.47,y,z-.22,.32,2.04,.023,0x827264);
        }
        glass(u,y,z-.245,1.27,2.04,.014);
        shape(u,y,z-.27,.076,2.06,.06,stone);
        shape(u,y+.45,z-.27,1.32,.082,.08,stone);
        shape(u,y-1.19,z-.21,1.91,.15,.45,cream);
      }
    }
    for(let i=0;i<22;i++){
      const u=x-3.4+i*.31,y=i*.169+.17;
      shape(u,y,7.51,.335,.072,1.6,iron);
      for(const z of [6.74,8.29])shape(u,y+.46,z,.048,.96,.048,iron);
    }
    for(const z of [6.74,8.29])bar(x-3.4,1.1,x+3.22,4.69,z,.094,.1,iron);
    bar(x+3.22,4.69,x+5.52,4.69,6.74,.094,.1,iron);
    for(let i=0;i<8;i++)shape(x+3.32+i*.31,4.18,6.74,.052,1.03,.052,iron);
    bar(x-3.4,.094,x+3.22,3.68,6.74,.18,.1,iron);
    shape(x+4.41,3.69,7.92,2.32,.14,2.51,iron);
    shape(x+4.41,1.82,7.03,.15,3.62,.15,iron);
    for(const a of [-1,1]){
      const u=x+a*1.77;
      shape(u,3.15,8.52,.51,.08,.56,iron);
      lamp(u,2.91,8.52,.37,.42,.4,0xffcb70);
      shape(u,2.65,8.52,.51,.08,.56,iron);
      glow(u,7.99,2.76,3.45,0xffbf6a);
      fixture(u,2.77,8.07,0xffca7b,5.3,4.87);
    }
    shape(x+4.39,4.72,8.73,1.22,2.07,.27,0x413932);
    shape(x-8.99,4.14,.167,9.81,1.16,.18,0x30413d);
    sign(x-8.99,4.13,.056,9.54,1.14,'К О Ф Е Й Н Я','#ffdd97','#2c352d','bold 86px Georgia');
    glow(x-8.99,-1,8.3,6.74,0xffb74b);
  }

  function offices(){
    // Steel-framed pedestrian link, with recessed columns behind the glazing.
    const blue=0x65ddff;
    shape(33,-.011,3,34,.096,14,snow||0x8c9497);
    shape(33,.025,5.25,8,.054,10.6,0x43484d);
    for(const z of [.2,10.29]){
      for(let j=0;j<13;j++)shape(29.72+j*.54,.054,z,.3,.012,.67,0xd4d3bb);
    }
    for(const x of [29,37]){
      shape(x,.084,5.26,.19,.16,10.53,0x928e8b);
      for(const z of [1.32,9.12]){
        shape(x,.42,z,.17,.84,.17,iron);
        lamp(x,.72,z,.18,.11,.18,0xffedb2);
      }
    }
    for(let i=0;i<3;i++)shape(33,.056,1.52+3.46*i,.102,.008,1.63,stone);
    for(const x of [21.72,44.28]){
      solid(x,5.53,11.38,10.16,13.43);
      shape(x,6.45,7.58,4.7,12.9,5.58,0x484b4f);
      glass(x,6.45,5.67,10.71,12.86,9.21);
      for(const j of [0,1,2]){
        const y=.18+4.22*j;
        shape(x,y,5.64,10.89,.28,9.43,metal);
        for(let i=-3;i<=3;i++){
          const u=x+i*1.41;
          shape(u,y+2,3.8,.22,4.11,.22,chrome);
          lamp(u,y+3.64,4,1.11,.091,.26,((i+4)*11+j)%4?0xffdb9f:0x84a8c9);
        }
        shape(x,y+.28,5.44,11.06,.22,9.39,chrome);
        lamp(x,y+.12,.7,10.86,.084,.085,blue);
      }
      for(let i=-4;i<=4;i++)shape(x+i*1.342,6.51,.917,.097,12.88,.275,metal);
      for(const a of [-1,1]){
        for(let i=0;i<=6;i++)shape(x+a*5.42,6.48,1+i*1.51,.157,12.87,.113,metal);
        lamp(x+a*5.29,6.5,.752,.078,12.87,.142,blue);
      }
      shape(x,13.09,5.44,11.32,.37,9.98,snow||metal);
      doors(x,.633,4);
      shape(x,3.28,1.14,6.43,.28,2.14,metal);
      lamp(x,3.17,.064,6.32,.097,.083,blue);
      glow(x,-.77,6.39,6.27,0x1ac7ff);
      fixture(x,3.03,-.31,0x79dfff,5.5,6.12);
    }
    solid(33,5.53,11.86,4.1,8.85,true);
    for(const y of [5.06,8.62]){
      shape(33,y,5.49,11.89,.26,4.13,metal);
      lamp(33,y,3.38,11.91,.121,.092,blue);
    }
    for(let j=0;j<7;j++)lamp(28+j*1.64,8.37,5.51,1.15,.074,.53,0xffefdf);
    glass(33,6.86,5.49,11.81,3.41,3.93);
    for(const a of [-1,1]){
      const z=5.49+a*2.03;
      for(let j=0;j<8;j++){
        const x=27.17+j*1.46;
        shape(x,6.86,z,.079,3.49,.12,chrome);
        bar(x,j%2?8.56:5.11,x+1.46,j%2?5.11:8.56,z,.14,.192,chrome);
      }
      shape(33,6.32,z,11.89,.068,.14,chrome);
    }
    sign(33,5.09,3.29,5.45,.65,'НАБЕРЕЖНАЯ','#acefff','#173240');
    glow(33,2.25,8.5,6.3,blue);
    fixture(33,4.78,4.27,0x86e1ff,9.1,7.3);
    // Opposite the river, narrow LED caps at the water's edge repeat the
    // tower mullions. A second, fragmented image lives on the water plane.
    for(const [x,w,h] of [[-49,19,113],[-7,24,125],[8,20,56],[52,18,59],[91,22,53]]){
      const front=x===-49?-106.5:x===-7?-97:x===8?-70:x===52?-74:-75;
      const tint=x===-7||x===52?0x998fff:0x52d5ff;
      for(const a of [-1,1]){
        const u=x+a*w*.375;
        shape(u,h*.5,front+.14,.29,h,.18,tint,'lamp',0,true);
        shape(u,.71,-43.641,w*.214,.119,.113,tint,'lamp',0,true);
        glow(u,-35.63,6.2,14.61,tint,true);
      }
    }
  }

  function station(){
    solid(33,2.23,33.6,4.42,5.71,true);
    wall(46,2.04,5.3,3.23,4.48);
    // A terminal spur, with paired buffers to the west and a dark opening
    // under the road embankment at the eastern edge of the scene.
    solid(44.5,6.04,111,3.62,6.52);
    shape(44.5,.068,6.05,111,.26,3.68,snow||0x65594d);
    for(let i=0;i<154;i++)shape(-10.68+i*.716,.215,6.05,.212,.133,2.81,0x625448);
    for(const a of [-1,1]){
      shape(44.5,.349,6.05+a*.76,111,.131,.118,metal);
      shape(44.5,.419,6.05+a*.76,111,.033,.125,chrome);
      bar(-10.18,.36,-8.8,1.31,6.05+a*.76,.135,.21,iron);
      shape(-8.98,.83,6.05+a*.76,.166,.95,.17,iron);
    }
    shape(-8.76,1.29,6.05,.27,.39,2.59,0xba3f30);
    shape(44.5,5.83,6.05,111,.033,.034,iron);
    for(let j=0;j<8;j++){
      const x=-8+j*15;
      shape(x,3.12,7.77,.23,6.41,.23,metal);
      shape(x,6.21,6.86,.093,.121,2.28,iron);
      shape(x,6.02,6.05,.063,.38,.071,iron);
    }
    solid(98.4,5.4,5.1,10.7,7.89);
    shape(98.44,3.81,5.41,3.1,7.64,10.6,0x79766d);
    shape(96.84,3.14,6.05,.13,6.38,4.32,0x171b1e);
    shape(98,7.62,5.41,4.14,.47,10.65,metal);
    for(const a of [-1,1]){
      shape(96.59,3.28,6.05+a*2.27,.55,6.49,.31,0xb3a99a);
      shape(96.5,.92,6.05+a*2.54,.82,1.91,.54,metal);
      lamp(96.14,4.82,6.05+a*2.3,.33,.32,.21,a>0?0xda4539:0xe6a751);
    }
    shape(96.49,6.54,6.05,.84,.61,5.34,0xb3a99a);
    for(let i=0;i<14;i++)shape(96.017,6.51,3.68+i*.364,.12,.19,.204,i%2?0x292a30:0xd9ae3a);
    shape(33,-.027,-1.7,34,.1,9,snow||0x8c867d);
    shape(33,.674,2.21,33.45,1.37,3.97,0x65645f);
    shape(33,1.34,2.21,33.66,.25,4.11,snow||0xbfb8ad);
    shape(33,1.47,3.79,33.55,.026,.228,0xecc657);
    for(let i=0;i<17;i++){
      const u=17+i*1.98;
      shape(u,1.47,2,.021,.012,3.48,0x78766e);
      shape(u,1.47,3.53,.81,.012,.09,0xefebda);
      if(s.quality>1)for(let k=0;k<8;k++)shape(u-.8+k*.231,1.488,3.79,.037,.018,.156,0xd7b049);
    }
    // Turnout indicator and signal at the end of the platform.
    for(const a of [-1,1]){
      const x=33+a*18.6;
      wall(x,3.61,.27,.25,5.11);
      shape(x,2.2,3.61,.145,4.52,.144,metal);
      shape(x,4.21,3.61,.489,1.19,.34,iron);
      for(let k=0;k<3;k++){
        shape(x,4.61-.37*k,3.36,.41,.057,.341,iron);
        lamp(x,4.49-.37*k,3.417,.211,.215,.066,k===(a>0?2:0)?a>0?0x4acf83:0xff3120:0x352e30);
      }
      shape(x,.34,3.61,.49,.79,.55,0x737167);
    }
    for(let j=0;j<17;j++){
      const u=17.16+j*1.97;
      shape(u,.68,.183,.105,1.24,.17,0x353c3e);
      shape(u,.98,.088,.38,.081,.084,0x989893);
      shape(u,1.48,3.81,.035,.02,.28,iron);
      shape(u,4.94,2.03,.09,.16,3.76,metal);
    }
    for(const side of [-1,1]){
      const u=32+side*2.51;
      wall(u,-.97,.1,2.33,2.51);
      for(let j=0;j<9;j++){
        const y=1.02+j*.178,z=-2+j*.293;
        shape(u,y,z,.082,.083,.32,chrome);
        shape(u,y+.083,z+.142,.083,.179,.08,chrome);
        if(j%2===0)shape(u,y-.43,z,.075,.94,.085,metal);
      }
    }
    for(let j=0;j<8;j++){
      shape(32,.092+.18*j,-2+j*.298,5.28,.182,.314,stone);
      if(j===0)solid(32,-.9,5.4,2.64,1.51,true);
    }
    for(let j=0;j<7;j++){
      const u=18.41+4.83*j;
      wall(u,2.45,.19,.19,4.91);
      shape(u,3.21,2.45,.19,3.57,.19,metal);
      shape(u,4.89,2.19,.25,.16,4.05,metal);
      shape(u,1.61,2.45,.419,.289,.394,0x666d71);
      shape(u,2.71,2.45,.197,.25,.198,0xddbb74);
      for(const a of [-1,1])bar(u,4.14,u+a*.78,4.9,2.45,.071,.089,metal);
      lamp(u,4.53,.81,3.25,.093,.14,0xffe6c1);
      for(const a of [-1,1])shape(u+a*1.28,4.69,.81,.048,.3,.05,metal);
    }
    for(const x of [22.9,39.67]){
      wall(x,2.83,3.41,.63,2.6);
      shape(x,1.97,2.83,3.41,.16,.54,0x89553a);
      shape(x,2.32,3.07,3.41,.55,.13,0x865539);
      for(const a of [-1,1])shape(x+a*1.33,1.73,2.81,.12,.54,.49,metal);
    }
    shape(33,5.09,2.18,33.81,.26,4.23,snow||0x565a63);
    shape(33,4.93,.117,33.88,.57,.17,0xab3430);
    shape(46,2.96,2.04,5.27,3,3.16,0x496579);
    lamp(46,2.82,.43,4.75,1.73,.049,0x94b6cc);
    for(let j=-1;j<=1;j++){
      shape(46+j*1.43,2.41,.4,.73,.51,.035,0x474847);
      shape(46+j*1.43,3.39,.4,.57,.15,.035,0xddf0ff);
    }
    glass(46,2.86,.38,4.89,1.85,.068);
    shape(46,3.02,.29,.098,2.12,.11,chrome);
    for(let j=0;j<2;j++){
      const x=44.88+j*2.15;
      shape(x,2.39,.129,1.34,.073,.51,metal);
      shape(x,2.46,.32,.49,.163,.08,iron);
      shape(x,3.11,.311,.386,.169,.045,0xdbddd7);
    }
    sign(46,4.089,.284,5.23,.84,'КАССЫ','#c9edff','#0751b0');
    sign(31.8,4.79,.018,10.44,1.24,'КРАСНОГОРСКАЯ','#f9f8f3','#424853');
    shape(20.79,4.15,.42,3.54,1.17,.45,iron);
    sign(20.79,4.16,.172,3.43,1.06,'clock','#ff4327','#150e10','bold 97px monospace');
    glow(20.79,-2,4.36,5.83,0xff3120);
    glow(46,-1.9,6.68,6.18,0x1678ff);
    // Crossed, alpha-tested pine silhouettes share an original branch mask.
    const c=document.createElement('canvas');c.width=256;c.height=512;
    const ctx=c.getContext('2d');
    let seed=807;
    const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
    ctx.fillStyle='#594336';ctx.fillRect(124,48,8,465);
    for(let i=0;i<105;i++){
      const f=1-i/110,len=(.23+.72*f)*(.47+rand()*.65)*118;
      const y=390*f+1,side=i%2?-1:1;
      for(let j=0;j<len;j++){
        const x=128+j*side,v=y+j*.52+5*Math.sin(j/13);
        const t=rand();
        ctx.fillStyle=winter&&t<.42?'#d7e3ed':t<.28?'#325348':t<.61?'#263c31':'#546f56';
        ctx.fillRect(x-2,v-rand()*12,4,rand()*22+3);
      }
    }
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
    const count=s.quality===1?17:28;
    const material=new T.MeshLambertMaterial({map,alphaTest:.39,side:T.DoubleSide});
    const pines=new T.InstancedMesh(new T.PlaneGeometry(),material,count*2);
    for(let i=0;i<count;i++){
      const x=-7+i*91/count, z=local(9.42+rand()*.49),h=6+rand()*8;
      for(let j=0;j<2;j++)pines.setMatrixAt(i*2+j,new T.Matrix4().makeRotationY(.13+j*1.57)
          .scale(new T.Vector3(h*.405,h,1)).setPosition(x,h/2-.078,z));
    }
    solid(38.5,9.45,91.7,2.53,13.9);
    group.add(pines);
  }

  // The kiosk faces the plaza from its back edge. Its apron stays clear of
  // the route between the crossing, the station steps and the playground.
  function kiosk(){
    const x=8.09,z=2.58;
    const [name,color,ink,bg]=[
      ['ГАЗЕТЫ  И  ЖУРНАЛЫ',0x37534d,'#f8eaca','#243d37'],
      ['АФИША   ·   БИЛЕТЫ',0x75372d,'#ffe7ac','#53281f'],
      ['КОФЕ  С  СОБОЙ',0x2d3943,'#e1faff','#222934'],
      ['ПИРОЖКИ  И  ЧАЙ',0x457187,'#fff1c8','#25495e']
    ][s.district];
    solid(x,z,3.8,2.62,3.22);
    shape(9.25,-.016,1.08,9.42,.101,5.92,snow||0x948e80);
    shape(x,.15,z,3.8,.29,2.48,iron);
    shape(x,1.48,z,3.66,2.71,2.43,color);
    for(const a of [-1,1]){
      shape(x+a*1.79,1.41,z,.15,2.84,2.47,metal);
      for(let j=0;j<7;j++)shape(x+a*1.884,1.365,z-.96+j*.32,.055,2.47,.049,color);
      shape(x+a*1.73,1.43,1.29,.138,2.69,.2,brass);
    }
    for(let i=0;i<18;i++)shape(x-1.6+i*.188,.665,1.333,.047,.76,.101,metal);
    shape(x,2.785,z-.16,4.1,.19,2.96,metal);
    shape(x,2.93,z-.16,4.19,.15,3.03,snow||color);
    shape(x,2.677,.87,3.91,.54,.142,color);
    sign(x,2.677,.787,3.85,.503,name,ink,bg);
    shape(x,1.72,1.272,3.29,1.38,.22,iron);
    lamp(x,1.72,1.142,3.133,1.23,.046,0x92745a);
    for(const a of [-1,1]){
      const u=x+1.062*a;
      for(let j=0;j<3;j++){
        shape(u,1.14+j*.366,1.043,.896,.067,.201,0x443222);
        for(let i=0;i<4;i++){
          const tint=[0xc6ac71,0x953e2b,0x68979c,0x9e8ca3,0xeae2b6][(i+j*3+s.district)%5];
          const dx=u-.31+i*.211;
          shape(dx,1.297+j*.366,1.063,.193,.257,.099,tint);
          shape(dx,1.374+j*.366,1.007,.17,.041,.013,0xf5ebca);
          shape(dx,1.251+j*.366,1.008,.127,.096,.014,0x46525b);
        }
      }
      glass(u,1.72,.925,.94,1.225,.037);
      shape(x+a*.54,1.71,.939,.064,1.271,.192,brass);
    }
    shape(x,1.09,.98,1.41,.107,.641,metal);
    shape(x,1.63,1.061,.948,.972,.091,0x3a3530);
    shape(x-.16,1.281,.917,.398,.29,.221,0x181b1b);
    lamp(x-.16,1.32,.797,.336,.147,.029,0x6aaca7);
    glass(x,1.939,.948,.989,.694,.047);
    lamp(x,2.345,1.01,3.21,.094,.102,0xffe6bc);
    fixture(x,2.278,.719,0xffcf91,4.1,3.49);
    glow(x,-.37,3.72,3.86,0xffb553);

    // Bicycle leaning against the rack, assembled from the same metal
    // batch as the shop to keep both detail levels at one draw call.
    const u=12.02,v=2.19,paint=0x9c4a31;
    wall(u,v,1.97,.71,1.13);
    for(const a of [-1,1]){
      shape(u+a*.52,.421,v+.265,.049,.79,.049,metal);
      const n=s.quality===1?10:20,dx=u+a*.55;
      for(let i=0;i<n;i++){
        const p=2*Math.PI*i/n,q=2*Math.PI*(i+1)/n;
        const vx=dx+.333*Math.cos(p),vy=.379+.333*Math.sin(p);
        bar(vx,vy,dx+.333*Math.cos(q),.379+.333*Math.sin(q),v,.046,.054,iron);
        if(i%2===0)bar(vx,vy,dx,.379,v,.01,.014,chrome);
      }
    }
    shape(u,.819,v+.265,1.088,.055,.052,metal);
    for(const [x0,y0,x1,y1] of [[-.55,.38,-.11,.825],[-.55,.38,.04,.32],
      [-.11,.825,.04,.32],[-.11,.825,.423,.826],[.423,.826,.04,.32],[.55,.38,.37,.988]])
      bar(u+x0,y0,u+x1,y1,v,.036,.05,paint);
    bar(u-.11,.825,u-.147,.961,v,.036,.044,chrome);
    shape(u-.147,.961,v,.255,.075,.172,iron);
    shape(u+.37,.985,v,.048,.045,.576,iron);
    shape(u+.047,.332,v-.037,.127,.125,.047,metal);
    bar(u+.047,.332,u+.155,.22,v-.071,.024,.024,chrome);
    shape(u+.155,.22,v-.11,.076,.033,.146,iron);
  }

  // Flush the fallback separately. Replacing it leaves the paving, light
  // spill, neighbours and camera / walking bounds untouched.
  function flush(target){
    const updateClock=lettering(target);
    const lights=new T.MeshBasicMaterial();
    for(const [kind,{matrix,rgb}] of batches){
      const floor=kind==='wave'||kind==='spill';
      const geometry=floor?new T.PlaneGeometry().rotateX(-Math.PI/2):new T.BoxGeometry();
      if(floor){
        const samples=[];
        for(let i=12;i<matrix.length;i+=16){
          const x=matrix[i];
          const card=cards.findIndex(c=>Math.abs(c.x-x)<.25);
          // Keep UVs inside one row of lettering even under large ripples.
          samples.push(card<0?-1:1-(card+.5)/cards.length,.46/cards.length);
        }
        geometry.setAttribute('row',new T.InstancedBufferAttribute(new Float32Array(samples),2));
      }
      const material=floor?pavement(seconds,dusk,wet,kind==='wave',winter,atlas)
        :kind==='lamp'?lights:kind==='glass'?glazing(dusk)
        :dressed(facade(origin,scale,s.district,dusk,wet),s.quality===1);
      const mesh=new T.InstancedMesh(geometry,material,rgb.length/3);
      mesh.instanceMatrix.array.set(matrix);
      mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(rgb),3);
      if(floor)mesh.renderOrder=1;
      if(kind==='stone')mesh.receiveShadow=mesh.castShadow=true;
      target.add(mesh);
    }
    return (time,nightFactor,wetness,minutes)=>{
      seconds.value=time;
      dusk.value=nightFactor??Number(s.night);
      wet.value=wetness??Number(s.rain);
      lights.color.setScalar(.78+dusk.value*.52);
      updateClock(minutes??s.minutes??(s.night?1320:900));
    };
  }
  let ride,stationTick;
  if(s.district===1){
    const fallback=new T.Group();
    group.add(fallback);
    group.userData.centreStation={fallback,x:-24,y:0,z:local(3.45),width:10,depth:14.5*scale,height:10};
    solid(-24,3.45,10,14.5,10);
    hall();
    stationTick=flush(fallback);
    cards.length=0;
    batches.clear();
  }else if(s.district<3)hall();
  if(s.district<3){
    shape(-24,-.028,3,19.5,.115,15,snow||0x948f88);
    shape(-24,-.031,-8.5,4.7,.1,11,0x969088);
    for(let j=-4;j<=4;j++)shape(-24+j*2,.034,-1.7,.02,.008,5.42,0x6a6865);
    glow(-24,s.district===1?-5:.41,7,5.6,0xff653f);
  }
  kiosk();
  [sleeper,oldTown,offices,station][s.district]();
  if(s.district===3)ride=commuter(group,origin,scale);
  const tick=flush(group);
  return (time,nightFactor,wetness,minutes)=>{
    tick(time,nightFactor,wetness,minutes);
    stationTick?.(time,nightFactor,wetness,minutes);
    ride?.(time,minutes);
  };
}

// Analytic light pools share the stone shader so an extra shadow map or
// point-light pass is unnecessary for each small lantern and platform lamp.
function facade(origin,scale,district,dusk,wet){
  const material=stonework(new T.MeshLambertMaterial());
  const compile=material.onBeforeCompile;
  material.customProgramCacheKey=()=> 'place-light-'+district;
  material.onBeforeCompile=shader=>{
    compile(shader);
    Object.assign(shader.uniforms,{dusk,wet,site:{value:new T.Vector2(origin,scale)}});
    const spill=[
      `float spill=exp(-.31*dot(vec2(place.x+9.22,along-1.7),vec2(place.x+9.22,along-1.7)));
       lampColor+=spill*vec3(.08,.98,.39);`,
      `vec3 offset=vec3(abs(place.x-33.)-3.15,place.y-3.,along);
       lampColor+=vec3(1.,.51,.13)*1.1/(1.+dot(offset,offset));
       lampColor+=vec3(.85,.51,.18)*exp(-.098*pow(abs(place.x-24.),2.)-.23*pow(abs(place.y-4.),2.));`,
      `if(place.x>14.){
         float band=fract((place.y-.29)/4.22)-.5;
         lampColor+=vec3(.04,.44,.74)*(.09+.79*pow(abs(band)*2.,5.));
       }`,
      `if(place.x>15.&&place.x<51.){
         float spot=pow(.5+.5*cos((place.x-18.41)*1.301),2.);
         lampColor+=vec3(.98,.82,.59)*(.45+.46*spot)*smoothstep(.0,1.5,place.y)
             *(1.-smoothstep(4.4,5.5,place.y))*(1.-smoothstep(2.4,5.2,along));
       }`
    ][district];
    shader.fragmentShader='uniform vec2 site; uniform float dusk,wet;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        float along=(place.z-site.x)/site.y;
        vec3 lampColor=vec3(0.);
        if(place.x< -14.){
          float dx=max(0.,abs(place.x+24.)-3.);
          lampColor=vec3(1.,.69,.45)*.55*exp(-.072*dx*dx-.084*pow(abs(place.y-3.),2.));
        }
        ${spill}
        outgoingLight+=diffuseColor.rgb*lampColor*dusk;
        if(place.y<.13)outgoingLight*=1.-.39*wet;
        #include <opaque_fragment>
      `);
  };
  return material;
}

// A single, low-cost reflection sample per pane on the higher quality tiers.
// Without a probe, blend in a sky gradient using the same view-dependent tint.
function glazing(dusk){
  const material=new T.MeshPhongMaterial({transparent:true,opacity:.61,depthWrite:false,
    specular:0x9eb7ca,shininess:84});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,reflections,{dusk});
    shader.fragmentShader=probeGLSL+'uniform float dusk;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        vec3 eyeDir=normalize(vViewPosition);
        vec3 r=inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix);
        float fresnel=pow(1.-clamp(dot(eyeDir,normal),0.,1.),3.);
        vec3 env=mix(vec3(.055,.105,.15),vec3(.57,.76,.9),smoothstep(-.17,.23,r.y))*(1.-dusk*.91);
        if(probeReady>.5)env=mix(env,textureCube(streetProbe,r,.45).rgb,.8);
        outgoingLight=outgoingLight*.34+env*(.39+.6*fresnel);
        diffuseColor.a+=.32*fresnel;
        #include <opaque_fragment>
      `);
  };
  return material;
}

// Broad diffuse spill on dry pavers narrows into broken specular streaks on
// wet stone. River strips use the same pass with animated wave displacement.
function pavement(seconds,dusk,wet,water,winter,atlas){
  return new T.ShaderMaterial({
    uniforms:{seconds,dusk,wet,atlas:{value:atlas},water:{value:Number(water)},slush:{value:winter?.62:0}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 p;
      varying vec3 tint;
      attribute vec2 row;
      varying vec2 band;
      void main(){
        p=uv*2.-1.;tint=instanceColor;band=row;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      varying vec3 tint;
      uniform float seconds, dusk, wet, water, slush;
      varying vec2 band;
      uniform sampler2D atlas;
      void main(){
        float wave=(1.+.62*wet)*(sin(p.y*59.+seconds*1.6)+sin(p.y*92.-seconds*2.7+.86*p.x));
        float grain=fract(sin(dot(floor(p*vec2(23.,178.)),vec2(72.19,42.85)))*3742.57);
        float x=p.x+.09*wave*water+.09*(grain-.5);
        float pool=smoothstep(-.8,.73,sin(x*9.+p.y*4.)+.64*cos(p.y*34.+x*7.)+.6*grain);
        float blur=exp(-3.3*dot(p,p));
        float streak=exp(-x*x*10.)*(1.-p.y*p.y);
        float power=mix(.12*blur,.41*streak,water);
        power+=max(max(wet,slush),water)*(.21*blur+.75*streak)*(.17+.83*pool)*(.42+.7*grain);
        if(band.x>0. && max(wet,slush)>.01){
          float v=(p.y-.18)*2.1+.08*wave+.15*(grain-.5);
          float u=.5-.59*x+.014*wave;
          vec3 echo=texture2D(atlas,vec2(clamp(u,.02,.98),band.x+band.y*clamp(v,-1.,1.))).rgb;
          float edge=1.-smoothstep(.72,1.,max(abs(v),abs(u-.5)*2.));
          power+=max(wet,slush)*edge*(.3+.64*pool)*max(echo.r,max(echo.g,echo.b));
        }
        // The pharmacy beacon has a cruciform lens rather than lettering.
        if(tint.g>.86&&tint.r<.025&&tint.b<.4){
          vec2 crossUV=abs(vec2(x+.035*wave,p.y-.17));
          float d=max(min(crossUV.x,crossUV.y)-.082,max(crossUV.x,crossUV.y)-.31);
          power+=max(wet,slush)*(.31+.4*grain)*(1.-smoothstep(.0,.08,d));
        }
        gl_FragColor=vec4(tint,power*(.08+.91*dusk));
        #include <colorspace_fragment>
      }`
  });
}

// A terminating line with a cab at each end. Clip inside the underpass
// so cars enter and leave through the portal rather than popping into view.
function commuter(group,origin,scale){
  const train=new T.Group();
  train.position.set(0,0,origin+6.05*scale);train.scale.z=scale;
  group.add(train);
  const headlights=[],pieces=[[],[],[],[]],m=new T.Matrix4(),color=new T.Color();
  function part(x,y,z,w,h,d,c,layer=0,tilt=0){
    pieces[layer].push([x,y,z,w,h,d,c,tilt]);
  }
  const steel=0x9ca5aa,iron=0x303439,pane=0x243b49,red=0xc43232;
  for(const a of [-1,1]){
    const x=33+9*a;
    part(x,1.04,0,16.79,.54,2.64,iron);
    part(x,2.55,0,17.42,2.57,3,steel);
    part(x,3.98,0,17.1,.35,2.86,0x697074);
    part(x,4.22,0,5,.24,2.03,0x464d53);
    for(const k of [-1,1]){
      part(x+k*5.25,4.18,0,1.97,.167,1.33,iron);
      for(let i=-3;i<=3;i++)part(x+k*5.25+i*.23,4.28,0,.104,.082,1.26,steel);
    }
    // A sprung pantograph sits directly under the 5.83 m contact wire.
    for(const lane of [-.47,.47]){
      part(x-a*2.52,4.7,lane,1.56,.078,.073,iron,0,-a*.518);
      part(x-a*2.52,5.4,lane,1.56,.078,.073,iron,0,a*.518);
    }
    part(x-a*1.86,5.76,0,.226,.103,1.69,iron);
    part(x+a*8.46,2.56,0,.62,2.5,2.84,red);
    part(x+a*8.87,2.04,0,.42,1.31,2.73,red);
    part(x+a*8.79,3.19,0,.16,.99,2.49,pane);
    part(x+a*9.067,1.41,0,.15,.25,2.73,iron);
    part(x+a*9.14,1.16,0,.33,.23,.47,steel);
    part(x+a*8.88,3.51,0,.064,.151,1.06,0xffbd42,3);
    part(x+a*8.88,3.19,0,.09,1,.065,iron);
    for(const b of [-1,1]){
      headlights.push([pieces[3].length,a]);
      part(x+a*9.09,2.16,b*.92,.083,.176,.51,a<0?0xffefb9:0xef4336,3);
      part(x,2.96,b*1.5,17.21,1.03,.024,iron);
      part(x,1.73,b*1.5,17.42,.27,.036,red);
      part(x,3.74,b*1.51,17.21,.165,.052,red);
      for(let j=-4;j<=4;j++){
        const u=x+j*1.75;
        if(Math.abs(j)===3)continue;
        part(u,2.97,b*1.52,1.48,.86,.032,pane);
        part(u,3.14,b*1.537,1.36,.41,.013,a*j%3===0?0x9b947c:0x79745e,3);
        part(u,3.29,b*1.54,1.29,.061,.014,0xffdb94,3);
        part(u,3.02,b*1.55,.064,.89,.018,steel);
      }
      for(const k of [-1,1]){
        const u=x+5.7*k;
        part(u,2.52,b*1.546,1.74,2.28,.032,iron);
        part(u,2.47,b*1.56,1.62,1.96,.016,0x6a6452,3);
        for(const leaf of [-1,1]){
          part(u+leaf*.65,2.47,b*1.571,.057,1.92,.011,iron);
          part(u+leaf*.46,2.47,b*1.571,.047,1.9,.011,0xb99957);
        }
        part(u,3.38,b*1.574,1.54,.07,.012,0xffd697,3);
        part(u,1.64,b*1.574,1.54,.32,.012,0x443b32,3);
        part(u,1.46,b*1.55,1.71,.064,.146,0xe9c369);
        for(const leaf of [-1,1]){
          const v=u+.414*leaf,layer=b<0?(leaf<0?1:2):0;
          part(v,2.53,b*1.586,.791,2.13,.061,red,layer);
          part(v,2.86,b*1.622,.613,1.06,.023,pane,layer);
        }
        part(x+k*5.9,.89,b*1.052,3.26,.41,.24,iron);
        for(const side of [-1,1])part(x+k*5.9+side*.42,.88,b*1.204,.163,.48,.123,0x4f5355);
      }
    }
  }
  part(33,2.49,0,.84,2.42,2.83,iron);
  const geo=new T.BoxGeometry();
  const meshes=pieces.map((list,i)=>{
    const material=i===3?new T.MeshBasicMaterial():new T.MeshLambertMaterial();
    material.onBeforeCompile=shader=>{
      shader.vertexShader='varying float trackX;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n trackX=(modelMatrix*instanceMatrix*vec4(position,1.)).x;');
      shader.fragmentShader='varying float trackX;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\n if(trackX>96.82)discard;');
    };
    const mesh=new T.InstancedMesh(geo,material,list.length);
    list.forEach(([x,y,z,w,h,d,c,tilt],j)=>{
      mesh.setMatrixAt(j,m.makeRotationZ(tilt).scale(new T.Vector3(w,h,d)).setPosition(x,y,z));mesh.setColorAt(j,color.set(c));
    });
    train.add(mesh);
    return mesh;
  });
  const wheels=new T.InstancedMesh(new T.CylinderGeometry(.42,.42,.196,16).rotateX(Math.PI/2),meshes[0].material,32);
  const centers=[];
  for(const a of [-1,1])for(const k of [-1,1])for(const side of [-1,1])for(const b of [-1,1]){
    const x=33+a*9+k*5.9+side*1.14;
    centers.push([x,b*.76]);
    wheels.setColorAt(centers.length-1,color.set(0x303134));
    wheels.setColorAt(centers.length+15,color.set(0xa0a5a6));
  }
  wheels.frustumCulled=false;
  train.add(wheels);
  const smooth=T.MathUtils.smoothstep;
  let direction=-1;
  return (time,minutes=900)=>{
    train.visible=minutes<60 || minutes>=300;
    const t=time%52;
    const toward=t<25?-1:1;
    if(direction!==toward){
      direction=toward;
      for(const [index,a] of headlights)meshes[3].setColorAt(index,color.set(a===toward?0xffefb9:0xef4336));
      meshes[3].instanceColor.needsUpdate=true;
    }
    const run=Math.max(0,14-t,t-30)/14;
    train.position.x=84*run*run;
    const theta=-train.position.x/.42;
    for(let i=0;i<centers.length;i++){
      const [x,z]=centers[i];
      wheels.setMatrixAt(i,m.makeRotationZ(theta).setPosition(x,.855,z));
      wheels.setMatrixAt(i+16,m.makeScale(.48,.48,1.31).setPosition(x,.855,z));
    }
    wheels.instanceMatrix.needsUpdate=true;
    const door=.84*(smooth(t,14,15)-smooth(t,28,29));
    meshes[1].position.x=-door;meshes[2].position.x=door;
  };
}

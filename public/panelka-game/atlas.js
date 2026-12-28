const $=q=>document.querySelector(q);
const canvas=$('canvas'), c=canvas.getContext('2d');
const districts=[...document.querySelectorAll('nav button')],layers=[...document.querySelectorAll('.switch button')];
const areas=[
  ['Kuntsevo','Yartsevskaya Street crosses Elninskaya Street near Molodyozhnaya station.','A garage row and hockey rink face the house across the yard.',[['Ярцевская улица',68,-171],['Ельнинская улица',-195,10]],'Hockey rink'],
  ['Okhotny Ryad','Mokhovaya Street runs along the edge of the Kremlin towards Okhotny Ryad.','A portal opens into a second courtyard. The metro entrance borrows its form from Krasnye Vorota.',[['Моховая улица',50,10],['улица Охотный Ряд',-239,-31]],'Courtyard'],
  ['Moscow City','Presnenskaya Embankment faces Taras Shevchenko Embankment across the Moskva River.','A straight river reach frames the towers. The Third Ring crosses on a raised deck.',[['Пресненская набережная',-51,-124],['набережная Тараса Шевченко',154,5]],'Footbridge'],
  ['Krasnogorsk','Pavshinsky and Krasnogorsky boulevards meet among apartment blocks beyond the ring road.','The rail platform, pine belt and local train are additions to the mapped district.',[['Павшинский бульвар',-198,15],['Красногорский бульвар',30,-162]],'Rail station']
];
let district=0,game=false,data,zoom=1,x=0,y=0,scale;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const W=()=>canvas.clientWidth,H=()=>canvas.clientHeight;
const orange='#ff8352';
function reset(){zoom=1;x=y=0;draw()}
async function select(index){
  district=index;
  districts.forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
  data=null;
  $('#description').textContent='Loading map data…';
  try{
    const source=await import('./map'+index+'.js');
    if(index!==district)return;
    data=source.default;
    reset();describe();
  }catch(error){
    $('#description').textContent='The map could not load. Select the district again to retry.';
    console.error(error);
  }
}
function describe(){
  if(!data)return;
  const [name,streets,edit]=areas[district];
  $('#district').textContent=name;
  $('#description').textContent=game?edit:streets;
  $('#buildings').textContent=data.buildings.filter(b=>!game||b[0]>0).length.toLocaleString('en');
  $('#roads').textContent=(game?data.ground:data.streets).length.toLocaleString('en');
  $('#focus').textContent=game?'Edited site':'Featured streets';
  $('#download').href='map'+district+'.js';
}
function draw(){
  if(!data)return;
  const {origin,streets,ground,buildings,rivers,names,turns}=data;
  const w=W(),h=H(),dpr=Math.min(2,devicePixelRatio);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
    canvas.width=w*dpr;canvas.height=h*dpr;
  }
  scale=Math.max(w,h)/1220*zoom;
  const limit=n=>Math.max(0,610-n/scale*.5);
  x=clamp(x,-limit(w),limit(w));y=clamp(y,-limit(h),limit(h));
  c.setTransform(dpr,0,0,dpr,0,0);
  c.fillStyle='#192832';c.fillRect(0,0,w,h);
  c.save();c.translate(w/2-x*scale,h/2-y*scale);c.scale(scale,scale);
  c.lineCap=c.lineJoin='round';
  function line(a,i,size,color){
    c.beginPath();c.moveTo(a[i],a[i+1]);
    for(let j=i+2;j<a.length;j+=2)c.lineTo(a[j],a[j+1]);
    c.lineWidth=size;c.strokeStyle=color;c.stroke();
  }
  for(let i=-600;i<=600;i+=100){
    line([i,-610,i,610],0,.66/scale,'#2c3b44');
    line([-610,i,610,i],0,.66/scale,'#2c3b44');
  }
  if(game)for(const a of data.water)line(a,1,a[0],'#387ca2');
  else for(const a of rivers)line(a,0,district===3?39:28,'#387ca2');
  const originals=new Map(data.source.map(([id,...ring])=>[id,[0,...ring]]));
  for(const [id,lot] of buildings.entries()){
    if(game&&lot[0]<0)continue;
    const a=!game&&originals.has(id)?originals.get(id):lot;
    c.beginPath();c.moveTo(a[1],a[2]);
    for(let i=3;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);
    c.closePath();
    c.fillStyle=Math.abs(lot[0])>10?'#8196a1':'#586f7c';c.fill();
    c.lineWidth=.5/scale;c.strokeStyle='#a1b3bb';c.stroke();
  }
  const roads=game?ground:streets,offset=game?1:2;
  for(const a of roads)line(a,offset,a[0]+1.5,'#18262f');
  for(const a of roads)line(a,offset,Math.max(a[0],.85/scale),a[0]>=5?'#e7e4d8':'#a3afb4');
  const marks=[];
  if(!game){
    for(const [name,u,v] of areas[district][3]){
      for(const a of streets)if(names[a[1]]===name)line(a,2,a[0]+1.9,orange);
      marks.push([name,u,v]);
    }
  }else{
    for(const [u,v] of turns){c.fillStyle='#a3afb4';c.beginPath();c.arc(u,v,4.04,0,Math.PI*2);c.fill()}
    const {site}=data;
    c.beginPath();c.moveTo(site[0],site[1]);
    for(let i=2;i<site.length;i+=2)c.lineTo(site[i],site[i+1]);
    c.closePath();c.fillStyle='#ff804021';c.fill();
    c.strokeStyle=orange;c.lineWidth=1.4/scale;c.setLineDash([6/scale,4/scale]);c.stroke();c.setLineDash([]);
    for(const a of data.bridges)line(a,1,a[0]+1,'#ffba72');
    if(district===2)line([-350,-53,350,-53],0,12,'#ebe5d7');
    if(district===3)line([-11,53,100,53],0,3,'#ccc0ad');
    c.fillStyle='#ae9b87';
    c.fillRect(-100,district===2?-27:-36,39,16);c.fillRect(62,district===2?-27:-37,30,16);
    c.fillRect(-80,38,46,16);
    if(district!==3)c.fillRect(-33,47,18,10);
    c.fillRect(16,47,34,10);
    c.fillStyle=orange;c.fillRect(-22.5,-6.8,45,13.6);
    marks.push(['Your building',0,0],[areas[district][4],34,52]);
  }
  c.restore();
  // Keep the street anchors fixed to the geometry while labels remain legible.
  c.font='600 '+(w<500?11:13)+'px -apple-system,Arial,sans-serif';
  c.textAlign='center';c.textBaseline='middle';
  marks.sort((a,b)=>a[2]-b[2]).forEach(([text,u,v],i)=>{
    const a=w/2+(u-x)*scale,b=h/2+(v-y)*scale;
    if(a<0||b<0||a>w||b>h)return;
    const size=c.measureText(text).width+18;
    const px=clamp(a,8+size/2,w-8-size/2),py=i===0?Math.max(87,b-42):Math.min(h-45,b+42);
    c.beginPath();c.moveTo(a,b);c.lineTo(px,py);c.strokeStyle='#f9b293';c.lineWidth=1.5;c.stroke();
    c.beginPath();c.arc(a,b,4,0,Math.PI*2);c.fillStyle=orange;c.fill();c.strokeStyle='#fff4e8';c.stroke();
    c.fillStyle='#f8f6ec';c.beginPath();c.roundRect(px-size/2,py-13,size,26,5);c.fill();
    c.fillStyle='#1b2832';c.fillText(text,px,py+.5);
  });
  // North in the local street-aligned projection.
  c.save();c.translate(w-34,34);c.fillStyle='#11202ae8';c.beginPath();c.arc(0,0,23,0,Math.PI*2);c.fill();
  c.fillStyle='white';c.font='bold 10px Arial';c.fillText('N',0,-11);
  c.translate(0,4);c.rotate(-origin[2]*Math.PI/180);c.beginPath();c.moveTo(0,-10);c.lineTo(6,9);c.lineTo(0,5);c.lineTo(-6,9);c.fillStyle=orange;c.fill();c.restore();
  const length=[500,200,100,50,25,10,5].find(l=>l*scale<96)||5;
  c.fillStyle='#15202bea';c.fillRect(0,h-51,68+length*scale,29);
  line([12,h-40,12,h-34,12+length*scale,h-34,12+length*scale,h-40],0,1.6,'#fff');
  c.font='12px Arial';c.fillStyle='white';c.fillText(length+' m',38+length*scale,h-36);
}

districts.forEach((b,i)=>b.onclick=()=>select(i));
layers.forEach((b,i)=>b.onclick=()=>{
  game=!!i;
  layers.forEach((el,j)=>el.setAttribute('aria-pressed',i===j));
  describe();draw();
});
function magnify(by,dx=0,dy=0){
  if(!data)return;
  const next=clamp(zoom*by,1,7);
  x+=dx/scale*(1-zoom/next);y+=dy/scale*(1-zoom/next);
  zoom=next;draw();
}
const [plus,minus,home]=document.querySelectorAll('.zoom button');
plus.onclick=()=>magnify(1.6);minus.onclick=()=>magnify(1/1.6);home.onclick=reset;
canvas.onkeydown=e=>{
  if(!data)return;
  const move={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[e.key];
  if(move){x+=move[0]*52/scale;y+=move[1]*52/scale;draw()}
  else if(e.key==='Home')reset();
  else if(['+','=','-'].includes(e.key))magnify(e.key==='-'?1/1.6:1.6);
  else return;
  e.preventDefault();
};
canvas.onwheel=e=>{
  if(!e.ctrlKey&&!e.metaKey)return;
  e.preventDefault();magnify(Math.exp(-e.deltaY*.008),e.offsetX-W()/2,e.offsetY-H()/2);
};
const touches=new Map();
function span(){const [a,b]=touches.values();return b?Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY):0}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,e)};
canvas.onlostpointercapture=e=>touches.delete(e.pointerId);
canvas.onpointermove=e=>{
  const old=touches.get(e.pointerId);
  if(!old||!data)return;
  const distance=span();touches.set(e.pointerId,e);
  if(distance)magnify(span()/distance);
  else{x-=(e.clientX-old.clientX)/scale;y-=(e.clientY-old.clientY)/scale;draw()}
};
new ResizeObserver(draw).observe(canvas);
select(0);

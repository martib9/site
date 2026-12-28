"""Check static walking routes in the shipped game modules. See docs/panelka-game.md."""

import os
import shutil
import sys
from playwright.sync_api import sync_playwright


# Run from the atlas so the app's animation loop doesn't compete with the
# test. Each case constructs the same district, house and collision index.
CHECK = """async ([area,type,entrances,quality])=>{
  const {districts}=await import('./geography.js');
  const {street}=await import('./street.js'), {district}=await import('./district.js');
  const {building}=await import('./building.js'), {walkWorld}=await import('./walk-world.js');
  const {smoothstep}=(await import('./three.js')).MathUtils;
  const s={season:[0,1,0,2][area],quality,district:area,type,floors:7,height:300,
    entrances,lights:55,night:area===2,rain:area===3,open:0,finish:0,worn:true};
  const b=building(s),{width,depth}=b.userData;
  const city=district(s,width,depth),road=street(s,width,depth);
  road.userData.traffic=[];
  city.userData.taxis=[];
  const {blocked,floor,spawn}=walkWorld(s,city,b,road);
  const check=(ok,message)=>{if(!ok)throw new Error(message)};
  check(!blocked(spawn.x,spawn.z,.31),'Invalid spawn');
  const origin=depth/2+40,scale=Math.min(1,(58-origin)/10.75);
  const z=u=>origin+u*scale;
  const goals=[[[39.72,z(5.37)],[-11,z(-1)]],                  // rink and garages
               [[33,z(5.2)],[28,z(7.5)],[37,z(7.5),3.76]],    // arch and landing
               [[33,z(5.5)],[0,-25]],                         // underpass and quay
               [[32,z(-2.2)],[32,z(1.5),1.465],[42,z(1.42),1.465],[18,z(1.2),1.465]]][area];
  // Flood the central 288 x 147 m with the resident's radius and step limit.
  const grid=.16,N=1800,M=920;
  const state=new Int8Array(N*M),queue=new Int32Array(N*M);
  const id=(x,z)=>Math.round((z+68)/grid)*N+Math.round((x+144)/grid);
  let a=0,tail=0;
  queue[tail++]=id(spawn.x,spawn.z);
  state[queue[0]]=1;
  while(a<tail){
    const cur=queue[a++],y=floor((cur%N)*grid-144,Math.floor(cur/N)*grid-68);
    for(const step of [1,-1,N,-N]){
      const q=cur+step;
      if(q<0||q>=N*M||state[q]||Math.abs(q%N-cur%N)>1)continue;
      const x=(q%N)*grid-144,v=Math.floor(q/N)*grid-68;
      if(blocked(x,v,.31)){state[q]=-1;continue}
      if(Math.abs(floor(x,v)-y)>.39)continue;
      state[q]=1;queue[tail++]=q;
    }
  }
  for(const [x,v,level] of goals){
    check(state[id(x,v)]===1,'Unreachable destination '+[x,v]);
    if(level)check(Math.abs(floor(x,v)-level)<.025,'Wrong landing height '+[x,v]);
  }
  if(area===2)for(let x=-139;x<=139;x+=.5)for(let v=-42;v<=-29;v+=.5)
    check(blocked(x,v,.31),'Water leak '+[x,v]);
  // Apply the same street alignment as groundMap to the downloaded atlas.
  const shift=(x,v)=>v+(depth/2-7)*(1-smoothstep(Math.abs(v-15),0,13))*
    (1-smoothstep(Math.abs(x),270,290));
  let count=0;
  for(const line of districts[area].ground)for(let i=1;i+3<line.length;i+=2){
    const x=line[i],v=shift(x,line[i+1]),b=line[i+2],d=shift(b,line[i+3]);
    const n=Math.ceil(Math.hypot(b-x,d-v)*2);
    let last=floor(x,v);
    for(let j=0;j<=n;j++){
      const X=x+(b-x)*j/n,Z=v+(d-v)*j/n;
      if(Math.max(Math.abs(X),Math.abs(Z))>510)continue;
      check(!blocked(X,Z,.31),'Road blocked at '+[X,Z]);
      const y=floor(X,Z);
      check(Math.abs(y-last)<=.39,'Abrupt level change '+[X,Z]);
      last=y;count++;
    }
  }
  check(count>10000,'Incomplete road data');
  return {area,width,samples:count,destinations:goals.length};
}"""


with sync_playwright() as pw:
    for profile in sys.argv[2:] or ['desktop', 'iphone13']:
        mobile = profile == 'iphone13'
        browser = pw.webkit.launch() if mobile else pw.chromium.launch(
            channel=os.getenv('PANELKA_BROWSER'),
            executable_path=None if os.getenv('PANELKA_BROWSER') else shutil.which('chromium'))
        try:
            for district in range(4):
                for plan in [(11, 10, 1), (0, 3, 3)]:
                    page = browser.new_page(**(pw.devices['iPhone 13'] if mobile else {}))
                    page.goto(sys.argv[1].rstrip('/') + '/map-data.html')
                    print(profile, page.evaluate(CHECK, [district, *plan]), flush=True)
                    page.close()
        finally:
            browser.close()

// Run with Node 22.7+ from the site root: node tests/panelka-traffic.mjs
import assert from 'node:assert/strict';
import {lanes} from '../public/panelka-game/service.js';

// Stop long enough for an unimpeded car to complete the 540 m loop.
// A stopped car must keep its place when the nominal slot wraps.
for (const district of [0,1,2,3]) {
  for (const sign of [-1,1]) for (const fps of [10,30,60]) {
    const simulation=lanes({district,entrances:3},45);
    const pedestrian={x:15,z:14+sign*1.9};
    const previous=[];
    let stopped=false, passed=false;
    for (let frame=0;frame<105*fps;frame++) {
      const t=frame/fps;
      const walker=t<90?pedestrian:null;
      simulation.tick(17.6+t,walker,14);
      for (const [k,car] of simulation.cars.entries()) {
        const label='district '+district+' lane '+sign+' car '+k+' at '+t;
        if (frame) {
          const speed=(car.distance-previous[k])*fps;
          assert.ok(speed>=-1e-6&&speed<24,'Wheel jump in '+label+' speed '+speed);
        }
        previous[k]=car.distance;
        if (car.sign!==sign || car.kind==='response') continue;
        const ahead=(pedestrian.x-car.x)*sign;
        if (walker&&t>4) {
          assert.ok(Math.abs(ahead)>car.length/2+.5,'Collision in '+label);
          if(car.yielding && car.speed<.05) stopped=true;
        }
        if(!walker&&ahead<0&&ahead>-1) passed=true;
      }
    }
    assert.ok(stopped&&passed,'Queue did not stop and restart in district '+district);
  }
  console.log('PASS district',district,'both directions at 10, 30 and 60 Hz');
}

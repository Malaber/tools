import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeModel} from '../floor-planner/model.js';
import {walkableArea} from '../floor-planner/walkthrough.js';
import {createTour} from '../floor-planner/tour.js';
import {defaultProject,normalizeProject,buildStandalone} from '../expose/core.js';

const room={kind:'room',x:0,y:0,w:6,d:6,h:0};
const base={version:2,items:[room],tour:[[1,1],[3,1],[3,3]]};
const entry={at:0,label:'Entry',yaw:175,pitch:-5};
const end={at:2,label:'Living',yaw:-175,pitch:-20,pan:-62};
const plan=model=>createTour(model,walkableArea(model));
const degrees=angle=>angle*180/Math.PI;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);

test('POIs survive project export, carry no executable labels and require unique waypoint indices',()=>{
  const project=normalizeProject({...defaultProject(),model:{...base,pois:[{...end,label:'</script><img src=x>'},entry]}});
  const html=buildStandalone(project,'');
  assert.equal(project.model.pois[0].pan,0);
  assert.equal(project.model.pois[1].pan,-62);
  assert.doesNotMatch(html,/<\/script><img src=x>/);
  assert.match(html,/function createTour/);
  for(const invalid of [{at:3},{at:.1},{yaw:181},{pan:-181},{pitch:Infinity},{label:' '}]) {
    assert.throws(()=>normalizeModel({...base,pois:[{...end,...invalid}]}));
  }
  assert.throws(()=>normalizeModel({...base,pois:[entry,entry]}));
  assert.throws(()=>normalizeModel({...base,tour:undefined,pois:[entry]}));
});

test('a transit point steers without turning, yaw crosses 180 by the short arc, then pans once',()=>{
  const flight=plan(normalizeModel({...base,pois:[entry,end]}));
  const arrival=flight.stops[1].time;
  near(degrees(flight.at(0).yaw),175);
  near(degrees(flight.at(arrival/2).yaw),180);
  near(degrees(flight.at(arrival).yaw),185);
  near(degrees(flight.at(arrival).pitch),-20);
  near(degrees(flight.at(flight.duration).yaw),123);
  assert.deepEqual(flight.at(flight.duration+1),flight.at(flight.duration));
  const still=plan(normalizeModel({...base,tour:[[1,1]],pois:[{...entry,pan:60}]}));
  near(degrees(still.at(still.duration).yaw),235);
});

test('legacy tours ease through reversals and bound angular speed even on a short return',()=>{
  const flight=plan(normalizeModel({...base,tour:[[1,1],[3,1],[2.9,1]]}));
  const turn=flight.stops[1].time;
  near(flight.at(turn).x,3);
  near(flight.at(turn-.0001).x,3);
  near(flight.at(turn+.0001).x,3);
  for(let t=.01;t<=flight.duration;t+=.01){
    assert.ok(Math.abs(degrees(flight.at(t).yaw-flight.at(t-.01).yaw))<.4);
  }
  near(Math.abs(degrees(flight.at(flight.duration).yaw)),180);
});

test('curve smoothing yields to obstacles and invalid straight legs identify the blocked points',()=>{
  const model={...base,tour:[[1,1],[3,3],[5,3]]};
  const open=plan(model);
  const mid=open.at(open.stops[1].time/2);
  assert.ok(mid.y>mid.x+.15);
  const obstacle={kind:'wall',x:mid.x-.035,y:mid.y-.035,w:.07,d:.07,h:2};
  const tight={...model,items:[room,obstacle]};
  const area=walkableArea(tight);
  const flight=plan(tight);
  for(let t=0;t<flight.duration;t+=.01) {
    const {x,y}=flight.at(t);
    assert.ok(area.clear(x,y));
  }
  assert.throws(()=>plan({...model,items:[room,{...obstacle,x:2,y:2}]}),/Punkt 1 zu 2/);
});

test('closing a tour at the first POI restores the wide view without repeating its pan',()=>{
  const model=normalizeModel({...base,tour:[...base.tour,[1,1]],pois:[{...entry,pan:65},end]});
  const flight=plan(model);
  assert.deepEqual(flight.stops.map(stop=>stop.at),[0,2,0]);
  const final=flight.at(flight.duration);
  const first=flight.at(0);
  near(final.x,first.x);
  near(final.y,first.y);
  near(Math.cos(final.yaw),Math.cos(first.yaw));
  near(Math.sin(final.yaw),Math.sin(first.yaw));
  near(final.pitch,first.pitch);
  near(flight.stops.at(-1).time,flight.duration);
  near(flight.stops.at(-1).view.yaw,final.yaw);
  const other=plan({...model,pois:[...model.pois,{...end,at:3}]});
  assert.equal(other.stops.at(-1).at,3);
});

test('manual walking tracks the nearest POI in the current room, including open-plan areas',()=>{
  const model=normalizeModel({...base,items:[room,{...room,x:6}],tour:[[1,1],[4,2],[6.1,2]],
    pois:[entry,{...end,at:1},end]});
  const area=walkableArea(model);
  assert.equal(area.stationAt(1,2),0);
  assert.equal(area.stationAt(5.9,2),1);
  assert.equal(area.stationAt(6.2,2),2);
  assert.equal(area.stationAt(9,4),2);
  assert.equal(walkableArea(base).stationAt(1,1),undefined);
});

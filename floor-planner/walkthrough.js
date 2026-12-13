import {createTour} from './tour.js';
import {footprint} from './geometry.js';
import {drawWalkthrough, walkFloorPoint} from './scene.js?v=tour';

export function isFitting(item) {
  return item.fixed ?? (item.asset?.startsWith('kitchen') || ['bathroomSink','toilet','bathWallToilet','bathCeramicBasin','bathShowerMixer','bathTowelRail'].includes(item.asset));
}

export function walkthroughModel(model, furnished) {
  if (furnished) return model;
  const furniture = ['bed', 'sofa', 'table', 'cabinet', 'custom', 'furniture'];
  return {...model, items: model.items.filter(item => {
    if (!furniture.includes(item.kind)) return true;
    return isFitting(item);
  })};
}

export function walkableArea(model) {
  const floors = [], obstacles = [];
  const radius = .11;
  for (const item of model.items) {
    if (item.kind === 'room' || item.kind === 'door') {
      floors.push(footprint(item));
    } else if (item.kind === 'window' && item.openPane) {
      const alongX = item.w >= item.d;
      const key = alongX ? 'x' : 'y', size = alongX ? 'w' : 'd';
      const span = item[size] / item.panes;
      const start = (item.openPane - 1) * span, end = start + span;
      floors.push(footprint({...item, [key]:item[key]+start, [size]:span}));
      if (start > 0) obstacles.push(footprint({...item, [size]:start}));
      if (end < item[size] - .0001) {
        obstacles.push(footprint({...item, [key]:item[key]+end, [size]:item[size]-end}));
      }
    } else if ((item.z ?? 0) < .95 && item.h > .09) {
      obstacles.push(footprint(item));
    }
  }

  function contains(polygon, x, y) {
    let inside = false;
    for (let i=0, j=polygon.length-1; i<polygon.length; j=i++) {
      const [a,b]=polygon[i], [c,d]=polygon[j];
      if ((b>y)!==(d>y) && x < (c-a)*(y-b)/(d-b)+a) inside=!inside;
    }
    return inside;
  }
  function isNear(polygon,x,y) {
    if (contains(polygon,x,y)) return true;
    return polygon.some(([a,b],i) => {
      const [c,d]=polygon[(i+1)%polygon.length];
      const u=c-a, v=d-b, lengthSquared=u*u+v*v;
      const t=lengthSquared ? Math.max(0,Math.min(1,((x-a)*u+(y-b)*v)/lengthSquared)) : 0;
      return (x-a-t*u)**2+(y-b-t*v)**2 < radius**2;
    });
  }
  function clear(x,y) {
    return floors.some(floor=>contains(floor,x,y)) && !obstacles.some(block=>isNear(block,x,y));
  }
  function canReach(fromX, fromY, x, y) {
    if (!clear(x, y)) return false;
    const dx = x-fromX, dy = y-fromY;
    const steps = Math.ceil(Math.hypot(dx, dy)/.06);
    for (let i=1; i<steps; i++) {
      if (!clear(fromX+dx*i/steps, fromY+dy*i/steps)) return false;
    }
    return true;
  }
  function start() {
    const route=model.tour;
    if (route?.length && clear(...route[0])) {
      const [[x,y],[a,b]=route[0]]=route;
      const entry=model.pois?.find(p=>p.at===0) ?? model.startView;
      const yaw=entry?entry.yaw*Math.PI/180:Math.atan2(b-y,a-x);
      return {x,y,yaw,pitch:(entry?.pitch??0)*Math.PI/180};
    }
    // Try the centre of each floor, then the open part of its footprint.
    for(const o of model.items.filter(item=>item.kind==='room')) {
      const cx=o.x+o.w/2, cy=o.y+o.d/2;
      if(clear(cx,cy)) return {x:cx,y:cy,yaw:0,pitch:0};
      for(let y=o.y+.15;y<o.y+o.d;y+=.35) {
        for(let x=o.x+.15;x<o.x+o.w;x+=.35) {
          if(clear(x,y)) return {x,y,yaw:0,pitch:0};
        }
      }
    }
    return null;
  }
  return {clear,canReach,start};
}

export function walkthroughMarkup() {
  return `<div class="walk-controls" data-walk-controls hidden>
    <div class="walk-options">
      <select aria-label="Station im Rundgang" data-station hidden></select>
      <button data-tour type="button" hidden>Tour starten</button>
      <button data-reset-walk type="button">Zum Start</button>
      <button data-expand-walk type="button" aria-pressed="false">Ansicht vergrößern</button>
    </div>
    <div class="walk-directions" role="group" aria-label="Bewegung">
      <button data-move="left" type="button" aria-label="Nach links gehen">←</button>
      <button data-move="forward" type="button" aria-label="Vorwärts gehen">↑</button>
      <button data-move="back" type="button" aria-label="Rückwärts gehen">↓</button>
      <button data-move="right" type="button" aria-label="Nach rechts gehen">→</button>
    </div>
    <p class="walk-help">Zum Gehen auf den Boden tippen oder WASD und die Richtungstasten nutzen. Zum Umsehen ziehen.</p>
    <p class="walk-status" data-walk-status role="status"></p>
  </div>`;
}

export function attachWalkthrough(root, view) {
  const panel=root.querySelector('[data-walk-controls]');
  const tourButton=panel.querySelector('[data-tour]');
  const station=panel.querySelector('[data-station]');
  const message=panel.querySelector('[data-walk-status]');
  const expandButton=panel.querySelector('[data-expand-walk]');
  const doc=view.ownerDocument;
  const win=doc.defaultView;
  const held=new Set();
  const keys={w:'forward',a:'left',s:'back',d:'right',arrowup:'forward',arrowdown:'back',arrowleft:'turn-left',arrowright:'turn-right'};
  let source,model,area,camera,route,destination,drag,frame,last=0,active=false;
  const status=text=>{message.textContent=text;};
  function expand(value) {
    root.classList.toggle('walk-expanded',value);
    expandButton.setAttribute('aria-pressed',String(value));
    expandButton.textContent=value?'Ansicht verkleinern':'Ansicht vergrößern';
    if(active) pulse();
  }
  function render() {
    if (!camera || !drawWalkthrough(view,model,camera)) {
      status(camera?'Für den Rundgang wird WebGL benötigt.':'Füge einen begehbaren Boden hinzu.');
      return false;
    }
    status('');
    return true;
  }
  function stopAutomaticMovement() {
    station.value='';
    route=null;
    destination=null;
    tourButton.textContent='Tour starten';
    tourButton.setAttribute('aria-pressed','false');
  }
  function pulse() {
    if (!frame && active) {
      last=win.performance.now();
      frame=win.requestAnimationFrame(update);
    }
  }
  function step(x,y) {
    if(area.clear(camera.x+x,camera.y+y)) {
      camera.x+=x;
      camera.y+=y;
      return true;
    }
    return false;
  }
  function travel(seconds) {
    if(route) {
      if(route.paused) return '';
      const {flight,reduced}=route;
      route.elapsed+=seconds;
      const t=route.elapsed;
      const stop=reduced
        ? flight.stops[Math.min(flight.stops.length-1,Math.floor(t/3.5))]
        : flight.stops.findLast(stop=>stop.time<=t);
      if(reduced) route.stillUntil=(Math.floor(t/3.5)+1)*3.5;
      const next=reduced ? stop.view : flight.at(t);
      if(!reduced&&!area.canReach(camera.x,camera.y,next.x,next.y)) {
        stopAutomaticMovement();
        return 'Hier kannst du den Rundgang manuell fortsetzen.';
      }
      camera={...next};
      const done=reduced ? t>=flight.stops.length*3.5 : t>=flight.duration;
      if(done) stopAutomaticMovement();
      if(!station.hidden&&station.value!==String(stop.at)) station.value=String(stop.at);
      return '';
    }
    if (destination) {
      const dx = destination[0]-camera.x, dy = destination[1]-camera.y;
      const distance = Math.hypot(dx, dy);
      const fraction = Math.min(1, 3.2*seconds/distance);
      if (!step(dx*fraction, dy*fraction) || fraction === 1) destination=null;
      return '';
    }
    const turn=Number(held.has('turn-right'))-Number(held.has('turn-left'));
    const forward=Number(held.has('forward'))-Number(held.has('back'));
    const lateral=Number(held.has('right'))-Number(held.has('left'));
    camera.yaw+=turn*seconds*1.6;
    if(forward||lateral) {
      const scale=1.35*seconds/Math.hypot(forward,lateral);
      const c=Math.cos(camera.yaw),s=Math.sin(camera.yaw);
      const dx=(c*forward-s*lateral)*scale,dy=(s*forward+c*lateral)*scale;
      if(!step(dx,dy)) {step(dx,0);step(0,dy);}
    }
    return '';
  }
  function update(now) {
    frame=0;
    if(!active||!camera) return;
    if(!view.isConnected) {held.clear();stopAutomaticMovement();return;}
    const seconds=Math.max(0,Math.min(.10,(now-last)/1000));
    last=now;
    // Reduced motion holds stills between POIs. Keep the clock running
    // without repainting an unchanged WebGL scene on every frame.
    if(route?.reduced&&!route.paused&&route.stillUntil>route.elapsed+seconds) {
      route.elapsed+=seconds;
      frame=win.requestAnimationFrame(update);
      return;
    }
    const note=travel(seconds);
    if(!render()) {stopAutomaticMovement();return;}
    if(note) status(note);
    if((route&&!route.paused)||destination||held.size) frame=win.requestAnimationFrame(update);
  }
  function reset() {
    stopAutomaticMovement();
    camera=area.start();
    render();
  }
  function setModel(next) {
    source=next;
    model=source;
    area=walkableArea(model);
    tourButton.hidden=!(model.tour?.length>1||model.pois?.[0]?.pan);
    station.hidden=!model.pois?.length;
    station.replaceChildren(new win.Option('Station wählen',''));
    for(const poi of model.pois??[]) station.add(new win.Option(poi.label,String(poi.at)));
    if(!camera||!area.clear(camera.x,camera.y)) camera=area.start();
    render();
  }
  panel.querySelector('[data-reset-walk]').addEventListener('click',reset);
  expandButton.addEventListener('click',()=>expand(!root.classList.contains('walk-expanded')));
  root.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&root.classList.contains('walk-expanded')) {
      expand(false);
      expandButton.focus();
    }
  });
  if(win.ResizeObserver) {
    let width=0,height=0;
    const observer=new win.ResizeObserver(()=>{
      if(!view.isConnected) {observer.disconnect();return;}
      if(width!==view.clientWidth||height!==view.clientHeight) {
        width=view.clientWidth;
        height=view.clientHeight;
        if(route) route.stillUntil=0;
        if(active) pulse();
      }
    });
    observer.observe(view);
  }
  function visit(index,center=false) {
    const [x,y]=model.tour[index];
    if(!area.clear(x,y)) {status('Dieser Punkt ist blockiert.');return;}
    held.clear();
    stopAutomaticMovement();
    const poi=model.pois?.find(p=>p.at===index);
    const [a,b]=model.tour[index+1]??[x,y];
    camera={x,y,yaw:poi?(poi.yaw+(center?poi.pan/2:0))*Math.PI/180:Math.atan2(b-y,a-x),
      pitch:(poi?.pitch??0)*Math.PI/180};
    if(index===0&&!poi) camera=area.start();
    if(poi) station.value=String(index);
    render();
  }
  station.addEventListener('change',()=>{
    if(station.value!=='') visit(Number(station.value),true);
  });
  tourButton.addEventListener('click',()=>{
    if(route) route.paused=!route.paused;
    else {
      let flight;
      try {flight=createTour(model,area);}
      catch(error) {status(error.message);return;}
      held.clear();
      destination=null;
      camera=area.start();
      route={flight,elapsed:0,paused:false,reduced:win.matchMedia('(prefers-reduced-motion: reduce)').matches};
    }
    tourButton.textContent=route.paused?'Tour fortsetzen':'Tour anhalten';
    tourButton.setAttribute('aria-pressed',String(!route.paused));
    if(!route.paused) pulse();
  });
  for(const button of panel.querySelectorAll('[data-move]')) {
    const direction=button.dataset.move;
    button.addEventListener('contextmenu',event=>event.preventDefault());
    button.addEventListener('pointerdown',event=>{
      if(!camera||event.button!==0) return;
      if(event.pointerType==='touch') event.preventDefault();
      stopAutomaticMovement();
      button.setPointerCapture(event.pointerId);
      held.add(direction);
      travel(.09);
      render();
      pulse();
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture']) {
      button.addEventListener(type,()=>held.delete(direction));
    }
    button.addEventListener('click',event=>{
      if(event.detail===0&&camera) {
        stopAutomaticMovement();
        held.add(direction);
        travel(.15);
        held.delete(direction);
        render();
      }
    });
  }
  view.addEventListener('keydown',event=>{
    const action=keys[event.key.toLowerCase()];
    if(!active||!camera||!action||event.ctrlKey||event.metaKey||event.altKey) return;
    event.preventDefault();
    stopAutomaticMovement();
    held.add(action);
    pulse();
  });
  view.addEventListener('keyup',event=>held.delete(keys[event.key.toLowerCase()]));
  view.addEventListener('blur',()=>held.clear());
  function moveToPoint(clientX, clientY) {
    const canvas = view.querySelector('canvas');
    if (canvas?.parentElement !== view || !canvas.width || !canvas.height) return;
    const bounds = canvas.getBoundingClientRect();
    const aspect = canvas.width/canvas.height;
    // The expanded view uses object-fit: contain and may add letterboxing.
    const contained = root.classList.contains('walk-expanded');
    const width = contained ? Math.min(bounds.width, bounds.height*aspect) : bounds.width;
    const height = contained ? Math.min(bounds.height, bounds.width/aspect) : bounds.height;
    if (!width || !height) return;
    const u = (clientX-bounds.left-(bounds.width-width)/2)/width;
    const v = (clientY-bounds.top-(bounds.height-height)/2)/height;
    if (u<0 || u>1 || v<0 || v>1) return;
    const point = walkFloorPoint(camera,u,v,aspect);
    if (!point || !area.canReach(camera.x,camera.y,...point)) {
      status('Tippe auf einen erreichbaren Punkt am Boden.');
      return;
    }
    if (win.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      [camera.x,camera.y]=point;
      render();
    } else if (Math.hypot(point[0]-camera.x,point[1]-camera.y)>.01) {
      destination=point;
      pulse();
    }
  }
  view.addEventListener('pointerdown',event=>{
    if(!active||!camera||event.button!==0||drag) return;
    stopAutomaticMovement();
    if(event.pointerType==='touch') event.preventDefault();
    else view.focus({preventScroll:true});
    view.setPointerCapture(event.pointerId);
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,looking:false};
  });
  view.addEventListener('pointermove',event=>{
    if(!drag||drag.id!==event.pointerId) return;
    const dx=event.clientX-drag.x, dy=event.clientY-drag.y;
    if(!drag.looking&&Math.hypot(dx,dy)<6) return;
    drag.looking=true;
    camera.yaw+=dx*.006;
    camera.pitch=Math.max(-1.3,Math.min(1.3,camera.pitch-dy*.006));
    drag.x=event.clientX;
    drag.y=event.clientY;
    pulse();
  });
  view.addEventListener('pointerup',event=>{
    if(drag?.id!==event.pointerId) return;
    const tapped=!drag.looking&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<6;
    drag=null;
    if(tapped) moveToPoint(event.clientX,event.clientY);
  });
  for(const type of ['pointercancel','lostpointercapture']) {
    view.addEventListener(type,event=>{if(drag?.id===event.pointerId)drag=null;});
  }
  return {
    visit,
    capture() {
      if(!active||!camera) return null;
      stopAutomaticMovement();
      const {x,y,yaw,pitch}=camera;
      return {x,y,yaw:Math.atan2(Math.sin(yaw),Math.cos(yaw))*180/Math.PI,
        pitch:Math.max(-74,Math.min(74,pitch*180/Math.PI))};
    },
    show(next) {
      panel.hidden=false;
      view.classList.add('walking-view');
      view.tabIndex=0;
      view.setAttribute('aria-label','Rundgang. Auf den Boden tippen oder WASD zum Gehen. Zum Umsehen ziehen.');
      if(!active||source!==next) {
        active=true;
        stopAutomaticMovement();
        setModel(next);
      }
    },
    hide() {
      if(!active)return;
      active=false;
      drag=null;
      held.clear();
      stopAutomaticMovement();
      expand(false);
      if(frame)win.cancelAnimationFrame(frame);
      frame=0;
      panel.hidden=true;
      view.classList.remove('walking-view');
      view.removeAttribute('tabindex');
      view.removeAttribute('aria-label');
    }
  };
}

// Keep standalone exports and downstream site builds on the same player.
export const walkthroughScripts=[isFitting,walkthroughModel,walkableArea,createTour,attachWalkthrough];

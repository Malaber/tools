// The same function is embedded in standalone listings. Angles in the model
// are degrees, while the renderer expects radians.
export function createTour(model, area) {
  const rad = Math.PI / 180;
  const points = model.tour;
  const pois = new Map(model.pois?.map(p => [p.at, p]));
  if (!points?.length || !area.clear(...points[0])) throw new Error('Der Startpunkt der Tour ist blockiert.');
  const frames = [];
  const stops = [];
  const start = area.start();
  let time = 0;
  let previous = 0;

  // Separate the camera track from the look track. Unnamed points steer
  // through doorways without forcing a turn to face the direction of travel.
  function append(i, yaw, pitch, seconds) {
    const [x,y] = points[i];
    time += seconds;
    frames.push({x,y,yaw,pitch,time});
  }
  append(0, start.yaw, start.pitch, 0);
  for (let i = 0; i < points.length; i++) {
    // A final unnamed waypoint back at the opening POI restores the wide
    // opening view without replaying its pan or adding a duplicate button.
    const closing = i > 0 && i === points.length-1 && !pois.has(i)
      && points[i][0] === start.x && points[i][1] === start.y;
    const poi = pois.get(closing ? 0 : i);
    if (i && !poi && pois.size && i < points.length - 1) continue;
    if (i) {
      const first = frames.at(-1);
      const [x,y] = points[i-1], [a,b] = points[i];
      const heading = a === x && b === y ? first.yaw : Math.atan2(b-y,a-x);
      const target = poi ? poi.yaw * rad : heading;
      const delta = target - first.yaw;
      const turn = Math.atan2(Math.sin(delta),Math.cos(delta));
      const tilt = poi ? poi.pitch * rad - first.pitch : 0;
      const legs = [];
      let travel = 0;
      for (let k = previous + 1; k <= i; k++) {
        const [u,v] = points[k-1], [w,h] = points[k];
        if (!area.canReach(u,v,w,h)) {
          throw new Error(`Weg von Punkt ${k} zu ${k+1} blockiert. Füge einen Zwischenpunkt ein.`);
        }
        const seconds = Math.max(.55, Math.hypot(w-u,h-v) / .86);
        travel += seconds;
        legs.push({k,seconds});
      }
      // Allow enough time for a slow turn even on a very short leg.
      const duration = Math.max(travel, Math.abs(turn)/(26*rad), Math.abs(tilt)/(16*rad));
      let elapsed = 0;
      for (const {k,seconds} of legs) {
        elapsed += seconds;
        const t = elapsed/travel;
        append(k, first.yaw + turn*t, first.pitch + tilt*t, duration*seconds/travel);
      }
    }
    previous = i;
    const entry = frames.at(-1);
    const pan = closing ? 0 : (poi?.pan ?? 0)*rad;
    if (pan) append(i, entry.yaw + pan, entry.pitch, Math.max(1.4, Math.abs(pan)/(19*rad)));
    if (poi || !pois.size || !i || i === points.length-1) {
      stops.push({at:poi?.at ?? i, time:entry.time, view:{x:entry.x,y:entry.y,yaw:entry.yaw+pan/2,pitch:entry.pitch}});
    }
  }

  // Shared monotone Hermite tangents keep velocity continuous across frames.
  // Stop a component at a reversal so the curve never overshoots a POI.
  const axes = ['x','y','yaw','pitch'];
  const slopes = frames.map((f,i) => {
    const left = frames[i-1], right = frames[i+1];
    const slope = {};
    for (const key of axes) {
      const a = left ? (f[key]-left[key])/(f.time-left.time) : 0;
      const b = right ? (right[key]-f[key])/(right.time-f.time) : 0;
      slope[key] = a*b > 0 ? Math.sign(a)*Math.min(Math.abs(a),Math.abs(b)) : 0;
    }
    return slope;
  });
  function sample(i,t) {
    const a = frames[i], b = frames[i+1];
    const pose = {};
    for (const key of axes) {
      pose[key] = a[key] + (b[key]-a[key])*t*t*(3-2*t)
        + (b.time-a.time)*t*(1-t)*((1-t)*slopes[i][key]-t*slopes[i+1][key]);
    }
    return pose;
  }

  // In a narrow doorway a curve may clip a wall even when both straight
  // legs are clear. Flatten the shared tangents and recheck adjacent legs.
  for (let i = 0; i < frames.length-1; i++) {
    const a = frames[i], b = frames[i+1];
    if (!(slopes[i].x || slopes[i].y || slopes[i+1].x || slopes[i+1].y)) continue;
    const n = Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/.03);
    for (let j = 1; j < n; j++) {
      const {x,y} = sample(i,j/n);
      if (area.clear(x,y)) continue;
      slopes[i].x = slopes[i].y = slopes[i+1].x = slopes[i+1].y = 0;
      i = Math.max(-1,i-2);
      break;
    }
  }
  function at(seconds) {
    if (frames.length === 1) return {...stops[0].view};
    const t = Math.max(0,Math.min(time,seconds));
    const i = frames.findIndex((f,j) => j > 0 && f.time >= t) - 1;
    return sample(i,(t-frames[i].time)/(frames[i+1].time-frames[i].time));
  }
  return {duration:time, stops, at};
}

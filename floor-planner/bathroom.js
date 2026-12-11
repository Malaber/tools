// The fitting faces local -Y. Dimensions and placement come from the plan object.
export function bathroomMesh(o, addPrism, addTriangle) {
  const rad=(o.rotation??0)*Math.PI/180, cos=Math.cos(rad), sin=Math.sin(rad);
  const height=o.h, base=o.z??0, ceramic=o.color;
  const chrome='#b6bdc2', polished='#d9dde1', dark='#454b50';
  const world=([u,v,z])=>{
    const x=(u-.5)*o.w, y=(v-.5)*o.d;
    return [o.x+o.w/2+x*cos-y*sin,o.y+o.d/2+x*sin+y*cos,base+z*height];
  };

  function rounded(x1,y1,x2,y2,rx,ry,z) {
    const corners=[[x2-rx,y2-ry],[x1+rx,y2-ry],[x1+rx,y1+ry],[x2-rx,y1+ry]];
    return corners.flatMap(([x,y],i)=>Array.from({length:5},(_,j)=>{
      const angle=(i+j/4)*Math.PI/2;
      return world([x+rx*Math.cos(angle),y+ry*Math.sin(angle),z]);
    }));
  }
  function skin(lower,upper,color,inward=false) {
    lower.forEach((v,i)=>{
      const j=(i+1)%lower.length;
      const a=lower[j], b=upper[j], c=upper[i];
      if(inward) {
        addTriangle(v,b,a,color);
        addTriangle(v,c,b,color);
      } else {
        addTriangle(v,a,b,color);
        addTriangle(v,b,c,color);
      }
    });
  }
  function cap(ring,color,bottom=false) {
    const center=ring[0].map((_,i)=>ring.reduce((sum,p)=>sum+p[i],0)/ring.length);
    ring.forEach((a,i)=>{
      const b=ring[(i+1)%ring.length];
      addTriangle(center,bottom?b:a,bottom?a:b,color);
    });
  }
  function slab(x1,y1,x2,y2,z1,z2,color,r=.01) {
    const rx=Math.min((x2-x1)*.25,r/o.w),ry=Math.min((y2-y1)*.25,r/o.d);
    const points=rounded(x1,y1,x2,y2,rx,ry,z1);
    addPrism(points.map(([x,y])=>[x,y]),base+z1*height,(z2-z1)*height,color);
  }
  function tube(points,radius,color,sides=10) {
    const pos=points.map(world);
    const unit=v=>{
      const size=Math.hypot(...v)||1;
      return v.map(d=>d/size);
    };
    const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
    const axis=unit(pos.at(-1).map((v,i)=>v-pos[0][i]));
    const ref=Math.abs(axis[0]*cos+axis[1]*sin)>.75?[0,0,1]:[cos,sin,0];
    const rings=pos.map((point,i)=>{
      const before=pos[Math.max(0,i-1)], after=pos[Math.min(pos.length-1,i+1)];
      const tangent=unit(after.map((v,j)=>v-before[j]));
      const horizontal=unit(cross(tangent,ref));
      const vertical=cross(tangent,horizontal);
      return Array.from({length:sides},(_,j)=>{
        const angle=j*2*Math.PI/sides;
        return point.map((v,k)=>v+radius*(horizontal[k]*Math.cos(angle)+vertical[k]*Math.sin(angle)));
      });
    });
    for(let i=1;i<rings.length;i++) skin(rings[i-1],rings[i],color);
    cap(rings[0],color,true);
    cap(rings.at(-1),color);
  }
  function frontCircle(u,z,radius,depth,steps=32) {
    return Array.from({length:steps},(_,i)=>{
      const angle=i*2*Math.PI/steps;
      return world([u+Math.cos(angle)*radius/o.w,depth,z+Math.sin(angle)*radius/height]);
    });
  }
  if(height<.1) return;

  if(o.asset==='bathWallToilet') {
    const baseRing=rounded(.25,.55,.75,1,.10,.08,.008);
    const center=rounded(.12,.26,.88,1,.17,.19,.09);
    const lip=rounded(.02,.032,.98,1,.19,.24,.21);
    const top=rounded(.02,.032,.98,1,.19,.24,.236);
    skin(baseRing,center,ceramic);
    skin(center,lip,ceramic);
    skin(lip,top,ceramic);
    cap(baseRing,ceramic,true);
    cap(top,ceramic);
    slab(.035,.045,.965,.95,.238,.251,'#c7c7c1',.055);
    slab(.04,.04,.96,.96,.251,.29,'#f8f7f3',.065);
    slab(.24,.965,.76,.999,.79,.96,'#eae9e3');
    slab(.31,.952,.51,.967,.834,.901,'#f7f7f2');
    slab(.519,.952,.694,.967,.834,.901,'#f7f7f2');
    return;
  }
  if(o.asset==='bathCeramicBasin') {
    const under=rounded(.086,.08,.914,.99,.105,.13,.48);
    const rim=rounded(.015,0,.985,1,.14,.18,.66);
    const inner=rounded(.085,.075,.915,.75,.19,.22,.657);
    const bottom=rounded(.28,.28,.72,.56,.12,.12,.51);
    skin(under,rim,ceramic);
    skin(rim,inner,'#f8f7f1');
    skin(inner,bottom,'#e9e9e3');
    cap(bottom,'#eeeeea');
    cap(under,ceramic,true);
    tube([[.5,.44,.505],[.5,.44,.515]],.021,chrome,20);
    tube([[.5,.44,.515],[.5,.44,.52]],.012,dark,16);
    tube([[.5,.85,.66],[.5,.85,.89]],.022,chrome,16);
    tube([[.5,.852,.862],[.5,.76,.858],[.5,.655,.805],[.5,.58,.798]],.014,polished,12);
    tube([[.5,.85,.9],[.5,.77,.91],[.5,.66,.92]],.012,polished);
    tube([[.5,.45,.48],[.5,.45,.24],[.5,.49,.13],[.5,.61,.09],[.5,.716,.17],[.5,.741,.25],[.5,.99,.25]],.017,chrome,12);
    return;
  }
  if(o.asset==='bathFrontWasher') {
    slab(.05,.07,.95,.93,0,.04,'#55585b',.018);
    slab(.01,.04,.99,1,.039,.995,ceramic,.025);
    slab(.028,0,.972,.052,.805,.968,'#ecebe7',.015);
    slab(.071,-.004,.34,.005,.834,.936,'#faf9f7',.012);
    slab(.09,-.009,.325,-.001,.845,.855,'#b3b4b1',.004);
    slab(.637,-.007,.929,.005,.844,.934,'#363e42',.009);
    slab(.675,-.009,.806,-.007,.885,.896,'#a5bac1',.002);
    for(const x of [.67,.74,.81,.88]) slab(x,-.009,x+.023,-.007,.857,.867,'#c5c6c3',.002);
    const dialA=frontCircle(.485,.885,.039,-.005,20),dialB=frontCircle(.485,.885,.039,-.031,20);
    skin(dialA,dialB,chrome);
    cap(dialB,polished);
    const rim=frontCircle(.5,.46,.206,.038);
    const front=frontCircle(.5,.46,.2,-.024);
    const inner=frontCircle(.5,.46,.164,-.033);
    const gasket=frontCircle(.5,.46,.15,-.025);
    skin(rim,front,chrome);
    skin(front,inner,polished);
    skin(inner,gasket,'#41474c');
    cap(gasket,'#586972');
    const drum=frontCircle(.5,.445,.113,-.026,32);
    cap(drum,'#45525b');
    for(let i=0;i<24;i++) {
      const t=i*Math.PI/12,u=.5+Math.cos(t)*.122/o.w,z=.445+Math.sin(t)*.122/o.h;
      cap(frontCircle(u,z,.0035,-.028,6),'#859094');
    }
    slab(.758,-.033,.814,-.012,.464,.504,'#d7d9d8',.008);
    return;
  }
  if(o.asset==='bathShowerMixer') {
    for(const u of [.31,.69]) tube([[u,.99,.29],[u,.84,.29]],.036,polished,16);
    tube([[.24,.8,.29],[.76,.8,.29]],.023,chrome,16);
    for(const u of [.24,.76]) tube([[u,.79,.29],[u,.66,.29]],.027,polished,14);
    tube([[.72,.92,.4],[.72,.92,.94]],.011,chrome,12);
    for(const z of [.4,.94]) tube([[.72,.99,z],[.72,.9,z]],.02,polished);
    tube([[.72,.91,.74],[.72,.7,.76],[.72,.53,.86],[.72,.38,.9]],.012,chrome);
    tube([[.72,.39,.899],[.72,.32,.906]],.042,chrome,24);
    tube([[.72,.31,.907],[.72,.27,.895]],.037,'#6b7479',24);
    tube([[.36,.74,.27],[.27,.64,.19],[.24,.59,.09],[.3,.55,.019],[.42,.51,0],
      [.55,.48,.034],[.64,.42,.13],[.68,.37,.31],[.71,.36,.53],[.72,.38,.82]],.008,'#626b72',8);
    return;
  }
  if(o.asset==='bathTowelRail') {
    const enamel='#f3f2ee';
    for(const u of [.07,.93]) {
      tube([[u,.34,.02],[u,.34,.99]],.018,enamel,12);
      for(const z of [.16,.84]) tube([[u,.95,z],[u,.33,z]],.014,enamel);
    }
    for(const center of [.19,.4,.61,.82]) {
      for(let rung=-2;rung<=2;rung++) {
        const z=center+rung*.027;
        tube([[.08,.31,z],[.92,.31,z]],.011,enamel);
      }
    }
    tube([[.93,.34,.04],[.93,.34,0],[.93,.78,0]],.016,enamel);
    tube([[.07,.34,.04],[.07,.34,0],[.07,.78,0]],.016,enamel);
  }
}

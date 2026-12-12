import {footprint, triangulate} from './geometry.js';
import {furnitureData} from './furniture-data.js?v=bathroom';
import {normalizeModel, renderModel} from './model.js?v=bathroom';

import {bathroomMesh} from './bathroom.js';

export function buildScene(model, walls, catalog, walking=false) {
  const opaque = [], transparent = [], ceiling = [], indoorCasters = [];
  let solids=opaque;
  const surfaces = ['plain', 'oak', 'tile-light', 'tile-dark', 'deck', 'plaster', 'wall-tile', 'wall-tile-low', 'wood-worktop', 'wood-backsplash', 'tile-bath'];
  const colors = new Map();
  const colorRGB = color => {
    if (!colors.has(color)) colors.set(color, [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255));
    return colors.get(color);
  };
  function triangle(a, b, c, color, surface = 0, alpha = 1) {
    const [ux, uy, uz] = b.map((value, i) => value - a[i]);
    const [vx, vy, vz] = c.map((value, i) => value - a[i]);
    const nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx;
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-10) return;
    const direct = Math.max(0, (.29*nx-.50*ny+.82*nz) / length);
    const wallFinish = surface >= 5 && surface <= 7;
    const side = alpha < 1 || surface === 11 ? 1 : walking && wallFinish ? .85 + .09 * direct : .73 + .27 * direct;
    const rgb = colorRGB(color).map(value => value * side);
    const vertices = [a, b, c].flatMap(p => [...p, ...rgb, alpha, surface]);
    if (alpha === 1) solids.push(...vertices);
    else transparent.push({vertices, center: a.map((v, i) => (v + b[i] + c[i]) / 3)});
  }
  function prism(points, z, h, color, topSurface = 0, sideSurface = () => 0, tileHeight) {
    if (h <= 0) return;
    const triangles = triangulate(points);
    // Match the outline orientation to the triangulated top before creating the side faces.
    const oriented = points.reduce((sum, [x, y], i) => {
      const [u,v] = points[(i+1)%points.length];
      return sum+x*v-y*u;
    },0) > 0 ? points : points.slice().reverse();
    const top = points.map(p => [...p, z+h]), bottom = points.map(p => [...p, z]);
    for (const [a,b,c] of triangles) {
      triangle(top[a],top[b],top[c],color,topSurface);
      triangle(bottom[c],bottom[b],bottom[a],color);
    }
    for (let i=0;i<oriented.length;i++) {
      const a=oriented[i], b=oriented[(i+1)%oriented.length];
      const surface=sideSurface(b[1]-a[1],a[0]-b[0]);
      function section(bottom,top,finish) {
        if(top<=bottom)return;
        triangle([...a,bottom],[...b,bottom],[...b,top],color,finish);
        triangle([...a,bottom],[...b,top],[...a,top],color,finish);
      }
      const top=z+h;
      if(surface===6&&tileHeight!==undefined) {
        const transition=Math.max(z,Math.min(top,tileHeight));
        section(z,transition,surface);
        section(transition,top,5);
      } else section(z,top,surface);
    }
  }
  function box(x, y, w, d, z, h, color, surface = 0) {
    if (w>0 && d>0) prism([[x,y],[x+w,y],[x+w,y+d],[x,y+d]],z,h,color,surface);
  }
  function wallPrism(o,z,height) {
    const material=Math.max(0,surfaces.indexOf(o.material));
    const surface=walking&&material===0?5:material;
    const finish=(nx,ny)=>{
      const side=Math.abs(nx)>Math.abs(ny)?(nx>0?'east':'west'):(ny>0?'south':'north');
      return !o.finishSide||o.finishSide==='all'||o.finishSide===side?surface:5;
    };
    prism(footprint(o),z,height,o.color,0,finish,o.tileHeight);
  }
  function aperture(o, style) {
    const horizontal=o.w>=o.d, length=horizontal?o.w:o.d, thickness=horizontal?o.d:o.w;
    const edge=(start,end,half,z,h,color) => horizontal
      ? box(o.x+start,o.y+thickness/2-half,end-start,half*2,z,h,color)
      : box(o.x+thickness/2-half,o.y+start,half*2,end-start,z,h,color);
    const position=(along,z) => horizontal?[o.x+along,o.y+o.d/2,z]:[o.x+o.w/2,o.y+along,z];
    const pane=(start,end,z,top) => {
      if (top<=z) return;
      const a=position(start,z), b=position(end,z), c=position(end,top), d=position(start,top);
      triangle(a,b,c,'#8eacb4',0,.28);
      triangle(a,c,d,'#8eacb4',0,.28);
    };
    const base=o.z??(model.version===1&&style==='window'?.80:0);
    const rawHeight=style==='door' ? o.h||2.08 : o.h;
    const height=walls==='cutaway'&&style==='door'?Math.min(rawHeight,.75):rawHeight;
    const frame='#f6f5ee', bar=Math.min(.042,length/10);
    const top=base+height;
    if (style==='glass') {
      edge(0,.026,.014,base,height,'#9b9e9a');
      edge(length-.026,length,.014,base,height,'#9b9e9a');
      edge(0,length,.012,base,.018,'#a8b0af');
      pane(.026,length-.026,base+.018,top);
      return;
    }
    if (style==='railing') {
      const posts=Math.max(2,Math.ceil(length/1.05)+1);
      const pickets=Math.ceil(length/.135);
      edge(0,length,.022,top-.045,.045,o.color);
      edge(0,length,.018,base+.075,.032,o.color);
      for(let i=0;i<=pickets;i++) {
        const at=i*length/pickets;
        edge(Math.max(0,at-.008),Math.min(length,at+.008),.009,base+.095,height-.12,o.color);
      }
      for(let i=0;i<posts;i++) {
        const at=i*length/(posts-1);
        edge(Math.max(0,at-.021),Math.min(length,at+.021),.021,base,height,o.color);
      }
      return;
    }

    if (style==='door') box(o.x,o.y,o.w,o.d,-.10,.10,o.color);
    if (walls==='none' || !height) return;
    const half=Math.min(thickness*.49,style==='window'?.045:.062);
    if (style==='window' && base===0) box(o.x,o.y,o.w,o.d,-.10,.10,frame);
    if (style==='window' && base>0 && model.version===2) {
      wallPrism({...o,color:'#f2eee6'},0,base);
    }
    edge(0,bar,half,base,height,frame);
    edge(length-bar,length,half,base,height,frame);
    if (walls==='full' || style==='window') edge(0,length,half,top-bar,bar,frame);
    if (walls==='full' && o.header>top) wallPrism({...o,color:'#f2eee6',material:o.material??'plaster'},top,o.header-top);
    if (style==='door') return;
    edge(0,length,half,base,bar,frame);
    const transom=base+height*(o.transom??0);
    if (o.transom) edge(0,length,half,transom-bar/2,bar,frame);
    const count=o.panes??1;
    for(let i=0;i<count;i++) {
      const left=i*length/count, right=(i+1)*length/count;
      if (i) edge(left-bar/2,left+bar/2,half,base,height,frame);
      if (walking && o.openPane === i+1) continue;
      if (o.transom) pane(left+bar,right-bar,base+bar,transom-bar/2);
      pane(left+bar,right-bar,o.transom?transom+bar/2:base+bar,top-bar);
    }
  }
  const decoded = new Map();
  const uint16 = encoded => {
    const raw=atob(encoded), values=new Uint16Array(raw.length/2);
    for(let i=0;i<values.length;i++) values[i]=raw.charCodeAt(2*i) | (raw.charCodeAt(2*i+1)<<8);
    return values;
  };
  function fittedKitchen(o,id) {
    const turn=(o.rotation??0)*Math.PI/180, cos=Math.cos(turn), sin=Math.sin(turn);
    const origin=o.z??0, wood='#b88a55', steel='#afb3b4', white=o.color;
    const plan=(u,v)=>{
      const x=(u-.5)*o.w,y=(v-.5)*o.d;
      return [o.x+o.w/2+x*cos-y*sin,o.y+o.d/2+x*sin+y*cos];
    };
    const part=(x1,y1,x2,y2,z,h,color,material=0)=>{
      prism([[x1,y1],[x2,y1],[x2,y2],[x1,y2]].map(p=>plan(...p)),origin+z,h,color,material===9?8:material,()=>material===9?9:0);
    };
    if(id==='kitchenWorktop') {
      part(0,0,1,1,o.h-.038,.038,wood,8);
      const halfX=Math.min(.09,.022/o.w),halfY=Math.min(.18,.022/o.d);
      for(const x of [.16,.5,.84]) part(x-halfX,.19-halfY,x+halfX,.19+halfY,0,o.h-.038,steel);
      return;
    }
    const worktop=o.h;
    const top=worktop-.038;
    part(.015,.1,.985,.99,0,.085,'#dbd9d3');
    part(0,.05,1,1,.085,top-.085,white);
    const width=1/3;
    for(let i=0;i<3;i++) {
      const left=i*width+.003,right=(i+1)*width-.003, middle=(left+right)/2;
      const drawers=i===0||i===2?3:1;
      const height=(top-.1)/drawers;
      for(let j=0;j<drawers;j++) {
        const base=.096+j*height;
        part(left,0,right,.042,base+.008,height-.012,white);
        part(middle-.041,-.020,middle+.041,.003,base+height-.072,.014,steel);
      }
    }
    // Same wood across the run, with only the basin cut out of its surface.
    const inset=[.068,.15,.285,.76];
    const [a,b,c,d]=inset;
    for(const [x1,y1,x2,y2] of [[0,0,a,1],[c,0,1,1],[a,0,c,b],[a,d,c,1]]) {
      part(x1,y1,x2,y2,top,.038,wood,8);
    }
    part(0,.965,1,1,worktop,.48,wood,9);
    const contours=[[a,b],[c,b],[c,d],[a,d]];
    const basinRim=contours.map(p=>[...plan(...p),origin+worktop]);
    const basinBottom=[[a+.022,b+.07],[c-.022,b+.07],[c-.022,d-.07],[a+.022,d-.07]]
      .map(p=>[...plan(...p),origin+worktop-.026]);
    for(let i=0;i<4;i++) {
      const j=(i+1)%4;
      triangle(basinRim[i],basinBottom[j],basinRim[j],steel);
      triangle(basinRim[i],basinBottom[i],basinBottom[j],steel);
    }
    triangle(basinBottom[0],basinBottom[1],basinBottom[2],'#91999b');
    triangle(basinBottom[0],basinBottom[2],basinBottom[3],'#91999b');
    const faucet=(v,z)=>{
      const point=plan(.178,v);
      return [...point,origin+worktop+z];
    };
    const profile=[[.85,0],[.85,.19],[.82,.245],[.73,.27],[.65,.24],[.63,.19]];
    const rings=profile.map(([v,z],i)=>{
      const [x,y,h]=faucet(v,z);
      const [prev,next]=[profile[Math.max(0,i-1)],profile[Math.min(profile.length-1,i+1)]];
      const slope=Math.atan2(next[1]-prev[1],(next[0]-prev[0])*o.d);
      return Array.from({length:8},(_,j)=>{
        const angle=j*Math.PI/4,u=.012*Math.cos(angle),r=.012*Math.sin(angle);
        return [x+u*cos+r*Math.sin(slope)*sin,y+u*sin-r*Math.sin(slope)*cos,h+r*Math.cos(slope)];
      });
    });
    for(let i=1;i<rings.length;i++) {
      for(let j=0;j<8;j++) {
        const k=(j+1)%8;
        triangle(rings[i-1][j],rings[i][j],rings[i][k],steel);
        triangle(rings[i-1][j],rings[i][k],rings[i-1][k],steel);
      }
    }
    part(.69,.13,.955,.91,worktop,.008,'#292a2b');
    for(const x of [.735,.88]) for(const y of [.26,.61]) {
      const [cx,cy]=plan(x,y),z=origin+worktop+.009;
      const ring=Array.from({length:16},(_,i)=>{
        const t=i*Math.PI/8;
        return [cx+.077*Math.cos(t),cy+.077*Math.sin(t)];
      });
      const center=[cx,cy,z], pigment='#37393a';
      ring.forEach((v,i)=>triangle(center,[...v,z],[...ring[(i+1)%16],z],pigment));
    }
  }

  function mesh(o, id) {
    if (catalog[id].builtin==='bathroom') {bathroomMesh(o,prism,triangle);return;}
    if (catalog[id].builtin) {fittedKitchen(o,id);return;}
    if (!decoded.has(id)) {
      const asset=catalog[id];
      decoded.set(id,{tint:asset.tint,vertices:uint16(asset.vertices),groups:asset.groups.map(([slot,color,indices])=>[slot,color,uint16(indices)])});
    }
    const asset=decoded.get(id), vertices=[];
    const rad=(o.rotation??0)*Math.PI/180, cos=Math.cos(rad), sin=Math.sin(rad);
    for(let i=0;i<asset.vertices.length;i+=3) {
      const [u,v,w]=asset.vertices.subarray(i,i+3);
      const x=(u/65535-.5)*o.w*(o.mirror?-1:1), y=(v/65535-.5)*o.d;
      vertices.push([o.x+o.w/2+x*cos-y*sin,o.y+o.d/2+x*sin+y*cos,(o.z??0)+w/65535*o.h]);
    }
    for(const [slot,original,indices] of asset.groups) {
      const isKitchen=id.startsWith('kitchen');
      const color=slot===asset.tint ? o.color : isKitchen&&slot==='woodDark' ? '#ddd9d2'
        : isKitchen&&slot==='metal' ? '#a4a8aa' : isKitchen&&slot==='metalDark' ? '#343738' : slot==='carpet' ? '#b5beb2'
        : slot==='carpetWhite' ? '#f3f1ea' : original;
      for(let i=0;i<indices.length;i+=3) {
        const [a,b,c]=indices.subarray(i,i+3);
        const isWorktop=['kitchenCabinet','kitchenHobCabinet'].includes(id)&&slot==='metal'&&
          [a,b,c].every(index=>asset.vertices[index*3+2]>.85*65535);
        // Conversion from OBJ's Y-up uses a reflected axis order.
        triangle(vertices[a],vertices[o.mirror?b:c],vertices[o.mirror?c:b],isWorktop?'#b48859':color,isWorktop?1:0,slot==='glass'?.37:1);
      }
    }
  }
  for(const o of model.items) {
    const surface=Math.max(0,surfaces.indexOf(o.material));
    if(o.kind==='room') {
      prism(footprint(o),-.12,.12,o.color,surface);
    } else if(o.kind==='wall') {
      if(walls==='none') continue;
      const z=o.z??0, height=walls==='full'?o.h:Math.min(o.h,.75-z);
      wallPrism(o,z,height);
    } else if(['window','door','railing','glass'].includes(o.kind)) {
      if(o.kind==='railing'&&walls==='none') continue;
      aperture(o,o.kind);
    } else {
      const start = opaque.length / 8;
      const id=o.asset;
      if(id&&Object.hasOwn(catalog,id)) mesh(o,id);
      else prism(footprint(o),o.z??0,o.h,o.color,surface);
      const count = opaque.length / 8 - start;
      if (walking && count > 0) indoorCasters.push([start, count]);
    }
  }
  if(walking) {
    solids=ceiling;
    for (const room of model.items) {
      if (room.kind !== 'room' || room.material === 'deck') continue;
      const outline = footprint(room);
      const points = outline.map(([x, y]) => [x, y, model.ceilingHeight ?? 2.5]);
      for (const [a, b, c] of triangulate(outline)) {
        triangle(points[c], points[b], points[a], '#f4f2ee', 11);
      }
    }
  }
  return {opaque:new Float32Array(opaque),transparent,ceiling:new Float32Array(ceiling),indoorCasters};
}

function walkCamera(camera) {
  const {x, y, yaw, pitch} = camera;
  const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  return {eye:[x,y,1.65], right:[-s,c,0], up:[-c*sp,-s*sp,cp], back:[-c*cp,-s*cp,-sp], focal:1/Math.tan(Math.PI/6)};
}

export function walkFloorPoint(camera, u, v, aspect) {
  const {eye, right, up, back, focal} = walkCamera(camera);
  const horizontal = (2*u-1)*aspect/focal, vertical = (1-2*v)/focal;
  const ray = back.map((value, i) => -value + horizontal*right[i] + vertical*up[i]);
  if (ray[2] >= -0.00001) return null;
  const distance = -eye[2]/ray[2];
  return [eye[0]+ray[0]*distance, eye[1]+ray[1]*distance];
}

export function createScenePainter(document, catalog) {
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:true});
  if(!gl) return null;
  const derivatives=gl.getExtension('OES_standard_derivatives');
  function makeProgram(vertex,fragment) {
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.bindAttribLocation(program,0,'position');
    gl.bindAttribLocation(program,1,'pigment');
    gl.bindAttribLocation(program,2,'material');
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    return program;
  }
  const program=makeProgram(`
    attribute vec3 position;
    attribute vec4 pigment;
    attribute float material;
    uniform mat4 projection;
    uniform mat4 lightProjection;
    varying vec3 lightPosition;
    varying vec3 world;
    varying vec4 color;
    varying float finish;
    void main() {
      world=position;
      color=pigment;
      finish=material;
      lightPosition=(lightProjection*vec4(position,1.0)).xyz*0.5+0.5;
      gl_Position=projection*vec4(position,1.0);
    }
  `,`
    ${derivatives?'#extension GL_OES_standard_derivatives : enable\n#define RECEIVER_SLOPE':''}
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform sampler2D shadowMap;
    uniform float shadowTexel;
    uniform float shadowDepthPerMetre;
    uniform float roomHeight;
    varying vec3 lightPosition;
    varying vec3 world;
    varying vec4 color;
    varying float finish;
    float hash(vec2 p) { return fract(sin(dot(mod(p,113.0),vec2(12.9898,4.1414)))*4375.85); }
    float joint(vec2 q,float edge) {
      vec2 f=abs(fract(q+0.5)-0.5);
      return smoothstep(edge,edge+0.014,min(f.x,f.y));
    }
    float shade(bool contactOnly) {
      if(shadowTexel==0.0) return 0.0;
      vec2 slope=vec2(0.0);
      float bias=0.005;
      #ifdef RECEIVER_SLOPE
      // Compare each tap against the receiver plane at that texel.
      vec3 dx=dFdx(lightPosition);
      vec3 dy=dFdy(lightPosition);
      float det=dx.x*dy.y-dx.y*dy.x;
      if(abs(det)>0.00000001) {
        slope=clamp(vec2(dy.y*dx.z-dx.y*dy.z,dx.x*dy.z-dy.x*dx.z)/det,vec2(-6.0),vec2(6.0));
        bias=0.0015;
      }
      #endif
      float amount=0.0;
      for(int y=-1;y<=1;y++) {
        for(int x=-1;x<=1;x++) {
          vec2 offset=vec2(float(x),float(y))*shadowTexel*2.0;
          vec2 samplePosition=(floor((lightPosition.xy+offset)/shadowTexel)+0.5)*shadowTexel;
          vec2 encodedDepth=texture2D(shadowMap,samplePosition).rg;
          float depth=encodedDepth.r+encodedDepth.g/255.0;
          float receiverDepth=lightPosition.z+dot(samplePosition-lightPosition.xy,slope);
          float separation=receiverDepth-depth;
          float weight=contactOnly?1.0-smoothstep(0.24,0.74,separation/shadowDepthPerMetre):1.0;
          amount+=step(bias,separation)*weight;
        }
      }
      return amount/9.0;
    }
    void main() {
      float tone=1.0;
      vec2 xy=world.xy;
      if(finish>0.5 && finish<1.5) {
        float row=floor(xy.y/0.18);
        float run=xy.x/1.58+hash(vec2(row,6.0));
        float board=hash(vec2(floor(run),row));
        float grain=sin(xy.y*134.0+sin(xy.x*4.2+row)*1.6)+0.4*sin(xy.y*305.0+xy.x*8.0);
        tone=0.93+board*0.16+grain*0.025;
        tone*=0.85+0.15*joint(vec2(run,xy.y/0.18),0.008);
      } else if(finish>1.5 && finish<3.5) {
        vec2 q=xy/0.45;
        tone=(0.89+0.11*joint(q,0.008))*(0.96+0.07*hash(floor(q)));
        tone+=0.016*hash(floor(xy*130.0));
      } else if(finish>3.5 && finish<4.5) {
        tone=0.86+0.12*joint(xy/vec2(2.8,0.15),0.012)+0.05*hash(floor(xy/vec2(2.8,0.15)));
      } else if(finish>4.5 && finish<5.5) {
        tone=0.985+0.024*hash(floor(world.xy*71.0+world.z*157.0));
      } else if(finish>5.5 && finish<7.5 && (finish<6.5||world.z<1.18)) {
        vec2 uv=vec2(world.x+world.y,world.z);
        tone=0.85+0.15*joint(uv/vec2(0.60,0.30),0.011);
      } else if(finish>9.5 && finish<10.5) {
        vec2 q=xy/0.60;
        float tile=joint(q,0.003);
        tone=(1.11-0.11*tile)*(0.94+0.08*hash(floor(q)));
        tone+=0.012*hash(floor(xy*150.0));
      } else if(finish>7.5 && finish<9.5) {
        vec2 uv=finish>8.5?vec2(world.x+world.y,world.z):xy.yx;
        float strip=floor(uv.y/0.048);
        float grain=sin(uv.y*280.0+sin(uv.x*20.0)*1.8);
        float board=hash(vec2(floor(uv.x/0.43+hash(vec2(strip,2.0))),strip));
        tone=0.89+0.17*board+0.021*grain;
      }
      bool indoors=roomHeight>0.0;
      bool wall=finish>4.5&&finish<7.5;
      if(indoors&&wall) tone*=0.91+0.09*smoothstep(0.0,0.15,roomHeight-world.z);
      vec3 lit=color.rgb*tone;
      vec3 ambient=lit*vec3(0.72,0.75,0.80);
      float shadow=finish>10.5?0.0:shade(indoors&&wall);
      gl_FragColor=vec4(mix(lit,ambient,shadow*color.a),color.a);
    }
  `);
  gl.enable(gl.DEPTH_TEST);
  gl.disable(gl.DITHER);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  const opaqueBuffer=gl.createBuffer();
  const glassBuffer=gl.createBuffer();
  const ceilingBuffer=gl.createBuffer();
  for(let attribute=0;attribute<3;attribute++) gl.enableVertexAttribArray(attribute);
  function bindGeometry(buffer) {
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);
    gl.vertexAttribPointer(1,4,gl.FLOAT,false,32,12);
    gl.vertexAttribPointer(2,1,gl.FLOAT,false,32,28);
  }

  const projection=gl.getUniformLocation(program,'projection');
  const lightProjection=gl.getUniformLocation(program,'lightProjection');
  const shadowTexel=gl.getUniformLocation(program,'shadowTexel');
  const shadowDepthPerMetre=gl.getUniformLocation(program,'shadowDepthPerMetre');
  const roomHeight=gl.getUniformLocation(program,'roomHeight');
  const texture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);

  // The light has its own depth pass. It stays fixed as the viewer orbits the scene.
  const shadowSize=1024;
  function makeShadowPass() {
    if(!gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision) return null;
    const pass=makeProgram(`
      attribute vec3 position;
      uniform mat4 projection;
      void main() { gl_Position=projection*vec4(position,1.0); }
    `,`
      precision highp float;
      void main() {
        float depth=gl_FragCoord.z;
        float remainder=fract(depth*255.0);
        gl_FragColor=vec4(depth-remainder/255.0,remainder,0.0,1.0);
      }
    `);
    const framebuffer=gl.createFramebuffer();
    const depth=gl.createRenderbuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,shadowSize,shadowSize,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
    gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,shadowSize,shadowSize);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
    const complete=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    if(complete) return {program:pass,framebuffer,projection:gl.getUniformLocation(pass,'projection')};
    gl.deleteRenderbuffer(depth);
    gl.deleteFramebuffer(framebuffer);
    gl.deleteProgram(pass);
    return null;
  }

  let shadowPass;
  try { shadowPass=makeShadowPass(); } catch { shadowPass=null; }
  if(!shadowPass) {
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,0,0,255]));
  }

  const radians=degrees=>degrees*Math.PI/180;
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  function basis(angle,tilt) {
    const c=Math.cos(radians(angle)),s=Math.sin(radians(angle));
    const ct=Math.cos(radians(tilt)),st=Math.sin(radians(tilt));
    return [[c,-s,0],[-s*st,-c*st,ct],[s*ct,c*ct,st]];
  }

  function fit(scene,[u,v,n],width,height,padding) {
    let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity,near=-Infinity,far=Infinity;
    function fitVertices(vertices) {
      for(let i=0;i<vertices.length;i+=8) {
        const p=[vertices[i],vertices[i+1],vertices[i+2]];
        const x=dot(p,u),y=dot(p,v),z=dot(p,n);
        left=Math.min(left,x);right=Math.max(right,x);bottom=Math.min(bottom,y);top=Math.max(top,y);
        far=Math.min(far,z);near=Math.max(near,z);
      }
    }
    fitVertices(scene.opaque);
    for(const face of scene.transparent) fitVertices(face.vertices);
    const scale=padding*Math.min(width/Math.max(.05,right-left),height/Math.max(.05,top-bottom));
    const sx=2*scale/width,sy=2*scale/height,sz=-1.85/Math.max(.05,near-far);
    return new Float32Array([
      u[0]*sx,v[0]*sy,n[0]*sz,0,u[1]*sx,v[1]*sy,n[1]*sz,0,u[2]*sx,v[2]*sy,n[2]*sz,0,
      -(right+left)*sx/2,-(top+bottom)*sy/2,-(near+far)*sz/2,1
    ]);
  }

  function perspective(camera, width, height) {
    const {eye, right, up, back, focal}=walkCamera(camera);
    const sx=focal*height/width, sy=focal;
    const near=.04,far=220,sz=-(far+near)/(far-near),offset=-2*far*near/(far-near);
    const depth=dot(eye,back);
    return {
      n:back,
      matrix:new Float32Array([
        right[0]*sx,up[0]*sy,back[0]*sz,-back[0],
        right[1]*sx,up[1]*sy,back[1]*sz,-back[1],
        right[2]*sx,up[2]*sy,back[2]*sz,-back[2],
        -dot(eye,right)*sx,-dot(eye,up)*sy,offset-depth*sz,depth
      ])
    };
  }

  const lightBasis=basis(150,55);
  const indoorLight=basis(290,40);
  const unlitMatrix=new Float32Array(16);
  let lastModel,lastWalls,lastWalking,scene,lightMatrix=unlitMatrix;
  return (target,model,angle,walls,elevation,walk=null) => {
    if(gl.isContextLost()) return false;
    const walking=Boolean(walk);
    const changed=model!==lastModel||walls!==lastWalls||walking!==lastWalking;
    if(changed) {
      scene=buildScene(model,walls,catalog,walking);
      lastModel=model;lastWalls=walls;lastWalking=walking;
    }
    const {opaque,transparent,ceiling,indoorCasters}=scene;
    if(!opaque.length&&!transparent.length) return false;

    const width=target.width,height=target.height;
    if(canvas.width!==width) canvas.width=width;
    if(canvas.height!==height) canvas.height=height;
    if(changed&&ceiling.length) {
      bindGeometry(ceilingBuffer);
      gl.bufferData(gl.ARRAY_BUFFER,ceiling,gl.STATIC_DRAW);
    }
    bindGeometry(opaqueBuffer);
    if(changed) {
      gl.bufferData(gl.ARRAY_BUFFER,opaque,gl.STATIC_DRAW);
      if(shadowPass) {
        lightMatrix=fit(scene,walking?indoorLight:lightBasis,shadowSize,shadowSize,.93);
        gl.useProgram(shadowPass.program);
        gl.bindFramebuffer(gl.FRAMEBUFFER,shadowPass.framebuffer);
        gl.viewport(0,0,shadowSize,shadowSize);
        gl.uniformMatrix4fv(shadowPass.projection,false,lightMatrix);
        gl.clearColor(1,0,0,1);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        // Use the furnishings and fixtures as indoor casters. Room walls would
        // block this light and project shadows across entire rooms.
        if (walking) {
          gl.frontFace(gl.CW);
          gl.cullFace(gl.FRONT);
          gl.enable(gl.CULL_FACE);
          for (const [start, count] of indoorCasters) gl.drawArrays(gl.TRIANGLES,start,count);
          gl.disable(gl.CULL_FACE);
        } else gl.drawArrays(gl.TRIANGLES,0,opaque.length/8);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      }
    }

    const orbit=basis(Number(angle)||0,Math.min(80,Math.max(15,Number(elevation)||34)));
    const camera=walking?perspective(walk,width,height):{n:orbit[2],matrix:fit(scene,orbit,width,height,.90)};
    gl.useProgram(program);
    gl.uniformMatrix4fv(projection,false,camera.matrix);
    gl.uniformMatrix4fv(lightProjection,false,lightMatrix);
    gl.uniform1f(shadowTexel,shadowPass?1/shadowSize:0);
    gl.uniform1f(shadowDepthPerMetre,Math.hypot(lightMatrix[2],lightMatrix[6],lightMatrix[10])/2);
    gl.uniform1f(roomHeight,walking?(model.ceilingHeight??2.5):0);
    gl.viewport(0,0,width,height);
    gl.clearColor(.947,.943,.926,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES,0,opaque.length/8);
    if(ceiling.length) {
      bindGeometry(ceilingBuffer);
      gl.drawArrays(gl.TRIANGLES,0,ceiling.length/8);
    }
    if(transparent.length) {
      const n=camera.n;
      const blended=new Float32Array(transparent.slice().sort((a,b)=>dot(a.center,n)-dot(b.center,n)).flatMap(face=>face.vertices));
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      bindGeometry(glassBuffer);
      gl.bufferData(gl.ARRAY_BUFFER,blended,gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES,0,blended.length/8);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    const context=target.getContext('2d');
    context.drawImage(canvas,0,0);
    return true;
  };
}

let painter;
export function paintModel(target,model,angle,walls,elevation,walk=null) {
  const canvas=target.querySelector('canvas')??target.ownerDocument.createElement('canvas');
  const pixelRatio=Math.min(1.5,target.ownerDocument.defaultView?.devicePixelRatio??1);
  const width=walk?Math.round(Math.max(320,Math.min(1000,target.clientWidth*pixelRatio))):1200;
  const expanded=walk&&target.parentElement.classList.contains('walk-expanded');
  const ratio=expanded?Math.max(.5,Math.min(1.4,target.clientHeight/Math.max(1,target.clientWidth))):.65;
  const height=Math.round(width*ratio);
  if(canvas.width!==width) canvas.width=width;
  if(canvas.height!==height) canvas.height=height;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',walk?'Grundriss aus Augenhöhe':'3D-Grundriss');
  try {
    painter ??= createScenePainter(target.ownerDocument, furnitureData) || false;
    if(painter && painter(canvas,model,angle,walls,elevation,walk)) {
      if(canvas.parentElement!==target) target.replaceChildren(canvas);
      return true;
    }
  } catch {
    painter=false;
  }
  return false;
}
export function drawWalkthrough(target,model,camera) {
  return paintModel(target,model,0,'full',0,camera);
}
export function drawPlan(target, model, angle, mode, walls, elevation) {
  if (mode === '2d' || !model.items.length) {
    target.innerHTML=renderModel(model,angle,mode,walls,elevation);
    return;
  }
  if(!paintModel(target,model,angle,walls,elevation)) {
    target.innerHTML=renderModel(model,angle,'3d',walls,elevation);
  }
}

let still;
const snapshots=new WeakMap();
export function sceneImage(model,angle,walls,elevation) {
  if(typeof document==='undefined'||!model.items.length) return '';
  const key=JSON.stringify([angle,walls,elevation]);
  const cached=snapshots.get(model);
  if(cached?.key===key) return cached.image;
  try {
    const canvas=document.createElement('canvas');
    canvas.width=1600;
    canvas.height=1040;
    still ??= createScenePainter(document,furnitureData) || false;
    if(still && still(canvas,model,angle,walls,elevation)) {
      const image=canvas.toDataURL('image/png');
      snapshots.set(model,{key,image});
      return image;
    }
  } catch {
    still=false;
  }
  return '';
}

export function standaloneSceneScript(model, attachViewer, controls=[]) {
  const ids=new Set();
  for(const item of model.items) {
    if(item.asset) ids.add(item.asset);
  }
  const catalog=Object.fromEntries([...ids].map(id=>[id,furnitureData[id]]));
  const declarations=[footprint,triangulate,normalizeModel,renderModel,bathroomMesh,buildScene,walkCamera,walkFloorPoint,createScenePainter,paintModel,drawPlan,drawWalkthrough,...controls,attachViewer];
  return 'let painter;const furnitureData='+JSON.stringify(catalog)+';'+declarations.map(fn=>fn.toString()).join('\n');
}

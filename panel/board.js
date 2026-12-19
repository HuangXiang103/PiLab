import * as THREE from 'three';

// Dimensions in mm, measured from the rear left corner of the board in plan view.
// https://datasheets.raspberrypi.com/rpi4/raspberry-pi-4-mechanical-drawing.pdf
const W = 85, D = 56, T = 1.6;
const mounting = [[3.5, 3.5], [61.5, 3.5], [3.5, 52.5], [61.5, 52.5]];
const pin = i => [32.5 + ((i >> 1) - 9.5) * 2.54, 3.5 + (i % 2 ? -1.27 : 1.27)];
const point = (x, z, y) => new THREE.Vector3(x - W / 2, y, z - D / 2);
const black = 0x24272b, metal = 0xbfc8cd, gold = 0xf1be53, cream = 0xeee8d4;

function canvas(w, h, density) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * density);
  c.height = Math.round(h * density);
  const ctx = c.getContext('2d');
  ctx.scale(c.width / w, c.height / h);
  return ctx;
}

function texture(ctx) {
  const map = new THREE.CanvasTexture(ctx.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function print(ctx, text, x, z, size, color = '#f5f3da', angle = 0) {
  ctx.save();
  ctx.translate(x, z);
  ctx.rotate(angle);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = 'bold 100px Arial, sans-serif';
  ctx.scale(size / 100, size / 100);
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function berry(ctx, x, z, size, color) {
  ctx.save();
  ctx.translate(x, z);
  ctx.scale(size / 10, size / 10);
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.32;
  for (const s of [-1, 1]) {
    ctx.scale(s, 1);
    ctx.beginPath();
    ctx.moveTo(0, -2.1);
    ctx.quadraticCurveTo(-0.5, -5.1, -3.85, -4.95);
    ctx.quadraticCurveTo(-3.3, -1.65, 0, -2.1);
    ctx.stroke();
    for (const [a, b, rx, ry, rot] of [[1.2,-1.15,1.23,0.94,0.22],[2.7,0.52,1.13,1.35,-0.18],
      [1.96,2.8,1.1,1.36,-0.74],[3.29,-1.18,0.63,1.17,-0.66]]) {
      ctx.beginPath();
      ctx.ellipse(a, b, rx, ry, rot, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.scale(s, 1);
  }
  for (const [a,b,c] of [[1.12,1.54,1.55],[3.84,1.14,0.95]]) {
    ctx.beginPath();
    ctx.ellipse(0, a, b, c, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// Solder mask, silkscreen, vias and copper tracks are baked once per side.
function mask(back) {
  const ctx = canvas(W, D, 24);
  const wash = ctx.createLinearGradient(0, 0, W, D);
  wash.addColorStop(0, '#248757');
  wash.addColorStop(0.56, '#137243');
  wash.addColorStop(1, '#248c55');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, W, D);
  let seed = back ? 680 : 2711;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < 74; i++) {
    ctx.save();
    ctx.translate(W * rand(), D * rand());
    ctx.rotate(Math.floor(rand() * 4) * Math.PI / 2);
    ctx.strokeStyle = i % 2 ? '#074c3255' : '#6abf7644';
    ctx.lineWidth = 0.14;
    const bend = 1 + rand() * 6;
    for (let j = 0; j < 5; j++) {
      const d = j * 0.37;
      ctx.beginPath();
      ctx.moveTo(0, d);
      ctx.lineTo(bend + d * 0.45, d);
      ctx.lineTo(bend + 4 + d * 0.45, d - 4);
      ctx.lineTo(bend + 10, d - 4);
      ctx.stroke();
    }
    ctx.restore();
  }
  function pad(x, z, r, color) {
    ctx.beginPath();
    ctx.arc(x, z, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  for (let i = 0; i < 700; i++) {
    const x = rand() * W, z = rand() * D;
    pad(x, z, 0.17, '#52a66d');
    pad(x, z, 0.09, '#175335');
  }
  for (const [x, z] of mounting) {
    pad(x, z, 3.15, '#eae6c3');
    pad(x, z, 2.97, '#156641');
    pad(x, z, 2.67, '#dab55d');
    for (let i = 0; i < 12; i++) {
      pad(x + 2.26 * Math.cos(i * Math.PI / 6), z + 2.26 * Math.sin(i * Math.PI / 6), 0.13, '#764e26');
    }
  }
  for (let i = 0; i < 40; i++) pad(...pin(i), 1, '#dcb966');
  if (back) {
    for (let i = 0; i < 42; i++) pad(7 + 58 * rand(), 7 + 35 * rand(), 0.63, '#e7c170');
    ctx.save();
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
    print(ctx, 'CE    FCC    UKCA', 42.5, 46, 4.5);
    print(ctx, 'Raspberry Pi 4 Model B', 42.5, 51, 1.8);
    print(ctx, 'microSD', 75, 18, 1.6);
    ctx.restore();
  } else {
    ctx.lineWidth = 0.16;
    ctx.strokeStyle = '#f9f3d6';
    ctx.strokeRect(6.65, 0.65, 51.7, 5.7);
    for (const [x,z,w,d] of [[21.5,15.8,15.5,15.5],[38.7,15.8,12.1,15.5],[6.2,6.5,11.4,13.8],
      [55,14.7,6.8,6.8],[55,27.7,8.8,8.6],[58.7,6.9,5.6,5.6],[1,16.2,4.8,23.5],[44.6,33,4.9,22.9]]) {
      ctx.strokeRect(x,z,w,d);
    }
    print(ctx,'Raspberry Pi 4 Model B',32.4,9.6,2.22);
    print(ctx,'© Raspberry Pi 2018',32.4,12.25,1.58);
    print(ctx,'GPIO',48.4,7.65,1.35);
    print(ctx,'PoE',61.6,13.5,1.25);
    print(ctx,'1',5.7,7.6,1.24);
    print(ctx,'39',56.6,7.6,1.35);
    print(ctx,'DISPLAY',7.85,28.7,1.42,undefined,-Math.PI/2);
    print(ctx,'CAMERA',42.6,42,1.47,undefined,-Math.PI/2);
    print(ctx,'PWR IN',10.6,47.85,1.36);
    print(ctx,'HDMI 0',26,47.24,1.45);
    print(ctx,'HDMI 1',39.1,47.24,1.45);
    print(ctx,'A/V',53.8,41.7,1.4);
    print(ctx,'ACT',3.65,44.55,1.18);
    print(ctx,'PWR',3.65,48.1,1.18);
    print(ctx,'ETHERNET',75.6,1.4,1.4);
    print(ctx,'USB 3.0',78,20.7,1.36);
    print(ctx,'USB 2.0',78,38.85,1.36);
    print(ctx,'Made in the UK',30.7,39.8,1.54);
    print(ctx,'FCC ID: 2ABCB-RPI4B',30.7,42.3,1.18);
    print(ctx,'IC: 20953-RPI4B',30.7,44.15,1.18);
    berry(ctx,14,27.55,11.5,'#eff1d9');
    // Contact shadows remain visible when the workbench disables shadow maps.
    ctx.fillStyle = 'rgba(4,24,16,0.09)';
    for (const [x,z,w,d] of [[7.1,1,50.8,5],[21.75,16,15,15],[39,16,11.5,15],
      [6.6,7,10.8,13],[55.5,15,6,6],[55.5,28,8,8],[59,7.1,5,5],[2.2,17,3.5,22],
      [44.7,33.5,3.6,22],[66.7,2.5,21,15.5],[70,22.4,18,13.2],[70,40.4,18,13.2],
      [6.85,50,8.7,7],[22.9,50.2,6.2,7],[36.4,50.2,6.2,7],[50.5,43,7,12]]) {
      for (let step = 1; step <= 6; step++) {
        const s = step * 0.16;
        ctx.fillRect(x-s,z-s,w+2*s,d+2*s);
      }
    }
  }
  return texture(ctx);
}

function rounded(w, h, r) {
  const s = new THREE.Shape(), a = w / 2, b = h / 2;
  s.moveTo(-a + r, -b);
  s.lineTo(a - r,-b); s.quadraticCurveTo(a,-b,a,-b+r);
  s.lineTo(a,b-r); s.quadraticCurveTo(a,b,a-r,b);
  s.lineTo(-a+r,b); s.quadraticCurveTo(-a,b,-a,b-r);
  s.lineTo(-a,-b+r); s.quadraticCurveTo(-a,-b,-a+r,-b);
  return s;
}

export function createPi() {
  const group = new THREE.Group();
  group.name = 'Raspberry Pi 4 Model B';
  function add(geometry, material, x, z, y) {
    const mesh = new THREE.Mesh(geometry,material);
    mesh.position.copy(point(x,z,y));
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
  const matte = new THREE.MeshStandardMaterial({roughness:0.73});
  const steel = new THREE.MeshStandardMaterial({metalness:0.38, roughness:0.34});
  const cube = new THREE.BoxGeometry(1,1,1);
  const cylinder = new THREE.CylinderGeometry(1,1,1,24);
  const batches = new Map();
  // Hundreds of individually coloured parts, four instanced draw calls.
  function part(geometry, material, x,z,y, w,h,d,color,rotX=0) {
    const key = geometry.uuid + material.uuid;
    if (!batches.has(key)) batches.set(key,{geometry,material,items:[]});
    const matrix = new THREE.Matrix4().makeRotationX(rotX);
    matrix.scale(new THREE.Vector3(w,h,d));
    matrix.setPosition(point(x,z,y));
    batches.get(key).items.push([matrix, new THREE.Color(color)]);
  }
  const box = (x,z,y,w,d,h,color,shiny=false) =>
    part(cube,shiny?steel:matte,x,z,y+h/2,w,h,d,color);
  const disc = (x,z,y,r,h,color,shiny=true) =>
    part(cylinder,shiny?steel:matte,x,z,y+h/2,r,h,r,color);
  const barrel = (x,z,y,r,len,color,shiny=false) =>
    part(cylinder,shiny?steel:matte,x,z,y,r,len,r,color,Math.PI/2);

  const shape = rounded(W,D,3);
  for (const [x,z] of mounting) {
    const hole = new THREE.Path();
    hole.absarc(x-W/2,D/2-z,1.35,0,Math.PI*2,true);
    shape.holes.push(hole);
  }
  const board = new THREE.ExtrudeGeometry(shape,{depth:T,bevelEnabled:false,curveSegments:12});
  const {position,uv} = board.attributes;
  const faceVertices = board.groups[0].count;
  for (let i=0;i<faceVertices;i++) {
    uv.setXY(i, position.getX(i)/W+0.5, position.getY(i)/D+0.5);
  }
  board.clearGroups();
  board.addGroup(0,faceVertices/2,0);
  board.addGroup(faceVertices/2,faceVertices/2,1);
  board.addGroup(faceVertices,position.count-faceVertices,2);
  const pcb = add(board, [
    new THREE.MeshStandardMaterial({map:mask(true),roughness:0.57}),
    new THREE.MeshStandardMaterial({map:mask(false),roughness:0.51}),
    new THREE.MeshStandardMaterial({color:0x9e995b,roughness:0.82})
  ],W/2,D/2,-T);
  pcb.rotation.x = -Math.PI/2;

  // All socket lids and IC markings share a single texture atlas.
  const atlas = canvas(64,64,24);
  const vertices = [], coords = [];
  let slot = 0;
  function lid(x,z,y,w,d,draw) {
    const u = (slot % 3) * 21 + 0.5, v = Math.floor(slot/3) * 21 + 0.5;
    slot++;
    atlas.save();
    atlas.translate(u,v);
    const fill = atlas.createLinearGradient(0,0,w,d);
    fill.addColorStop(0,'#d0d4d4'); fill.addColorStop(0.35,'#eff0ea');
    fill.addColorStop(0.7,'#bdc5c8'); fill.addColorStop(1,'#d9dddf');
    atlas.fillStyle=fill;
    atlas.fillRect(-0.25,-0.25,w+0.5,d+0.5);
    draw(atlas,w,d);
    atlas.restore();
    for (const [dx,dz] of [[0,0],[0,d],[w,d],[w,d],[w,0],[0,0]]) {
      vertices.push(x-W/2-w/2+dx,y+0.015,z-D/2-d/2+dz);
      coords.push((u+dx)/64,1-(v+dz)/64);
    }
  }
  function chip(x,z,w,d,h,captions) {
    box(x,z,0,w,d,h,black);
    if (captions) lid(x,z,h,w,d,(ctx)=>{
      ctx.fillStyle='#262a2b';
      ctx.fillRect(-0.25,-0.25,w+0.5,d+0.5);
      captions.forEach((line,i)=>print(ctx,line,w/2,d/2+(i-(captions.length-1)/2)*1.45,i?0.86:1.2,'#a0a49e'));
      ctx.fillStyle='#636561'; ctx.beginPath(); ctx.arc(0.8,0.8,0.28,0,2*Math.PI); ctx.fill();
    });
  }
  box(29.25,23.5,0,15,15,0.8,0x124732);
  box(29.25,23.5,0.8,13.8,13.8,0.32,0x889195,true);
  box(29.25,23.5,1.12,13.05,13.05,1.28,metal,true);
  lid(29.25,23.5,2.4,13.05,13.05,(ctx)=>{
    for (const [i,line] of ['BROADCOM','BCM2711','ARM Cortex-A72'].entries())
      print(ctx,line,6.5,4.45+i*1.94,i?1.22:1.62,'#5b6569');
    ctx.fillStyle='#687275'; ctx.fillRect(0.7,11.8,0.56,0.56);
  });
  box(12,13.5,0,10.8,12.95,1.68,metal,true);
  lid(12,13.5,1.68,10.8,12.95,ctx=>berry(ctx,5.4,6.42,9.1,'#697175'));
  chip(44.8,23.5,11.5,15,1.14,['Micron','LPDDR4','D9WHV']);
  chip(58.5,18,6,6,1.14,['BRCM','54213']);
  chip(59.5,32,8,8,1.2,['VIA Labs','VL805','USB 3.0']);
  chip(10,43.8,5,5,1.05,['MXL','7704']);

  function header(x,z) {
    box(x,z,0,2.46,2.46,2.54,0x181c20);
    box(x,z,2.54,0.64,0.64,5.73,gold,true);
    box(x,z,8.27,0.46,0.46,0.23,0xffda78,true);
    disc(x,z,-T-0.29,0.79,0.29,metal);
    box(x,z,-T-1.48,0.59,0.59,1.48,metal,true);
  }
  group.userData.pins = Array.from({length:40},(_,i)=>{
    const [x,z]=pin(i);
    header(x,z);
    return point(x,z,8.5);
  });
  for (const x of [60.23,62.77]) for (const z of [8.37,10.91]) header(x,z);

  function portLid(x,z,h,w,d) {
    lid(x,z,h,w,d,(ctx)=>{
      ctx.strokeStyle='#879299'; ctx.lineWidth=0.13;
      ctx.strokeRect(0.28,0.32,w-0.6,d-0.64);
      ctx.fillStyle='#5a666a';
      for (const a of [2.8,d-4.2]) {
        ctx.fillRect(w-6,a,4.3,1.55);
        ctx.fillStyle='#c6cacc';
        ctx.fillRect(w-5.8,a+0.13,4.08,1.27);
        ctx.fillStyle='#5a666a';
        ctx.fillRect(1.3,a,1.4,1.5);
      }
      ctx.fillRect(0.5,d/2,3.3,0.16);
    });
  }
  for (const [z,plastic] of [[29,0x1078dc],[47,0x303438]]) {
    box(72.4,z,0,4.8,13.2,16,metal,true);
    for (const side of [-1,1]) {
      box(81.2,z+side*6.39,0,13.6,0.42,16,metal,true);
      box(87.8,z+side*6.68,0,0.42,0.54,16.05,0xe7ecec,true);
    }
    for (const y of [0,7.3,15.45]) box(81.1,z,y,13.8,12.42,y===7.3?1.4:0.55,metal,true);
    for (const y of [0.55,8.7]) {
      box(75.3,z,y,1.4,12.4,6.74,0x0f1013);
      box(81.43,z,y+3.93,10.9,11.62,1.86,plastic);
      for (const offset of [-3.5,-1,1,3.5]) box(82,z+offset,y+3.84,7.2,0.86,0.1,gold,true);
    }
    portLid(79,z,16,17.88,13.2);
  }
  // RJ45 recessed aperture, contacts, latch cutout and link indicators.
  box(70.6,10.25,0,7.9,15.5,13.5,metal,true);
  box(81.1,10.25,0,13.8,15.5,0.75,metal,true);
  box(81,10.25,12.75,14,15.5,0.75,metal,true);
  box(75,10.25,0.75,1.2,13.9,12,0x1b2223);
  for (const s of [-1,1]) {
    box(81.1,10.25+s*6.95,0.75,13.8,1.58,12,metal,true);
    box(81.1,10.25+s*4.84,0.75,13.8,2.87,2.88,metal,true);
    box(88.04,10.25+s*5.05,1,0.12,2.74,1.78,s===1?0xefad32:0x86ca49);
  }
  for (let i=0;i<8;i++) box(80.2,6.68+i*1.02,11.66,9,0.49,0.93,gold,true);
  portLid(78.05,10.25,13.5,19.82,15.5);

  // Front USB-C, micro HDMI pair, audio jack, DSI and CSI ribbon latches.
  for (const [x,w,h,lip] of [[11.2,8.7,3.2,57.2],[26,6.22,3,57.4],[39.5,6.22,3,57.4]]) {
    const usbc = x===11.2, radius = usbc?1.42:0.54;
    const body = rounded(w,h,radius);
    body.holes.push(rounded(w-0.59,h-0.54,radius-0.22));
    const shell = new THREE.ExtrudeGeometry(body,{depth:7.2,bevelEnabled:false,curveSegments:6});
    add(shell,new THREE.MeshStandardMaterial({color:metal,metalness:0.43,roughness:0.28}),x,lip-7.2,h/2);
    box(x,lip-6.7,0.24,w-0.55,1,h-0.48,black);
    box(x,lip-3.45,1.29,w-2.12,5.84,0.57,black);
    for (let i=0;i<10;i++) box(x+(i-4.5)*(w-2.7)/10,lip-2.48,1.87,0.18,3.66,0.055,gold,true);
    for (const s of [-1,1]) box(x+w*s*0.25,lip-5.5,h,0.74,1.02,0.035,0x727c7e);
  }
  box(54,49,0,7,12.35,6,0x191c20);
  barrel(54,56.6,3.06,3.02,4.02,black);
  barrel(54,58.65,3.06,2.17,0.18,metal,true);
  barrel(54,58.76,3.06,1.76,0.1,0x080a0b);
  for (const [x,z,side] of [[3.95,28,-1],[46.5,44.5,1]]) {
    box(x,z,0,3.58,22,4.86,cream);
    box(x+0.32*side,z,4.86,1.06,19.6,0.08,0x353639);
    box(x+1.29*side,z,4.86,1.36,22,0.64,black);
    for (let i=-7;i<=7;i++) {
      box(x-2.07*side,z+i,0,0.86,0.39,0.46,metal,true);
      box(x-0.14*side,z+i,4.95,0.17,0.44,0.055,gold,true);
    }
  }

  // SMD passives and their solder fillets, clustered near the supply and ICs.
  function smd(x,z,w,d,h,col,y=0) {
    box(x,z,y,w,d,h,col);
    for (const s of [-1,1]) box(x+s*w*0.46,z,y,0.21*w,d*1.04,h*1.06,metal,true);
  }
  for (const [x,z,n,cols,dx,dz] of [[18.72,8,6,1,2,1.23],[20,20,8,1,2,1.34],[18,33.05,6,2,2.02,1.46],
    [23.2,32.5,3,6,2.25,1.18],[46.7,10.2,4,5,2.08,1.42],
    [52.8,17,13,1,2,1.36],[56,23,3,5,1.89,1.44],[65.6,20,5,2,2.12,1.57],
    [65.6,31,9,2,2.12,1.55],[50.5,37.5,3,5,1.94,1.45],[60.8,37.5,8,2,2.32,1.39],
    [65.8,45.6,6,2,2.02,1.54],[6.15,41,5,1,1.9,1.64],[14.9,44.6,4,2,2.17,1.52],
    [21.8,44,8,1,1.8,1.3],[31.3,46.5,6,2,2.2,1.55],[38.9,33,5,2,2.1,1.32]]) {
    for (let i=0;i<n;i++) for(let j=0;j<cols;j++) {
      const idx=(i*13+j*17+n)%5;
      smd(x+j*dx,z+i*dz,1.08+0.1*idx,0.68,0.45+idx*0.07,idx<2?black:0xc7a277);
    }
  }
  for (const [x,z] of [[8,39.9],[11.7,39.9],[15,40.9],[18.6,43]]) {
    box(x,z,0,2.82,2.82,1.85,0x565759);
    disc(x,z,1.85,1.05,0.1,0x65686a,false);
  }
  for (const [key,z,col] of [['act',44.55,0x6fff43],['pwr',48.1,0xff3426]]) {
    box(1.16,z,0,1.82,1.42,0.45,cream);
    const lamp = new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:1.2});
    group.userData[key]=add(new THREE.BoxGeometry(1.37,0.85,1.11),lamp,1.16,z,0.86);
  }
  // MicroSD socket on the underside; pin tips are already present above.
  box(6.7,28,-3.03,12.8,12.8,1.43,black);
  box(7.1,28,-3.34,12.1,13.12,0.31,metal,true);
  box(3.92,28,-2.93,14.6,11.04,0.94,0x24282e);
  box(-1.59,28,-3.1,3.4,10.9,0.22,0xc5393d);
  for(let i=0;i<8;i++) box(13.67,24+i*1.1,-2.16,1.76,0.66,0.56,metal,true);
  for(const z of [10.25,29,47]) {
    const x = z===10.25 ? 68.3 : 71.7;
    for(const s of [-1,1]) {
      for(const dx of [0,8.8]) disc(x+dx,z+s*6.3,-T-0.54,1.05,0.54,metal);
      for(let i=0;i<5;i++) disc(x+s*1.13,z+i*1.9-3.8,-T-0.4,0.67,0.4,metal);
    }
  }
  for (let i=0;i<8;i++) for(let j=0;j<5;j++) {
    smd(21+i*2.1,19.8+j*1.56,1.38,0.84,0.6,0xc3a479,-T-0.6);
    smd(45+i*2.1,27.2+j*1.56,1.24,0.75,0.6,0x35353a,-T-0.6);
  }
  for (const {geometry,material,items} of batches.values()) {
    const mesh = new THREE.InstancedMesh(geometry,material,items.length);
    items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
  }
  const faces = new THREE.BufferGeometry();
  faces.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  faces.setAttribute('uv',new THREE.Float32BufferAttribute(coords,2));
  faces.computeVertexNormals();
  add(faces,new THREE.MeshStandardMaterial({map:texture(atlas),metalness:0.21,roughness:0.46}),W/2,D/2,0);
  return group;
}

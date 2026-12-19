import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createPi } from './board.js';
import {devices} from './library/definitions.js';
import {signal} from './library/features.js';
import {component as model} from './studio/parts.js';
import {makeAdapterSpec,diagnostics,solveDC,experiment} from './library/wiring.js';

// Dimensions and pin pitch are in millimetres. Each ID identifies one socket.
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const pitch = 2.54, bx = -48, boardTop = 1, floorY = -7.4;
const X = col => bx + (col - 15.5) * pitch;
const rows = 'ABCDEFGHIJ';
const Z = row => (row < 5 ? row - 6 : row - 3) * pitch;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const names = {
  orbit: '旋转', wire: '接线', delete: '拆除',
  led: '红色 LED', resistor: '330 Ω 电阻', pot: '电位器', adc: 'MCP3221'
};
const gpio = [
  '3V3', '5V', 'GPIO2 · SDA', '5V', 'GPIO3 · SCL', 'GND', 'GPIO4', 'GPIO14 · TX',
  'GND', 'GPIO15 · RX', 'GPIO17', 'GPIO18', 'GPIO27', 'GND', 'GPIO22', 'GPIO23',
  '3V3', 'GPIO24', 'GPIO10', 'GND', 'GPIO9', 'GPIO25', 'GPIO11', 'GPIO8', 'GND',
  'GPIO7', 'ID_SD', 'ID_SC', 'GPIO5', 'GND', 'GPIO6', 'GPIO12', 'GPIO13', 'GND',
  'GPIO19', 'GPIO16', 'GPIO26', 'GPIO20', 'GND', 'GPIO21'
];
const specs = {
  led: { offsets: [0, 1], labels: ['K 负极', 'A 正极'], width: 6.1, depth: 6.1 },
  resistor: { offsets: [-3, 3], labels: ['R1', 'R2'], width: 16.2, depth: 3.5 },
  pot: { offsets: [-2, 0, 2], labels: ['VCC', '滑动端', 'GND'], width: 14, depth: 15 },
  adc: { offsets: [-4, -2, 0, 2, 4], labels: ['AIN', 'GND', 'VDD', 'SDA', 'SCL'], width: 24.5, depth: 14 }
};
const ink = { red: 0xdd3d38, black: 0x293038, green: 0x139675, blue: 0x2974d4,
  yellow: 0xf0b023, orange: 0xf37029, violet: 0x8857ba };
for(const m of Object.values(devices))if(m.pins.length&&!Object.hasOwn(specs,m.kind)){
  names[m.kind]=m.name;specs[m.kind]=makeAdapterSpec(m);
}
const isLED=p=>devices[p.type].port==='led',isResistor=p=>devices[p.type].port==='res';
const isModule=p=>p.type==='adc'||p.type==='pot'||specs[p.type].adapter;
const savedKey='pilab.circuit.v2';

function circuit() {
  const parts = [
    { type: 'pot', col: 7, row: 1 }, { type: 'adc', col: 22, row: 1 },
    { type: 'led', col: 12, row: 7 }, { type: 'resistor', col: 23, row: 7 }
  ];
  const wires = [
    ['P1', 'T+29', 'red'], ['P3', 'A24', 'green'], ['P5', 'A26', 'blue'],
    ['P6', 'T-29', 'black'], ['P11', 'F26', 'yellow'],
    ['A5', 'T+5', 'red'], ['A9', 'T-9', 'black'], ['A7', 'A18', 'orange'],
    ['A20', 'T-20', 'black'], ['A22', 'T+22', 'red'],
    ['F12', 'T-13', 'black'], ['G13', 'G20', 'violet']
  ].map(([a, b, color]) => ({ a, b, color }));
  return { parts, wires, lesson:'alarm' };
}

function sockets(pins) {
  const all = new Map();
  function add(id, net, label, pos, extra) {
    all.set(id, { id, net, label, pos, ...extra });
  }
  pins.forEach((pos, i) => {
    const net = ['GND', '3V3', '5V'].includes(gpio[i]) ? gpio[i] : 'P' + (i + 1);
    add('P' + (i + 1), net, 'Pin ' + (i + 1) + ' · ' + gpio[i], pos, { pi: true });
  });
  for (let col = 1; col <= 30; col++) {
    for (let row = 0; row < 10; row++) {
      const id = rows[row] + col;
      const bank = row < 5 ? 'A–E' : 'F–J';
      add(id, bank + col, id + ' · ' + bank + ' 同列相通', v(X(col), boardTop, Z(row)), { col, row });
    }
    if (col % 6 === 0) continue;
    for (const [id, z, label] of [
      ['T+', -9, '上排 +'], ['T-', -8, '上排 −'], ['B+', 8, '下排 +'], ['B-', 9, '下排 −']
    ]) {
      add(id + col, id, label + ' 电源轨', v(X(col + 0.5), boardTop, z * pitch), { col, rail: true });
    }
  }
  return all;
}

function contacts(part, points) {
  return specs[part.type].offsets.map(n => points.get(rows[part.row] + (part.col + n)));
}

// A socket strip is a conductor. A resistor or LED, unlike a jumper, never merges two strips.
function inspect(state, points) {
  const links = new Map();
  function root(net) {
    while (links.has(net)) net = links.get(net);
    return net;
  }
  const net = id => root(points.get(id).net);
  for (const { a, b } of state.wires) {
    if (net(a) !== net(b)) links.set(net(a), net(b));
  }
  const rail = net('P1'), gnd = net('P6'), drive = net('P11');
  const unique=gpio.map((_,i)=>'P'+(i+1));
  const piNets=new Set(unique.map(id=>points.get(id).net));
  const reserved=new Set(unique.map(net));
  const short=reserved.size!==piNets.size;
  const nets = state.parts.map(p => contacts(p, points).map(pt => net(pt.id)));
  const has = (type, test) => state.parts.some((p, i) => p.type === type && test(...nets[i]));
  const throughResistor = node => !reserved.has(node)&&state.parts.some((p,i)=>isResistor(p)&&
    Number(devices[p.type].extra)>=220&&nets[i].includes(drive)&&nets[i].includes(node));
  const led = state.parts.map((p, i) => {
    if (!isLED(p) || short) return false;
    const [k, a] = nets[i];
    return k === gnd && throughResistor(a);
  });
  const output = led.some(Boolean);
  const input = !short && has('adc', (ain, ground, vdd, sda, scl) =>
    ground === gnd && vdd === rail && sda === net('P3') && scl === net('P5') &&
    !reserved.has(ain) && has('pot', (hi, wiper, lo) => hi === rail && wiper === ain && lo === gnd));
  let hint = '电位器 → ADC → 树莓派 · GPIO17 → 电阻 → LED';
  if (short) hint = '电源或信号脚短接，请检查跨接线';
  else if (!output && has('led', (k, a) => a === gnd && throughResistor(k))) hint = 'LED 极性接反，负极 K 应接 GND';
  else if (!output && has('led', (k, a) => k === gnd && a === drive)) hint = 'LED 缺少串联限流电阻';
  else if (!output) hint = '检查 GPIO17 → 电阻 → LED 正极，负极接 GND';
  else if (!input) hint = '检查电位器、ADC 的电源、AIN、SDA 和 SCL';
  const cards=diagnostics(state.parts,nets,net,state.parts.map(p=>contacts(p,points)),short);
  const dc=values=>solveDC(cards,net,values);
  const general=state.parts.some(p=>!['led','pot','adc','resistor'].includes(p.type))||
    state.parts.some(isResistor)&&!state.parts.some(isLED)&&!state.parts.some(p=>p.type==='adc');
  const checks=cards.filter(c=>c.supported);
  let valid=output&&input;
  if(general&&!short){
    const conflict=cards.some(c=>c.conflict),ok=checks.filter(c=>c.ready).length;
    valid=checks.length>0&&ok===checks.length;
    hint=conflict?'同一总线的器件地址重复':checks.length?'实验接线检查 · '+ok+' / '+checks.length:
      '使用接点表查看节点与直流电压';
  }
  return { output, input, led, valid, hint, cards, dc, general, short,lesson:state.lesson,parts:state.parts };
}

function footprint(p) {
  const back = p.row < 5;
  const s = specs[p.type];
  const module = isModule(p);
  return {
    x: X(p.col) + (isLED(p)||s.adapter&&s.labels.length%2===0 ? pitch / 2 : 0),
    z: Z(p.row) + (module ? (back ? 1 : -1) * 5.3 : 0),
    w: s.width, d: s.depth
  };
}
function overlaps(a, b) {
  return Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.z - b.z) * 2 < a.d + b.d;
}
function coveredBy(part, pt) {
  if (pt.pi || !isModule(part)) return false;
  return overlaps(footprint(part), { x: pt.pos.x, z: pt.pos.z, w: .55, d: .55 });
}

// Reuse geometries and materials when connections are edited.
function workshop() {
  const geometries = new Map(), materials = new Map();
  const geo = (key, factory) => {
    if (!geometries.has(key)) geometries.set(key, factory());
    return geometries.get(key);
  };
  function surface(color, metalness = 0, roughness = 0.57) {
    if (color?.isMaterial) return color;
    const key = [color, metalness, roughness].join('/');
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, metalness, roughness }));
    return materials.get(key);
  }
  function mesh(parent, geometry, material, x, y, z) {
    const m = new THREE.Mesh(geometry, surface(material));
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function box(parent, x, y, z, w, h, d, material, radius = 0) {
    const g = geo(['box', w, h, d, radius].join('/'), () => {
      if (!radius) return new THREE.BoxGeometry(w, h, d);
      const r = Math.min(radius, w / 2, d / 2);
      const s = new THREE.Shape();
      const a = w / 2, b = d / 2;
      s.moveTo(-a + r, -b);
      s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r);
      s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b);
      s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r);
      s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
      const e = Math.min(0.17, h * 0.25);
      return new THREE.ExtrudeGeometry(s, {
        depth: h - e * 2, bevelSize: e, bevelThickness: e, bevelSegments: 2, curveSegments: 4
      }).rotateX(-Math.PI / 2).center();
    });
    return mesh(parent, g, material, x, y, z);
  }
  function cyl(parent, x, y, z, r, h, material, segments = 32, bottom = r) {
    const g = geo(['cyl', r, h, segments, bottom].join('/'),
      () => new THREE.CylinderGeometry(r, bottom, h, segments));
    return mesh(parent, g, material, x, y, z);
  }
  function print(parent, id, x, y, z, w, d, draw) {
    if (!materials.has(id)) {
      const canvas = document.createElement('canvas');
      const scale = Math.floor(2048 / w);
      canvas.width = Math.ceil(w * scale);
      canvas.height = Math.ceil(d * scale);
      const ctx = canvas.getContext('2d');
      ctx.scale(scale, scale);
      ctx.translate(w / 2, d / 2);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      draw(ctx);
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      materials.set(id, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    }
    const obj = mesh(parent, geo('plane' + id, () => new THREE.PlaneGeometry(w, d)), materials.get(id), x, y, z);
    obj.rotation.x = -Math.PI / 2;
    obj.castShadow = false;
    return obj;
  }
  const steel = surface(0xd2d7d8, 0.72, 0.31);
  const gold = surface(0xf0bb54, 0.58, 0.31);
  return { geo, surface, mesh, box, cyl, print, steel, gold, materials, geometries };
}

function breadboard(scene, points, kit) {
  const { box, print } = kit;
  const body = new THREE.Group();
  scene.add(body);
  body.position.set(bx, boardTop, 0);
  box(body, 0, -6.9, 0, 83.6, 2.9, 55.5, 0xc9cdd0, 1.3);
  box(body, 0, -4, 0, 83.4, 4.6, 54.6, 0xd7dadb, .7);
  for (const side of [-1, 1]) {
    box(body, 0, -3.4, side * 10, 83.9, 6.8, 15.6, 0xd6d8d8, .45);
    box(body, 0, -3.4, side * 23.1, 83.9, 6.8, 9.2, 0xd6d8d9, .7);
    for (const x of [-28, 0, 28]) box(body, x, -1.45, side * 18.16, 4, .5, 1.7, 0xe6e6df);
  }
  for (const x of [-34, -17, 0, 17, 34]) box(body, x, -1.56, 0, 1.2, .55, 4.5, 0xcacfd1);

  // One instanced, bevelled square recess per socket, including the dark contact at the bottom.
  const xyz = [], rgb = [];
  const quad = (a, b, c, d, tint) => {
    const color = new THREE.Color(tint);
    for (const p of [a, b, c, a, c, d]) { xyz.push(...p); rgb.push(color.r, color.g, color.b); }
  };
  const rim = (r, y) => [[-r, y, -r], [r, y, -r], [r, y, r], [-r, y, r]];
  const outer = rim(.78, .012), inner = rim(.45, .064);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    quad(outer[i], inner[i], inner[j], outer[j], [0xb0b2af, 0xd4d2cb, 0xe2e0d8, 0xbcbebb][i]);
  }
  quad(...inner, 0x515657);
  const recess = new THREE.BufferGeometry();
  recess.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  recess.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  const holes = [...points.values()].filter(pt => !pt.pi);
  const socketsMesh = new THREE.InstancedMesh(recess,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), holes.length);
  holes.forEach((pt, i) => socketsMesh.setMatrixAt(i,
    new THREE.Matrix4().makeTranslation(pt.pos.x - bx, 0, pt.pos.z)));
  body.add(socketsMesh);

  print(body, 'bb-ink', 0, .04, 0, 84, 56, ctx => {
    for (const [z, sign, color] of [[-25, '+', '#d45647'], [-18.98, '−', '#337fc5'],
      [18.98, '+', '#d45647'], [25, '−', '#337fc5']]) {
      ctx.fillStyle = color;
      ctx.fillRect(-37.5, z - .17, 75, .34);
      ctx.font = 'bold 2.3px Arial';
      for (const x of [-39.65, 39.65]) ctx.fillText(sign, x, z + (Math.abs(z) > 20 ? -1.8 : 1.8));
    }
    ctx.fillStyle = '#667077';
    ctx.font = 'bold 1.5px Arial';
    for (let r = 0; r < 10; r++) {
      for (const x of [-39.65, 39.65]) ctx.fillText(rows[r], x, Z(r) + .09);
    }
    ctx.font = 'bold 1.34px Arial';
    for (const c of [1, 5, 10, 15, 20, 25, 30]) {
      for (const z of [-3.1, 3.1]) ctx.fillText(String(c), X(c) - bx, z);
    }
  });
}

function component(p, kit, glow) {
  const { box, cyl, mesh, geo, surface, print, steel, gold } = kit;
  const group = new THREE.Group();
  const f = footprint(p);
  group.position.set(f.x, boardTop, f.z);
  const back = p.row < 5;
  const side = back ? 1 : -1;
  const plastic = surface(0x262d36, .12, .44);
  const leads = specs[p.type].offsets.map(n => X(p.col + n) - f.x);
  const spec=specs[p.type];
  if(spec.adapter){
    const base=surface(0x214567,.16,.43);
    box(group,0,2.11,0,f.w,1.21,11,base,.45);
    for(const x of leads){
      const z=-5.3*side;
      box(group,x,1.95,z,.58,4,.58,gold);
      box(group,x,1.02,z,2.08,1.78,2.13,plastic,.17);
      cyl(group,x,3.42,z,.65,.12,steel,10);
    }
    const part=model({kind:p.type,p:[0,0,0]});
    const b=new THREE.Box3().setFromObject(part,true),s=b.getSize(v()),c=b.getCenter(v());
    const k=Math.min((f.w-1.1)/s.x,8.3/s.z,13/s.y,1.7);
    part.scale.setScalar(k);part.position.set(-c.x*k,2.81-b.min.y*k,side*1.15-c.z*k);
    group.add(part);part.traverse(o=>o.userData.sharedBench=true);
    print(group,'label-'+p.type+'-'+side,0,2.76,-3.65*side,f.w,1.92,ctx=>{
      ctx.font='bold 1.13px Arial';ctx.fillStyle='#edf7ff';
      spec.labels.forEach((label,i)=>ctx.fillText(label,leads[i],0,2.32));
    });
    group.userData.module=part;
  }else if (isLED(p)) {
    for (const x of leads) {
      box(group, x, 2.4, 0, .5, 4.8, .5, steel);
      box(group, x, 5.3, 0, x < 0 ? 1.48 : .6, 2.1, .7, steel);
    }
    const dome = geo('led', () => {
      const profile = [new THREE.Vector2(0, 3.9), new THREE.Vector2(2.47, 3.9)];
      for (let i = 0; i <= 16; i++) {
        const a = i * Math.PI / 32;
        profile.push(new THREE.Vector2(2.47 * Math.cos(a), 9.1 + 2.47 * Math.sin(a)));
      }
      return new THREE.LatheGeometry(profile, 40);
    });
    const color=Number.parseInt(devices[p.type].extra,16);
    cyl(group, 0, 4.3, 0, 2.9, .8, color);
    if(p.type!=='led'){
      const key='dome-'+p.type;
      if(!kit.materials.has(key))kit.materials.set(key,new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:0}));
      glow=kit.materials.get(key);
    }
    group.userData.dome=mesh(group,dome,glow,0,0,0);
    box(group, -2.65, 4.35, 0, .28, .65, 1.84, 0x78130e);
    const halo = new THREE.Sprite(kit.materials.get('halo'));
    halo.scale.set(18, 18, 1);
    halo.position.set(0, 9.7, .5);
    halo.visible = false;
    group.add(halo);
    group.userData.halo = halo;
  } else if (isResistor(p)) {
    const lead = (x, y, r, h, mat) => {
      cyl(group, x, y, 0, r, h, mat).rotation.z = Math.PI / 2;
    };
    for (const x of leads) cyl(group, x, 1.67, 0, .27, 3.34, steel, 10);
    lead(0, 3.08, .27, pitch * 6, steel);
    const coating = surface(0xe4cc96, 0, .52);
    lead(0, 3.08, 1.23, 7.8, coating);
    for (const x of [-3.32, 3.32]) lead(x, 3.08, 1.41, 1.28, coating);
    const palette=[0x1a1820,0x73411d,0xc92f20,0xf76116,0xeec91e,0x1c995c,0x284cab,0x8b45b7,0x9297a0,0xedeff2];
    const n=Number(devices[p.type].extra),power=Math.floor(Math.log10(n))-1,value=Math.round(n/10**power);
    for (const [x, color] of [[-2.33,palette[Math.floor(value/10)]], [-1.1,palette[value%10]], [.16,palette[power]], [2.31,gold]]) {
      lead(x, 3.08, 1.26, .62, color);
    }
  } else {
    for (const x of leads) {
      const z = -5.3 * side;
      box(group, x, 2.21, z, .6, 4.42, .6, gold);
      box(group, x, 1.07, z, 1.98, 1.72, 1.94, plastic, .14);
      cyl(group, x, 3.3, z, .95, .19, gold, 16);
    }
    if (p.type === 'pot') {
      box(group, 0, 2.6, 0, 13.7, 1.31, 13.9, 0x1e8074, .7);
      cyl(group, 0, 4.21, .8 * side, 5.9, 2.0, steel);
      cyl(group, 0, 5.5, .8 * side, 4.5, 1.05, steel, 6);
      const knob = new THREE.Group();
      knob.position.set(0, 6.1, .8 * side);
      group.add(knob);
      group.userData.knob = knob;
      cyl(knob, 0, .58, 0, 6.57, 1.48, plastic, 48, 6.86);
      cyl(knob, 0, 4.25, 0, 5.12, 6.9, plastic, 48, 5.92);
      cyl(knob, 0, 7.81, 0, 5.22, .28, 0x46505a, 48);
      const ribs = new THREE.InstancedMesh(geo('rib', () => new THREE.BoxGeometry(.35, 6.42, .43)),
        surface(0x38434b), 36);
      for (let i = 0; i < 36; i++) {
        const a = i * 2 * Math.PI / 36;
        const m = new THREE.Matrix4().makeRotationY(a)
          .multiply(new THREE.Matrix4().makeTranslation(0, 4.28, 5.5))
          .multiply(new THREE.Matrix4().makeRotationX(-.11));
        ribs.setMatrixAt(i, m);
      }
      knob.add(ribs);
      box(knob, 0, 8.04, -3.08, .84, .24, 4.07, 0xf6eee0, .18);
      box(knob, 0, 6.8, -5.34, .88, 2.4, .32, 0xf6eee0);
    } else {
      box(group, 0, 2.55, 0, 24.1, 1.42, 13.75, 0x176092, .7);
      box(group, -1, 4.3, side, 5.16, 1.63, 3.27, plastic, .17);
      for (let i = 0; i < 5; i++) {
        const x = i < 3 ? (i - 1) * 1.68 : (i - 3.5) * 3.36;
        const z = side * (i < 3 ? -1.06 : 3.1);
        box(group, x - 1, 3.8, z, .63, .76, 1.48, steel);
      }
      for (const x of [4.54, 7.27]) {
        box(group, x, 3.63, side, 1.23, .69, 3.14, steel, .15);
        box(group, x, 3.75, side, 1.26, .71, 2.15, 0x23292e, .12);
      }
      for (const x of [-10.16, 10.16]) {
        cyl(group, x, 3.28, side * 4.9, 1.37, .19, gold);
        cyl(group, x, 3.4, side * 4.9, .89, .1, 0x273239);
      }
      print(group, 'adc' + side, 0, 3.33, 0, 24, 13.57, ctx => {
        ctx.fillStyle = '#fbfaf1';
        ctx.font = 'bold 1.23px Arial';
        specs.adc.labels.forEach((label, i) => ctx.fillText(label, leads[i], -3.25 * side));
        ctx.font = 'bold 1.69px Arial';
        ctx.fillText('MCP3221', -.68, 5.25 * side);
        ctx.font = 'bold 1.1px Arial';
        ctx.fillText('12 BIT', -7.8, .34 * side);
        ctx.fillText('I²C', -7.8, 1.79 * side);
      });
    }
  }
  return group;
}

function jumper(w, points, kit) {
  const group = new THREE.Group();
  const { box, cyl, mesh, surface, steel } = kit;
  const color = surface(ink[w.color], .03, .37);
  const plug = id => {
    const { pos, pi } = points.get(id);
    const { x, y, z } = pos;
    if (pi) {
      box(group, x, y - .23, z, 2.05, 6.07, 2.05, 0x272d32, .1);
      cyl(group, x, y + 3.1, z, .93, 1.16, 0x30363a, 12);
      return pos.clone().add(v(0, 3.51, 0));
    }
    cyl(group, x, y + .85, z, .37, 1.7, steel, 8);
    box(group, x, y + 2.37, z, 1.44, 2.74, 1.44, 0x33383a, .13);
    return pos.clone().add(v(0, 3.67, 0));
  };
  const a = plug(w.a), b = plug(w.b);
  const len = a.distanceTo(b);
  const fromHeader = points.get(w.a).pi || points.get(w.b).pi;
  const lift = { yellow: 5, blue: 1.7, green: .5, red: 6, black: 2.3 };
  const spread = { red: -5.8, black: -1.6, green: 1.8, blue: 5.6, yellow: 3.4 };
  const up = clamp(len * .23, 2.2, 11) + (fromHeader ? lift[w.color] || 0 : 0);
  const mid = a.clone().lerp(b, .5);
  mid.y = Math.max(a.y, b.y) + up;
  if (fromHeader) mid.z += spread[w.color] || 0;
  const arc = new THREE.CatmullRomCurve3([
    a, a.clone().add(v(0, up * .51, 0)), mid, b.clone().add(v(0, up * .61, 0)), b
  ]);
  const tube = new THREE.TubeGeometry(arc, 36, .58, 9, false);
  tube.userData.transient = true;
  mesh(group, tube, color, 0, 0, 0);
  group.userData.path = arc.getPoints(24);
  return group;
}

export function createBench(container, notify = () => {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(33, 1, .45, 2000);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.max(1.35, Math.min(window.devicePixelRatio || 1, 2)));
  renderer.setClearColor(0xe9eeed, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-label', '树莓派 3D 接线台。拖动旋转，滚轮缩放，右键拖动平移。');
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none';
  canvas.tabIndex = 0;
  if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
  const tip = document.createElement('div');
  tip.style.cssText = 'position:absolute;z-index:5;pointer-events:none;max-width:94%;' +
    'padding:6px 10px;border-radius:7px;background:#172c30ee;color:#fff;' +
    'font:500 12px/1.5 system-ui,sans-serif;box-shadow:0 2px 8px #0b2a331f;display:none';
  container.append(canvas, tip);

  const controls = new OrbitControls(camera, canvas);
  controls.maxPolarAngle = Math.PI * .481;
  controls.minDistance = 24;
  controls.maxDistance = 1200;
  controls.zoomToCursor = true;
  controls.rotateSpeed = .68;
  controls.panSpeed = .82;
  const kit = workshop();
  const pi = createPi();
  pi.position.set(47.45, 0, 0);
  scene.add(pi);
  const points = sockets(pi.userData.pins.map(pt => pi.localToWorld(pt.clone())));
  breadboard(scene, points, kit);
  for (const x of [-39, 19]) for (const z of [-24.5, 24.5]) {
    kit.cyl(scene, x + pi.position.x, -4.46, z, 2.38, 5.77, kit.steel, 6);
    kit.cyl(scene, x + pi.position.x, -7, z, 2.63, .79, 0x42464c, 18);
  }
  scene.add(new THREE.HemisphereLight(0xfffdf5, 0xc4d6ed, 1.98));
  const key = new THREE.DirectionalLight(0xfff3e1, 2.15);
  key.position.set(-64, 152, 77);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { near: 10, far: 332, left: -114, right: 114, top: 89, bottom: -89 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -.00022;
  key.shadow.normalBias = .083;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xd2e5ff, .88);
  fill.position.set(80, 83, -89);
  scene.add(fill);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600),
    new THREE.ShadowMaterial({ opacity: .195 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = floorY;
  ground.receiveShadow = true;
  scene.add(ground);

  // Soft contact shadows below each board and additive bloom at the LED.
  function fade(name, rgb, strength) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [r, alpha] of [[0, 1], [.23, .7], [.58, .24], [1, 0]]) {
      gradient.addColorStop(r, 'rgba(' + rgb + ',' + (alpha * strength) + ')');
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const bg = name === 'halo'
      ? new THREE.SpriteMaterial({ map, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })
      : new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
    kit.materials.set(name, bg);
    return bg;
  }
  fade('halo', '255,57,10', .84);
  const shade = fade('shadow', '29,49,52', .35);
  for (const dx of [bx, pi.position.x]) {
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(125, 88), shade);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(dx + 2, floorY + .025, 1);
    scene.add(shadow);
  }
  const darkLed = new THREE.MeshStandardMaterial({
    color: 0xc71f20, transparent: true, opacity: .87, metalness: .08, roughness: .18
  });
  const litLed = new THREE.MeshStandardMaterial({
    color: 0xff3824, emissive: 0xff2413, emissiveIntensity: 2.6, roughness: .15
  });
  kit.materials.set('darkLed', darkLed);
  kit.materials.set('litLed', litLed);
  const parts = new THREE.Group(), wires = new THREE.Group();
  scene.add(parts, wires);

  function ring(color) {
    const marker = new THREE.Mesh(new THREE.RingGeometry(.74, 1, 32),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, depthTest: false, transparent: true }));
    marker.renderOrder = 30;
    marker.visible = false;
    scene.add(marker);
    return marker;
  }
  const marker = ring(0x087f76), selected = ring(0xf39422);
  const ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color: 0x138566, opacity: .34, transparent: true, depthWrite: false }));
  ghost.visible = false;
  scene.add(ghost);
  const guide = new THREE.Line(new THREE.BufferGeometry().setFromPoints([v(0, 0, 0), v(0, 0, 0)]),
    new THREE.LineDashedMaterial({ color: 0xe37718, dashSize: 1.8, gapSize: 1.1, depthTest: false, transparent: true }));
  guide.visible = false;
  guide.frustumCulled = false;
  guide.renderOrder = 28;
  scene.add(guide);

  let mode = 'orbit', state = circuit(), result, pending = null, pressed = null;
  let adc = 3000, led = false, frame = 0, disposed = false;
  let width = 1, height = 1, perspective = 'home', moved = false;
  const history = [],future=[];
  const used = new Map(), aliases = new Map();
  const ray = new THREE.Raycaster();
  const events = new AbortController();
  const send = (message, extra = {}) => notify({
    message, tool: mode, valid: result.valid, wires: state.wires.length,
    canUndo:!!(pending||history.length),canRedo:!!future.length,
    ledValid: result.output, adcValid: result.input, diagnostics:result, ...extra
  });
  function paint() {
    if (frame || disposed) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (disposed) return;
      for (const r of [marker, selected]) {
        if (!r.visible) continue;
        r.quaternion.copy(camera.quaternion);
        r.scale.setScalar(13 * camera.position.distanceTo(r.position) *
          Math.tan(camera.fov * Math.PI / 360) / height);
      }
      renderer.render(scene, camera);
    });
  }
  controls.addEventListener('change', paint);
  controls.addEventListener('start', () => { moved = true; });
  function view(name = 'home') {
    perspective = name;
    moved = false;
    controls.target.set(0, 3.1, 0);
    const back = (name === 'top' ? v(0, 1, .0003) : v(.09, .85, .56)).normalize();
    const right = v(0, 1, 0).cross(back).normalize();
    const up = back.clone().cross(right);
    const ty = Math.tan(camera.fov * Math.PI / 360);
    let distance = 0;
    for (const x of [-93, 95]) for (const y of [-8, 21]) for (const z of [-29, 29]) {
      const c = v(x, y, z).sub(controls.target);
      const extent = Math.max(Math.abs(c.dot(right)) / camera.aspect, Math.abs(c.dot(up)));
      distance = Math.max(distance, c.dot(back) + extent * (name==='top'?1.04:.994) / ty);
    }
    controls.maxDistance = Math.max(1000, distance * 1.4);
    camera.far = controls.maxDistance + 420;
    camera.updateProjectionMatrix();
    camera.position.copy(controls.target).addScaledVector(back, distance);
    controls.update();
    paint();
  }
  function resize() {
    width = Math.max(1, container.clientWidth);
    height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (moved) paint();
    else view(perspective);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);

  function lights() {
    parts.children.forEach((obj, i) => {
      if (!obj.userData.halo) return;
      const on = !!(led && result.led[i]);
        if(obj.userData.dome&&state.parts[i].type!=='led'){
          const part=state.parts[i],key=part.type+(on?'-on':'-off');
          if(!kit.materials.has(key)){
            const color=Number.parseInt(devices[part.type].extra,16);
            kit.materials.set(key,new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:on?1.55:.02}));
          }
          obj.userData.dome.material=kit.materials.get(key);
        }
      obj.userData.halo.visible = on;
      obj.traverse(m => {
        if (m.material === litLed || m.material === darkLed) m.material = on ? litLed : darkLed;
      });
    });
    if (pi.userData.act?.material) pi.userData.act.material.emissiveIntensity = led && result.output ? 2.1 : .15;
    paint();
  }
  function setADC(raw) {
    if (!Number.isFinite(Number(raw))) return;
    adc = clamp(Math.round(Number(raw)), 0, 4095);
    for (const obj of parts.children) {
      if (obj.userData.knob) obj.userData.knob.rotation.y = (0.5 - adc / 4095) * Math.PI * 1.55;
    }
    paint();
  }
  function hide() {
    tip.style.display = 'none';
    marker.visible = guide.visible = ghost.visible = false;
    canvas.style.cursor = mode === 'orbit' ? 'grab' : 'crosshair';
    paint();
  }
  function cancel() {
    pending = null;
    selected.visible = false;
    hide();
  }
  function persist(){
    try{localStorage.setItem(savedKey,JSON.stringify(state));}catch{}
  }
  function rebuild() {
    cancel();
    used.clear(); aliases.clear();
    wires.traverse(m => { if (m.geometry?.userData.transient) m.geometry.dispose(); });
    parts.traverse(m => { if (m.isInstancedMesh) m.dispose(); });
    parts.clear(); wires.clear();
    result = inspect(state, points);
    persist();
    state.parts.forEach((p, i) => {
      const obj = component(p, kit, darkLed);
      obj.userData.part = i;
      parts.add(obj);
      contacts(p, points).forEach((pt, j) => {
        used.set(pt.id, { part: i });
        aliases.set(pt.net, names[p.type] + ' · ' + specs[p.type].labels[j]);
      });
    });
    state.wires.forEach((w, i) => {
      const obj = jumper(w, points, kit);
      obj.userData.wire = i;
      wires.add(obj);
      used.set(w.a, { wire: i });
      used.set(w.b, { wire: i });
    });
    renderer.shadowMap.needsUpdate = true;
    setADC(adc);
    lights();
  }
  function apply(change, text) {
    history.push(JSON.stringify(state));
    if (history.length > 80) history.shift();
    future.length=0;
    const before=state;
    change();
    if(state===before)delete state.lesson;
    rebuild();
    send(text + ' · ' + (result.valid ? '线路已接通' : result.hint));
  }

  function mouse(e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * width / rect.width;
    const y = (e.clientY - rect.top) * height / rect.height;
    camera.updateMatrixWorld();
    ray.setFromCamera({ x: 2 * x / width - 1, y: 1 - 2 * y / height }, camera);
    return { x, y };
  }
  function nearest(pos, onlyGrid = false) {
    const tmp = new THREE.Vector3();
    let best = null, max = onlyGrid ? 18 * 18 : 10 * 10;
    for (const point of points.values()) {
      if (onlyGrid && point.row == null) continue;
      tmp.copy(point.pos).project(camera);
      if (Math.abs(tmp.z) > 1) continue;
      const dx = (tmp.x + 1) * width / 2 - pos.x;
      const dy = (1 - tmp.y) * height / 2 - pos.y;
      const delta = dx * dx + dy * dy;
      if (delta < max) { best = point; max = delta; }
    }
    return best;
  }
  function objectAt(pos) {
    parts.updateMatrixWorld(true);
    wires.updateMatrixWorld(true);
    const hit = ray.intersectObjects([parts, wires], true).find(h => !h.object.isSprite);
    if (hit) {
      let m = hit.object;
      while (m.parent && m.parent !== parts && m.parent !== wires) m = m.parent;
      return m.userData;
    }
    if (mode !== 'delete') return null;
    // Make a narrow jumper easier to pick on low-density and touch displays.
    let best = null, bestDist = 7;
    const q = new THREE.Vector3();
    for (const obj of wires.children) {
      for (const p of obj.userData.path) {
        q.copy(p).project(camera);
        const dist = Math.hypot((q.x + 1) * width / 2 - pos.x, (1 - q.y) * height / 2 - pos.y);
        if (dist < bestDist) { bestDist = dist; best = obj.userData; }
      }
    }
    return best;
  }
  function placement(pos) {
    const near = nearest(pos, true);
    if (!near) return null;
    const type = mode;
    const row = isModule({type}) ? (near.row < 5 ? 1 : 8) : near.row;
    const part = { type, col: near.col, row };
    const pins = contacts(part, points);
    const rect = footprint(part);
    const blocked = pins.some(pt => !pt || used.has(pt.id)) ||
      state.parts.some(p => overlaps(footprint(p), rect)) ||
      state.wires.some(w => [w.a, w.b].some(id => coveredBy(part, points.get(id))));
    return { part, rect, pins, blocked };
  }
  function label(pt) {
    if (!pt) return '';
    const alias = aliases.get(pt.net);
    return alias ? pt.id + ' · ' + alias : pt.label;
  }
  function badge(pos, text) {
    if (!text) { tip.style.display = 'none'; return; }
    tip.textContent = text;
    tip.style.display = 'block';
    tip.style.left = clamp(pos.x + 14, 5, width - tip.offsetWidth - 6) + 'px';
    tip.style.top = (pos.y > tip.offsetHeight + 21 ? pos.y - tip.offsetHeight - 15 : pos.y + 18) + 'px';
  }
  function hover(e) {
    const pos = mouse(e);
    hide();
    if (specs[mode]) {
      const preview = placement(pos);
      if (!preview) return;
      const { rect, blocked, pins } = preview;
      ghost.position.set(rect.x, boardTop + 1.2, rect.z);
      ghost.scale.set(rect.w, 2.4, rect.d);
      ghost.material.color.setHex(blocked ? 0xd63227 : 0x079675);
      ghost.visible = true;
      badge(pos, blocked ? '空间不足，请换一列' : names[mode] + ' · ' + pins.map(p => p.id).join(' / '));
      return;
    }
    if (mode === 'delete' || mode === 'orbit') {
      const hit = objectAt(pos);
      if (hit?.part != null) {
        const type = state.parts[hit.part].type;
        canvas.style.cursor = mode === 'delete' ? 'pointer' : type === 'pot' ? 'ns-resize' : 'grab';
        const pins = contacts(state.parts[hit.part], points);
        const msg = type === 'pot' ? '电位器 · ' + adc + ' · 上下拖动调节' :
          names[type] + ' · ' + pins.map((pt, i) => pt.id + ' ' + specs[type].labels[i]).join(' / ');
        badge(pos, mode === 'delete' ? '拆除 ' + names[type] : msg);
        return;
      }
      if (hit?.wire != null) {
        const w = state.wires[hit.wire];
        const desc = label(points.get(w.a)) + ' ↔ ' + label(points.get(w.b));
        if (mode === 'delete') canvas.style.cursor = 'pointer';
        badge(pos, (mode === 'delete' ? '拆除 ' : '') + desc);
        return;
      }
      if (mode === 'delete') return;
    }
    const pt = nearest(pos);
    if (pt) {
      const occupied = used.has(pt.id) || state.parts.some(part => coveredBy(part, pt));
      marker.visible = true;
      marker.position.copy(pt.pos);
      marker.material.color.setHex(occupied && mode === 'wire' ? 0xe06533 : 0x078674);
      badge(pos, label(pt) + (mode === 'wire' && occupied ? ' · 已占用' : ''));
    }
    if (pending && mode === 'wire') {
      const end = pt?.pos || ray.ray.intersectPlane(new THREE.Plane(v(0, 1, 0), -boardTop), new THREE.Vector3());
      if (end) {
        const coords = guide.geometry.attributes.position;
        coords.setXYZ(0, pending.pos.x, pending.pos.y, pending.pos.z);
        coords.setXYZ(1, end.x, end.y, end.z);
        coords.needsUpdate = true;
        guide.computeLineDistances();
        guide.visible = true;
      }
    }
  }
  function colorFor(a, b) {
    const both = [a, b];
    if (both.some(pt => pt.net === 'GND' || pt.net.endsWith('-'))) return 'black';
    if (both.some(pt => ['3V3', '5V'].includes(pt.net) || pt.net.endsWith('+'))) return 'red';
    if (both.some(pt => pt.id === 'P3')) return 'green';
    if (both.some(pt => pt.id === 'P5')) return 'blue';
    if (both.some(pt => pt.id === 'P11')) return 'yellow';
    if (both.some(pt => aliases.get(pt.net)?.includes('AIN'))) return 'orange';
    return 'violet';
  }
  function click(e) {
    const pos = mouse(e);
    if (mode === 'wire') {
      const pt = nearest(pos);
      if (!pt || pending === pt) {
        cancel();
        send('点击起点，再点击终点。滚轮放大可精确选孔');
        return;
      }
      if (used.has(pt.id) || state.parts.some(part => coveredBy(part, pt))) {
        send(label(pt) + ' 已占用，请选择同列空孔或先拆除');
        return;
      }
      if (!pending) {
        pending = pt;
        selected.position.copy(pt.pos);
        selected.visible = true;
        send('起点 ' + label(pt) + ' · 请选择终点');
        paint();
        return;
      }
      if (pending.net === pt.net) { send('两个孔已在同一导电条上，请换一个终点'); return; }
      const wire = { a: pending.id, b: pt.id, color: colorFor(pending, pt) };
      apply(() => state.wires.push(wire), '已连接 ' + wire.a + ' ↔ ' + wire.b);
    } else if (mode === 'delete') {
      const hit = objectAt(pos);
      if (hit?.wire != null) apply(() => state.wires.splice(hit.wire, 1), '已拆除跳线');
      else if (hit?.part != null) {
        const name = names[state.parts[hit.part].type];
        apply(() => state.parts.splice(hit.part, 1), '已拆除 ' + name);
      } else send('点击跳线或元件即可拆除');
    } else if (specs[mode]) {
      const preview = placement(pos);
      if (!preview || preview.blocked) { send('请选择面包板上有足够空间的空孔'); return; }
      const text = '已放置 ' + names[mode] + ' · ' + preview.pins.map(p => p.id).join(' / ');
      mode = 'orbit';
      apply(() => state.parts.push(preview.part), text);
    } else {
      const pick=objectAt(pos);
      if(pick?.part!=null){send(names[state.parts[pick.part].type],{selected:pick.part});return;}
      const pt = nearest(pos);
      if (pt) send(label(pt));
    }
  }
  function adjust(value, pos) {
    setADC(value);
    badge(pos, 'ADC ' + adc + ' · ' + (adc * 3.3 / 4095).toFixed(2) + ' V');
    send(result.input ? '电位器 · ADC ' + adc : '电位器已调节，输入线路未接通', { adc });
  }
  function down(e) {
    if (e.button !== 0 || !e.isPrimary) return;
    canvas.focus({ preventScroll: true });
    const pos = mouse(e);
    const knob = mode === 'orbit' && !!objectAt(pos)?.knob;
    pressed = { ...pos, adc, knob, dragged: false, id: e.pointerId };
    hide();
    if (knob) {
      e.preventDefault();
      e.stopImmediatePropagation();
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'ns-resize';
    }
  }
  function move(e) {
    if (pressed && e.pointerId === pressed.id) {
      const pos = mouse(e);
      if (Math.hypot(pos.x - pressed.x, pos.y - pressed.y) >= 4) pressed.dragged = true;
      if (pressed.knob && pressed.dragged) {
        adjust(pressed.adc + (pressed.y - pos.y) * 22, pos);
        e.stopImmediatePropagation();
      }
      return;
    }
    if (!e.buttons) hover(e);
  }
  function up(e) {
    if (!pressed || pressed.id !== e.pointerId) return;
    const { knob, dragged } = pressed;
    pressed = null;
    if (knob) {
      e.stopImmediatePropagation();
      if (!dragged) adjust(adc === 4095 ? 0 : Math.min(4095, adc + 512), mouse(e));
    } else if (!dragged) click(e);
  }
  function tool(name) {
    if (!Object.hasOwn(names, name)) return;
    canvas.focus({ preventScroll: true });
    cancel();
    mode = name;
    hide();
    if (name === 'orbit') send(result.hint);
    else if (name === 'wire') send('依次点击两个空孔或引脚接线，Esc 取消');
    else if (name === 'delete') send('点击跳线或元件拆除，可撤销');
    else send('在面包板上点击放置 ' + names[name] + '，绿色区域可用');
  }
  function undo() {
    if (pending) { cancel(); send('已取消接线'); return; }
    if (!history.length) { send('当前没有可撤销的操作'); return; }
    future.push(JSON.stringify(state));
    state = JSON.parse(history.pop());
    rebuild();
    send('已撤销 · ' + result.hint);
  }
  function redo(){
    if(!future.length)return;
    history.push(JSON.stringify(state));
    state=JSON.parse(future.pop());
    rebuild();
    send('已重做 · '+result.hint);
  }
  function clear() {
    mode = 'orbit';
    apply(() => { state = { parts: [], wires: [] }; }, '已清空面包板');
  }
  function reset() {
    mode = 'orbit';
    apply(() => { state = circuit(); }, '已恢复示例电路');
    view('home');
  }
  function validated(src){
    if(!Array.isArray(src?.parts)||!Array.isArray(src?.wires)||src.parts.length>90||src.wires.length>220)throw Error('无效电路文件');
    const occupied=new Set(),placed=[];
    function use(id){
      if(!points.has(id)||occupied.has(id))throw Error('插孔不存在或已占用');
      occupied.add(id);
    }
    const parts=src.parts.map(({type,row,col,value,screen,bits})=>{
      const p={type,row,col};
      if(typeof type!=='string'||!Object.hasOwn(specs,type)||![col,row].every(Number.isInteger)||
        row<0||row>9||col<1||col>30||(isModule(p)&&![1,8].includes(row)))throw Error('器件或坐标有误');
      for(const point of contacts(p,points))use(point?.id);
      const rect=footprint(p);
      if(placed.some(prev=>overlaps(prev,rect)))throw Error('器件位置重叠');
      const s=signal(type);
      if(s&&Number.isFinite(value))p.value=clamp(value,s.min,s.max);
      if(devices[type].port==='display'&&typeof screen==='string')p.screen=screen.slice(0,16);
      if(devices[type].port==='logic'&&Number.isInteger(bits))p.bits=bits&3;
      placed.push(rect);return p;
    });
    const wires=src.wires.map(({a,b,color})=>{
      use(a);use(b);
      if(typeof color!=='string'||!Object.hasOwn(ink,color)||parts.some(p=>coveredBy(p,points.get(a))||coveredBy(p,points.get(b))))throw Error('跳线位置无效');
      return {a,b,color};
    });
    const next={parts,wires};
    const key=src.lesson;
    if(typeof key==='string'&&(['alarm','divider','light'].includes(key)||Object.hasOwn(devices,key))){
      try{
        const template=key==='alarm'?circuit():experiment(key);
        const same=(a,b,keys)=>a.length===b.length&&a.every((p,i)=>keys.every(k=>p[k]===b[i][k]));
        if(same(parts,template.parts,['type','row','col'])&&same(wires,template.wires,['a','b']))next.lesson=key;
      }catch{}
    }
    return next;
  }
  function replace(src){
    const next=validated(src);
    mode='orbit';apply(()=>{state=next;},'已载入电路');view('home');
  }
  function wire(a,b){
    const w={a,b,color:'green'};
    if(points.has(a)&&points.has(b))w.color=colorFor(points.get(a),points.get(b));
    const next=validated({parts:state.parts,wires:[...state.wires,w]});
    apply(()=>{state=next;},'已连接 '+a+' ↔ '+b);
  }
  function moveServo(index,ratio){
    const shaft=parts.children[index]?.userData.module?.getObjectByName('act');
    if(shaft){shaft.rotation.y=(ratio-.5)*Math.PI;paint();}
  }
  function dispose() {
    disposed = true;
    observer.disconnect();
    events.abort();
    cancelAnimationFrame(frame);
    controls.dispose();
    const mats = new Set(kit.materials.values()), geos = new Set(kit.geometries.values());
    scene.traverse(obj => {
      if(obj.userData.sharedBench)return;
      if (obj.geometry) geos.add(obj.geometry);
      if (obj.isInstancedMesh) obj.dispose();
      if (Array.isArray(obj.material)) obj.material.forEach(m => mats.add(m));
      else if (obj.material) mats.add(obj.material);
    });
    for (const m of mats) { m.map?.dispose(); m.dispose(); }
    for (const g of geos) g.dispose();
    key.shadow.dispose();
    renderer.dispose();
    canvas.remove();
    tip.remove();
  }
  const listen = (type, action) => canvas.addEventListener(type, action, { capture: true, signal: events.signal });
  listen('pointerdown', down);
  listen('pointermove', move);
  listen('pointerup', up);
  listen('pointerleave', hide);
  listen('pointercancel', () => { pressed = null; hide(); });
  listen('contextmenu', e => { e.preventDefault(); if (pending) { cancel(); send('已取消接线'); } });
  window.addEventListener('keydown', e => {
    if(!container.clientWidth||document.querySelector('dialog[open]')||e.target.closest?.('input,select,textarea,[contenteditable]'))return;
    if (e.key === 'Escape') { if (pending) { cancel(); send('已取消接线'); } else tool('orbit'); }
    if(!(e.ctrlKey||e.metaKey)||e.altKey)return;
    const code=e.key.toLowerCase();
    if(code==='z'||code==='y'){e.preventDefault();if(code==='y'||e.shiftKey)redo();else undo();}
    if(code==='s'){e.preventDefault();document.querySelector('#circuitNav [data-rx=save]')?.click();}
  },{signal:events.signal});
  try{const src=localStorage.getItem(savedKey);if(src)state=validated(JSON.parse(src));}catch{}
  rebuild();
  resize();
  queueMicrotask(() => { if (!disposed) send(result.hint); });
  return { reset, view, tool, undo, redo, clear, setADC, dispose,wire,moveServo,
    saveInput(index,key,value){
      const p=state.parts[index];
      if(!p||!['value','bits','screen'].includes(key)||p[key]===value)return;
      p[key]=value;persist();
      if(p.type==='pot'&&key==='value'){
        setADC(value*4095/3300);
        send(result.hint,{adc,fromPane:true});
      }
    },
    place(type){
      if(!Object.hasOwn(specs,type))throw Error('器件编号无效');
      const rows=isModule({type})?[1,8]:[3,6,1,8,0,9,2,7,4,5];
      for(const row of rows)for(let col=1;col<=30;col++){
        const p={type,row,col},pins=contacts(p,points),rect=footprint(p);
        if(pins.some(pt=>!pt||used.has(pt.id))||rect.x-rect.w/2<X(1)-1.6||rect.x+rect.w/2>X(30)+1.6)continue;
        if(state.parts.some(q=>overlaps(footprint(q),rect)))continue;
        if(state.wires.some(w=>coveredBy(p,points.get(w.a))||coveredBy(p,points.get(w.b))))continue;
        mode='orbit';apply(()=>state.parts.push(p),'已添加 '+names[type]);return;
      }
      throw Error('没有足够的空位，请拆除部分器件或清空面包板');
    },
    example(k){if(k==='alarm')reset();else replace({...experiment(k),lesson:k});},
    snapshot:()=>structuredClone({format:'pilab-circuit-v1',...state}),
    load(src){if(src?.format!=='pilab-circuit-v1')throw Error('无效电路文件');replace(src);},
    removePart(index){if(!state.parts[index])return;apply(()=>state.parts.splice(index,1),'已拆除器件');},
    removeWire(index){if(!state.wires[index])return;apply(()=>state.wires.splice(index,1),'已拆除跳线');},
    focus(index){
      const obj=parts.children[index];if(!obj)return;
      const bounds=new THREE.Box3().setFromObject(obj);
      moved=true;bounds.getCenter(controls.target);
      camera.position.copy(controls.target).add(v(0,1,.42).normalize().multiplyScalar(Math.max(48,bounds.getSize(v()).length()*2.65)));
      controls.update();paint();
    },
    zoom(multiplier) {
      moved = true;
      camera.position.sub(controls.target).multiplyScalar(multiplier).add(controls.target);
      controls.update();
      paint();
    },
    setLED(on) { if (led !== !!on) { led = !!on; lights(); } }
  };
}

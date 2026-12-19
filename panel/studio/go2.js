import {axes,prefixes,label} from './go2-source.js';
import {recording} from './poses.js';
import {blankTerrain} from './terrain.js';

// Only enable the gait on a complete kinematic chain. A renamed model,
// partial import, changed axes or disconnected feet can still be posed.
export function go2Legs(parts){
  if(!parts.some(p=>p.asset?.userData.go2))return [];
  const links=new Map(parts.filter(p=>p.asset?.userData.go2).map(p=>[p.link,p]));
  const base=links.get('base'),legs=[];
  if(!base)return [];
  for(const leg of prefixes){
    const chain=axes.map(axis=>links.get(leg+'_'+axis)),foot=links.get(leg+'_foot');
    if(chain.some((p,i)=>!p||p.parent!==(i?chain[i-1]:base).id||p.joint?.type!=='revolute'||
      p.joint.name!==leg+'_'+axes[i]+'_joint'||p.joint.axis!==('ZXX'[i])||p.joint.mimic)||
      foot?.parent!==chain[2].id)return [];
    const [hip,thigh,calf]=chain;
    const distance=(a,b)=>Math.hypot(...a.p.map((v,i)=>v-b.p[i]));
    const length=distance(thigh,calf),offset=distance(hip,thigh);
    if(length<1||offset<1||Math.abs(distance(calf,foot)-length)>.5)return [];
    legs.push({chain,p:hip,side:leg[1]==='L'?1:-1,end:leg[0],
      geometry:{height:hip.p[1]-foot.p[1],offset,reach:length*2,spread:0}});
  }
  if(legs.some(({geometry:g})=>g.height<=0||g.height>g.reach+.5))return [];
  return legs;
}

export function prepareGo2(doc){
  const legs=go2Legs(doc.parts);
  if(legs.length!==4)return doc;
  doc.name=label;
  doc.terrain=blankTerrain(4);
  const joints=legs.flatMap(l=>l.chain);
  const axes=joints.map(p=>({name:p.joint.name,key:p.id+'_mount',unit:'rad'}));
  const home=joints.map(p=>p.joint.home*Math.PI/180);
  const lift=(start,sign)=>{
    const q=home.slice();q.splice(start,3,sign*.14,.93,-2.12);return q;
  };
  const poses=[home,lift(0,1),home,lift(3,-1),home];
  // Demo only. Respect limits when importing a modified URDF.
  if(poses.every(q=>q.every((v,i)=>v>=joints[i].joint.min*Math.PI/180&&v<=joints[i].joint.max*Math.PI/180)))
    doc.poses=recording(axes,poses.map(q=>({q,time:.8})));
  return doc;
}

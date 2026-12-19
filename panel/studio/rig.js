import * as T from 'three';
import { component, wheelKinds } from './parts.js';
import { estimate } from './projects.js';
import { arm as createArm } from '../articulated.js';
import { v,group,PI,tau } from './metal.js';
import {devices} from '../library/definitions.js';

const {sin,cos,abs,hypot,atan2,acos,sqrt}=Math;
const {clamp,degToRad}=T.MathUtils;
const axisOf=axis=>v(...({x:[1,0,0],y:[0,1,0],z:[0,0,1]})[axis]);
const wrap=x=>x-Math.floor(x);
export function compileRobot(doc){
  const groupRoot=new T.Group(),spec=estimate(doc),items=new Map();
  const jointList=[],edges=[],motors=[],legs=[],actuators=[],cameras=[],lasers=[],sonars=[],art=[],spins=[],labels=new Set();
  let owner;
  const legAxes=new Map(spec.go2.flatMap(leg=>leg.chain.map(p=>[p,null])));
  const followers=[];
  function unique(key){
    let name=key,i=1;while(labels.has(name))name=key+'_'+(++i);labels.add(name);return name;
  }
  function joint(node,name,axis,min,max,home,title,{unit='rad',visible=true,passive=false,mirror=null}={}){
    if(!node)throw Error('缺少关节 '+name);
    const linear=unit==='m',vector=axisOf(axis);
    const obj={node,name:unique(name),key:owner+'_'+name,axis:vector,unit,home,min,max,title,passive,mirror,
      type:linear?'prismatic':min===-Infinity?'continuous':'revolute',value:home};
    const pos=node.position.clone(),orientation=node.quaternion.clone();
    const turn=new T.Quaternion();
    obj.set=x=>{
      x=Number.isFinite(x)?clamp(x,min,max):home;obj.value=x;
      if(linear)node.position.copy(pos).addScaledVector(vector,(x-home)*1000);
      else node.quaternion.copy(orientation).multiply(turn.setFromAxisAngle(vector,x-home));
    };
    if(visible)jointList.push(obj);
    edges.push(obj);return obj;
  }
  function repeat(node,key,axis,source,ratio=1,offset=0,linear=false){
    const j=joint(node,key,axis,-Infinity,Infinity,source.home*ratio+offset,key,{
      visible:false,mirror:{source,ratio,offset},unit:linear?'m':'rad'});
    spins.push(()=>j.set(source.value*ratio+offset));
  }
  function auto(node,key,axis,min,max,home,title,unit='rad',phase=0){
    const j=joint(node,key,axis,min,max,home,title,{unit});
    actuators.push(t=>j.set((min+max)/2+(max-min)*.43*sin(t*.9+phase)));
    return j;
  }
  for(const [index,p] of doc.parts.entries()){
    owner=p.id;
    const carrier=group(groupRoot,'part_'+(index+1),...p.p);
    carrier.rotation.set(...p.r.map(degToRad),'XYZ');
    const origin=group(carrier,'mount'),offset=group(origin,'payload_frame');
    const k=p.kind,j=p.joint,model=component(p);
    const item={carrier,model,offset,port:offset,part:p};items.set(p.id,item);
    const find=name=>model.getObjectByName(name);
    if(j&&['revolute','prismatic'].includes(j.type)){
      origin.position.fromArray(j.pivot).multiply(v(...p.s));
      offset.position.copy(origin.position).negate();
      const factor=j.type==='revolute'?PI/180:.001;
      const custom=legAxes.has(p)?joint(origin,j.name,j.axis.toLowerCase(),j.min*factor,j.max*factor,j.home*factor,p.name):
        auto(origin,j.name||'mount_'+(index+1),j.axis.toLowerCase(),j.min*factor,j.max*factor,(j.home??0)*factor,
          p.name+' · '+j.axis,j.type==='revolute'?'rad':'m');
      if(legAxes.has(p))legAxes.set(p,custom);
      custom.key=p.id+'_mount';
      if(j.mimic)followers.push({joint:custom,...j.mimic});
    }
    model.scale.fromArray(p.s);model.position.set(0,0,0);offset.add(model);
    if(k!=='file'&&find('eye')&&find('aim'))cameras.push({eye:find('eye'),aim:find('aim'),name:p.name});
    if(j?.type==='camera'){
      const bounds=new T.Box3().setFromObject(model),z=bounds.isEmpty()?-2:bounds.max.z;
      cameras.push({eye:group(offset,'eye',0,0,z+2),aim:group(offset,'aim',0,0,z+102),name:p.name});
    }
    const device=devices[k];
    if(p.asset?.userData.go2&&p.link==='radar'&&j?.type==='lidar'){
      // The Go2 mount is pitched. Simulate a horizontal scan at its origin.
      const laser=group(offset,'laser');
      laser.rotation.x=-2.8782;
      lasers.push(laser);
    }else if(k==='lidar'||device?.extra==='lidar'||j?.type==='lidar')lasers.push(find('laser')||offset);
    if(k==='sonar'||k==='legacySonar'||(device&&find('sonar')))sonars.push(find('sonar')||offset);
    if((k==='lidar'||device?.extra==='lidar')&&find('spinner'))spins.push(dt=>{find('spinner').rotation.y+=dt*3.6;});
    if(device&&find('act')){
      const a=find('act'),limit=degToRad(Number(device.extra.split(':').pop())||180);
      const axis=['dc','gearmotor'].includes(device.form)?'z':device.form==='ttmotor'?'x':'y';
      const servo=device.cat===5&&device.form!=='fan';
      if(servo)auto(a,k+'_servo',axis,-limit,limit,0,p.name);
      else {
        const rot=joint(a,k+'_rotor',axis,-Infinity,Infinity,0,p.name,{passive:true});
        spins.push(dt=>rot.set(rot.value+dt*(device.form==='fan'?16:3)));
      }
      item.port=a;
    }
    if(device&&find('slider')){
      const slide=find('slider'),grip=!!find('mate');
      const stroke=Number(device.extra.split(':')[1])*.001;
      const position=auto(slide,k+'_position',grip?'x':'z',0,stroke,0,p.name,'m');
      if(grip)repeat(find('mate'),k+'_opposed','x',position,-1,0,true);
      else item.port=slide;
    }
    if(wheelKinds.includes(k)||j?.type==='wheel'){
      const side=p.p[0]>0?1:-1,end=p.p[2]>0?1:-1;
      const label=(spec.powered.length>2?(end===1?'front_':'rear_'):'')+(side>0?'left':'right');
      const steering=k==='steer'?joint(find('knuckle'),label+'_steer','y',-.78,.78,0,p.name+' 转向',{passive:true}):null;
      const axle=k==='file'?model:find('axle')||find('Tread')||model;
      const motor=joint(axle,j?.type==='wheel'&&j.name||label+'_wheel_joint','x',-Infinity,Infinity,0,p.name,{passive:true});
      const sign=v(1,0,0).applyQuaternion(carrier.quaternion).x>=0?1:-1;
      if(k==='file')item.port=model;
      if(k==='track')repeat(find('tail'),label+'_idler','x',motor);
      motors.push({motor,steering,p,sign,radius:spec.radius(p),side,end});
    }
    if(k==='leg'){
      const side=p.p[0]>=0?1:-1,end=Math.abs(p.p[2])<30?'M':p.p[2]>0?'F':'R',prefix=end+(side>0?'L':'R');
      const axes=['hip','thigh','calf'].map((key,i)=>{
        const axis=i?'x':'z',n=find(key);
        return joint(n,prefix+'_'+key+'_joint',axis,[-.72,-.9,-2.65][i],[.72,1.85,-.17][i],
          n.rotation[axis],p.name+' · '+['外展','髋','膝'][i]);
      });
      legs.push({axes,side,end,p});item.port=find('calf');
    }
    if(k==='arm'){
      const solver=createArm(),payload=solver.group.getObjectByName('payload');
      model.add(payload);payload.visible=false;
      const axes=solver.joints.map(({name,min,max,home},i)=>{
        const n=i===6?find('rocker'):find(name);
        return joint(n,name,['y','x','x','y','x','y','z'][i],min,max,home,
          ['底座','肩关节','肘关节','前臂','腕关节','工具旋转','夹爪'][i]);
      });
      const rockers=[],jaws=[];
      model.traverse(n=>{if(n.name==='rocker')rockers.push(n);if(n.name==='jaw')jaws.push(n);});
      repeat(rockers[1],'right_rocker','z',axes[6],-1);
      repeat(jaws[0],'left_finger','z',axes[6],-1);
      repeat(jaws[1],'right_finger','z',axes[6]);
      item.port=group(find('tool_roll'),'wrist_mount',0,84,0);
      const tool=find('tool_roll');
      cameras.push({eye:group(tool,'wrist_cam',0,82,48),aim:group(tool,'wrist_aim',0,150,0),name:'腕部相机'});
      art.push({payload,solver,axes,model,part:p,jaws});
    }
    if(k==='gimbal'||k==='pan'){
      auto(find('pan'),'pan','y',-PI,PI,0,p.name+' · 水平');
      auto(find('tilt'),'tilt','x',-1,.85,0,p.name+' · 俯仰','rad',1.6);
      item.port=find('tilt');
    }
    if(k==='lift'){auto(find('lift'),'fork_lift','y',0,.218,0,'货叉高度','m');item.port=find('lift');}
    if(k==='servo'){auto(find('servo'),'servo','y',-1.56,1.56,0,p.name);item.port=find('servo');}
    if(k==='clamp'){
      const slide=auto(find('jaw_l'),'finger_gap','x',0,.019,0,'夹爪内收','m');
      repeat(find('jaw_r'),'right_jaw','x',slide,-1,0,true);
    }
    if(k==='gantry'){
      for(const [i,a] of ['x','z','y'].entries())auto(find('gantry_'+a),'gantry_'+a,a,
        [-.166,-.131,-.094][i],[.166,.131,.05][i],0,a.toUpperCase()+' 滑台','m',i*PI/2);
      item.port=find('gantry_y');
    }
    if(k==='scara'){
      auto(find('swing'),'swing','y',-1.86,1.86,-.6,'回转轴');
      auto(find('reach'),'reach','y',-2.47,2.47,1.13,'肘关节','rad',1);
      auto(find('slide'),'slide','y',-.135,.018,0,'升降轴','m',2);
      item.port=find('slide');
    }
    if(k==='belt'){
      const roller=auto(find('belt0'),'rollers','x',-PI*12,PI*12,0,'滚筒角度');
      for(let i=1;i<=14;i++)repeat(find('belt'+i),'roller_'+i,'x',roller);
    }
    if(k==='prop'){
      const rot=joint(find('prop'),'rotor','y',-Infinity,Infinity,0,p.name,{passive:true});
      spins.push((dt,flying)=>{if(flying)rot.set(rot.value+Math.sign(p.p[0]*p.p[2])*dt*39);});
    }
  }
  for(const leg of spec.go2)legs.push({...leg,axes:leg.chain.map(p=>legAxes.get(p))});
  for(const {joint,name,ratio,offset} of followers){
    const source=jointList.find(s=>s.name===name);
    if(!source||source===joint||followers.some(f=>f.joint===source))continue;
    joint.mirror={source,ratio,offset};
    jointList.splice(jointList.indexOf(joint),1);
    spins.push(()=>joint.set(source.value*ratio+offset));
  }
  groupRoot.updateMatrixWorld(true);
  // Reparent in the neutral pose to preserve exact world positions; bindings follow actuators.
  for(const p of doc.parts)if(p.parent){
    const dest=items.get(p.parent);
    dest.port.attach(items.get(p.id).carrier);
  }
  const box=new T.Box3().setFromObject(groupRoot,true);
  if(box.isEmpty())throw Error('请先放置零件。');
  const size=box.getSize(v()).multiplyScalar(.001);
  const radius=Math.max(.05,hypot(Math.max(abs(box.min.x),abs(box.max.x)),Math.max(abs(box.min.z),abs(box.max.z)))/1000);
  const wheelbase=Math.max(.075,(Math.max(...motors.map(m=>m.p.p[2]))-Math.min(...motors.map(m=>m.p.p[2])))/1000);
  const wmax=spec.type==='fixed'?0:spec.legged?.82:spec.type==='track'?1.7:spec.type==='air'?1.45:2.1;
  const reset=()=>{
    for(const j of jointList)j.set(j.home);
    for(const a of art){a.payload.visible=true;a.solver.pick(0);}
    spins.forEach(fn=>fn(0,false));
    groupRoot.updateMatrixWorld(true);
  };
  const set=(values)=>{
    jointList.forEach((j,i)=>{if(Number.isFinite(values[i]))j.set(values[i]);});spins.forEach(fn=>fn(0,false));
  };
  function gait(leg,t,v,yaw){
    const {side,end,p,axes}=leg;
    const duty=.61,period=.66;
    const phase=wrap(t/period+(side===(end==='M'||end==='R'&&legs.length===4?-1:1)?0:.5));
    const swing=clamp((phase-duty)/(1-duty),0,1);
    const d=period*(phase-duty/2-swing*swing*(3-2*swing)),a=yaw*d;
    const {height,offset,spread,reach}=leg.geometry??{height:p.p[1]/p.s[1]-20,offset:52,spread:.08,reach:428};
    const stance=offset*cos(spread)+(height+offset*sin(spread))*Math.tan(spread);
    const x=p.p[0]+side*stance*p.s[0],z=p.p[2];
    const dx=(x*cos(a)-z*sin(a)+(yaw?2000*v/yaw*sin(a/2)**2:0)-p.p[0])/p.s[0];
    const dz=(x*sin(a)+z*(cos(a)-1)-(yaw?1000*v/yaw*sin(a):1000*v*d))/p.s[2];
    const dy=height-53*Math.max(abs(v)/.26,abs(yaw)/.82)*sin(PI*swing)**2;
    const down=sqrt(Math.max(0,dx*dx+dy*dy-offset*offset));
    const bend=acos(clamp(hypot(down,dz)/reach,0,1));
    axes[0].set(atan2(dx,dy)-atan2(side*offset,down));
    axes[1].set(atan2(-dz,down)+bend);axes[2].set(-2*bend);
  }
  function tick({dt,t,v,lateral,w,demo,manual,flying,steer}){
    for(const {motor,steering,p,sign,side,end,radius} of motors){
      let speed=v-w*p.p[0]/1000;
      if(spec.type==='omni')speed-=side*(abs(p.p[2])/1000*w+end*lateral);
      if(steering){
        const direction=atan2(Math.tan(steer)*wheelbase,wheelbase-p.p[0]/1000*Math.tan(steer));
        steering.set(direction);speed/=cos(steering.value);
      }
      motor.set(motor.value+sign*speed*1000*dt/Math.max(.1,radius));
    }
    if(!manual&&spec.legged)for(const leg of legs)gait(leg,t,v,w);
    if(demo){
      for(const a of art){a.payload.visible=true;a.solver.pick(t).forEach((q,i)=>a.axes[i].set(q));}
      for(const move of actuators)move(t);
    }
    spins.forEach(fn=>fn(dt,flying));
  }
  reset();
  return {group:groupRoot,items,joints:jointList,edges,art,actuators,spec,box,size,radius,wheelbase,wmax,
    cameras,lasers,sonars,reset,set,tick,values:()=>jointList.map(j=>j.value)};
}

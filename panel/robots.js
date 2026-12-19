import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {compileRobot} from './studio/rig.js';
import {siteForKit,kitInfo} from './studio/kits.js';
import {studioMap} from './studio/previews.js';
import {environment,places,range,overlaps} from './studio/world.js';
import {createFieldEditor} from './studio/field-editor.js';
import {fieldPanel} from './studio/field-ui.js';
import {detector,radar} from './studio/vision.js';
import {icon,button,escape} from './studio/ui.js';
import {serialDrive} from './studio/uart.js';
import {createProgram} from './studio/sequence.js';
import {createTeaching} from './studio/teaching.js';
import {aimCamera,rosCamera} from './studio/camera-stream.js';
import {recorder} from './studio/recorder.js';

const {sin,cos,PI,hypot,abs}=Math,{clamp,radToDeg,degToRad}=T.MathUtils;
const V=(...a)=>new T.Vector3(...a),TAU=2*PI;
const directionNames=['自由视角','跟随','俯视','机载相机'];
const actions=[['r','上升'],['f','下降'],['q','左移'],['w','前进'],['e','右移'],['a','左转'],['s','后退'],['d','右转']];
const dom=s=>document.createElement(s);
const buttons=(labels,k)=>labels.map((s,i)=>`<button data-${k}="${i}">${s}</button>`).join('');
export function createSimulation(root,connectROS,exit,endpoints){
  root.innerHTML=`<div class="sim-bar">
      <button data-el="return" title="返回装配">${icon('back')}<span>返回装配</span></button><i class="ws-divider"></i>
      <b data-el="title"></b><div class="ws-grow"></div>
      <button data-el="record" aria-label="开始或停止记录轨迹"><i class="sim-rec-dot"></i><span>记录轨迹</span></button>
      <button data-el="toggleShell" title="并排使用树莓派终端与仿真画面" aria-expanded="false">${icon('terminal')}<span>Linux 终端</span></button>
      <label>${icon('grid')}<select data-el="sites" aria-label="实验场景">${places.map((name,i)=>`<option value="${i}">${name}</option>`).join('')}</select></label>
      <button data-el="layout">${icon('edit')}<span>布置场地</span></button>
      <i class="ws-divider"></i>
      <button data-el="reset">${icon('reset')}<span>回到原点</span></button>
      <button data-el="stop" class="sim-brake">${icon('stop')}制动</button>
    </div>
    <div class="sim-stage" data-el="stage">
      <div class="ws-float sim-views">${buttons(directionNames,'view')}</div>
      <div class="sim-hud"><i></i><b data-el="badge"></b></div>
      <div class="sim-trace" data-el="trace" hidden><span data-el="traceStatus"></span>
        <button data-el="review" title="回看轨迹与传感器曲线">回看</button>
        <button data-el="saveTrace" title="下载本轮 CSV">${icon('export')}CSV</button>
        <button data-el="closeTrace" title="收起记录并隐藏轨迹">${icon('close')}</button>
      </div>
      <div class="sim-optics"><select data-el="lenses" aria-label="相机安装位置"></select>
        <button data-el="cv" title="使用实际相机画面检测红色目标">${icon('view')}识别标靶</button></div>
      <div class="sim-marker" data-el="rect" hidden></div><i class="sim-centroid" data-el="dot" hidden></i>
      <div class="sim-cv-data" data-el="detection" hidden></div>
      <div class="sim-radar" data-el="scanner"><canvas data-el="radar" width="270" height="270" aria-label="36 个方向的二维激光测距"></canvas><div>最近回波 <b data-el="near"></b></div></div>
      <div class="sim-sonar" data-el="sonar"></div>
      <div class="sim-tip" data-el="tip"></div>
      <button class="sim-fit ws-float" data-el="fit" title="全屏查看">${icon('full')}</button>
    </div>
    ${fieldPanel}
    <section class="sim-console" data-el="dock" data-term="console" hidden>
      <div class="sim-commands">
        <b>${icon('terminal')} pi@pilab</b><span data-term="ptyState" role="status">连接中</span>
        <button data-cmd="pilab-ros python3 /projects/ros/observe.py" title="插入传感器观测命令，按回车执行">读取传感器</button>
        <button data-cmd="pilab-ros python3 /projects/ros/curve.py" title="插入曲线行驶命令，按回车执行">曲线行驶</button>
        <button data-cmd="pilab-ros python3 /projects/ros/approach.py" title="插入激光靠近命令，按回车执行">激光泊车</button>
        <button data-cmd="pilab-ros python3 /projects/ros/vision.py" title="读取 ROS 2 图像并在 Linux 中定位红色标靶">相机像素</button>
        <div class="ws-grow"></div>
        <button data-term="retryShell" title="重新连接终端">${icon('reset')}</button>
        <button data-term="maxTerm" title="全屏终端">${icon('full')}</button>
        <button data-el="hideShell" title="收起终端，保留会话">${icon('close')}</button>
      </div>
      <div data-term="tty"></div>
    </section>
    <div class="sim-side">
      <section class="sim-stat">
        <div class="sim-row"><strong data-el="motion"></strong><span data-el="mode"></span></div>
        <div class="sim-read">${['X / m','Y / m','航向 / °','前进 m/s','横移 m/s','旋转 rad/s'].map((s,i)=>`<div>${s}<b data-el="r${i}">0.00</b></div>`).join('')}</div>
        <div data-el="alt" hidden></div>
      </section>
      <div class="sim-tabs">${buttons(['驾驶','关节','实验','单片机','编程'],'pane')}</div>
      <div class="sim-scroll">
        <section data-el="drive" class="sim-pane">
          <div class="sim-row"><strong>运动速度</strong><span data-el="speed"></span></div>
          <input type="range" min="10" max="100" step="5" value="70" data-el="throttle" aria-label="行驶速度">
          <div class="sim-keys">${actions.map(([key,text])=>`<button data-key="${key}"><kbd>${key.toUpperCase()}</kbd>${text}</button>`).join('')}</div>
          <p data-el="guide"></p>
        </section>
        <section data-el="control" class="sim-pane">
          <div class="sim-row"><strong>关节控制</strong><span data-el="count"></span></div>
          <div class="sim-teaching" data-el="teaching"></div>
          <div data-el="sliders"></div>
        </section>
        <section data-el="experiments" class="sim-pane" hidden></section>
        <section data-el="esp" class="sim-pane sim-uart" hidden></section>
        <section data-el="program" class="sim-pane sim-program" hidden></section>
        <div class="sim-actions"><button data-el="demo" class="ws-primary"></button></div>
        <section class="sim-sensors"><strong>传感器</strong><div data-el="sensors"></div></section>
      </div>
      <section class="sim-ros">
        <div class="sim-row"><strong>ROS 2 Jazzy</strong><button data-el="connect" class="ws-outline">连接 ROS 2</button></div>
        <p data-el="status" role="status">本机仿真 · 连接后可用 Linux 节点控制</p>
        <p data-el="stream" hidden></p>
        <small>0.65 秒未收到速度指令时自动停车</small>
      </section>
    </div>
    <dialog class="ws-modal ws-record-dialog" data-el="reviewDialog"></dialog>`;
  const ui=Object.fromEntries([...root.querySelectorAll('[data-el]')].map(n=>[n.dataset.el,n]));
  const all=sel=>[...root.querySelectorAll(sel)];
  const mark=(key,i)=>all('[data-'+key+']').forEach(b=>b.classList.toggle('on',b.dataset[key]===String(i)));
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const canvas=renderer.domElement;canvas.setAttribute('aria-label','三维机器人实验场景');ui.stage.prepend(canvas);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.007,80);
  scene.environment=studioMap(renderer).texture;scene.environmentIntensity=.37;
  const orbit=new OrbitControls(camera,canvas);
  orbit.enableDamping=true;orbit.minDistance=.08;orbit.maxDistance=16;orbit.maxPolarAngle=PI/2-.035;
  const sun=new T.DirectionalLight(0xfff4e5,1.95);
  scene.add(sun,sun.target,new T.HemisphereLight(0xf2f9ff,0xcfd6df,1.06));
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-7.7,right:7.7,top:7.7,bottom:-7.7,near:.04,far:31});
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.0024;sun.shadow.bias=-.00012;
  sun.position.set(-4.7,9,5);
  const robot=new T.Group();scene.add(robot);
  const trace=recorder(ui,scene);
  let streamCamera=null,wantCamera=false;
  const mask=dom('canvas');mask.width=mask.height=128;
  const ctx=mask.getContext('2d'),grad=ctx.createRadialGradient(64,64,1,64,64,64);
  grad.addColorStop(0,'#101825d0');grad.addColorStop(.57,'#1018257d');grad.addColorStop(1,'#10182500');
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
  const contact=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(mask),transparent:true,depthWrite:false,opacity:.58,polygonOffset:true,polygonOffsetFactor:-2
  }));
  contact.rotation.x=-PI/2;scene.add(contact);
  const worlds=[],keys=new Set(),detect=detector();
  let world,machine,kind,doc,site,view=0,pane=0,radius,vmax,wmax,sliders=[];
  let x=0,z=0,h=0,vz=0,yaw=0,v=0,w=0,lateral=0,t=0,demo=false,collision=false,manual=false,paused=true;
  let connection=null,twist=null,lastSample=-Infinity,lastFrame=-Infinity,previous=0,frameId=0,epoch=0;
  let vision=false,scan=[],demoTurn=0,sonar=null,laserPose=null,visionData=null;
  let fieldMode=false,previousView=0,mission=null,uart=null,clearance=0;
  let program=null,teaching=null,laser=null;
  const active=()=>!root.hidden&&!root.closest('main').hidden&&!document.hidden&&!!machine;
  const cameraSensor=()=>machine.cameras[+ui.lenses.value||0];
  const hasActuators=()=>machine.art.length||machine.actuators.length;
  const usableJoints=()=>machine.joints.filter(j=>!j.passive);
  function resize(){
    const {clientWidth:w,clientHeight:h}=ui.stage;
    if(!w||!h)return;
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
  }
  new ResizeObserver(resize).observe(ui.stage);
  function setVision(on){
    vision=on&&!!cameraSensor();ui.rect.hidden=ui.dot.hidden=true;visionData=null;
    ui.cv.classList.toggle('on',vision);ui.detection.hidden=!vision;
    ui.detection.textContent='正在分析相机画面…';
  }
  function center(){
    const c=machine.box.getCenter(V()).multiplyScalar(.001).applyAxisAngle(V(0,1,0),yaw);
    return c.add(robot.position);
  }
  function cameraView(i){
    if(fieldMode&&i!==2)editField(false);
    if(i===3&&!machine.cameras.length)i=0;
    view=i;mark('view',i);orbit.enabled=i===0;
    camera.up.set(0,1,0);
    camera.fov=i===3?68:i===2?50:38;camera.updateProjectionMatrix();
    if(i!==3)setVision(false);
    ui.lenses.hidden=i!==3||machine.cameras.length<2;
    if(!i){
      const size=machine.size,wide=Math.hypot(size.x,size.z)/Math.min(1.55,camera.aspect);
      const dist=Math.max(.39,wide*3.04,size.y*2.85+.24);
      orbit.target.copy(center());orbit.target.y+=.1*size.y;
      camera.position.copy(orbit.target).add(V(.8,.35,.88).normalize().multiplyScalar(dist));
      orbit.minDistance=Math.min(.14,dist*.16);orbit.update();
    }
    ui.tip.textContent=['拖动旋转 · 滚轮缩放 · 右键平移','跟随底盘 · 朝向前方','场地俯视 · 上方为机器人初始前方',
      (cameraSensor()?.name||'镜头')+' · 机载视角'][i];
  }
  function updateCamera(){
    if(view===0){orbit.update();return;}
    if(view===2){camera.position.set(0,13.5/Math.max(.2,Math.min(1,camera.aspect)),-.00001);camera.lookAt(0,0,0);return;}
    if(view===3){
      aimCamera(camera,cameraSensor());return;
    }
    const d=Math.min(Math.max(1.1,radius*3.2),range(x,z,yaw+PI,world.obstacles,h)*.84);
    camera.position.set(x-sin(yaw)*d,h+Math.max(.63,machine.size.y+.42),z-cos(yaw)*d);
    camera.lookAt(x+.31*sin(yaw),h+machine.size.y*.56,z+.31*cos(yaw));
  }
  function changePane(i){
    pane=i;mark('pane',i);
    [ui.drive,ui.control,ui.experiments,ui.esp,ui.program].forEach((el,n)=>el.hidden=n!==i);
    ui.demo.hidden=pane===4||kind==='fixed'&&!hasActuators();
    root.querySelector('.sim-scroll').scrollTop=0;
  }
  function refresh(){
    ui.demo.innerHTML=icon(demo?'stop':'play')+(demo?'停止演示':
      machine.art.length?'抓放演示':kind==='fixed'?'关节演示':kind==='air'?'飞行演示':'自动巡航');
    ui.demo.hidden=pane===4||kind==='fixed'&&!hasActuators();
    ui.speed.textContent=(Math.min(uart?.running ? .2 : vmax,vmax)*ui.throttle.value/100).toFixed(2)+' m/s';
    all('[data-pane]')[3].classList.toggle('live',!!uart?.ready);
    all('[data-key]').forEach(b=>b.classList.toggle('on',keys.has(b.dataset.key)));
    ui.field.hidden=!fieldMode;ui.layout.classList.toggle('on',fieldMode);
    root.classList.toggle('placing',fieldMode);
  }
  function stop(){
    if(!machine)return;
    program?.stop();
    teaching?.stop();
    demo=false;keys.clear();twist=null;v=w=lateral=vz=0;collision=false;demoTurn=0;uart?.stop();refresh();
  }
  function reset(){
    trace.split();
    stop();x=z=h=yaw=t=0;manual=false;robot.position.set(0,0,0);robot.rotation.y=0;
    machine.reset();cameraView(fieldMode?2:0);lastSample=-Infinity;
    if(mission)mission.reset();
  }
  function configure(){
    const e=machine.spec;
    ui.title.toggleAttribute('data-verbatim',!!doc.customName);ui.title.textContent=doc.name;
    ui.motion.textContent=e.label;
    ui.alt.hidden=kind!=='air';
    all('[data-pane]')[0].disabled=kind==='fixed';
    all('[data-pane]')[1].disabled=!usableJoints().length;
    all('[data-pane]')[3].hidden=!uart?.installed;
    changePane(kind==='fixed'?(usableJoints().length?1:2):0);
    all('[data-view]')[3].disabled=ui.cv.hidden=!machine.cameras.length;
    all('[data-view]')[3].title=machine.cameras.length?'查看真实安装位置的镜头画面':'先在工作台装上相机';
    ui.lenses.innerHTML=machine.cameras.map((s,i)=>`<option value="${i}">${escape(s.name)}</option>`).join('');
    ui.scanner.hidden=!machine.lasers.length;ui.sonar.hidden=!machine.sonars.length;
    ui.guide.textContent=({omni:'WASD 行驶转向，Q / E 可以左右平移。',quad:'W / S 行走，A / D 转向。可切换到关节页单独调整腿部姿态。',
      ack:'W / S 前后行驶，配合 A / D 打方向。转向半径随轴距改变。',air:'R 上升、F 下降。WASD 行驶转向，Q / E 横移。高度上限 3 m。'})[kind]||'按住 WASD 或屏幕方向键行驶，空格制动。';
    for(const b of all('[data-key]')){
      const k=b.dataset.key;
      b.hidden=('qe'.includes(k)&&!['air','omni'].includes(kind))||('rf'.includes(k)&&kind!=='air');
    }
    const joints=usableJoints();
    ui.count.textContent=joints.length+' 轴';ui.sliders.replaceChildren();
    sliders=joints.map(j=>{
      const label=dom('label'),title=dom('span'),input=dom('input'),out=dom('output');
      title.textContent=j.title;title.title=j.title;input.setAttribute('aria-label',j.title);input.type='range';
      const factor=j.unit==='m'?1000:180/PI;
      input.min=j.min*factor;input.max=j.max*factor;input.step='any';input.value=j.value*factor;
      const setValue=n=>{stop();manual=true;j.set(n/factor);lastSample=-Infinity;};
      input.oninput=()=>setValue(+input.value);
      out.tabIndex=0;out.title='输入目标'+(j.unit==='m'?'位置（mm）':'角度（°）');
      out.setAttribute('role','button');
      out.onclick=e=>{
        e.preventDefault();
        if(out.hidden)return;
        const number=dom('input');number.type='number';number.step='any';
        number.min=input.min;number.max=input.max;number.value=+(j.value*factor).toFixed(4);
        number.setAttribute('aria-label',j.title+' '+out.title);
        number.onkeydown=event=>{
          if(event.key==='Escape'){number.value='';number.blur();}
          if(event.key==='Enter')number.blur();
        };
        number.onblur=()=>{
          if(Number.isFinite(number.valueAsNumber))setValue(number.valueAsNumber);
          number.remove();out.hidden=false;
        };
        out.hidden=true;label.append(number);number.select();
      };
      out.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();out.click();}};
      label.append(title,input,out);ui.sliders.append(label);return {input,out,j,factor};
    });
    const sensors=[[machine.cameras.length,'相机'],[machine.lasers.length,'激光雷达'],[machine.sonars.length,'距离探头']];
    ui.sensors.innerHTML=sensors.map(([n,label])=>`<span class="${n?'fitted':''}">${label} ${n?'× '+n:'未安装'}</span>`).join('');
    if(kind==='fixed'&&!joints.length)ui.sensors.insertAdjacentHTML('beforeend','<p>当前是静态装配。加装一对驱动轮或设置活动关节即可驱动。</p>');
  }

  function worldAt(i){
    if(!worlds[i]){
      const env=environment(i);
      env.original=env.obstacles.slice();
      worlds[i]=env;
    }
    return worlds[i];
  }
  const fieldEditor=createFieldEditor({
    ui,canvas,camera,scene,robot:()=>({x,z,radius}),
    original:i=>worldAt(i).original,
    openSite:i=>{brake();changeEnvironment(i);},
    changed:()=>{lastSample=-Infinity;}
  });
  function editField(on){
    if(on===fieldMode)return;
    if(on){brake();previousView=view;}
    fieldMode=on;refresh();
    cameraView(on?2:previousView);
    fieldEditor.activate(on);
  }
  function changeEnvironment(i){
    if(world)scene.remove(world.group);
    site=i;ui.sites.value=String(i);
    world=worldAt(i);fieldEditor.show(i,world);scene.add(world.group);
    scene.background=new T.Color([0xcdd9e5,0xb6dbf9,0xdde9f8,0xd3ddea,0xb7ddff,0xc0e3f5,0xcfe2f0,0xd7e4ea][i]);
    scene.fog=new T.Fog(scene.background,7.8,23);reset();
  }
  ui.layout.onclick=()=>editField(!fieldMode);
  ui.finish.onclick=()=>editField(false);
  function drive(dt,now){
    const fresh=twist&&now-twist.at<650;
    let forward=0,left=0,turn=0,vertical=0,steer=0;
    const fraction=+ui.throttle.value/100;
    if(fieldMode)return;
    if(keys.size){
      forward=(+keys.has('w')-keys.has('s'))*fraction*Math.min(uart?.running ? .2 : vmax,vmax);
      left=(+keys.has('q')-keys.has('e'))*fraction*vmax;
      turn=(+keys.has('a')-keys.has('d'))*fraction*wmax;
      vertical=(+keys.has('r')-keys.has('f'))*.75;
    }else if(teaching?.active){
      teaching.tick(dt);
    }else if(program?.active){
      const cmd=program.tick({dt,x,z,h,yaw,laser,sonar,collision,vmax:Math.max(.01,fraction*vmax)});
      forward=cmd.v||0;left=cmd.lateral||0;turn=cmd.w||0;vertical=cmd.vertical||0;
      if(cmd.manual)manual=true;
    }else if(fresh){
      forward=twist.linear;left=twist.lateral;turn=twist.angular;vertical=twist.vertical;
    }else if(demo&&kind!=='fixed'&&!machine.art.length){
      function clearance(a,len) {
        const dx=sin(yaw+a),dz=cos(yaw+a);
        for(let d=.05;d<len;d+=.06)if(overlaps(x+d*dx,z+d*dz,radius,world.obstacles,h))return d;
        return len;
      }
      const arm=kind==='ack'?1.15:.47;
      if(!demoTurn&&clearance(0,arm)<arm){
        let best=-Infinity;
        for(let j=-11;j<=12;j++){
          if(!j)continue;
          const a=j*PI/12,score=clearance(a,3.6)-abs(a)*.4;
          if(score>best){demoTurn=a;best=score;}
        }
      }
      if(demoTurn){
        if(kind==='ack')forward=.48*vmax;
        turn=clamp(demoTurn/Math.max(dt,.0001),-.8*wmax,.8*wmax);
      }else forward=vmax*fraction;
      if(kind==='air'&&h<1.42)vertical=.59;
    }
    if(kind!=='omni'&&kind!=='air')left=0;
    if(uart?.running)[forward,turn]=uart.request(forward,turn,clearance,now);
    if(kind==='air'){
      const nh=clamp(h+vertical*dt,0,3);
      if(!overlaps(x,z,radius,world.obstacles,nh)){
        vz=dt>0?(nh-h)/dt:0;h=nh;
      }else vz=0;
      if(h<.035){left=forward=turn=0;}
    }
    if(kind==='ack'){
      if(keys.size)steer=turn/wmax*.72;
      else if(Math.abs(forward)>.0001)steer=clamp(Math.atan(turn*machine.wheelbase/forward),-.61,.61);
      turn=clamp(forward*Math.tan(steer)/machine.wheelbase,-wmax,wmax);
    }
    const scale=Math.max(1,hypot(left,forward)/(vmax||1));
    v=forward/scale;lateral=left/scale;w=turn;
    const mid=yaw+w*dt/2,dx=(sin(mid)*v+cos(mid)*lateral)*dt,dz=(cos(mid)*v-sin(mid)*lateral)*dt;
    collision=overlaps(x+dx,z+dz,radius,world.obstacles,h);
    if(collision){
      v=lateral=0;if(kind==='ack'){w=0;demo=false;refresh();}
    }else{
      x+=dx;z+=dz;
      if(view===0){const delta=V(dx,vz*dt,dz);camera.position.add(delta);orbit.target.add(delta);}
    }
    if(demo&&demoTurn){demoTurn-=w*dt;if(abs(demoTurn)<.03)demoTurn=0;}
    yaw=atan(yaw+w*dt);t+=dt;
    robot.position.set(x,h,z);robot.rotation.y=yaw;
    if(v||w||lateral)manual=false;
    machine.tick({dt,t,v,lateral,w,demo,manual,flying:h>0,steer});
  }
  function atan(angle){return Math.atan2(sin(angle),cos(angle));}
  function sampleSensor(node,steps,span){
    const p=node.getWorldPosition(V()),dir=V(0,0,1).applyQuaternion(node.getWorldQuaternion(new T.Quaternion()));
    const a=Math.atan2(dir.x,dir.z);
    const d=Array.from({length:steps},(_,i)=>range(p.x,p.z,a+(steps===36?i/steps:i/(steps-1)-.5)*span,world.obstacles,p.y));
    return {p,a,d};
  }
  function telemetry(now){
    if(machine.lasers.length){
      const {p,a,d}=sampleSensor(machine.lasers[0],36,TAU);
      const delta=V().copy(p).sub(robot.position).applyAxisAngle(V(0,1,0),-yaw);
      laserPose=[delta.z,delta.x,delta.y,atan(a-yaw)];
      scan=d;radar(ui.radar,scan);ui.near.textContent=Math.min(...scan).toFixed(2)+' m';
    }else{scan=[];laserPose=null;}
    if(machine.sonars.length){
      const {d}=sampleSensor(machine.sonars[0],7,.26);
      const max=machine.sonars[0].userData.maxRange||4,raw=Math.min(...d);
      sonar=raw>max?null:raw;
      ui.sonar.textContent='测距  '+(sonar===null?'> '+max.toFixed(max<.1?3:2):sonar.toFixed(3))+' m';
    }else sonar=null;
    clearance=laser=null;
    if(scan.length){
      const a=laserPose[3],i=(Math.round(-a*36/TAU)%36+36)%36;
      laser=scan[i];clearance=laser+laserPose[0]-machine.box.max.z/1000;
    }
    if(machine.sonars.length)clearance=Math.min(clearance??Infinity,sonar??(machine.sonars[0].userData.maxRange||4));
    ui.mode.textContent=fieldMode?'场地编辑':collision?'接触制动':program?.active?(program.paused?'程序暂停':'程序执行'):uart?.ready?'固件联调':demo?'演示中':twist&&now-twist.at<650?'ROS 指令':manual?'关节控制':'手动控制';
    ui.badge.textContent=places[site]+'   /   '+(collision?'障碍物阻挡':view===3?'CAM '+(+ui.lenses.value+1):'仿真中');
    ui.badge.parentElement.classList.toggle('blocked',collision);
    [z,x,radToDeg(yaw),v,lateral,w].forEach((n,i)=>ui['r'+i].textContent=n.toFixed(i===2?1:2));
    ui.alt.textContent='高度 '+h.toFixed(2)+' m    升降 '+vz.toFixed(2)+' m/s';
    for(const {input,out,j,factor} of sliders){
      if(document.activeElement!==input)input.value=j.value*factor;
      out.textContent=(j.value*factor).toFixed(1)+(j.unit==='m'?' mm':'°');
    }
    mission?.update({x,z,h,yaw,v,lateral,scan,t,vision:visionData,sonar,manual,demo,collision});
    trace.sample({site,x,z,h,yaw,v,w,vz,lateral,collision,sonar,laser,clearance,scan,vision:visionData,joints:machine.values()});
    if(connection){
      const feedback={x:z,y:x,height:h,vertical:vz,yaw,v,w,lateral,joints:machine.values().slice(0,64),
        names:machine.joints.slice(0,64).map(j=>j.name),scan,laserPose,sonar,vision:visionData};
      try{connection.send(feedback);}catch(e){disconnect('发送失败 · '+e.message);}
    }
  }
  function inspect(){
    const r=detect(canvas);ui.rect.hidden=ui.dot.hidden=!r;
    if(!r){visionData=null;ui.detection.textContent='未检测到红色目标';return;}
    const {x,y,width,height,left,top}=r;
    visionData=[x,y,width,height];
    Object.assign(ui.rect.style,{left:left*100+'%',top:top*100+'%',width:width*100+'%',height:height*100+'%'});
    Object.assign(ui.dot.style,{left:x*100+'%',top:y*100+'%'});
    ui.detection.textContent=`红色质心  (${Math.round(x*canvas.width)}, ${Math.round(y*canvas.height)}) px`;
  }

  let rosReady=false;
  function disconnect(text='已断开连接，本地控制可用。'){
    epoch++;rosReady=false;
    wantCamera=false;ui.stream.hidden=true;
    const old=connection;connection=null;
    old?.close();stop();ui.connect.textContent='连接 ROS 2';
    ui.status.textContent=text;
  }
  function brake(){
    if(connection)disconnect('制动已断开 ROS 2，可重新连接。');
    else stop();
  }
  ui.connect.onclick=()=>{
    if(connection){disconnect();return;}
    if(fieldMode)editField(false);
    const id=++epoch;
    const valid=()=>epoch===id&&active()&&!fieldMode;
    stop();
    ui.status.textContent='正在连接 Linux…';
    try {
      connection=connectROS({
        onCamera(needed){
          if(!valid())return;
          wantCamera=needed;ui.stream.hidden=!needed;
          ui.stream.textContent=cameraSensor()?'相机发布中 · RGB 160 × 120':'有图像订阅，请在装配中添加相机。';
        },
        onTwist(data) {
          if(!valid()||!data||keys.size||program?.active||teaching?.active)return;
          const speed=(n,max)=>Number.isFinite(n)?clamp(n,-max,max):0;
          if(demo){demo=false;refresh();}
          twist={linear:speed(data.linear,vmax),angular:speed(data.angular,wmax),
            lateral:speed(data.lateral,vmax),vertical:speed(data.vertical,.75),at:performance.now()};
        },
        onJoints(arr,names) {
          if(!valid()||program?.active||(teaching?.active&&!teaching.remote)||!Array.isArray(arr)||!arr.every(Number.isFinite))return;
          if(names){
            if(!Array.isArray(names)||arr.length!==names.length)return;
            const indices=names.map(n=>machine.joints.findIndex(j=>j.name===n));
            if(indices.some(i=>i<0))return;
            const q=machine.values();
            indices.forEach((i,k)=>q[i]=arr[k]);
            arr=q;
          }
          if(arr.length!==machine.joints.length)return;
          demo=false;manual=true;machine.set(arr);refresh();
        },
        onStatus(text,connected) {
          if(epoch!==id)return;
          ui.status.textContent=String(text);
          rosReady=connected===true;
          if(connected===false) {
            if(teaching?.remote)teaching.stop('没有收到对应的关节反馈。',true);
            wantCamera=false;ui.stream.hidden=true;
            connection=null;twist=null;ui.connect.textContent='连接 ROS 2';
          }
        }
      });
      if(!connection)throw Error('没有可用的 ROS 2 会话');
      ui.connect.textContent='断开 ROS 2';
    } catch(e){disconnect('连接失败 · '+e.message);}
  };

  let pty;
  async function showTerminal(on){
    ui.dock.hidden=!on;root.classList.toggle('with-dock',on);
    ui.toggleShell.classList.toggle('on',on);ui.toggleShell.setAttribute('aria-expanded',String(on));
    if(on){
      keys.clear();refresh();
      const {openTerminal}=await import('./terminal.js');
      if(!ui.dock.hidden){pty??=openTerminal(endpoints.shell,ui.dock);pty.focus();}
    }else{
      pty?.blur();
      if(document.fullscreenElement===ui.dock)document.exitFullscreen();
    }
  }
  ui.toggleShell.onclick=()=>showTerminal(ui.dock.hidden);
  ui.hideShell.onclick=()=>showTerminal(false);
  ui.dock.addEventListener('focusin',()=>{keys.clear();refresh();});
  async function prepareShell(line){
    if(!endpoints.shell)return {ok:false,text:'请使用「启动实验室.cmd」连接树莓派。'};
    await showTerminal(true);
    if(!rosReady)return {ok:false,text:'请在右下角连接 ROS 2，等终端就绪后再点一次。'};
    if(!pty?.insert(line))return {ok:false,text:'终端正在连接，请等终端就绪后再点一次。'};
    return {ok:true,text:'已填入命令。核对后按回车运行，Ctrl+C 结束。'};
  }
  ui.return.onclick=exit;
  ui.record.onclick=()=>{trace.run(doc,machine);lastSample=-Infinity;};
  ui.stop.onclick=brake;ui.reset.onclick=reset;ui.throttle.oninput=refresh;
  ui.demo.onclick=()=>{
    if(fieldMode)editField(false);
    if(demo){stop();return;}
    if(connection)disconnect();stop();t=0;demo=true;manual=false;refresh();
    if(!machine.art.length&&kind!=='fixed'&&view===0)cameraView(1);
  };
  ui.cv.onclick=()=>{
    const on=!vision;if(on)cameraView(3);setVision(on);lastFrame=-Infinity;
  };
  ui.fit.onclick=()=>document.fullscreenElement?document.exitFullscreen():root.closest('main').requestFullscreen();
  ui.sites.onchange=()=>{brake();changeEnvironment(+ui.sites.value);};
  ui.lenses.onchange=()=>cameraView(3);
  for(const b of all('[data-view]'))b.onclick=()=>cameraView(+b.dataset.view);
  for(const b of all('[data-pane]'))b.onclick=()=>changePane(+b.dataset.pane);
  function press(k){
    if(kind==='fixed'||fieldMode||('qe'.includes(k)&&!['omni','air'].includes(kind))||('rf'.includes(k)&&kind!=='air'))return;
    program?.stop('已切换为手动驾驶。');teaching?.stop();demo=false;manual=false;twist=null;keys.add(k);refresh();
  }
  function release(k){if(keys.delete(k))refresh();}
  for(const b of all('[data-key]')){
    const k=b.dataset.key;
    b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(k);};
    b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>release(k);
    b.oncontextmenu=e=>e.preventDefault();
  }
  const key=e=>({KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d',KeyQ:'q',KeyE:'e',KeyR:'r',KeyF:'f'})[e.code];
  window.addEventListener('keydown',e=>{
    if(!active()||e.isComposing||document.querySelector('dialog[open]'))return;
    if(fieldEditor.key(e)||e.metaKey||e.altKey||e.ctrlKey)return;
    if(e.target.closest('.sim-console,textarea,select,input:not([type=range]),[contenteditable]'))return;
    if(e.code==='Space'){e.preventDefault();brake();return;}
    if(e.code==='Escape'&&fieldMode){editField(false);return;}
    const k=key(e);if(!k)return;e.preventDefault();if(!e.repeat)press(k);
  });
  window.addEventListener('keyup',e=>release(key(e)));
  window.addEventListener('blur',()=>{if(machine){keys.clear();twist=null;refresh();}});
  function pause(){
    if(!machine)return;
    trace.pause();
    paused=true;
    uart?.close();ui.demo.disabled=false;
    if(connection)disconnect();else stop();
    cancelAnimationFrame(frameId);frameId=0;
  }
  function resume(){
    if(!active()||frameId)return;
    paused=false;previous=performance.now();resize();frameId=requestAnimationFrame(frame);
  }
  window.addEventListener('pagehide',pause);
  document.addEventListener('visibilitychange',()=>{if(!active())pause();else resume();});
  new MutationObserver(()=>{if(active())resume();else pause();})
    .observe(root.closest('main'),{attributes:true,attributeFilter:['hidden']});
  function frame(now){
    if(!active()||paused){frameId=0;return;}
    frameId=requestAnimationFrame(frame);
    const dt=clamp((now-previous)/1000,0,.09);previous=now;
    drive(dt,now);updateCamera();
    contact.visible=h<.6;
    if(contact.visible){
      contact.position.copy(center());contact.position.y=.001;
      contact.rotation.set(-PI/2,yaw,0,'YXZ');
      contact.material.opacity=.58*(1-h/.6);
    }
    scene.fog.near=view===2?55:8;scene.fog.far=view===2?110:23;
    if(!fieldMode)trace.step(dt);
    trace.render(view!==3&&!fieldMode);
    renderer.render(scene,camera);
    if(vision&&now-lastFrame>=185){inspect();lastFrame=now;}
    if(now-lastSample>=110){telemetry(now);lastSample=now;}
    if(connection&&wantCamera&&cameraSensor()){
      streamCamera??=rosCamera(renderer,scene,robot);
      trace.render(false);
      streamCamera(now,cameraSensor(),connection);
    }
  }
  function load(record,save,savePoses,saveTerrain){
    pause();doc=record;fieldMode=false;mission=null;program=null;teaching=null;
    machine=compileRobot(doc);
    contact.scale.set(Math.max(.06,machine.size.x*1.48),Math.max(.06,machine.size.z*1.48),1);
    kind=machine.spec.type;radius=machine.radius;vmax=machine.spec.vmax;wmax=machine.wmax;
    clearance=0;laser=sonar=null;
    uart=serialDrive(ui.esp,endpoints.esp,doc,machine,()=>{stop();ui.demo.disabled=uart.running;});
    robot.clear();robot.add(machine.group);machine.group.scale.setScalar(.001);
    resize();configure();
    changeEnvironment(fieldEditor.begin(doc.terrain,siteForKit[doc.kit]??0,saveTerrain));
    mission=exercise(ui.experiments,machine,doc,{reset,changePane});
    teaching=createTeaching(ui.teaching,doc,machine,{
      save:savePoses,url:endpoints.teach,connected:()=>rosReady,
      prepare(){if(fieldMode)editField(false);stop();manual=true;for(const a of machine.art)a.payload.visible=false;},
      change(){manual=true;lastSample=-Infinity;}
    });
    program=createProgram(ui.program,doc,machine,{
      save,prepareShell,
      prepare(){if(fieldMode)editField(false);stop();},
      idle(){twist=null;v=w=lateral=vz=0;uart?.stop();}
    });
    resume();
  }
  return {load,pause,resume};
}

function exercise(panel,rig,doc,actions){
  const spec=rig.spec;
  const lesson=kitInfo.find(r=>r[0]===doc.kit)?.[3]||'自定义装配';
  const options=[];
  const add=(name,help,test)=>options.push({name,help,test});
  if(spec.type==='air')add('定高悬停','按 R 起飞，到 1 米左右后松手。在 0.9 至 1.1 米之间保持两秒。',(m,s)=>{if(Math.abs(s.h-1)>.1)m.time=s.t;return s.t-m.time>2;});
  if(spec.type==='omni')add('横向入库','按住 Q 或 E 平移 0.5 米，让车头方向和原来一致。',(m,s)=>abs(s.x)>.5&&abs(s.z)<.1&&abs(s.yaw)<.1);
  if(spec.type==='ack')add('转向测试','同时按下 W 和 A 或 D。让车头转过 90°，无需原地转向。',(m,s)=>abs(s.yaw)>=PI/2);
  if(spec.legged)add('足式直行','按 W 走过 0.4 米。观察关节角度随步态交替变化。',(m,s)=>s.z>.4&&abs(s.x)<.15);
  if(rig.lasers.length&&spec.vmax)add('激光泊车','在前方放置货箱。接近到最近回波小于 0.8 米，停车且保持无碰撞。',(m,s)=>s.scan.length&&Math.min(...s.scan)<.8&&abs(s.v)<.005&&!s.collision&&s.z>.2);
  if(rig.cameras.length)add('识别标靶','打开「识别标靶」，调整车头或相机，让红色标记进入镜头中央一半区域。',(m,s)=>s.vision&&abs(s.vision[0]-.5)<.25&&abs(s.vision[1]-.5)<.25);
  if(rig.sonars.length)add('前向测距','布置一个正前方一米内的货箱。查看前向探头读数。',(m,s)=>s.sonar!==null&&s.sonar<1);
  if(spec.vmax)add('直线标定','保持航向，前进到 X = 1 米附近并松开按键。允许误差 0.1 米。',(m,s)=>abs(s.z-1)<.1&&abs(s.x)<.1&&abs(s.v)<.005);
  if(rig.art.length)add('夹爪抓取','运行抓放演示，观察夹爪合拢后将物块搬到另一侧。',(m,s)=>s.demo&&s.t>5.2);
  if(rig.joints.some(j=>!j.passive)){
    const j=rig.joints.find(j=>j.unit==='m')||rig.joints.find(j=>!j.passive);
    add('关节定位','在「关节」页手动调节「'+j.title+'」，让它走过总行程的 20%。',(m,s)=>s.manual&&abs(j.value-j.home)>=.2*(j.max-j.min));
  }
  if(!options.length){
    panel.innerHTML='<strong>静态装配</strong><p>回到装配页添加传感器、驱动轮或活动关节，就能开始实验。</p>';
    return {reset(){},update(){}};
  }
  panel.innerHTML=`<div class="sim-row"><strong>${escape(lesson)}</strong><span>0 / ${options.length}</span></div>
    ${options.map(o=>`<div class="sim-task">${icon('ok')}<div><b>${escape(o.name)}</b><p>${escape(o.help)}</p></div></div>`).join('')}
    <button class="ws-outline">重置本轮实验</button>`;
  const cards=[...panel.querySelectorAll('.sim-task')],count=panel.querySelector('.sim-row span');
  const memories=options.map(()=>({time:0}));
  panel.querySelector('button').onclick=actions.reset;
  function update(state){
    options.forEach((o,i)=>{if(o.test(memories[i],state))cards[i].classList.add('done');});
    count.textContent=cards.filter(c=>c.classList.contains('done')).length+' / '+cards.length;
  }
  return {update,reset(){cards.forEach((c,i)=>{c.classList.remove('done');memories[i].time=0;});}};
}

import * as T from 'three';
import {component} from '../studio/parts.js';
import {tile,icon} from '../studio/ui.js';
import {devices} from './definitions.js';
import {signal} from './features.js';
import {choose} from './picker.js';

// One normalized signal per command. An adapter does not claim to model a
// manufacturer's I2C/SPI register map or the analogue front end.
export const adapterMarkup=`<div class="m-section adapter">
  <div class="m-row"><b>外设信号</b><button type="button" data-io="pick">${icon('parts')}<span>选择器件</span></button></div>
  <div class="m-attached" hidden>
    <div class="m-module"><i></i><div><b></b><small></small></div><button data-io="off" aria-label="移除外设" title="移除外设">${icon('close')}</button></div>
    <div class="m-dial"><input type="range" aria-label="外设信号值"><input type="number" aria-label="实验输入"><span></span></div>
    <div class="m-row"><code class="m-result" aria-live="polite">—</code><button data-io="submit">发送信号</button></div>
    <p>信号归一化后通过串口送入固件，模型按固件回传变化。</p>
  </div>
  <div class="m-quick"><button data-attach="sg90">SG90</button><button data-attach="bme280">BME280</button><button data-attach="tof53">VL53L0X</button><button data-attach="fan40">PWM</button></div>
</div>`;

export function makeAdapter(root,model,send){
  const $=s=>root.querySelector(s),button=k=>$('[data-io="'+k+'"]');
  const slider=$('input[type=range]'),field=$('input[type=number]'),value=$('.m-result');
  let active,config,ready=false,debounce,pending;
  const code=()=>({servo:1,pwm:2,output:3,switch:3})[config?.mode]??0;
  function transmit(){
    clearTimeout(debounce);
    if(!ready||!active)return;
    const raw=Math.round((slider.valueAsNumber-config.min)/(config.max-config.min)*4095);
    pending=[code(),raw];
    if(send('io '+pending.join(' ')))value.textContent='TX  '+raw;
  }
  function refresh(){
    for(const el of [slider,field,button('submit')])el.disabled=!ready;
    if(!ready){clearTimeout(debounce);pending=null;value.textContent='等待固件启动';model?.output(0,0);}
  }
  function select(k){
    clearTimeout(debounce);pending=null;
    active=k;config=k?signal(k):null;
    $('.m-attached').hidden=!k;$('.m-quick').hidden=!!k;
    button('pick').querySelector('span').textContent=k?'更换器件':'选择器件';
    model?.attach(k);
    if(!config)return;
    const m=devices[k];
    $('.m-module i').innerHTML=tile(k);$('.m-module b').textContent=m.name;
    $('.m-module small').textContent=m.bus+' · '+config.min+' – '+config.max+' '+config.unit;
    for(const el of [slider,field])for(const key of ['min','max','step','value'])el[key]=config[key];
    $('.m-dial span').textContent=config.unit;
    refresh();
    if(ready)transmit();
  }
  field.onchange=()=>{
    if(Number.isFinite(field.valueAsNumber))slider.value=field.value;
    field.value=slider.value;transmit();
  };
  field.onkeydown=e=>{if(e.key==='Enter')field.blur();};
  slider.oninput=()=>{field.value=slider.value;clearTimeout(debounce);debounce=setTimeout(transmit,75);};
  button('submit').onclick=transmit;
  button('off').onclick=()=>select(null);
  button('pick').onclick=()=>choose({mode:'signal',select:active,onAdd:select});
  for(const b of root.querySelectorAll('[data-attach]'))b.onclick=()=>select(b.dataset.attach);
  return {
    select,
    status(running){
      const changed=ready!==running;ready=running;refresh();
      if(ready&&changed&&active)transmit();
    },
    line(line){
      const match=line.match(/^IO (\d) (\d+) (\d+)$/);
      if(!active||!match||!pending||+match[1]!==pending[0]||+match[2]!==pending[1])return;
      const n=Number(match[3]),ratio=n/[4095,2500,100,1][code()];
      if(!Number.isFinite(ratio)||ratio>1)return;
      value.textContent=['ADC  ','PWM  ','PWM  ','GPIO  '][code()]+n+['',' µs',' %',''][code()];
      model?.output(code(),n);
      pending=null;
    },
    dispose(){clearTimeout(debounce);model?.attach(null);}
  };
}

export function virtualPort(scene,draw){
  let frame,shaft,node,kind,halo,bridge,span,baseY;
  const material=new T.LineDashedMaterial({color:0x446de1,dashSize:1.2,gapSize:.85});
  function stop(){cancelAnimationFrame(frame);frame=null;}
  function remove(){
    stop();
    if(node)scene.remove(node);
    if(bridge){scene.remove(bridge);bridge.geometry.dispose();}
    node=bridge=shaft=null;
    if(halo){halo.geometry.dispose();halo.material.dispose();halo=null;}
  }
  function put(board,k){
    remove();kind=k;board.position.x=0;
    if(!k)return;
    const b=new T.Box3().setFromObject(board,true),B=b.getSize(new T.Vector3());
    node=component({kind:k,p:[0,0,0]});
    const extent=new T.Box3().setFromObject(node,true);
    const size=extent.getSize(new T.Vector3());
    // Small or large accessories are shown at display scale.
    const scale=B.x*.5/Math.max(size.x,size.y,size.z);
    node.scale.setScalar(scale);
    const gap=B.x*.29;
    board.position.x=-(size.x*scale+gap)*.5;
    node.position.set(B.x/2+gap/2-extent.getCenter(new T.Vector3()).x*scale,
      b.min.y-extent.min.y*scale,-extent.getCenter(new T.Vector3()).z*scale);
    scene.add(node);
    const end=B.x*.5+gap*.5-size.x*scale*.5;
    span=B.x;const start=end-gap;
    baseY=Math.max(0,b.min.y)+B.x*.04;
    const points=[];
    for(let i=0;i<=24;i++){
      const t=i/24;
      points.push(new T.Vector3(start+t*gap,baseY+Math.sin(Math.PI*t)*gap*.28,0));
    }
    bridge=new T.Line(new T.BufferGeometry().setFromPoints(points),material);
    material.dashSize=gap/12;material.gapSize=gap/15;material.needsUpdate=true;
    bridge.computeLineDistances();scene.add(bridge);
    shaft=node.getObjectByName('act')??node.getObjectByName('slider');
    if(shaft)shaft.userData.neutral=shaft.position.clone();
    halo=new T.Mesh(new T.SphereGeometry(span*.021/scale,12,10),new T.MeshBasicMaterial({color:0x12c295}));
    halo.position.set(0,extent.max.y+span*.032/scale,0);
    node.add(halo);halo.visible=false;
  }
  return {
    put,remove,get node(){return node;},get kind(){return kind;},
    apply(type,n){
      stop();
      if(!node)return;
      halo.visible=!!n;
      if(!shaft){draw();return;}
      if(type===1){
        const ratio=(n-500)/2000;
        if(shaft.name==='slider'){
          shaft.position.x=shaft.userData.neutral.x+22*ratio;
          node.getObjectByName('mate').position.x=-shaft.position.x;
        }else shaft.rotation.y=(ratio-.5)*Math.PI;
      }else if(type===2&&n){
        let last=performance.now();
        const cycle=now=>{
          shaft.rotation.y+=Math.min(50,now-last)*n*.00026;last=now;draw();
          frame=requestAnimationFrame(cycle);
        };
        frame=requestAnimationFrame(cycle);
      }else{
        shaft.rotation.y=0;shaft.position.copy(shaft.userData.neutral);
        if(node.getObjectByName('mate'))node.getObjectByName('mate').position.x=-shaft.position.x;
      }
      draw();
    }
  };
}

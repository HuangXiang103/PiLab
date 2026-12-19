import * as T from 'three';
import {saveBlob,cleanName} from './projects.js';
import {t,displayName} from '../i18n/locale.js';

const limit=18000;
const value=n=>Number.isFinite(n)?String(+n.toFixed(6)):'';
const fields=['segment','scene','t_s','x_m','y_m','z_m','yaw_rad','vx_m_s','vy_m_s','vz_m_s',
  'wz_rad_s','travel_m','contact','sonar_m','laser_forward_m','front_clearance_m',
  'target_x','target_y','target_width','target_height'];


// One record corresponds to one telemetry update. Never put a path or a user
// label in the spreadsheet cells. The line is an operator overlay, not a sensor.
export function recorder(ui,scene){
  let rows=[],header='',last=null,recording=false,elapsed=0,travel=0,segment=1;
  let filename='',points=0,unsaved=false;
  const track=new T.BufferGeometry(),buffer=new T.BufferAttribute(new Float32Array(limit*3),3);
  track.setAttribute('position',buffer);track.setDrawRange(0,0);
  const line=new T.Line(track,new T.LineBasicMaterial({color:0x3059ef,transparent:true,opacity:.95}));
  line.frustumCulled=false;line.visible=false;
  const start=new T.Mesh(new T.RingGeometry(.042,.063,24),new T.MeshBasicMaterial({color:0x118765,side:T.DoubleSide}));
  start.rotation.x=-Math.PI/2;start.visible=false;scene.add(line,start);

  function clearPath(){
    points=0;last=null;track.setDrawRange(0,0);start.visible=line.visible=false;
  }
  function updateLabel(){
    ui.record.classList.toggle('recording',recording);
    ui.record.setAttribute('aria-pressed',String(recording));
    ui.record.querySelector('span').textContent=recording?'停止记录':'记录轨迹';
    ui.record.title=recording?'停止本轮采样':'记录位置、速度、传感器与关节，停止后可下载 CSV';
    ui.traceStatus.textContent=(recording?'采集中':rows.length>=limit?'已到上限':'记录完成')+
      ' · '+elapsed.toFixed(1)+' s · '+travel.toFixed(2)+' m · '+rows.length+' 帧';
    ui.saveTrace.disabled=!rows.length;
    ui.review.hidden=recording||rows.length<2;
    ui.closeTrace.hidden=recording;
  }
  function pause(){
    if(!recording)return;
    recording=false;updateLabel();
  }
  function run(doc,machine){
    if(recording){pause();return;}
    if(unsaved&&ui.trace.hidden){ui.trace.hidden=false;return;}
    if(unsaved&&!confirm(t('上轮记录尚未下载。要开始新记录并替换上轮数据吗？')))return;
    clearPath();elapsed=travel=0;segment=1;rows=[];recording=true;unsaved=false;
    ui.trace.hidden=false;
    filename=cleanName(displayName(doc))+'-'+t('轨迹')+'-'+new Date().toISOString().replace(/\D/g,'').slice(0,14)+'.csv';
    const axes=machine.joints.map(j=>'joint_'+j.name+'_'+(j.unit==='m'?'m':'rad'));
    const laser=Array.from({length:36},(_,i)=>'scan_'+(10*i)+'deg_m');
    header=[...fields,...axes,...laser].join(',');
    updateLabel();
  }
  function split(){
    if(recording&&last)segment++;
    clearPath();
  }
  function sample(s){
    if(!recording||rows.length>=limit)return;
    if(last)travel+=Math.hypot(s.x-last.x,s.z-last.z,s.h-last.h);
    const row=[segment,s.site+1,elapsed,s.z,s.x,s.h,s.yaw,s.v,s.lateral,s.vz,s.w,travel,+s.collision,
      s.sonar,s.laser,s.clearance,...(s.vision||[null,null,null,null]),...s.joints];
    for(let i=0;i<36;i++)row.push(s.scan[i]);
    rows.push(row.map(value).join(','));unsaved=true;
    const y=s.h+.006;
    if(!points)start.position.set(s.x,y,s.z);
    if(!last||Math.hypot(last.x-s.x,last.z-s.z,last.h-s.h)>.00001){
      buffer.setXYZ(points++,s.x,y,s.z);
      buffer.needsUpdate=true;track.setDrawRange(0,points);
    }
    last={x:s.x,z:s.z,h:s.h};
    if(rows.length===limit)recording=false;
    updateLabel();
  }
  ui.saveTrace.onclick=()=>{
    if(!rows.length)return;
    saveBlob(new Blob(['\uFEFF',header,'\r\n',rows.join('\r\n'),'\r\n'],{type:'text/csv;charset=utf-8'}),filename);
    unsaved=recording;
  };
  ui.closeTrace.onclick=()=>{ui.trace.hidden=true;clearPath();};
  ui.review.onclick=async()=>{
    const {review}=await import('./review.js');
    if(!recording&&rows.length>1)review(ui.reviewDialog,header,rows,ui.saveTrace.onclick);
  };
  function render(on){
    start.visible=points>0&&on;line.visible=points>1&&on;
  }
  updateLabel();
  return {run,pause,split,sample,render,step(dt){if(recording)elapsed+=dt;}};
}

// Use stable assembly keys inside a project. Portable motion files use ROS
// joint names so that a new copy of the same kit can reuse the recording.
export const maxPoses=24;
export const maxAxes=64;
export const poseFormat='pilab-poses-v1';
const list=(items,n)=>Array.isArray(items)&&items.length===n;
const labels=(items,n,size)=>list(items,n)&&new Set(items).size===n&&
  items.every(s=>typeof s==='string'&&s.length>0&&s.length<=size&&/^[a-zA-Z0-9_-]+$/.test(s));
export function copyPoses(data,portable=false){
  if(data==null)return;
  const n=data.names?.length;
  if(data.format!==poseFormat||!Number.isInteger(n)||n<1||n>maxAxes||
     !labels(data.names,n,96)||(!portable&&!labels(data.keys,n,192))||
     !list(data.units,n)||!data.units.every(u=>u==='m'||u==='rad')||
     !Array.isArray(data.frames)||!data.frames.length||data.frames.length>maxPoses||
     !data.frames.every(frame=>frame&&Number.isFinite(frame.time)&&frame.time>=.2&&frame.time<=30&&
        list(frame.q,n)&&frame.q.every(q=>Number.isFinite(q)&&Math.abs(q)<=100))){
    throw Error('姿态文件无效。最多 24 帧，每帧支持 1 至 64 个关节。');
  }
  return {format:poseFormat,...(!portable?{keys:data.keys.slice()}:{}),
    names:data.names.slice(),units:data.units.slice(),
    frames:data.frames.map(({time,q})=>({time,q:q.slice()}))};
}
export function recording(axes,frames){
  if(!frames.length)return;
  return copyPoses({format:poseFormat,keys:axes.map(a=>a.key),
    names:axes.map(a=>a.name),units:axes.map(a=>a.unit),frames});
}
export function restoreFrames(data,axes,portable=false){
  const clip=copyPoses(data,portable);
  if(!clip)throw Error('没有可用的姿态数据。');
  const order=axes.map(a=>portable?clip.names.indexOf(a.name):clip.keys.indexOf(a.key));
  if(axes.length!==clip.names.length||order.some((k,i)=>k<0||axes[i].unit!==clip.units[k]))
    throw Error('关节配置已变更。请核对关节名称和单位，或清空后重新示教。');
  return clip.frames.map(({time,q})=>({time,q:order.map((k,i)=>{
    if(q[k]<axes[i].min-1e-7||q[k]>axes[i].max+1e-7)throw Error('姿态超出当前关节行程。');
    return q[k];
  })}));
}
export const interpolate=(a,b,t)=>{
  const u=Math.max(0,Math.min(1,t)),f=u*u*(3-2*u);
  return b.map((q,i)=>a[i]+(q-a[i])*f);
};

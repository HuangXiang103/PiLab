import * as T from 'three';
import {makeProp,propBounds,places,propTypes,overlaps} from './world.js';
import {blankTerrain,copyTerrain,fieldBlob,readField} from './terrain.js';
import {saveBlob} from './projects.js';

const capacity=48;
const distance=Math.hypot;
const pickTolerance=.09;
const blocked='这里太靠近障碍物、边界或出生点，换个位置试试。';
const maxHistory=50;

export function createFieldEditor({ui,canvas,camera,scene,robot,original,openSite,changed}){
  let data,world,save,history;
  let editing=false,tool='cone',index=-1,turn=0,pointer=null,epoch=0;
  const items=()=>data.layouts[data.site];
  const stack=()=>history[data.site];
  const buttons=Array.from(ui.field.querySelectorAll('[data-prop-kind]'));
  const warn=message=>{ui.fieldTip.textContent=message;ui.fieldTip.classList.add('warn');};
  const ghost=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({
    color:0x23ac94,transparent:true,opacity:.53,depthTest:false,depthWrite:false
  }));
  ghost.renderOrder=40;ghost.visible=false;scene.add(ghost);
  const edge=new T.LineSegments(new T.EdgesGeometry(ghost.geometry),new T.LineBasicMaterial({
    color:0xffffff,transparent:true,depthTest:false,depthWrite:false
  }));
  edge.renderOrder=41;ghost.add(edge);
  const grid=new T.GridHelper(12,24,0x1d5ba7,0x53728f);
  grid.material.transparent=true;grid.material.opacity=.27;
  grid.material.depthWrite=false;grid.position.y=.012;grid.visible=false;scene.add(grid);
  const ground=new T.Plane(new T.Vector3(0,1,0),0),ray=new T.Raycaster();
  const hit=new T.Vector3();
  function fromEvent(e){
    const b=canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),camera);
    if(!ray.ray.intersectPlane(ground,hit))return null;
    return {x:Math.round(hit.x*10)/10,z:Math.round(hit.z*10)/10};
  }
  function pick({x,z}){
    return world.extra.findIndex(({obstacles:o})=>x>=o.x1-pickTolerance&&x<=o.x2+pickTolerance&&
      z>=o.z1-pickTolerance&&z<=o.z2+pickTolerance);
  }
  function candidate(pos){
    const kind=tool==='move'?items()[index]?.kind:tool;
    if(!Object.hasOwn(propTypes,kind))return null;
    return {...pos,turn,kind};
  }
  function problem(item,others,base){
    if(!item)return '请选择自行添加的物件';
    const {x,z}=item;
    const o=propBounds(item),pad=.025;
    if(Math.max(-o.x1,o.x2,-o.z1,o.z2)>5.950001||others.some(a=>
      o.x1<a.x2+pad&&o.x2>a.x1-pad&&o.z1<a.z2+pad&&o.z2>a.z1-pad))return blocked;
    if(overlaps(base.x,base.z,base.radius+.05,[o])||overlaps(0,0,Math.max(.6,base.radius),[o])||
      distance(x,z)<.6||![x,z].every(Number.isFinite))return blocked;
    return '';
  }
  const check=item=>problem(item,world.original.concat(world.extra.flatMap((p,i)=>i===index?[]:[p.obstacles])),robot());
  function preview(pos){
    pointer=pos;ghost.visible=false;
    ui.position.textContent=pos?'X '+pos.z.toFixed(2)+'  Y '+pos.x.toFixed(2):'X —  Y —';
    if(!pos||!editing)return;
    const item=candidate(pos),target=item??items()[pick(pos)];
    if(!target)return;
    const o=propBounds(target);
    ghost.position.set(target.x,o.h/2+.015,target.z);
    ghost.scale.set(o.x2-o.x1,o.h+.02,o.z2-o.z1);
    ghost.material.color.set(tool==='remove'||item&&check(item)?0xe84124:!item?0x2464fa:0x0fbc99);
    ghost.visible=true;
  }
  function status(){
    ui.fieldTip.classList.remove('warn');
    const tip=tool==='move'?(index<0?'选择要移动的物件':'点选新位置或输入坐标'):
      tool==='remove'?'选择要移除的物件':'点击地面放置';
    ui.fieldTip.textContent='已放置 '+items().length+' / '+capacity+' · '+tip;
    ui.turnValue.textContent=turn*90+'°';
    ui.put.disabled=ui.turn.disabled=tool==='remove'||tool==='move'&&index<0;
    ui.unplace.disabled=!stack().past.length;
    ui.replaceProp.disabled=!stack().future.length;
    ui.clear.disabled=!items().length;
    for(const b of buttons){
      const selected=b.dataset.propKind===tool;
      b.classList.toggle('on',selected);b.setAttribute('aria-pressed',String(selected));
    }
  }
  function render(){
    for(const p of world.extra||[])p.group.removeFromParent();
    world.extra=items().map(({kind,x,z,turn})=>makeProp(kind,x,z,turn));
    for(const p of world.extra)world.group.add(p.group);
    world.obstacles=world.original.concat(world.extra.map(o=>o.obstacles));
    index=-1;preview(null);status();changed();
  }
  function persist(){
    render();save(copyTerrain(data));
  }
  function commit(next){
    const {past,future}=stack();
    past.push(items());if(past.length>maxHistory)past.shift();
    future.length=0;data.layouts[data.site]=next;
    persist();
  }
  function travel(redo){
    const {past,future}=stack(),[from,to]=redo?[future,past]:[past,future];
    if(!from.length)return;
    to.push(items());data.layouts[data.site]=from.pop();persist();
  }
  function place(pos){
    if(!pos)return;
    if(tool==='remove'||tool==='move'&&index<0){
      const i=pick(pos);
      if(i<0){warn('请选择自行添加的物件');return;}
      if(tool==='remove'){commit(items().filter((_,j)=>i!==j));return;}
      index=i;turn=items()[i].turn;
      ui.forward.value=items()[i].z;ui.left.value=items()[i].x;
      status();preview(items()[i]);return;
    }
    if(index<0&&items().length>=capacity){warn('场地已满，请先移除物件。');return;}
    const item=candidate(pos),error=check(item);
    if(error){warn(error);preview(pos);return;}
    const next=items().slice();next[index<0?next.length:index]=item;
    ui.forward.value=pos.z;ui.left.value=pos.x;commit(next);
  }
  function rotate(){
    if(ui.turn.disabled)return;
    turn=(turn+1)%4;status();preview(pointer);
  }
  canvas.addEventListener('pointermove',event=>{if(editing)preview(fromEvent(event));});
  canvas.addEventListener('pointerleave',()=>{if(editing)preview(null);});
  canvas.addEventListener('click',event=>{if(editing)place(fromEvent(event));});
  ui.coordinates.onsubmit=e=>{
    e.preventDefault();
    if(editing&&!ui.put.disabled)place({x:ui.left.valueAsNumber,z:ui.forward.valueAsNumber});
  };
  for(const b of buttons)b.onclick=()=>{
    tool=b.dataset.propKind;index=-1;turn=0;status();preview(null);
  };
  ui.turn.onclick=rotate;
  ui.clear.onclick=()=>{if(items().length)commit([]);};
  ui.unplace.onclick=()=>travel(false);
  ui.replaceProp.onclick=()=>travel(true);
  ui.saveField.onclick=()=>saveBlob(fieldBlob(data),'pilab-'+(data.site+1)+'.field.json');
  ui.loadField.onclick=()=>ui.fieldFile.click();
  ui.fieldFile.onchange=async()=>{
    const file=ui.fieldFile.files[0],version=epoch;
    ui.fieldFile.value='';if(!file)return;
    try{
      const incoming=await readField(file);
      if(version!==epoch||!editing)return;
      const obstacles=original(incoming.site).slice();
      for(const item of incoming.items){
        const error=problem(item,obstacles,{...robot(),x:0,z:0});
        if(error){warn('场地与当前机器人或场景冲突，未导入。');return;}
        obstacles.push(propBounds(item));
      }
      openSite(incoming.site);commit(incoming.items);
    }catch(e){if(version===epoch)warn(e.message);}
  };
  return {
    begin(record,defaultSite,saveTerrain){
      epoch++;save=saveTerrain;tool='cone';turn=0;index=-1;editing=grid.visible=false;
      preview(null);history=places.map(()=>({past:[],future:[]}));
      data=copyTerrain(record)??blankTerrain(defaultSite);
      return data.site;
    },
    show(site,env){
      epoch++;world=env;
      const switched=data.site!==site;
      data.site=site;render();if(switched)save(copyTerrain(data));
    },
    activate(on){
      epoch++;editing=grid.visible=on;index=-1;preview(null);status();
    },
    key(e){
      if(!editing||e.altKey||e.isComposing||e.target.closest('input,select,textarea,.sim-console,[contenteditable]'))return false;
      const mod=e.ctrlKey||e.metaKey;
      if(mod&&(e.code==='KeyZ'||e.code==='KeyY'))travel(e.code==='KeyY'||e.shiftKey);
      else if(!mod&&e.code==='KeyR'){if(!e.repeat)rotate();}
      else if(!mod&&e.code==='Escape'&&index>=0){index=-1;preview(null);status();}
      else return false;
      e.preventDefault();return true;
    }
  };
}

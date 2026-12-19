// Render catalogue tiles from the same geometry used in the editor.
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { catalog,mount } from './parts.js';
import { studioLight,v } from './metal.js';
import { kit,kitInfo,part } from './kits.js';
import {devices} from '../library/definitions.js';

export function studioMap(renderer){
  const room=new RoomEnvironment();
  const gen=new T.PMREMGenerator(renderer);
  const target=gen.fromScene(room,.03);
  gen.dispose();room.dispose();
  return target;
}
export function cameraDistance(bounds,camera,direction,pad=1.22){
  const center=bounds.getCenter(v()),s=bounds.getSize(v()).multiplyScalar(.5);
  camera.position.copy(center).add(direction);
  camera.lookAt(center);camera.updateMatrixWorld();
  const inv=camera.quaternion.clone().invert();
  let d=0;
  for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
    const a=v(s.x*x,s.y*y,s.z*z).applyQuaternion(inv);
    d=Math.max(d,a.z+Math.max(Math.abs(a.x)/camera.aspect,Math.abs(a.y))*pad/Math.tan(T.MathUtils.degToRad(camera.fov/2)));
  }
  return Math.max(10,d);
}
export async function renderCatalog(onFrame){
  const r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
  const s=new T.Scene(),cam=new T.PerspectiveCamera(27,1.5,.5,5000);
  const target=studioMap(r);s.environment=target.texture;
  studioLight(s,r);
  const group=new T.Group();s.add(group);
  async function take(k,parts,dir,w,h) {
    r.setSize(w,h,false);
    cam.aspect=w/h;cam.updateProjectionMatrix();
    group.clear();
    for(const p of parts)group.add(mount(p));
    const bounds=new T.Box3().setFromObject(group);
    const c=bounds.getCenter(v());
    const dist=cameraDistance(bounds,cam,dir,.99);
    cam.position.copy(c).addScaledVector(dir.normalize(),dist);cam.lookAt(c);
    r.render(s,cam);
    // Fit the actual silhouette incl. irregular geometries and angled arms.
    const scratch=document.createElement('canvas');scratch.width=w;scratch.height=h;
    const ctx=scratch.getContext('2d',{willReadFrequently:true});ctx.drawImage(r.domElement,0,0);
    const a=ctx.getImageData(0,0,w,h).data;
    let x0=w,y0=h,x1=0,y1=0;
    for(let i=3;i<a.length;i+=4)if(a[i]>35){
      const j=(i-3)/4, x=j%w,y=(j-x)/w;x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
    }
    if(x1<=x0||y1<=y0)throw Error('No geometry '+k);
    const scale=Math.max((x1-x0)/w,(y1-y0)/h)*1.11;
    cam.setViewOffset(w,h,(x0+x1-w*scale)*.5,(y0+y1-h*scale)*.5,w*scale,h*scale);
    r.render(s,cam);cam.clearViewOffset();
    await onFrame(k,r.domElement.toDataURL('image/webp',.91),w,h);
  }
  for(const k of Object.keys(catalog)){
    const m=devices[k];
    const d=m?.port==='wheel'?v(1.4,.65,.84):m?.cat===3?v(.66,.69,1.5):
      m&&[4,6,7,8,9,10,11,12,15,16,17].includes(m.cat)?v(.69,1.74,1.3):
      ['pi','s3mini','c3mini','s3wroom','lolin32'].includes(k)?v(.5,1.8,1.5):
      ['camera','sonar','bumper','gimbal','pan'].includes(k)?v(.55,.54,1.2):
      k==='wheel'||k==='steer'||k==='omni'||k==='leg'||k==='track'?v(1.4,.65,.84):v(1,1.03,1.15);
    await take(k,[part(k)],d,216,146);
  }
  for(const [id] of kitInfo)await take(id,kit(id).parts,v(1.1,.85,1.25),400,256);
  target.dispose();r.dispose();
}

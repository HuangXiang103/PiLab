import * as T from 'three';
import {zlibSync} from 'three/addons/libs/fflate.module.js';

const width=160,height=120,interval=300;
const toROS=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().set(
  0,0,1,0, 1,0,0,0, 0,1,0,0, 0,0,0,1));
const optical=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI);

export function aimCamera(camera,sensor){
  sensor.eye.getWorldPosition(camera.position);
  camera.up.set(0,1,0).applyQuaternion(sensor.eye.getWorldQuaternion(new T.Quaternion()));
  camera.lookAt(sensor.aim.getWorldPosition(new T.Vector3()));
}

// Render from the mounted lens, never from the operator's orbit controls or the DOM.
// Each part stays below the local ROS transport's 16 kB message limit.
export function rosCamera(renderer,scene,robot){
  const camera=new T.PerspectiveCamera(68,width/height,.007,80);
  const rt=new T.WebGLRenderTarget(width,height,{colorSpace:T.SRGBColorSpace});
  const rgba=new Uint8Array(width*height*4),pixels=new Uint8Array(width*height*3);
  let serial=0,last=-Infinity;
  return (now,sensor,connection)=>{
    if(!sensor||now-last<interval||!connection?.sendCamera)return;
    last=now;
    aimCamera(camera,sensor);
    const prev=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate;
    const near=scene.fog.near,far=scene.fog.far;
    try{
      scene.fog.near=8;scene.fog.far=23;
      renderer.shadowMap.autoUpdate=false;
      renderer.setRenderTarget(rt);renderer.render(scene,camera);
      renderer.readRenderTargetPixels(rt,0,0,width,height,rgba);
    }finally{
      renderer.setRenderTarget(prev);renderer.shadowMap.autoUpdate=shadows;
      scene.fog.near=near;scene.fog.far=far;
    }
    for(let y=0,o=0;y<height;y++){
      for(let i=(height-1-y)*width*4,end=i+width*4;i<end;i+=4){
        pixels[o++]=rgba[i];pixels[o++]=rgba[i+1];pixels[o++]=rgba[i+2];
      }
    }
    const inv=robot.quaternion.clone().invert();
    const p=camera.position.clone().sub(robot.position).applyQuaternion(inv);
    const q=toROS.clone().multiply(inv).multiply(camera.quaternion).multiply(optical).normalize();
    const data=zlibSync(pixels,{level:1});
    let raw='';
    for(let i=0;i<data.length;i+=8000)raw+=String.fromCharCode(...data.subarray(i,i+8000));
    connection.sendCamera(++serial,btoa(raw),[p.z,p.x,p.y,...q.toArray()]);
  };
}

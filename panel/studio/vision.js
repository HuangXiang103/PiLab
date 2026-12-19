import * as T from 'three';
const {clamp}=T.MathUtils,{cos,sin}=Math,TAU=2*Math.PI;
// Segment actual rendered pixels. Use 4-connected components, with no world coordinates.
export function detector() {
  const canvas=document.createElement('canvas'), w=192;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  canvas.width=w;
  return source=>{
    const h=clamp(Math.round(w*source.height/source.width),48,280);
    if(canvas.height!==h)canvas.height=h;
    ctx.drawImage(source,0,0,w,h);
    const data=ctx.getImageData(0,0,w,h).data;
    const mask=new Uint8Array(w*h), queue=new Int32Array(w*h);
    for(let i=0;i<mask.length;i++) {
      const r=data[i*4];
      mask[i]=r>162 && r>2.15*data[4*i+1] && r>1.7*data[4*i+2];
    }
    let best=null;
    for(let i=0;i<mask.length;i++) if(mask[i]) {
      let n=1, sx=0, sy=0, left=w,top=h,right=0,bottom=0;
      queue[0]=i;mask[i]=0;
      for(let k=0;k<n;k++){
        const j=queue[k],x=j%w,y=(j-x)/w;
        sx+=x;sy+=y;
        left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
        for(const neighbor of [x>0?j-1:-1,x<w-1?j+1:-1,j-w,j+w]){
          if(mask[neighbor]){mask[neighbor]=0;queue[n++]=neighbor;}
        }
      }
      if(n>=8 && (!best || n>best.n))best={n,left:left/w,top:top/h,width:(right-left+1)/w,
        height:(bottom-top+1)/h,x:(sx/n+.5)/w,y:(sy/n+.5)/h};
    }
    return best;
  };
}

export function radar(canvas,scan) {
  const ctx=canvas.getContext('2d'), radius=115;
  ctx.setTransform(1,0,0,1,135,135);ctx.clearRect(-135,-135,270,270);
  ctx.lineWidth=1.6;ctx.strokeStyle='#d7fff32a';
  for(const r of [38,76,radius]){ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.stroke();}
  ctx.beginPath();ctx.moveTo(-radius,0);ctx.lineTo(radius,0);ctx.moveTo(0,-radius);ctx.lineTo(0,radius);ctx.stroke();
  ctx.beginPath();
  scan.forEach((d,i)=>{const a=i*TAU/scan.length,r=radius*Math.min(d/6,1);ctx.lineTo(-sin(a)*r,-cos(a)*r);});
  ctx.closePath();ctx.fillStyle='#52dfae2c';ctx.fill();ctx.strokeStyle='#5ee4b5';ctx.lineWidth=2;ctx.stroke();
  for(let i=0;i<scan.length;i++) {
    const a=i*TAU/scan.length,r=radius*Math.min(scan[i]/6,1);
    ctx.fillStyle=scan[i]<.7?'#ffb24d':'#9dffdd';
    ctx.beginPath(); ctx.arc(-sin(a)*r,-cos(a)*r,2.5,0,TAU);ctx.fill();
  }
  ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(-10,10);ctx.lineTo(0,5);ctx.lineTo(10,10);ctx.fill();
}

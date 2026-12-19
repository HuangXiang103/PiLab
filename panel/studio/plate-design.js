// All dimensions are in mm. Coordinates match the assembly (Y up, Z forward).
export const patterns=[
  ['Pi 4B · 58 × 49',58,49,2.8,6,12],
  ['90 × 54',90,54,3.2,7,10],
  ['30.5 × 30.5',30.5,30.5,3.2,6,6],
  ['20 × 20',20,20,2.2,5,6],
  ['双孔',32,0,3.2,0,0],
  ['单孔',0,0,3.2,0,0]
];
export const pattern=(index=0)=>{
  const [,pitchX,pitchZ,bore,outer,rise]=patterns[index];
  return {pitchX,pitchZ,bore,outer,rise,x:0,z:0};
};
export const plateDefault=()=>({width:120,depth:80,height:4,round:6,sets:[pattern()]});
const range=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
const fixed=n=>Number(n.toFixed(4));
const around=(center,span)=>span?[center-span/2,center+span/2]:[center];
export function plateDetails(input){
  const {width,depth,height,round,sets}=input??{};
  if(!range(width,10,1000)||!range(depth,10,1000)||!range(height,.5,80)||
      !range(round,0,Math.min(width,depth)/2-.1)||round>0&&round<.1||
      !Array.isArray(sets)||sets.length<1||sets.length>6)
    throw Error('板宽和板长须为 10–1000 mm，厚度 0.5–80 mm，圆角须小于短边一半。');
  const holes=[],groups=[];
  let volume=(width*depth-(4-Math.PI)*round*round)*height,solids=1,high=0;
  for(const s of sets){
    const {pitchX,pitchZ,x,z,bore,rise,outer}=s??{};
    if(!range(pitchX,0,1000)||!range(pitchZ,0,1000)||!range(x,-500,500)||!range(z,-500,500)||
       !range(bore,.5,100)||!range(rise,0,150)||!range(outer,0,160))
      throw Error('请填写有效的孔位、孔径和支柱尺寸。');
    if(rise>0&&(rise<.5||outer<bore+1))throw Error('支柱高度至少 0.5 mm，外径须比孔径大 1 mm 或以上。');
    const radius=(rise>0?outer:bore)/2;
    const group=groups.length;groups.push({x,z,pitchX,pitchZ,bore,rise,outer});
    for(const a of around(x,pitchX))for(const b of around(z,pitchZ)){
      // Signed distance to the outer rounded rectangle, including a 0.5 mm web.
      const u=Math.abs(a)-width/2+round,v=Math.abs(b)-depth/2+round;
      const gap=round-Math.hypot(Math.max(0,u),Math.max(0,v))-Math.min(Math.max(u,v),0);
      if(gap<radius+.5-1e-7)throw Error('孔或支柱过于靠近边缘。请缩小孔距或增大底板。');
      if(holes.some(p=>Math.hypot(p.x-a,p.z-b)<p.radius+radius+.5-1e-7))
        throw Error('孔位或支柱重叠。请调整中心坐标，至少保留 0.5 mm 间隔。');
      holes.push({x:a,z:b,bore,outer,rise,radius,group});
      volume-=Math.PI*bore**2/4*height;
      if(rise>0){
        volume+=Math.PI*(outer**2-bore**2)/4*rise;
        solids++;high=Math.max(high,rise);
      }
    }
  }
  return {spec:{width,depth,height,round,sets:groups},holes,volume,solids,high:height+high};
}
export function drillCSV(spec){
  const {holes}=plateDetails(spec);
  return ['hole,group,x_left_mm,z_forward_mm,diameter_mm,spacer_od_mm,spacer_height_mm',
    ...holes.map((p,i)=>[i+1,p.group+1,p.x,p.z,p.bore,p.rise?p.outer:0,p.rise].map(fixed).join(','))].join('\r\n')+'\r\n';
}
export function plateDXF(spec){
  const {holes}=plateDetails(spec),{width,depth,round:r}=spec;
  const a=width/2,b=depth/2;
  const rows=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,0,'ENDSEC',
    0,'SECTION',2,'ENTITIES'];
  const line=(x,z,u,v)=>rows.push(0,'LINE',8,'PROFILE',10,x,20,z,30,0,11,u,21,v,31,0);
  line(-a+r,-b,a-r,-b);line(a,-b+r,a,b-r);
  line(a-r,b,-a+r,b);line(-a,b-r,-a,-b+r);
  if(r)for(const [x,z,start] of [[a-r,b-r,0],[-a+r,b-r,90],[-a+r,-b+r,180],[a-r,-b+r,270]]){
    rows.push(0,'ARC',8,'PROFILE',10,x,20,z,30,0,40,r,50,start,51,start+90);
  }
  for(const p of holes)rows.push(0,'CIRCLE',8,'DRILL',10,p.x,20,p.z,30,0,40,p.bore/2);
  rows.push(0,'ENDSEC',0,'EOF');
  return rows.map(v=>typeof v==='number'?fixed(v):v).join('\r\n')+'\r\n';
}

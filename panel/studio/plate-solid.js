import {plateDetails} from './plate-design.js';

// Build in XY first. Rotate to studio coordinates after drilling so the STEP
// and the scene agree on the Z direction of asymmetric patterns.
export function plateStep(kernel,input){
  const {spec,holes,volume,solids,high}=plateDetails(input);
  const {width:w,depth:d,height:h,round}=spec,k=kernel;
  const move=(shape,x,y,z)=>k.translate(shape,x,y,z);
  const up=shape=>k.rotate(shape,{point:{x:0,y:0,z:0},direction:{x:1,y:0,z:0}},-Math.PI/2);
  let body=move(k.makeBox(w,d,h),-w/2,-d/2,0);
  if(round){
    const edges=k.getSubShapes(body,'edge').filter(edge=>{
      const b=k.getBoundingBox(edge);return b.zmax-b.zmin>h*.8;
    });
    body=k.fillet(body,edges,round);
  }
  const tools=holes.map(p=>move(k.makeCylinder(p.bore/2,h+2),p.x,-p.z,-1));
  body=k.cut(body,k.makeCompound(tools));
  const doc=k.createXCAFDocument();
  const metal=[.17,.28,.43],brass=[.91,.60,.21];
  try{
    doc.setLengthUnit('mm');
    doc.addShape(up(body),{name:'Base plate',color:metal});
    const stock=new Map();
    for(const [i,p] of holes.entries()){
      if(!p.rise)continue;
      const key=[p.outer,p.rise,p.bore].join('/');
      if(!stock.has(key)){
        const ring=k.cut(k.makeCylinder(p.outer/2,p.rise),move(k.makeCylinder(p.bore/2,p.rise+2),0,0,-1));
        stock.set(key,ring);
      }
      const component=up(move(stock.get(key),p.x,-p.z,h));
      doc.addShape(component,{name:'Spacer '+(i+1),color:brass});
    }
    const text=doc.exportSTEP({schema:'AP214'});
    // Exercise the exchange path, not only the pre-export in-memory shape.
    const check=k.importStep(text),box=k.getBoundingBox(check);
    if(!k.isValid(check)||k.getSubShapes(check,'solid').length!==solids||
       Math.abs(k.getVolume(check)-volume)>Math.max(.001,volume*.00001)||
       Math.abs(box.xmax-box.xmin-w)>.001||Math.abs(box.zmax-box.zmin-d)>.001||
       Math.abs(box.ymax-box.ymin-high)>.001)throw Error('STEP geometry verification failed');
    return text;
  }finally{doc.close();}
}

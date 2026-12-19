// One reviewed upstream revision. The project does not bundle vendor assets.
export const revision='37e8cf528f1e2bded0cd615b63b7b66b6881b3cc';
export const repo='https://github.com/unitreerobotics/unitree_ros';
export const assets=[
  ['LICENSE',1558,'84aac59fd3246e3ddc49d1387644e8fcf43b0def4f0b9fe687f372e90446df2d'],
  ['urdf/go2_description.urdf',27441,'7d19fe48e2e689ee1a032ab99f2a4a8b671d87e73de48d3e65811682a5b48b9e'],
  ['dae/base.dae',10727399,'e52bebbb5c7ff1f6aedee620c9b5b349f6e965360ecc63a9bb743eeff2d0be64'],
  ['dae/calf.dae',1125517,'29872fa1a435b92bc2b395fdfa7f0aee26101db3c494681896bd4ef24ee7883c'],
  ['dae/calf_mirror.dae',1125457,'79c66be7ed06760bd5001c067a1fb0ac517f639d8b1a5f89be471903b3f359e1'],
  ['dae/foot.dae',506988,'ffbd95fd641866ce9bd277aa249b92dafc9148d70131fa2c52709a35ce5b710b'],
  ['dae/hip.dae',4666421,'8735e10617afe252cef0844c1d139d15bc6d4c653660d742fea9fe05c2704d8f'],
  ['dae/thigh.dae',3884136,'a622381ae308897ff143b8bbf02f075457c342b22984205040424a5a983246fa'],
  ['dae/thigh_mirror.dae',3896575,'c7bae0b0565c2aa4b7cc15a538d795e9153e0f10c821cc18429e92693172bdc6']
];
export const sourceURL=path=>'https://raw.githubusercontent.com/unitreerobotics/unitree_ros/'+revision+'/'+(path==='LICENSE'?'':'robots/go2_description/')+path;
export const prefixes=['FL','FR','RL','RR'];
export const neutral=[0,.8,-1.6];
export const axes=['hip','thigh','calf'];
export const home=Object.fromEntries(prefixes.flatMap(leg=>axes.map((axis,i)=>[leg+'_'+axis+'_joint',neutral[i]])));
export const label='Unitree Go2';
export const fileName='Unitree-Go2.zip';
export async function matchesDigest(bytes,expected){
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')===expected;
}
export async function verifiedLicense(bytes){
  const [,size,digest]=assets[0];
  if(!bytes||bytes.length<size)return '';
  const tail=bytes.subarray(bytes.length-size);
  return await matchesDigest(tail,digest)?new TextDecoder().decode(tail):'';
}
export async function assemble(read,progress=()=>{}){
  const files={},queue=[...assets];
  const bytes=s=>new TextEncoder().encode(s);
  let done=0;
  async function next(){
    while(queue.length){
      const [path,size,expected]=queue.shift();
      const data=await read(path,sourceURL(path),size);
      if(data.length!==size||!await matchesDigest(data,expected))throw Error('SHA-256 · '+path);
      files['go2_description/'+path]=data;
      progress(++done,assets.length,path);
    }
  }
  await Promise.all(Array.from({length:3},next));
  files['go2_description/config/home.json']=bytes(JSON.stringify(home,null,2));
  files['go2_description/PiLab.txt']=bytes('Source: '+repo+'/tree/'+revision+'/robots/go2_description\nSee LICENSE. The original URDF and COLLADA meshes are unmodified. PiLab adds config/home.json for offline kinematics. No real robot commands.\n');
  return files;
}

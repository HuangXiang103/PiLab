// Read a user's text source without silently replacing malformed UTF-8.
export async function localText(file,limit,tooLarge,invalid){
  if(file.size>limit)throw Error(tooLarge);
  const bytes=await file.arrayBuffer();
  let text;
  try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
  catch{throw Error(invalid);}
  if(text.includes('\0'))throw Error(invalid);
  return text.replace(/\r\n?/g,'\n');
}

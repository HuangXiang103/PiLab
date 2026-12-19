import {phrases} from './en.js';
import {englishNames,shortSections,sectionNames} from '../library/names.js';
import {sections,sectionTitles} from '../library/definitions.js';

// CAD names, wire IDs, ROS topics and protocol payloads stay in their original
// format. Localize presentation only, including labels generated after startup.
const dictionary=new Map(Object.entries(phrases));
const han=/[\u3400-\u9fff]/;
for(let i=0;i<sections.length;i++){
  if(i<6)dictionary.set(sections[i],shortSections[i]);
  dictionary.set(sectionTitles[i],sectionNames[i]);
}
let substitutions;
function registerParts(catalog){
  for(const [key,p] of Object.entries(catalog)){
    if(englishNames[key]&&han.test(p.name))dictionary.set(p.name,englishNames[key]);
  }
  const keys=[...dictionary.keys()].filter(k=>k&&han.test(k)).sort((a,b)=>b.length-a.length);
  substitutions=new RegExp(keys.map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g');
}
let language='zh-CN';
export const locale=()=>language;
function translate(source){
  if(!han.test(source))return source;
  const value=source.trim();
  if(dictionary.has(value))return source.replace(value,()=>dictionary.get(value));
  // Dynamic counters and interpolated status labels reuse their static phrases.
  const bits=value.split(/([\u3000]+)/);
  const words=bits.map(s=>s.replace(substitutions,(key,index)=>{
    let word=dictionary.get(key);
    if(/[\w)]/.test(s.charAt(index-1))&&/^\w/.test(word))word=' '+word;
    if(/[\w,.]$/.test(word)&&/[\w\u3400-\u9fff]/.test(s.charAt(index+key.length)))word+=' ';
    return word;
  })).join('  ').replace(/　/g,'').replace(/，/g,', ').replace(/。/g,'.').replace(/：/g,': ')
    .replace(/「/g,'“').replace(/」/g,'”').replace(/ +([.,])/g,'$1');
  return source.replace(value,()=>words);
}
export const t=value=>language==='en'?translate(String(value)):value;
export const displayName=p=>p.customName||p.file||p.kind==='file'?p.name:t(p.name);

// Keep originals with their nodes. Replacing a view discards its translations
// via WeakMap. If a renderer updates the same element, learn the new source.
const history=new WeakMap();
const attrs=['placeholder','aria-label','title','alt'];
const raw='script,style,textarea,.xterm,[data-verbatim],.rx-screen,.m-tx,.m-data,.m-wheel';
const buttons='[data-lang]';
function refresh(node,field,source,set){
  if(source==null)return;
  let data=history.get(node);
  if(!data&&!han.test(source))return;
  if(!data)history.set(node,data={});
  let record=data[field];
  if(!record||record.last!==source)record=data[field]={zh:source};
  const result=t(record.zh);
  record.last=result;
  if(result!==source)set(result);
}
function localize(node){
  if(node.nodeType===Node.TEXT_NODE){
    if(!node.parentElement||node.parentElement.closest(raw))return;
    if(!history.has(node)&&!han.test(node.data))return;
    refresh(node,'text',node.data,s=>node.data=s);
    return;
  }
  if(node.nodeType!==Node.ELEMENT_NODE||node.closest(raw))return;
  for(const key of attrs){
    if(node.hasAttribute(key))refresh(node,key,node.getAttribute(key),s=>node.setAttribute(key,s));
  }
  if(node.matches('input[data-default-name]')&&document.activeElement!==node){
    const zh=node.dataset.defaultName;
    if(node.value===zh||node.value===translate(zh))node.value=t(zh);
  }
}
function subtree(start){
  if(start.nodeType===Node.TEXT_NODE){localize(start);return;}
  if(start.nodeType!==Node.ELEMENT_NODE||start.closest(raw))return;
  const walk=document.createTreeWalker(start,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT,
    node=>node.nodeType===Node.ELEMENT_NODE&&node.matches(raw)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT);
  localize(start);
  while(walk.nextNode())localize(walk.currentNode);
}
export function installLanguage(catalog){
  registerParts(catalog);
  const watcher=new MutationObserver(changes=>{
    const added=new Set();
    for(const change of changes){
      if(change.type==='childList'){
        for(const node of change.addedNodes)if(node.isConnected)added.add(node);
      }else if(change.target.isConnected)localize(change.target);
    }
    for(const node of added)if(!added.has(node.parentNode))subtree(node);
  });
  function apply(next){
    watcher.disconnect();
    language=next==='en'?'en':'zh-CN';
    document.documentElement.lang=language;
    for(const b of document.querySelectorAll(buttons)){
      b.setAttribute('aria-pressed',String(b.dataset.lang===language));
    }
    subtree(document.documentElement);
    if(language==='en')watcher.observe(document.documentElement,{childList:true,subtree:true,
      characterData:true,attributes:true,attributeFilter:attrs});
    try{localStorage.setItem('pilab.locale',language);}catch{}
    window.dispatchEvent(new CustomEvent('pilab-language',{detail:language}));
  }
  document.querySelectorAll(buttons).forEach(b=>b.onclick=()=>{
    if(b.dataset.lang!==language)apply(b.dataset.lang);
  });
  let saved;
  try{saved=localStorage.getItem('pilab.locale');}catch{}
  apply(saved);
}

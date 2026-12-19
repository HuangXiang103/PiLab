import {basicSetup} from 'codemirror';
import {EditorView,keymap} from '@codemirror/view';
import {EditorState,Prec} from '@codemirror/state';
import {cpp} from '@codemirror/lang-cpp';
import {python} from '@codemirror/lang-python';
import {json} from '@codemirror/lang-json';
import {shell} from '@codemirror/legacy-modes/mode/shell';
import {yaml} from '@codemirror/legacy-modes/mode/yaml';
import {cmake} from '@codemirror/legacy-modes/mode/cmake';
import {oneDark} from '@codemirror/theme-one-dark';
import {indentWithTab} from '@codemirror/commands';
import {indentUnit,StreamLanguage} from '@codemirror/language';
import {openSearchPanel} from '@codemirror/search';

const chinese={
  'Find':'查找','Replace':'替换','Search':'查找','Go to line':'跳转到行','go':'转到',
  'next':'下一个','previous':'上一个','all':'全部','match case':'区分大小写','regexp':'正则',
  'by word':'完整单词','replace':'替换','replace all':'全部替换','close':'关闭',
  'on line':'行','current match':'当前匹配','Fold line':'折叠行','Unfold line':'展开行',
  'Folded lines':'折叠的行','No diagnostics':'无诊断结果','Completions':'补全'
};
function syntax(file){
  if(file.endsWith('.py'))return python();
  if(file.endsWith('.json'))return json();
  if(/\.(sh|bash)$/.test(file))return StreamLanguage.define(shell);
  if(/\.(yml|yaml)$/.test(file))return StreamLanguage.define(yaml);
  if(/(CMakeLists\.txt|\.cmake)$/.test(file))return StreamLanguage.define(cmake);
  if(/\.(c|cc|h|s|cpp|cxx|hpp|ino|dts|dtsi|dtso|ld)$/i.test(file))return cpp();
  return [];
}
export function createCodeEditor(parent,{body,language,change,cursor,save,build,file='firmware.c',label}){
  const extensions=[basicSetup,syntax(file),oneDark,EditorState.tabSize.of(4),indentUnit.of(/(makefile|\.mk)$/i.test(file)?'\t':'    '),
    EditorState.phrases.of(language==='en'?{}:chinese),
    EditorView.contentAttributes.of({spellcheck:'false','aria-label':label||(language==='en'?'Firmware source':'固件源码')}),
    Prec.highest(keymap.of([{key:'Mod-s',run:()=>{save();return true;}},
      {key:'Mod-Enter',run:()=>{build();return true;}},indentWithTab])),
    EditorView.updateListener.of(update=>{
      if(update.docChanged)change(update.state.doc.toString());
      if(update.docChanged||update.selectionSet){
        const pos=update.state.selection.main.head,line=update.state.doc.lineAt(pos);
        cursor(line.number,pos-line.from+1,update.state.doc.lines);
      }
    })];
  const view=new EditorView({parent,doc:body,extensions});
  cursor(1,1,view.state.doc.lines);
  return {
    focus:()=>view.focus(),destroy:()=>view.destroy(),find:()=>openSearchPanel(view),
    replace(text){
      view.dispatch({changes:{from:0,to:view.state.doc.length,insert:text},selection:{anchor:0},scrollIntoView:true});
      view.focus();
    }
  };
}

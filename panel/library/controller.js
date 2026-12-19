import {profiles as esp} from '../esp-models.js';
import {devices} from './definitions.js';
import {targets,families,serialPort} from './targets.js';

export const profiles={...esp,...Object.fromEntries(Object.entries(targets).map(([k,p])=>
  [k,{...p,w:devices[k].w,l:devices[k].d}]))};
export const arch=k=>{
  const p=profiles[k];
  if(families[k]==='avr')return p.cpu+' · 8-bit AVR';
  if(families[k]==='pico')return 'RP2040 · '+p.cpu;
  if(families[k]==='stm32')return p.label+' · '+p.cpu.replace('cortex-m','Cortex-M');
  return k==='c3mini'?'ESP32-C3 · RISC-V':k==='lolin32'?'ESP32 · Xtensa':'ESP32-S3 · Xtensa';
};
export const engine=k=>families[k]==='pico'?'RP2040js':profiles[k]?.renode?'Renode':'QEMU';
export const port=serialPort;

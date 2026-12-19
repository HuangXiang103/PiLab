// Shared by the browser and the firmware CLI. Fields are simulation and linker parameters.
export const stmTargets={
 stm32f100:{name:'STM32F100',label:'Discovery',board:'stm32vldiscovery',cpu:'cortex-m3',mhz:24,ram:8,flash:128,series:1},
 stm32f205:{name:'STM32F205',label:'Netduino 2',board:'netduino2',cpu:'cortex-m3',mhz:120,ram:128,flash:1024,series:2},
 stm32f405:{name:'STM32F405',label:'Olimex H405',board:'olimex-stm32-h405',cpu:'cortex-m4',mhz:168,ram:128,flash:1024,series:4},
 stm32l475:{name:'STM32L475',label:'IoT Discovery',board:'b-l475e-iot01a',cpu:'cortex-m4',mhz:4,ram:96,flash:1024,series:5},
 bluepill:{name:'STM32F103',label:'Blue Pill',board:'stm32f103',renode:true,cpu:'cortex-m3',mhz:72,ram:20,flash:64,series:1},
 blackpill:{name:'STM32F411',label:'Black Pill · F4',board:'stm32f4',renode:true,cpu:'cortex-m4',mhz:100,ram:128,flash:512,series:4},
 f407:{name:'STM32F407',label:'Discovery · F4',board:'stm32f4',renode:true,cpu:'cortex-m4',mhz:168,ram:128,flash:1024,series:4},
 h743:{name:'STM32H743',label:'H7 · DTCM',board:'stm32h743',renode:true,cpu:'cortex-m7',mhz:64,ram:128,flash:2048,series:7}
};
export const avrTargets={
  uno:{name:'Arduino UNO R3',cpu:'ATmega328P',board:'uno',mhz:16,ram:2,flash:32},
  nano:{name:'Arduino Nano',cpu:'ATmega328P',board:'uno',mhz:16,ram:2,flash:32},
  mega:{name:'Arduino Mega 2560',cpu:'ATmega2560',board:'mega2560',mhz:16,ram:8,flash:256}
};
export const picoTargets={
  pico:{name:'Pico RP2040',cpu:'Cortex-M0+',board:'RP2040',mhz:125,ram:264,flash:2048},
  picoW:{name:'Pico W',cpu:'Cortex-M0+',board:'RP2040',mhz:125,ram:264,flash:2048}
};
// Kept free of DOM and Node imports for the editor, simulator and host.
export const espKinds=['s3wroom','s3mini','c3mini','lolin32'];
export const targets={...stmTargets,...avrTargets,...picoTargets};
export const families=Object.freeze(Object.fromEntries(
  Object.entries({esp32:espKinds,stm32:Object.keys(stmTargets),avr:Object.keys(avrTargets),pico:Object.keys(picoTargets)})
    .flatMap(([group,keys])=>keys.map(key=>[key,group]))));
export const sourceFile=key=>families[key]==='esp32'?'esp32/pilab/pilab.ino':families[key]+'/app.c';
export const serialPort=key=>families[key]==='stm32'?'USART1':families[key]==='avr'?'USART0':'UART0';
export const boardNote=key=>({
  blackpill:'采用 STM32F4 系列外设模型，按所选芯片配置链接容量。',
  f407:'采用 STM32F4 系列外设模型，按所选芯片配置链接容量。',
  nano:'按 ATmega328P 版本运行，共用 Uno 的芯片模型。',
  picoW:'模拟单核 RP2040 和 UART0，无线网络未仿真。',
  pico:'从 XIP 启动单核 RP2040，跳过 Boot ROM。'
})[key]||'';

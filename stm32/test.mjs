import {start,profiles} from './stm32.mjs';
import {testBoards} from '../test/serial.mjs';
await testBoards(start,profiles,'USART1');

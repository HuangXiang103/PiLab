import {start,profiles} from './avr.mjs';
import {testBoards} from '../test/serial.mjs';
await testBoards(start,profiles,'USART0');

import {start,profiles} from './pico.mjs';
import {testBoards} from '../test/serial.mjs';
await testBoards(start,profiles,'UART0');

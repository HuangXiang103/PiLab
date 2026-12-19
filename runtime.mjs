import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const config=fileURLToPath(new URL('./.state/ssh-port',import.meta.url));
export const sshPort=existsSync(config)?Number(readFileSync(config,'utf8').trim()):2222;
if(!Number.isInteger(sshPort)||sshPort<1024||sshPort>65535)throw Error('Invalid .state/ssh-port');
export const sshOptions=['-F','NUL','-i','.state/dev_key','-o','IdentitiesOnly=yes',
  '-o','StrictHostKeyChecking=yes','-o','UserKnownHostsFile=.state/known_hosts',
  '-o','BatchMode=yes','-o','ConnectTimeout=30','-o','ServerAliveInterval=15',
  '-o','ServerAliveCountMax=3','-o','Port='+sshPort];

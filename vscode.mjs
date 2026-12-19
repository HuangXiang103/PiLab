import {sshPort} from './runtime.mjs';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync,spawn} from 'node:child_process';
import {homedir} from 'node:os';
process.chdir(import.meta.dirname);
const path=resolve('.state').replaceAll('\\','/');
const config=path+'/ssh.config';
writeFileSync(config,[
  'Host pilab',
  '    HostName 127.0.0.1',
  '    Port '+sshPort,
  '    User pi',
  '    IdentityFile "' +path+ '/dev_key"',
  '    UserKnownHostsFile "' +path+ '/known_hosts"',
  '    StrictHostKeyChecking yes',
  '    IdentitiesOnly yes',
  '    ServerAliveInterval 20',
  '    ConnectTimeout 150',''
].join('\n'));
const dir=resolve('.state/vscode-pilab');
mkdirSync(dir+'/User',{recursive:true});
if (!existsSync(dir+'/User/settings.json')) writeFileSync(dir+'/User/settings.json', JSON.stringify({
  'remote.SSH.configFile':config,
  'remote.SSH.path':resolve(process.env.SystemRoot,'System32/OpenSSH/ssh.exe'),
  'remote.SSH.connectTimeout':150,
  'remote.SSH.remotePlatform':{'pilab':'linux'},
  'remote.SSH.localServerDownload':'always',
  'workbench.startupEditor':'none',
  'files.eol':'\n'
},null,2));
if(process.argv[2]==='config')process.exit(0);
const locations=spawnSync('where.exe',['code.cmd'],{encoding:'utf8',windowsHide:true}).stdout.trim().split(/\r?\n/);
const exe=locations.map(p=>resolve(p,'../../Code.exe')).find(p=>existsSync(p));
if (!exe)throw Error('VS Code was not found on PATH.');
spawn(exe,['--user-data-dir',dir,'--extensions-dir',homedir()+'/.vscode/extensions',
  process.argv[2]==='retry'?'--reuse-window':'--new-window','--folder-uri','vscode-remote://ssh-remote+pilab/home/pi/projects'],
  {detached:true,stdio:'ignore'}).unref();

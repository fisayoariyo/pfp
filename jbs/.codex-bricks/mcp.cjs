const fs=require('fs'),cp=require('child_process'),os=require('os'),path=require('path');
const request=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const cfg=fs.readFileSync(path.join(os.homedir(),'.codex/config.toml'),'utf8').split('[mcp_servers.staging-jasetui-org.env]')[1].split(/\r?\n\[/)[0];
const env={...process.env};for(const k of ['WP_API_URL','WP_API_USERNAME','WP_API_PASSWORD'])env[k]=JSON.parse(cfg.match(new RegExp('^'+k+'\\s*=\\s*(.+)$','m'))[1].trim());
const p=cp.spawn('cmd.exe',['/d','/s','/c','npx -y @automattic/mcp-wordpress-remote@latest'],{env,stdio:['pipe','pipe','pipe']});let buf='';
const send=x=>p.stdin.write(JSON.stringify(x)+'\n');
function stop(){try{cp.execFileSync('taskkill',['/PID',String(p.pid),'/T','/F'],{stdio:'ignore'});}catch{}process.exit();}
p.stdout.on('data',x=>{buf+=x;const lines=buf.split('\n');buf=lines.pop();for(const l of lines){let j;try{j=JSON.parse(l);}catch{continue;}if(j.id===1){send({jsonrpc:'2.0',method:'notifications/initialized'});send({jsonrpc:'2.0',id:2,...request});}if(j.id===2){fs.writeFileSync(process.argv[2]+'.result.json',JSON.stringify(j,null,2));console.log(JSON.stringify(j));stop();}}});
p.on('spawn',()=>send({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'Codex',version:'1'}}}));
setTimeout(()=>{console.log('Timeout');stop();},120000);

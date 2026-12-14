// Standalone local sampler. Select PIDs in Chrome Task Manager, never discover
// profiles, browser commands, titles or URLs. No extension permissions required.
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
import {parseArgs} from 'node:util';

const usage='node scripts/process-memory.mjs --browser PID --renderer PID [--gpu PID] [--count 12] [--interval 5]';
function positiveInteger(value,max){
  if(!/^[1-9]\d*$/.test(value)||Number(value)>max)throw Error(usage);
  return Number(value);
}
function options(){
  const {values}=parseArgs({options:{
    browser:{type:'string'},renderer:{type:'string',multiple:true},gpu:{type:'string'},
    count:{type:'string',default:'1'},interval:{type:'string',default:'5'}
  }});
  const targets=new Map();
  for(const role of ['browser','renderer','gpu']){
    for(const raw of [values[role]].flat()){
      if(raw===undefined)continue;
      const pid=positiveInteger(raw,2147483647);
      if(targets.has(pid))throw Error('同じ PID が複数回指定されています。共有プロセスは1回だけ指定してください。');
      targets.set(pid,{role});
    }
  }
  if(!targets.size)throw Error(usage);
  return {targets,count:positiveInteger(values.count,3600),interval:positiveInteger(values.interval,3600)};
}
function command(cmd,args){
  const result=spawnSync(cmd,args,{encoding:'utf8',timeout:10000,windowsHide:true});
  if(result.status!==0)throw Error('Process unavailable');
  return result.stdout.trim();
}
function counters(pid){
  if(process.platform==='linux'){
    const stat=readFileSync('/proc/'+pid+'/stat','utf8');
    const start=stat.slice(stat.lastIndexOf(')')+2).split(' ')[19];
    const status=readFileSync('/proc/'+pid+'/status','utf8');
    const rss=Number(/^VmRSS:\s+(\d+)/m.exec(status)?.[1])*1024;
    let pss=null;
    try{
      const rollup=readFileSync('/proc/'+pid+'/smaps_rollup','utf8');
      const match=/^Pss:\s+(\d+)/m.exec(rollup);
      if(match)pss=Number(match[1])*1024;
    }catch{/* Reading proportional size may require a different OS permission. */}
    return {start,rss,pss};
  }
  if(process.platform==='win32'){
    // pid is parsed as a bounded positive integer before reaching PowerShell.
    const result=command('powershell.exe',['-NoProfile','-NonInteractive','-Command',
      "$ErrorActionPreference='Stop'; $p=Get-Process -Id "+pid+"; Write-Output $p.StartTime.Ticks $p.WorkingSet64 $p.PrivateMemorySize64"]);
    const [start,rss,commit]=result.split(/\s+/);
    return {start,rss:Number(rss),commit:Number(commit)};
  }
  const [rss,...start]=command('ps',['-p',String(pid),'-o','rss=,lstart=']).split(/\s+/);
  return {start:start.join(' '),rss:Number(rss)*1024};
}
function mib(value){return Number.isFinite(value)?(value/1048576).toFixed(2):'';}
async function main(){
  const {targets,count,interval}=options();
  console.log('utc,role,pid,rssMiB,rssDeltaMiB,pssMiB,privateCommitMiB,status');
  for(let i=0;i<count;i++){
    if(i)await sleep(interval*1000);
    for(const [pid,target] of targets){
      const row=[new Date().toISOString(),target.role,pid];
      try{
        const {start,rss,pss,commit}=counters(pid);
        if(!start||!Number.isFinite(rss))throw Error('unavailable');
        target.start??=start;
        target.initial??=rss;
        if(start!==target.start)throw Error('changed');
        row.push(mib(rss),mib(rss-target.initial),mib(pss),mib(commit),'ok');
      }catch(e){
        row.push('','','','',e.message==='changed'?'pid_changed':'unavailable');
        process.exitCode=1;
        targets.delete(pid);
      }
      console.log(row.join(','));
    }
    if(!targets.size)break;
  }
}
main().catch(e=>{console.error(e.message);process.exitCode=2;});

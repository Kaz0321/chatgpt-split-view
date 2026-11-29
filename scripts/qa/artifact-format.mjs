import fs from 'node:fs';import {spawnSync} from 'node:child_process';
export function validPNG(file){return fs.readFileSync(file).subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));}
export function validateTraces(files){
 if(!files.length)return [];
 const script=`import json,sys,zipfile\nbad=[]\nfor p in json.load(sys.stdin):\n try:\n  with zipfile.ZipFile(p) as z:\n   names=[n for n in z.namelist() if n.endswith('.trace')]\n   assert names and z.testzip() is None\n   records=[json.loads(line) for n in names for line in z.read(n).splitlines() if line]\n   assert any(r.get('type')=='context-options' for r in records)\n   assert any(r.get('type') in ('before','frame-snapshot','screencast-frame') for r in records)\n except Exception:\n  bad.append(p)\nprint(json.dumps(bad))`;
 const r=spawnSync(process.env.PYTHON||'python',['-c',script],{input:JSON.stringify(files),encoding:'utf8',windowsHide:true,timeout:60000});
 if(r.status!==0)throw Error('Trace validation environment failed');return JSON.parse(r.stdout);
}

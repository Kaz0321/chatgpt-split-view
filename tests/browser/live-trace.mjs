import {spawnSync} from 'node:child_process';

export function exportLiveTrace(raw, output, marker, targetURL) {
 const script = `import json,sys,zipfile
raw,output,marker,target=sys.argv[1:]
with zipfile.ZipFile(raw) as source:
 records=[json.loads(line) for name in source.namelist() if name.endswith('.trace') for line in source.read(name).splitlines() if line]
markers=[row for row in records if row.get('type')=='console' and row.get('text')==marker]
if len(markers)!=1 or not markers[0].get('pageId') or not isinstance(markers[0].get('time'),(int,float)):
 raise ValueError('Missing unique target in trace')
page,cutoff=markers[0]['pageId'],markers[0]['time']
calls={snapshot['callId'] for row in records if row.get('type')=='frame-snapshot'
       for snapshot in [row['snapshot']] if snapshot.get('pageId')==page and snapshot.get('isMainFrame')
       and snapshot.get('frameUrl')==target and 'callId' in snapshot}
starts={row['callId'] for row in records if row.get('type')=='before'
        and row.get('callId') in calls and row.get('startTime',cutoff)<cutoff}
completed={row['callId'] for row in records if row.get('type')=='after'
           and row.get('callId') in starts and row.get('endTime',cutoff)<cutoff and not row.get('error')}
keys={'type','version','origin','browserName','wallTime','monotonicTime','callId','pageId','startTime','endTime','class','method'}
rows=[{key:value for key,value in row.items() if key in keys} for row in records if row.get('type')=='context-options' or (row.get('type') in ('before','after') and row.get('callId') in completed)]
if not completed or not any(row.get('type')=='context-options' for row in rows):
 raise ValueError('Incomplete target trace')
with zipfile.ZipFile(output,'w',zipfile.ZIP_DEFLATED) as result:
 result.writestr('trace.trace',''.join(json.dumps(row)+'\\n' for row in rows))
`;
 const result=spawnSync(process.env.PYTHON||(process.platform==='win32'?'python':'python3'),['-c',script,raw,output,marker,targetURL],{encoding:'utf8',timeout:60000,windowsHide:true});
 if(result.status!==0)throw Error('EVIDENCE_CAPTURE_FAILED: scoped LIVE trace unavailable');
}

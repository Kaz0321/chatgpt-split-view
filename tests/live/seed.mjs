import fs from 'node:fs';import {expect} from '@playwright/test';import {NativeSite,SITE,checkURL} from './native.mjs';
export async function seedFixtures(session,configFile){
 const config=session.config;if(config.fixtures)return config.fixtures;
 if(config.seedPending)throw Error('OUTCOME_UNKNOWN: inspect the recorded synthetic seed action before resuming; do not create it again');
 const save=()=>fs.writeFileSync(configFile,JSON.stringify(config,null,2));
 const fixtures=config.fixturesProgress||{createdAt:new Date().toISOString(),prefix:config.syntheticPrefix,chats:{},projects:[]};config.fixturesProgress=fixtures;save();
 const pending=action=>{config.seedPending={action,at:new Date().toISOString()};save();};
 const resolved=()=>{config.seedPending=null;save();};
 async function chat(key,start){
  const marker=config.syntheticPrefix+' '+key;
  const state=fixtures.chats[key]||(fixtures.chats[key]={title:marker});save();
  const target=state.url||start;checkURL(target);
  if((state.url||state.complete)&&(!state.url||!state.firstSent))throw Error('OUTCOME_UNKNOWN: conversation has no completed synthetic seed action');
  await session.page.goto(target,{waitUntil:'domcontentloaded'});
  const site=new NativeSite(session.page,async()=>{if(session.page.url()!==(state.url||target))throw Error('OUTCOME_UNKNOWN: synthetic seed target changed');},(kind,value)=>session.recordAction(kind,value));
  if(session.page.url()!==target)throw Error('OUTCOME_UNKNOWN: synthetic seed URL changed');
  await site.authenticated();
  if(state.url&&await site.messageCount(marker+' first message. Reply with ACK only.')!==1){
   throw Error('OUTCOME_UNKNOWN: synthetic conversation ownership not observed');
  }
  if(state.complete)return state;
  if(!state.firstSent){
   pending('send '+marker);await site.input(marker+' first message. Reply with ACK only.');await site.send(marker+' first message. Reply with ACK only.');
   await session.page.waitForURL(url=>url.origin===SITE&&/\/c\/[\w-]+/.test(url.pathname));await expect.poll(()=>site.messageCount(marker+' first message. Reply with ACK only.')).toBe(1);
   state.url=session.page.url();state.firstSent=true;resolved();
  }
  await expect(session.page.getByRole('button',{name:/^(Stop generating|生成を停止する)$/})).toBeHidden();
  if(!state.secondSent){pending('send '+marker+' second');await site.input(marker+' later message. Reply with ACK only.');await site.send(marker+' later message. Reply with ACK only.');await expect.poll(()=>site.messageCount(marker+' later message. Reply with ACK only.')).toBe(1);state.secondSent=true;resolved();}
  if(!state.renamed){pending('rename '+marker);await site.rename(marker);state.renamed=true;resolved();}
  state.messages=await session.page.locator('[data-message-author-role]').allTextContents();state.userMessages=await site.messages();state.complete=true;save();return state;
 }
 fixtures.chats.normal=await chat('normal',SITE+'/');fixtures.chats.other=await chat('other',SITE+'/');
 for(const suffix of ['alpha','beta']){
  const name=config.syntheticPrefix+' project '+suffix;
  let project=fixtures.projects.find(p=>p.suffix===suffix);if(!project){project={suffix,title:name,resource:'sv-qa-'+suffix+'.txt'};fixtures.projects.push(project);save();}
  if(!project.url){
   await session.page.goto(SITE+'/',{waitUntil:'domcontentloaded'});const create=session.page.getByRole('button',{name:/^(New project|新しいプロジェクト|プロジェクトを作成)$/});if(await create.count()!==1)throw Error('SITE_CHANGED: project creation entry unavailable');await create.click();const dialog=session.page.getByRole('dialog');
   const input=dialog.getByRole('textbox');if(await input.count()!==1)throw Error('SITE_CHANGED: unique project name input unavailable');await input.fill(name);
   pending('create project '+name);await dialog.getByRole('button',{name:/^(Create project|プロジェクトを作成)$/}).click();await session.page.waitForURL(url=>url.origin===SITE&&/\/g\/g-p-[\w-]+\/project/.test(url.pathname));project.url=session.page.url();project.id=new URL(project.url).pathname.split('/')[2];resolved();
  }else {checkURL(project.url);await session.page.goto(project.url,{waitUntil:'domcontentloaded'});}
  if(session.page.url()!==project.url||new URL(project.url).pathname!=='/g/'+project.id+'/project'||
     !await session.page.getByRole('heading',{name,exact:true}).isVisible())throw Error('OUTCOME_UNKNOWN: synthetic project ownership not observed');
  if(!project.resourceUploaded){
   const add=session.page.getByRole('button',{name:/^(Add files|Add sources|ファイルを追加|ソースを追加)$/});if(await add.count()!==1)throw Error('SITE_CHANGED: project resource upload unavailable');await add.click();
   const picker=session.page.locator('input[type="file"]');if(await picker.count()!==1)throw Error('SITE_CHANGED: project resource picker unavailable');pending('add synthetic resource '+project.resource);await picker.setInputFiles({name:project.resource,mimeType:'text/plain',buffer:Buffer.from(config.syntheticPrefix+' '+suffix)});await expect(session.page.getByText(project.resource,{exact:true})).toBeVisible();project.resourceUploaded=true;resolved();
  }
  if(suffix==='alpha')fixtures.chats.project=await chat('project',project.url);
 }
 config.fixtures=fixtures;save();return fixtures;
}

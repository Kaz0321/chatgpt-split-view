const test=require('node:test'),assert=require('node:assert/strict'),manifest=require('../extension/manifest.json'),Core=require('../extension/core.js');
test('BOUNDARY manifest grants only local storage and top-frame ChatGPT scope',()=>{
 assert.equal(manifest.manifest_version,3);assert.deepEqual(manifest.permissions,['storage']);assert.equal(manifest.host_permissions,undefined);assert.equal(manifest.externally_connectable,undefined);
 assert.equal(manifest.content_scripts.length,1);assert.deepEqual(manifest.content_scripts[0].matches,['https://chatgpt.com/*']);assert.equal(manifest.content_scripts[0].all_frames,false);
});
test('BOUNDARY malformed and foreign navigation cannot become a conversation',()=>{
 for(const value of [null,{},42,'javascript:alert(1)','data:text/html,hi','file:///C:/test','https://chatgpt.com.evil.test/c/abcdefgh','https://chatgpt.com@evil.test/c/abcdefgh','https://evil.test/c/abcdefgh','http://chatgpt.com/c/abcdefgh'])assert.equal(Core.chatUrl(value),null,String(value));
});

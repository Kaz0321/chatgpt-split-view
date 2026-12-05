/* Native ChatGPT windows retain their own drafts and attachments. */
(() => {
  'use strict';
  if(window!==window.top)return;
  const request=message=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('応答がありません。現在の画面を保持しています。')),10000);
    try{chrome.runtime.sendMessage({type:'CGWW_WINDOW',...message},r=>{clearTimeout(timer);if(chrome.runtime.lastError||!r?.ok)reject(Error(r?.error||'通信できません。現在の画面を保持しています。'));else resolve(r);});}catch(e){clearTimeout(timer);reject(e);}
  });
  window.CGWWDetached={request,boot:(async()=>{
    const match=location.hash.match(/^#cgww-(detached|source)=([a-zA-Z0-9_-]{1,100})$/);
    if(match?.[1]==='source'){
      try{const r=await request({action:'source',token:match[2]});history.replaceState(null,'',location.pathname+location.search);return {workspaceId:r.workspaceId};}
      catch(e){const note=document.createElement('p');note.textContent='元の作業を開けませんでした。'+e.message;note.style='position:fixed;top:8px;right:16px;z-index:2147483647;background:Canvas;color:CanvasText;padding:12px';document.documentElement.append(note);return {blocked:true};}
    }
    let token=match?.[2];
    try{token ||= sessionStorage.getItem('cgww.detachedToken');if(token)sessionStorage.setItem('cgww.detachedToken',token);}catch{/* URL marker still supports the first document. */}
    if(!token)return {};
    // The control belongs with the ChatGPT mark, just like the split-view
    // launcher. A fixed corner card can cover previews, popovers and menus.
    const host=document.createElement('span');host.id='cgww-integrate';
    host.style.cssText='display:inline-flex;flex:0 0 auto;align-self:center;position:static;max-width:100%;vertical-align:middle';
    const shadow=host.attachShadow({mode:'open'});shadow.innerHTML='<style>:host{font:12px system-ui}button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;min-height:32px;margin:0;padding:4px 8px;white-space:nowrap;border:1px solid #9cbce0;border-radius:7px;background:#e8f2ff;color:#174b7a;box-shadow:inset 0 0 0 1px #ffffff80;cursor:pointer}button:hover{background:#dbeeff;border-color:#6f9dca}button:active{background:#cde5fb}button:disabled{opacity:.6;cursor:default}button:focus-visible{outline:2px solid #448af0;outline-offset:2px}p{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}</style><button type="button" aria-label="タブに統合" title="この会話を分割ワークスペースのタブに統合">タブに統合</button><p role="status"></p>';
    const button=shadow.querySelector('button'),status=shadow.querySelector('p');
    const visible=node=>{if(!node)return false;const r=node.getBoundingClientRect();if(r.width<=0||r.height<=0||r.bottom<=0||r.top>=innerHeight)return false;for(let p=node;p;p=p.parentElement){const style=getComputedStyle(p);if(p.hidden||p.inert||p.getAttribute('aria-hidden')==='true'||style.display==='none'||style.visibility==='hidden')return false;}return true;};
    const target=()=>{
      const wordmark=Array.from(document.querySelectorAll('#app-shell-sidebar svg > title,.app-shell-left-panel svg > title,[data-testid="sidebar"] svg > title')).find(title=>{
        const box=title.parentElement?.parentElement;if(title.textContent.trim()!=='ChatGPT'||!visible(box))return false;const r=box.getBoundingClientRect();return r.left<240&&r.top<120&&r.width<200&&r.height<80;
      });
      if(wordmark){const svg=wordmark.parentElement,row=svg.closest('[class~="h-toolbar"]');if(row){let brand=svg;while(brand.parentElement!==row)brand=brand.parentElement;return {parent:row,after:brand};}if(svg.parentElement)return {parent:svg.parentElement,after:svg};}
      const logo=Array.from(document.querySelectorAll('[data-testid="chatgpt-logo"],[data-testid="logo"],a[href="/"],a[href="https://chatgpt.com/"],[aria-label="ChatGPT"]'))
        .map(node=>node.closest('a,button')||node).find(node=>{if(!visible(node))return false;const r=node.getBoundingClientRect(),name=[node.getAttribute('aria-label'),node.getAttribute('title'),node.textContent].filter(Boolean).join(' ');return r.left<240&&r.top<120&&(node.matches('[data-testid="chatgpt-logo"],[data-testid="logo"]')||node.querySelector('[data-testid="chatgpt-logo"],[data-testid="logo"]')||/ChatGPT|ホーム|\bHome\b/i.test(name));});
      if(logo?.parentElement)return {parent:logo.parentElement,after:logo};
      const header=Array.from(document.querySelectorAll('header,[role="banner"]')).find(visible);return header?{parent:header,after:null}:null;
    };
    const mount=()=>{const next=target();if(!next)return;host.style.marginLeft=next.after?'6px':'0';host.style.marginRight='0';if(host.parentElement!==next.parent||(next.after&&host.previousElementSibling!==next.after))next.after?next.parent.insertBefore(host,next.after.nextSibling):next.parent.insertBefore(host,next.parent.firstChild);};
    mount();
    const observer=typeof MutationObserver==='function'?new MutationObserver(mount):null;observer?.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style','hidden','inert','aria-hidden']});
    let busy=false;
    async function integrate(){
      if(busy)return;
      if(!confirm('会話URLを分割ワークスペースのタブに統合します。下書き・添付・生成中の状態は移行しません。このウィンドウは内容確認のため残します。続けますか？'))return;
      busy=true;button.disabled=true;
      try{await request({action:'integrate',token});status.textContent='統合しました。内容を確認してから、このウィンドウを閉じてください。';button.textContent='統合しました';}
      catch(e){status.textContent=e.message;}finally{busy=false;button.disabled=false;}
    }
    button.onclick=integrate;
    chrome.runtime.onMessage.addListener((m,s,reply)=>{if(m?.type==='CGWW_DETACHED_PROBE'&&s.id===chrome.runtime.id&&!s.tab)reply({ok:m.token===token});});
    try{await request({action:'identify',token});}catch(e){status.textContent=e.message;}
    return {detached:true};
  })()};
})();

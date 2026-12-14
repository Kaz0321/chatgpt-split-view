/* User-initiated snapshots only. Keep the latest two numeric reports in this tab. */
(function(root){
  'use strict';
  const bytes=n=>{
    if(!Number.isFinite(n))return '—';
    const unit=n>=1073741824?3:n>=1048576?2:n>=1024?1:0;
    return (n/1024**unit).toLocaleString('ja-JP',{maximumFractionDigits:2})+' '+['B','KiB','MiB','GiB'][unit];
  };
  const count=n=>Number.isFinite(n)?n.toLocaleString('ja-JP'):'—';
  function delta(n,prev,format){
    if(!Number.isFinite(n)||!Number.isFinite(prev))return '';
    const diff=n-prev;
    return (diff>0?'+':diff<0?'−':'±')+format(Math.abs(diff));
  }
  function rows(s){
    if(!s)return [];
    function row(key,name,state,dom,measured,pane){
      const status={unloaded:'未読込',inaccessible:'取得不可',loading:'読込中',truncated:'一部のみ',limit:'上限超過',unavailable:'取得不可'};
      return {key,name,state:[state,status[dom.status]].filter(Boolean).join(' · '),dom,measured,
        draft:pane?(pane.draftCodeUnits+pane.backupCodeUnits):null,
        pixels:dom.imageRGBABytes+dom.canvasRGBABytes};
    }
    function paneRow(p){
      const undo=p===s.undo;
      const state=undo?'復元待ち':!s.enabled?'分割停止中':!p.visible?'退避中':p.folded?'折りたたみ':'表示中';
      const name=undo?'閉じたタブ':'タブ '+p.label.slice(5);
      return row(p.key,name,state,p.frameDOM,s.ua?.byPane?.[p.key],p);
    }
    return [row('main','メイン画面','',s.mainDOM,s.ua?.mainBytes),
      row('controls','拡張の操作部分','',s.extensionDOM,null),...s.panes.map(paneRow),...(s.undo?[paneRow(s.undo)]:[])];
  }

  function create(shadow,debug){
    const supported=root.crossOriginIsolated&&typeof root.performance.measureUserAgentSpecificMemory==='function';
    const el=(tag,text,cls)=>{
      const node=document.createElement(tag);
      if(text!==undefined)node.textContent=text;
      if(cls)node.className=cls;
      return node;
    };
    const dialog=el('dialog',undefined,'memory-panel');
    dialog.setAttribute('aria-label','メモリ診断');
    const style=el('style',`
      .memory-panel{pointer-events:auto;color-scheme:light;width:min(1120px,96vw);max-width:96vw;max-height:92dvh;margin:auto;overflow:auto;padding:20px;border:1px solid #c5d3e3;border-radius:14px;background:#fff;color:#19334b;font:13px/1.55 system-ui;box-shadow:0 16px 64px #1234}
      .memory-panel::backdrop{background:#10233e66}
      .memory-panel h2{margin:0;font-size:19px;flex:1}
      .memory-panel header,.memory-panel footer,.memory-panel .meters{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
      .memory-panel button,.memory-panel select{border:1px solid #bccde0;color:#19334b;border-radius:6px;background:white;padding:6px 10px;font:inherit}
      .memory-panel button:hover{background:#edf5ff}
      .memory-panel button.primary{background:#155d9e;color:white;border-color:#155d9e}
      .memory-panel button:disabled{opacity:.55;cursor:default}
      .memory-panel .meters{margin:16px 0;align-items:stretch;font-variant-numeric:tabular-nums}
      .memory-panel .meters div{background:#f0f5fb;border-radius:8px;padding:10px 14px;flex:1 1 150px}
      .memory-panel strong{font-size:18px;display:block}
      .memory-panel .grid{overflow:auto;max-height:45dvh;border:1px solid #d2deeb;border-radius:8px;margin:8px 0}
      .memory-panel table{width:100%;border-spacing:0;white-space:nowrap;font:12px/1.6 system-ui;font-variant-numeric:tabular-nums}
      .memory-panel th,.memory-panel td{padding:8px;text-align:right;border-bottom:1px solid #e6eef6}
      .memory-panel thead th{position:sticky;top:0;background:#e5edf5;z-index:1}
      .memory-panel tr th:first-child{position:sticky;left:0;text-align:left;background:#f3f7fb}
      .memory-panel thead th:first-child{z-index:2}
      .memory-panel tbody tr:hover{background:#f5faff}
      .memory-panel small{display:block;color:#52677f;font-size:12px;font-weight:400}
      .memory-panel p{margin:8px 0;color:#425a71}
      .memory-panel footer span{flex:1}
      .memory-panel textarea{width:100%;height:80px}
    `);
    const header=el('header'),meters=el('div',undefined,'meters'),grid=el('div',undefined,'grid');
    const footer=el('footer'),stamp=el('span'),note=el('p'),status=el('p'),fallback=el('textarea');
    status.setAttribute('role','status');
    fallback.readOnly=true;fallback.hidden=true;fallback.setAttribute('aria-label','診断JSON');
    const refresh=el('button','再計測','primary'),detail=el('button','詳細計測'),close=el('button','閉じる');
    const pin=el('button','比較元に固定'),copy=el('button','診断JSONをコピー'),sort=el('select');
    sort.setAttribute('aria-label','タブの表示順');
    for(const [key,text] of [['order','タブ順'],['measured','割当量順'],['nodes','DOM数順'],['textCodeUnits','文字量順'],['pixels','画像・Canvas容量順']]){
      if(key==='measured'&&!supported)continue;
      const option=el('option',text);option.value=key;sort.append(option);
    }
    header.append(el('h2','メモリ診断'),refresh,detail,close);
    pin.setAttribute('aria-pressed','false');
    footer.append(stamp,sort,pin,copy);
    dialog.append(style,header,meters,footer,grid,note,el('p',
      '画像・Canvas は画素数 × 4 B の目安です。共有画像や未展開分を含み、実際の使用量とは異なります。JS ヒープや割当量と合算しないでください。'),
      el('p','下段は比較元との差です。比較元と今回の数値・状態を JSON にコピーできます。会話名・URL・本文は含みません。'),status,fallback);
    shadow.appendChild(dialog);

    let current=null,previous=null,generation=0,pinned=false;
    detail.hidden=!supported;
    function cell(parent,value,prev,format){
      const node=el('td',format(value));
      const change=delta(value,prev,format);
      if(change)node.append(el('small',change));
      parent.append(node);
    }
    function render(){
      const s=current,all=rows(s),old=new Map(rows(previous).map(r=>[r.key,r]));
      const panes=all.slice(2);
      if(sort.value!=='order'){
        const value=r=>r.dom[sort.value]??r[sort.value];
        panes.sort((a,b)=>(Number.isFinite(value(b))?value(b):-1)-(Number.isFinite(value(a))?value(a):-1));
      }
      const held=[...s.panes,...(s.undo?[s.undo]:[])].filter(p=>p.loaded);
      const meter=(name,value,sub)=>{const div=el('div',name);div.append(el('strong',value),el('small',sub));return div;};
      const heapChange=delta(s.heap?.usedBytes,previous?.heap?.usedBytes,bytes);
      const largest=all.filter(r=>Number.isFinite(r.pixels)).sort((a,b)=>b.pixels-a.pixels)[0];
      meters.replaceChildren(
        meter('共有 JS ヒープ（概算）',bytes(s.heap?.usedBytes),[heapChange,'上限 '+bytes(s.heap?.limitBytes)].filter(Boolean).join('  ')),
        meter('読込済みの会話',held.length+' 件','折りたたみ '+s.panes.filter(p=>p.loaded&&p.folded).length+' 件 ・ 復元待ち '+Number(!!s.undo?.loaded)+' 件'),
        !supported?meter('画像・Canvas の目安が最大',bytes(largest?.pixels),largest?.pixels?largest.name:'対象なし'):
        meter('ページ全体の推定量',bytes(s.ua?.totalBytes),'共有・未分類 '+bytes(s.ua?.unattributedBytes)));
      const time=t=>new Date(t).toLocaleTimeString('ja-JP');
      stamp.textContent='計測 '+time(s.at)+(previous?(pinned?'　固定 ':'　前回 ')+time(previous.at):'');
      const table=el('table'),head=table.createTHead().insertRow();
      for(const text of ['対象 / 状態',supported?'ブラウザー割当':'文字の目安','DOM数','発言数','文字数','画像の目安','Canvasの目安','下書き＋退避文字']){
        const th=el('th',text);th.scope='col';head.append(th);
      }
      const body=table.createTBody();
      for(const r of [...all.slice(0,2),...panes]){
        const tr=body.insertRow(),name=el('th',r.name);name.scope='row';
        name.append(el('small',r.state));tr.append(name);
        const prior=old.get(r.key),d=r.dom,past=d.status==='ok'&&prior?.dom.status==='ok'?prior.dom:null;
        if(supported)cell(tr,r.measured,prior?.measured,bytes);
        else cell(tr,d.textCodeUnits*2,past?.textCodeUnits*2,bytes);
        for(const field of ['nodes','messages','textCodeUnits'])cell(tr,d[field],past?.[field],count);
        for(const field of ['imageRGBABytes','canvasRGBABytes'])cell(tr,d[field],past?.[field],bytes);
        cell(tr,r.draft,prior?.draft,count);
      }
      grid.replaceChildren(table);
      note.textContent=(!supported?'このページではタブ別の割当量を取得できません。文字の目安は DOM テキストの UTF-16 換算です。':s.ua?.status==='failed'?'詳細計測に失敗しました。':s.ua?.status==='ok'?'割当量はブラウザーが対象を特定できた分のみです。':'「詳細計測」でブラウザーのメモリ推定値を取得できます。')+
        '「—」は対象外または未取得です。Chrome プロセスの RAM は Chrome のタスク マネージャーで確認してください。';
    }
    function show(sample){
      if(!pinned)previous=current;
      current=sample;
      fallback.hidden=true;fallback.value='';status.textContent='';
      render();
    }
    function quick(){show(debug.memorySnapshot());}
    pin.onclick=()=>{
      pinned=!pinned;
      previous=pinned?current:null;
      pin.textContent=pinned?'固定を解除':'比較元に固定';
      pin.setAttribute('aria-pressed',String(pinned));
      render();
    };
    refresh.onclick=quick;
    sort.onchange=render;
    detail.onclick=async()=>{
      const id=++generation;
      refresh.disabled=detail.disabled=true;
      status.textContent='詳細計測中です。数十秒以上かかる場合があります。閉じても操作を続けられます。';
      try{
        const sample=await debug.memoryDetails();
        if(id===generation)show(sample);
      }finally{
        if(id===generation)refresh.disabled=detail.disabled=false;
      }
    };
    copy.onclick=async event=>{
      if(!event.isTrusted)return;
      const id=generation;
      const text=JSON.stringify({previous,current},null,2);
      try{await navigator.clipboard.writeText(text);if(id!==generation)return;status.textContent='診断JSONをコピーしました。';}
      catch{if(id!==generation)return;fallback.value=text;fallback.hidden=false;fallback.select();status.textContent='選択したJSONを手動でコピーしてください。';}
    };
    close.onclick=()=>dialog.close();
    dialog.onclose=()=>{
      if(dialog.open)return;
      generation++;refresh.disabled=detail.disabled=false;
      grid.replaceChildren();fallback.value='';fallback.hidden=true;
    };
    return {dialog,open(){if(!dialog.open){quick();dialog.showModal();}}};
  }
  root.CGWWMemoryPanel={create};
})(globalThis);

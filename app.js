(() => {
  'use strict';
  const KEY='bidibi.crm.demo.v1', LANG_KEY='bidibi.crm.demo.language';
  const dict=window.CRM_I18N, demoText=window.CRM_DEMO_RECORDS;
  if(!dict?.ko||!dict?.en||!dict?.ru) throw Error('Translations missing');
  const stages={inquiry:'stageInquiry',sample:'stageSample',quote:'stageQuote',won:'stageWon',lost:'stageLost'};
  const buyerStatuses={none:'buyerNone',received:'buyerReceived',customs:'buyerCustoms',missing:'buyerMissing',theft:'buyerTheft',other:'buyerOther'};
  const buyerChannels={personal:'buyerChannelPersonal',whatsapp:'buyerChannelWhatsApp',telegram:'buyerChannelTelegram',email:'buyerChannelEmail',other:'buyerChannelOther'};
  const seed=[
    {id:'demo-1',title:'Acnefri 샘플 테스트',company:'온유 뷰티',contact:'김서연',owner:'BiDiBi 영업',amountKRW:4800000,stage:'sample',nextAction:'샘플 사용 피드백 확인',dueDate:'2026-12-14',closedDate:'',buyerStatus:'theft',buyerMessage:'구매자가 샘플 배송 중 도난 가능성을 신고함. 배송사 확인 필요.',buyerChannel:'whatsapp',buyerReportedAt:'2026-12-12',buyerReference:'DEMO-SAMPLE-01',taskDone:false,notes:'시연용 가상 기록',updatedAt:'2026-12-11T00:00:00.000Z'},
    {id:'demo-2',title:'신규 입점 가능성 확인',company:'라온 스킨',contact:'박지은',owner:'BiDiBi 영업',amountKRW:3200000,stage:'inquiry',nextAction:'제품 소개서 전달',dueDate:'2026-12-15',closedDate:'',taskDone:false,notes:'시연용 가상 기록',updatedAt:'2026-12-11T00:00:00.000Z'},
    {id:'demo-3',title:'초도 발주 조건 협의',company:'그린케어 유통',contact:'이도현',owner:'BiDiBi 영업',amountKRW:7400000,stage:'quote',nextAction:'첫 주문 수량 확인',dueDate:'2026-12-13',closedDate:'',taskDone:false,notes:'시연용 가상 기록',updatedAt:'2026-12-11T00:00:00.000Z'},
    {id:'demo-4',title:'지역 매장 공급 협의',company:'미소 코스메틱',contact:'정하린',owner:'BiDiBi 영업',amountKRW:5600000,stage:'sample',nextAction:'견적 요청 일정 확인',dueDate:'2026-12-16',closedDate:'',buyerStatus:'customs',buyerMessage:'구매자가 샘플이 통관 보류 중이라고 알림. 필요 서류 확인 요청.',buyerChannel:'telegram',buyerReportedAt:'2026-12-12',buyerReference:'DEMO-SAMPLE-04',taskDone:false,notes:'시연용 가상 기록',updatedAt:'2026-12-11T00:00:00.000Z'},
    {id:'demo-5',title:'정기 공급 계약',company:'하늘 스토어',contact:'최유나',owner:'BiDiBi 영업',amountKRW:2800000,stage:'won',nextAction:'첫 배송 일정 안내',dueDate:'2026-12-17',closedDate:'2026-12-11',buyerStatus:'received',buyerMessage:'구매자가 첫 배송분을 수령했다고 확인함.',buyerChannel:'email',buyerReportedAt:'2026-12-13',buyerReference:'DEMO-ORDER-05',taskDone:false,notes:'시연용 가상 기록',updatedAt:'2026-12-11T00:00:00.000Z'},
    {id:'demo-6',title:'제품군 검토 종료',company:'솔빛 리테일',contact:'한지우',owner:'BiDiBi 영업',amountKRW:2100000,stage:'lost',nextAction:'',dueDate:'',closedDate:'',taskDone:false,notes:'시연용 가상 기록',updatedAt:'2026-12-11T00:00:00.000Z'}
  ];
  const seedMap=new Map(seed.map(d=>[d.id,d])), $=s=>document.querySelector(s);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const textOK=(v,n)=>typeof v==='string'&&v.length<=n;
  const dateOK=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
  const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  let lang='ko';try{const saved=localStorage.getItem(LANG_KEY);if(dict[saved])lang=saved;}catch{}
  const locale=()=>({ko:'ko-KR',en:'en-US',ru:'ru-RU'})[lang];
  const t=(key,vars={})=>(dict[lang][key]??dict.ko[key]??key).replace(/\{(\w+)\}/g,(_,name)=>String(vars[name]??''));
  const money=n=>lang==='ko'?new Intl.NumberFormat('ko-KR').format(n)+'원':new Intl.NumberFormat(locale(),{style:'currency',currency:'KRW',maximumFractionDigits:0}).format(n);
  const number=n=>new Intl.NumberFormat(locale()).format(n);
  const count=n=>lang==='ko'?number(n)+t('dataUnit'):number(n);
  const dateText=v=>v?new Intl.DateTimeFormat(locale(),{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(v+'T00:00:00Z')):t('noDate');
  const stageName=s=>t(stages[s]);
  function display(d,field){const original=seedMap.get(d.id);const translated=demoText[lang]?.[d.id]?.[field];return original&&translated!==undefined&&d[field]===original[field]?translated:d[field];}
  function normalize(x){
    if(!x||typeof x!=='object'||Array.isArray(x))return null;
    if(!textOK(x.id,100)||!x.id||!textOK(x.title,90)||!x.title.trim()||!textOK(x.company,80)||!x.company.trim()||!textOK(x.owner,80)||!x.owner.trim())return null;
    if(!textOK(x.contact,80)||!textOK(x.nextAction,160)||!textOK(x.notes,1000)||!textOK(x.dueDate,10)||!textOK(x.updatedAt,40))return null;
    if(!stages[x.stage]||!Number.isSafeInteger(x.amountKRW)||x.amountKRW<0||x.amountKRW>100000000000||typeof x.taskDone!=='boolean')return null;
    if(x.dueDate&&!dateOK(x.dueDate))return null;
    let closedDate=x.closedDate??'';
    if(!textOK(closedDate,10)||(closedDate&&!dateOK(closedDate)))return null;
    if(x.id==='demo-5'&&x.stage==='won'&&!closedDate&&x.amountKRW===2800000)closedDate='2026-12-11';
    if(x.stage!=='won')closedDate='';
    const buyerStatus=x.buyerStatus??'none',buyerMessage=x.buyerMessage??'',buyerChannel=x.buyerChannel??'personal',buyerReportedAt=x.buyerReportedAt??'',buyerReference=x.buyerReference??'';
    if(!buyerStatuses[buyerStatus]||!buyerChannels[buyerChannel]||!textOK(buyerMessage,1000)||!textOK(buyerReference,80)||!textOK(buyerReportedAt,10))return null;
    if(buyerReportedAt&&!dateOK(buyerReportedAt))return null;
    if(buyerStatus!=='none'&&(!buyerMessage.trim()||!buyerReportedAt))return null;
    return {id:x.id,title:x.title.trim(),company:x.company.trim(),contact:x.contact.trim(),owner:x.owner.trim(),amountKRW:x.amountKRW,stage:x.stage,nextAction:x.nextAction.trim(),dueDate:x.dueDate,closedDate,buyerStatus,buyerMessage:buyerStatus==='none'?'':buyerMessage.trim(),buyerChannel,buyerReportedAt:buyerStatus==='none'?'':buyerReportedAt,buyerReference:buyerStatus==='none'?'':buyerReference.trim(),taskDone:x.taskDone,notes:x.notes,updatedAt:x.updatedAt};
  }
  let deals,storageIssue='';
  try{const raw=localStorage.getItem(KEY);if(raw===null)deals=structuredClone(seed);else{const parsed=JSON.parse(raw);if(!Array.isArray(parsed)||parsed.length>500)throw Error('data');deals=parsed.map(normalize);if(deals.some(x=>!x))throw Error('data');}}
  catch{deals=structuredClone(seed);storageIssue='storageCorrupt';}
  let view='dashboard',editingId=null,buyerEditingId=null,query='',stageFilter='all',buyerFilter='all',reportMonth=today().slice(0,7),toastTimer;
  function toast(key,vars){const el=$('#toast');el.textContent=t(key,vars);el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2700);}
  function notice(){const el=$('#storage-notice');el.hidden=!storageIssue;if(storageIssue)el.textContent=t(storageIssue);}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(deals));storageIssue='';}catch{storageIssue='storageFailed';}notice();}
  const pending=()=>deals.filter(d=>d.nextAction&&!d.taskDone&&d.stage!=='lost');
  const overdue=d=>!!d.dueDate&&d.dueDate<today(), due=d=>!!d.dueDate&&d.dueDate<=today();
  function setView(next){view=next;query='';stageFilter='all';buyerFilter='all';render();}
  function translateStatic(){
    document.documentElement.lang=lang;document.documentElement.dataset.lang=lang;document.title=t('appTitle');
    $('meta[name="description"]').content=t('metaDescription');
    document.querySelectorAll('[data-i18n]').forEach(el=>el.textContent=t(el.dataset.i18n));
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el=>el.placeholder=t(el.dataset.i18nPlaceholder));
    document.querySelectorAll('[data-i18n-aria]').forEach(el=>el.setAttribute('aria-label',t(el.dataset.i18nAria)));
    $('#sidebar').setAttribute('aria-label',t('mainMenuAria'));$('#main-nav').setAttribute('aria-label',t('viewsAria'));
    $('.avatar').setAttribute('aria-label',t('demoUserAria'));$('#language-select').setAttribute('aria-label',t('language'));$('#language-select').value=lang;
    if($('#deal-dialog').open)$('#dialog-title').textContent=t(editingId?'formEditTitle':'formNewTitle');
    if($('#buyer-dialog').open){const d=deals.find(x=>x.id===buyerEditingId);if(d)$('#buyer-deal-name').textContent=`${t('buyerReportFor')}: ${display(d,'title')} · ${display(d,'company')}`;}
    notice();
  }
  const config={dashboard:['dashboardTitle','dashboardDesc','navDashboard'],pipeline:['pipelineTitle','pipelineDesc','navPipeline'],accounts:['accountsTitle','accountsDesc','navAccounts'],tasks:['tasksTitle','tasksDesc','navTasks'],reports:['reportsTitle','reportsDesc','navReports']};
  function render(){
    const [title,desc,crumb]=config[view];$('#page-title').textContent=t(title);$('#page-description').textContent=t(desc);$('#crumb-view').textContent=t(crumb);
    document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
    $('#nav-task-count').textContent=number(pending().length);
    $('#view-content').innerHTML=({dashboard:renderDashboard,pipeline:renderPipeline,accounts:renderAccounts,tasks:renderTasks,reports:renderReports})[view]();
    bindView();
  }
  function renderDashboard(){
    const open=deals.filter(d=>!['won','lost'].includes(d.stage)),dueNow=pending().filter(due);
    const max=Math.max(1,...Object.keys(stages).map(s=>deals.filter(d=>d.stage===s).length));
    const stageRows=Object.keys(stages).map(s=>{const n=deals.filter(d=>d.stage===s).length;return `<div class="stage-row"><span>${esc(stageName(s))}</span><div class="bar"><i style="width:${n/max*100}%"></i></div><strong>${number(n)}</strong></div>`;}).join('');
    const tasks=pending().sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999')).slice(0,4);
    const stat=(label,value,hint,icon)=>`<div class="card stat"><div class="stat-top">${esc(t(label))}<span class="stat-icon">${icon}</span></div><strong>${esc(value)}</strong><small>${esc(t(hint))}</small></div>`;
    return `<div class="stats">${stat('openDeals',count(open.length),'openDealsHint','▥')}${stat('pipelineValue',money(open.reduce((n,d)=>n+d.amountKRW,0)),'pipelineValueHint','₩')}${stat('sampleReview',count(deals.filter(d=>d.stage==='sample').length),'sampleReviewHint','◌')}${stat('dueToday',count(dueNow.length),'dueTodayHint','✓')}</div><div class="section-grid"><section class="card section"><div class="section-title"><div><h2>${esc(t('stageOverview'))}</h2><p>${esc(t('totalDeals',{n:number(deals.length)}))}</p></div><button class="link-button" data-go="pipeline">${esc(t('viewAll'))}</button></div>${stageRows}</section><section class="card section"><div class="section-title"><div><h2>${esc(t('upcomingTasks'))}</h2><p>${esc(t('nextContacts'))}</p></div><button class="link-button" data-go="tasks">${esc(t('viewAll'))}</button></div>${tasks.length?tasks.map(taskPreview).join(''):`<div class="empty">${esc(t('noTasksScheduled'))}</div>`}</section></div>`;
  }
  function taskPreview(d){return `<div class="task-preview"><button class="task-check" data-toggle="${esc(d.id)}" aria-label="${esc(t('taskCompleteAria',{action:display(d,'nextAction')}))}">✓</button><div><strong>${esc(display(d,'nextAction'))}</strong><span>${esc(display(d,'company'))} · ${esc(display(d,'owner'))} · <span class="${overdue(d)?'overdue':''}">${esc(dateText(d.dueDate))}</span></span></div></div>`;}
  function filtered(){const q=query.trim().toLocaleLowerCase(locale());return deals.filter(d=>(stageFilter==='all'||d.stage===stageFilter)&&(buyerFilter==='all'||(d.buyerStatus||'none')===buyerFilter)&&(!q||['title','company','contact','owner','buyerMessage'].some(f=>[d[f]||'',display(d,f)||''].some(v=>v.toLocaleLowerCase(locale()).includes(q)))));}
  function renderPipeline(){
    const matches=filtered();
    const columns=Object.keys(stages).map(s=>`<section class="column"><div class="column-head">${esc(stageName(s))}<span>${number(matches.filter(d=>d.stage===s).length)}</span></div>${matches.filter(d=>d.stage===s).map(dealCard).join('')||`<div class="empty">${esc(t('noDeals'))}</div>`}</section>`).join('');
    return `<div class="toolbar"><input class="search" id="search" type="search" placeholder="${esc(t('searchPlaceholder'))}" value="${esc(query)}" aria-label="${esc(t('searchAria'))}"><select class="filter" id="stage-filter" aria-label="${esc(t('stageFilterAria'))}"><option value="all">${esc(t('allStages'))}</option>${Object.keys(stages).map(s=>`<option value="${s}" ${stageFilter===s?'selected':''}>${esc(stageName(s))}</option>`).join('')}</select><select class="filter" id="buyer-filter" aria-label="${esc(t('buyerStatusFilter'))}"><option value="all">${esc(t('buyerAllStatuses'))}</option>${Object.keys(buyerStatuses).map(s=>`<option value="${s}" ${buyerFilter===s?'selected':''}>${esc(t(buyerStatuses[s]))}</option>`).join('')}</select><div class="toolbar-end"><button class="ghost" id="export-data">${esc(t('export'))}</button><button class="ghost" id="import-data">${esc(t('import'))}</button><button class="ghost" id="reset-data">${esc(t('reset'))}</button></div></div><div class="board">${columns}</div>`;
  }
  function dealCard(d){const status=d.buyerStatus||'none';return `<article class="deal-card"><button type="button" class="deal-card-main" data-edit="${esc(d.id)}"><span class="company">${esc(display(d,'company'))}</span><strong>${esc(display(d,'title'))}</strong><span class="meta">${esc(display(d,'contact')||t('contactUnset'))} · ${esc(display(d,'owner'))}</span><span class="amount">${esc(money(d.amountKRW))}</span><span class="next">↗ ${esc(display(d,'nextAction')||t('nextActionUnset'))} ${d.dueDate?'· '+esc(dateText(d.dueDate)):''}</span></button><div class="buyer-card-footer"><span class="buyer-status ${esc(status)}">${esc(t(buyerStatuses[status]))}</span><button type="button" class="buyer-link" data-buyer="${esc(d.id)}">${esc(t('buyerReportAction'))}</button></div>${status!=='none'?`<p class="buyer-message-preview">${esc(display(d,'buyerMessage'))}</p>`:''}</article>`;}
  function renderAccounts(){
    const map=new Map();for(const d of deals){const r=map.get(d.company)||{deal:d,contacts:new Set(),owners:new Set(),total:0,open:0};r.total++;if(!['won','lost'].includes(d.stage))r.open++;if(d.contact)r.contacts.add(display(d,'contact'));r.owners.add(display(d,'owner'));map.set(d.company,r);}
    const rows=[...map.values()].sort((a,b)=>display(a.deal,'company').localeCompare(display(b.deal,'company'),locale()));
    return `<div class="card list"><div class="list-head"><span>${esc(t('accountCompany'))}</span><span>${esc(t('accountContact'))}</span><span>${esc(t('accountOwner'))}</span><span>${esc(t('accountOpen'))}</span><span>${esc(t('accountTotal'))}</span></div>${rows.map(r=>`<div class="list-row"><strong>${esc(display(r.deal,'company'))}</strong><span>${esc([...r.contacts].join(', ')||t('unknown'))}</span><span>${esc([...r.owners].join(', '))}</span><span>${count(r.open)}</span><span>${count(r.total)}</span></div>`).join('')||`<div class="empty">${esc(t('noAccounts'))}</div>`}</div>`;
  }
  function renderTasks(){
    const tasks=deals.filter(d=>d.nextAction&&d.stage!=='lost').sort((a,b)=>(a.taskDone-b.taskDone)||(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));
    return `<div class="card list task-list"><div class="list-head"><span></span><span>${esc(t('taskNextAction'))}</span><span>${esc(t('taskAccountOwner'))}</span><span>${esc(t('dueDate'))}</span><span>${esc(t('status'))}</span></div>${tasks.map(d=>`<div class="list-row"><button class="task-check" data-toggle="${esc(d.id)}" aria-label="${esc(t(d.taskDone?'taskReopenAria':'taskCompleteAria',{action:display(d,'nextAction')}))}">${d.taskDone?'✓':''}</button><div><strong class="${d.taskDone?'done-text':''}">${esc(display(d,'nextAction'))}</strong><small>${esc(display(d,'title'))}</small></div><span>${esc(display(d,'company'))} / ${esc(display(d,'owner'))}</span><span class="${!d.taskDone&&overdue(d)?'overdue':''}">${esc(dateText(d.dueDate))}</span><span>${esc(t(d.taskDone?'done':overdue(d)?'overdue':'scheduled'))}</span></div>`).join('')||`<div class="empty">${esc(t('noTasks'))}</div>`}</div>`;
  }
  function renderReports(){
    const won=deals.filter(d=>d.stage==='won'&&d.closedDate.startsWith(reportMonth)),undated=deals.filter(d=>d.stage==='won'&&!d.closedDate).length;
    const total=won.reduce((n,d)=>n+d.amountKRW,0),open=deals.filter(d=>!['won','lost'].includes(d.stage)).reduce((n,d)=>n+d.amountKRW,0);
    const groups=new Map();for(const d of won){const r=groups.get(d.owner)||{name:display(d,'owner'),count:0,value:0};r.count++;r.value+=d.amountKRW;groups.set(d.owner,r);}
    const owners=[...groups.values()].sort((a,b)=>b.value-a.value);
    const stat=(name,value,hint)=>`<div class="card stat"><div class="stat-top">${esc(t(name))}</div><strong>${esc(value)}</strong><small>${esc(t(hint))}</small></div>`;
    return `<div class="toolbar report-toolbar"><label class="month-label">${esc(t('reportMonth'))}<input id="report-month" type="month" value="${esc(reportMonth)}" aria-label="${esc(t('reportMonth'))}"></label><div class="toolbar-end"><button class="ghost" id="export-report">${esc(t('exportCsv'))}</button><button class="ghost" id="print-report">${esc(t('printReport'))}</button></div></div><div class="notice report-note">${esc(t('reportSeparation'))}</div>${undated?`<div class="notice">${esc(t('reportUndated',{n:number(undated)}))}</div>`:''}<div class="stats">${stat('reportWonValue',money(total),'reportWonValueHint')}${stat('reportWonCount',count(won.length),'reportWonCountHint')}${stat('reportAverage',money(won.length?Math.round(total/won.length):0),'reportAverageHint')}${stat('reportOpenValue',money(open),'reportOpenValueHint')}</div><div class="section-grid report-grid"><section class="card section"><div class="section-title"><h2>${esc(t('reportBreakdown'))}</h2></div>${owners.length?owners.map(r=>`<div class="report-owner"><span>${esc(r.name)}</span><strong>${esc(money(r.value))}</strong><small>${count(r.count)}</small></div>`).join(''):`<div class="empty">${esc(t('reportNoOwner'))}</div>`}</section><section class="card section"><div class="section-title"><h2>${esc(t('reportDeals'))}</h2></div>${won.length?`<div class="report-table-wrap"><table class="report-table"><thead><tr><th>${esc(t('reportDate'))}</th><th>${esc(t('reportCompany'))}</th><th>${esc(t('reportDeal'))}</th><th>${esc(t('reportOwner'))}</th><th>${esc(t('reportAmount'))}</th></tr></thead><tbody>${won.sort((a,b)=>b.closedDate.localeCompare(a.closedDate)).map(d=>`<tr><td>${esc(dateText(d.closedDate))}</td><td>${esc(display(d,'company'))}</td><td>${esc(display(d,'title'))}</td><td>${esc(display(d,'owner'))}</td><td>${esc(money(d.amountKRW))}</td></tr>`).join('')}</tbody></table></div>`:`<div class="empty">${esc(t('reportNoWon'))}</div>`}</section></div>`;
  }
  function bindView(){
    document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.go)));
    document.querySelectorAll('[data-edit]').forEach(b=>b.addEventListener('click',()=>openForm(b.dataset.edit)));
    document.querySelectorAll('[data-toggle]').forEach(b=>b.addEventListener('click',()=>{const d=deals.find(x=>x.id===b.dataset.toggle);if(!d)return;d.taskDone=!d.taskDone;d.updatedAt=new Date().toISOString();save();render();toast(d.taskDone?'taskCompleted':'taskReopened');}));
    $('#search')?.addEventListener('input',e=>{const p=e.target.selectionStart;query=e.target.value;render();const next=$('#search');next.focus();next.setSelectionRange(p,p);});
    $('#stage-filter')?.addEventListener('change',e=>{stageFilter=e.target.value;render();});
    $('#buyer-filter')?.addEventListener('change',e=>{buyerFilter=e.target.value;render();});
    document.querySelectorAll('[data-buyer]').forEach(b=>b.addEventListener('click',()=>openBuyerReport(b.dataset.buyer)));
    $('#export-data')?.addEventListener('click',exportData);$('#import-data')?.addEventListener('click',()=>$('#import-file').click());
    $('#reset-data')?.addEventListener('click',()=>{if(!confirm(t('resetConfirm')))return;deals=structuredClone(seed);save();render();toast('resetDone');});
    $('#report-month')?.addEventListener('change',e=>{if(/^\d{4}-\d{2}$/.test(e.target.value)){reportMonth=e.target.value;render();}});
    $('#export-report')?.addEventListener('click',exportReport);$('#print-report')?.addEventListener('click',()=>window.print());
  }
  function updateWonDate(setDefault=false){const f=$('#deal-form'),won=f.elements.stage.value==='won';$('#won-date-wrap').hidden=!won;f.elements.closedDate.required=won;if(won&&setDefault&&!f.elements.closedDate.value)f.elements.closedDate.value=today();}
  function openForm(id=null){
    editingId=id;const d=deals.find(x=>x.id===id),f=$('#deal-form');f.reset();$('#dialog-title').textContent=t(d?'formEditTitle':'formNewTitle');$('#delete-deal').hidden=!d;$('#form-error').hidden=true;
    if(d){for(const name of ['title','company','contact','owner','nextAction','notes'])f.elements[name].value=display(d,name);for(const name of ['amountKRW','stage','dueDate','closedDate'])f.elements[name].value=d[name];}
    updateWonDate();$('#deal-dialog').showModal();f.elements.title.focus();
  }
  function closeForm(){$('#deal-dialog').close();editingId=null;}
  function openBuyerReport(id){
    const d=deals.find(x=>x.id===id);if(!d)return;
    buyerEditingId=id;const f=$('#buyer-form');f.reset();
    $('#buyer-deal-name').textContent=`${t('buyerReportFor')}: ${display(d,'title')} · ${display(d,'company')}`;
    $('#buyer-form-error').hidden=true;$('#clear-buyer-report').hidden=!(d.buyerStatus&&d.buyerStatus!=='none');
    f.elements.buyerStatus.value=d.buyerStatus||'none';
    f.elements.buyerMessage.value=display(d,'buyerMessage')||'';
    f.elements.buyerChannel.value=d.buyerChannel||'personal';
    f.elements.buyerReportedAt.value=d.buyerReportedAt||today();
    f.elements.buyerReference.value=d.buyerReference||'';
    f.elements.buyerFollowup.value=display(d,'nextAction')||'';
    f.elements.buyerFollowupDue.value=d.dueDate||'';
    $('#buyer-dialog').showModal();f.elements.buyerStatus.focus();
  }
  function closeBuyerReport(){$('#buyer-dialog').close();buyerEditingId=null;}
  function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);}
  function exportData(){download(new Blob([JSON.stringify({version:3,exportedAt:new Date().toISOString(),deals},null,2)],{type:'application/json'}),'bidibi-crm-demo.json');toast('exportDone');}
  const csvCell=v=>{let s=String(v??'');if(/^\s*[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  function exportReport(){
    const won=deals.filter(d=>d.stage==='won'&&d.closedDate.startsWith(reportMonth));
    const rows=[[t('reportMonth'),reportMonth],[t('reportSeparation')],[],[t('reportDate'),t('reportCompany'),t('reportDeal'),t('reportOwner'),t('reportAmount')],...won.map(d=>[d.closedDate,display(d,'company'),display(d,'title'),display(d,'owner'),d.amountKRW])];
    download(new Blob(['\uFEFF'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),t('reportCsvName',{month:reportMonth}));toast('csvDone');
  }
  $('#deal-form').addEventListener('submit',e=>{
    e.preventDefault();const f=e.currentTarget,old=deals.find(d=>d.id===editingId);
    const field=name=>{const v=f.elements[name].value.trim();return old&&v===display(old,name)?old[name]:v;};
    const title=field('title'),company=field('company'),owner=field('owner'),amount=Number(f.elements.amountKRW.value.trim()||'0');
    if(!title||!company||!owner||!Number.isSafeInteger(amount)||amount<0||amount>100000000000){$('#form-error').textContent=t('formInvalid');$('#form-error').hidden=false;return;}
    const stage=f.elements.stage.value,closedDate=stage==='won'?f.elements.closedDate.value:'';
    if(stage==='won'&&!dateOK(closedDate)){$('#form-error').textContent=t('formWonDateRequired');$('#form-error').hidden=false;return;}
    const next={id:old?.id||globalThis.crypto?.randomUUID?.()||`deal-${Date.now()}-${Math.random().toString(36).slice(2)}`,title,company,contact:field('contact'),owner,amountKRW:amount,stage,nextAction:field('nextAction'),dueDate:f.elements.dueDate.value,closedDate,buyerStatus:old?.buyerStatus||'none',buyerMessage:old?.buyerMessage||'',buyerChannel:old?.buyerChannel||'personal',buyerReportedAt:old?.buyerReportedAt||'',buyerReference:old?.buyerReference||'',taskDone:old?.taskDone||false,notes:field('notes'),updatedAt:new Date().toISOString()};
    if(!normalize(next)){$('#form-error').textContent=t('formCheck');$('#form-error').hidden=false;return;}
    if(old){if(old.nextAction!==next.nextAction||old.dueDate!==next.dueDate)next.taskDone=false;Object.assign(old,next);}else deals.unshift(next);
    save();closeForm();render();toast('dealSaved');
  });
  $('#deal-form').elements.stage.addEventListener('change',()=>updateWonDate(true));
  $('#buyer-form').addEventListener('submit',e=>{
    e.preventDefault();const d=deals.find(x=>x.id===buyerEditingId);if(!d)return;
    const f=e.currentTarget,status=f.elements.buyerStatus.value;
    const enteredMessage=f.elements.buyerMessage.value.trim();
    const message=enteredMessage===display(d,'buyerMessage')?d.buyerMessage||'':enteredMessage;
    const reportedAt=f.elements.buyerReportedAt.value;
    const enteredFollowup=f.elements.buyerFollowup.value.trim();
    const followup=enteredFollowup===display(d,'nextAction')?d.nextAction:enteredFollowup;
    const needsAction=['customs','missing','theft','other'].includes(status);
    if(status==='none'||!message||!dateOK(reportedAt)){
      $('#buyer-form-error').textContent=t('buyerMessageRequired');$('#buyer-form-error').hidden=false;return;
    }
    if(needsAction&&!followup){
      $('#buyer-form-error').textContent=t('buyerFollowupRequired');$('#buyer-form-error').hidden=false;return;
    }
    const next={...d,buyerStatus:status,buyerMessage:message,buyerChannel:f.elements.buyerChannel.value,buyerReportedAt:reportedAt,buyerReference:f.elements.buyerReference.value.trim(),nextAction:followup,dueDate:f.elements.buyerFollowupDue.value,updatedAt:new Date().toISOString()};
    const valid=normalize(next);if(!valid){$('#buyer-form-error').textContent=t('formCheck');$('#buyer-form-error').hidden=false;return;}
    if(d.nextAction!==valid.nextAction||d.dueDate!==valid.dueDate)valid.taskDone=false;
    Object.assign(d,valid);save();closeBuyerReport();render();toast('buyerSaved');
  });
  $('#clear-buyer-report').addEventListener('click',()=>{
    const d=deals.find(x=>x.id===buyerEditingId);if(!d||!confirm(t('buyerClearConfirm')))return;
    Object.assign(d,{buyerStatus:'none',buyerMessage:'',buyerChannel:'personal',buyerReportedAt:'',buyerReference:'',updatedAt:new Date().toISOString()});
    save();closeBuyerReport();render();toast('buyerCleared');
  });
  $('#close-buyer-dialog').addEventListener('click',closeBuyerReport);
  $('#cancel-buyer-dialog').addEventListener('click',closeBuyerReport);
  $('#delete-deal').addEventListener('click',()=>{if(!editingId||!confirm(t('deleteConfirm')))return;deals=deals.filter(d=>d.id!==editingId);save();closeForm();render();toast('dealDeleted');});
  $('#close-dialog').addEventListener('click',closeForm);$('#cancel-dialog').addEventListener('click',closeForm);$('#new-deal').addEventListener('click',()=>openForm());
  $('#language-select').addEventListener('change',e=>{if(!dict[e.target.value])return;lang=e.target.value;query='';try{localStorage.setItem(LANG_KEY,lang);}catch{}translateStatic();render();});
  document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
  $('#import-file').addEventListener('change',async e=>{
    const file=e.target.files?.[0];e.target.value='';if(!file)return;if(file.size>2_000_000){toast('importTooLarge');return;}
    try{const data=JSON.parse(await file.text());if(![1,2,3].includes(data.version)||!Array.isArray(data.deals)||data.deals.length>500)throw Error('schema');const normalized=data.deals.map(normalize);if(normalized.some(x=>!x)||new Set(normalized.map(x=>x.id)).size!==normalized.length)throw Error('records');if(!confirm(t('importConfirm',{n:number(normalized.length)})))return;deals=normalized;save();render();toast('importDone');}
    catch{toast('importInvalid');}
  });
  translateStatic();render();
})();

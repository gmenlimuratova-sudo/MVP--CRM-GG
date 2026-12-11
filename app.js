(() => {
  'use strict';
  const KEY = 'bidibi.crm.demo.v1';
  const STAGES = [
    ['inquiry', '첫 문의'], ['sample', '샘플 검토'], ['quote', '견적 협의'],
    ['won', '거래 확정'], ['lost', '종료']
  ];
  const labels = Object.fromEntries(STAGES);
  const seed = [
    {id:'demo-1',title:'Acnefri 샘플 테스트',company:'온유 뷰티',contact:'김서연',owner:'BiDiBi 영업',amountKRW:4800000,stage:'sample',nextAction:'샘플 사용 피드백 확인',dueDate:'2026-12-14',taskDone:false,notes:'시연용 가상 기록',updatedAt:'2026-12-11T00:00:00.000Z'},
    {id:'demo-2',title:'신규 입점 가능성 확인',company:'라온 스킨',contact:'박지은',owner:'BiDiBi 영업',amountKRW:3200000,stage:'inquiry',nextAction:'제품 소개서 전달',dueDate:'2026-12-15',taskDone:false,notes:'시연용 가상 기록',updatedAt:'2026-12-11T00:00:00.000Z'},
    {id:'demo-3',title:'초도 발주 조건 협의',company:'그린케어 유통',contact:'이도현',owner:'BiDiBi 영업',amountKRW:7400000,stage:'quote',nextAction:'첫 주문 수량 확인',dueDate:'2026-12-13',taskDone:false,notes:'시연용 가상 기록',updatedAt:'2026-12-11T00:00:00.000Z'},
    {id:'demo-4',title:'지역 매장 공급 협의',company:'미소 코스메틱',contact:'정하린',owner:'BiDiBi 영업',amountKRW:5600000,stage:'sample',nextAction:'견적 요청 일정 확인',dueDate:'2026-12-16',taskDone:false,notes:'시연용 가상 기록',updatedAt:'2026-12-11T00:00:00.000Z'},
    {id:'demo-5',title:'정기 공급 계약',company:'하늘 스토어',contact:'최유나',owner:'BiDiBi 영업',amountKRW:2800000,stage:'won',nextAction:'첫 배송 일정 안내',dueDate:'2026-12-17',taskDone:false,notes:'시연용 가상 기록',updatedAt:'2026-12-11T00:00:00.000Z'},
    {id:'demo-6',title:'제품군 검토 종료',company:'솔빛 리테일',contact:'한지우',owner:'BiDiBi 영업',amountKRW:2100000,stage:'lost',nextAction:'',dueDate:'',taskDone:false,notes:'시연용 가상 기록',updatedAt:'2026-12-11T00:00:00.000Z'}
  ];
  const $ = (s) => document.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = (n) => new Intl.NumberFormat('ko-KR').format(n) + '원';
  const today = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const validText = (v,max) => typeof v === 'string' && v.length <= max;
  function normalize(x) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
    if (!validText(x.id,100) || !x.id || !validText(x.title,90) || !x.title.trim() || !validText(x.company,80) || !x.company.trim() || !validText(x.owner,80) || !x.owner.trim()) return null;
    if (!validText(x.contact,80) || !validText(x.nextAction,160) || !validText(x.notes,1000) || !validText(x.dueDate,10) || !validText(x.updatedAt,40)) return null;
    if (!labels[x.stage] || !Number.isSafeInteger(x.amountKRW) || x.amountKRW < 0 || x.amountKRW > 100000000000 || typeof x.taskDone !== 'boolean') return null;
    if (x.dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(x.dueDate)) return null;
    return {id:x.id,title:x.title.trim(),company:x.company.trim(),contact:x.contact.trim(),owner:x.owner.trim(),amountKRW:x.amountKRW,stage:x.stage,nextAction:x.nextAction.trim(),dueDate:x.dueDate,taskDone:x.taskDone,notes:x.notes,updatedAt:x.updatedAt};
  }
  let deals;
  let storageOK = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) deals = structuredClone(seed);
    else {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length > 500 || parsed.some(x => !normalize(x))) throw new Error('invalid');
      deals = parsed.map(normalize);
    }
  } catch {
    deals = structuredClone(seed);
    storageOK = false;
    $('#storage-notice').hidden = false;
    $('#storage-notice').textContent = '저장된 데모 데이터를 읽을 수 없어 기본 데이터로 시작했습니다. 브라우저 저장 상태를 확인하세요.';
  }
  let view = 'dashboard';
  let editingId = null;
  let query = '';
  let stageFilter = 'all';
  let toastTimer;
  function toast(message) { const el=$('#toast'); el.textContent=message; el.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'),2700); }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(deals)); storageOK=true; $('#storage-notice').hidden=true; }
    catch { storageOK=false; $('#storage-notice').hidden=false; $('#storage-notice').textContent='브라우저 저장을 사용할 수 없습니다. 이 탭을 닫으면 변경사항이 사라집니다.'; }
  }
  function pending() { return deals.filter(d=>d.nextAction && !d.taskDone && d.stage!=='lost'); }
  function isOverdue(d) { return !!d.dueDate && d.dueDate < today(); }
  function isDue(d) { return !!d.dueDate && d.dueDate <= today(); }
  function setView(next) { view=next; query=''; stageFilter='all'; render(); }
  const config = {
    dashboard:['영업 현황','기회와 다음 행동을 한눈에 확인하세요.','개요'],
    pipeline:['영업 파이프라인','거래 단계별 기회를 관리하고 다음 행동을 기록하세요.','파이프라인'],
    accounts:['거래처','거래처별 담당자와 진행 기회를 확인하세요.','거래처'],
    tasks:['후속 업무','놓치지 말아야 할 다음 연락과 약속입니다.','후속 업무']
  };
  function render() {
    const [title,description,crumb]=config[view];
    $('#page-title').textContent=title; $('#page-description').textContent=description; $('#crumb-view').textContent=crumb;
    document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
    $('#nav-task-count').textContent=String(pending().length);
    $('#view-content').innerHTML=({dashboard:renderDashboard,pipeline:renderPipeline,accounts:renderAccounts,tasks:renderTasks})[view]();
    bindView();
  }
  function renderDashboard() {
    const open=deals.filter(d=>!['won','lost'].includes(d.stage));
    const due=pending().filter(isDue);
    const max=Math.max(1,...STAGES.map(([key])=>deals.filter(d=>d.stage===key).length));
    const stageRows=STAGES.map(([key,name])=>{const count=deals.filter(d=>d.stage===key).length;return `<div class="stage-row"><span>${name}</span><div class="bar"><i style="width:${count/max*100}%"></i></div><strong>${count}</strong></div>`}).join('');
    const tasks=pending().sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999')).slice(0,4);
    return `<div class="stats">
      <div class="card stat"><div class="stat-top">진행 중 기회 <span class="stat-icon">▥</span></div><strong>${open.length}건</strong><small>확정·종료 제외</small></div>
      <div class="card stat"><div class="stat-top">예상 거래금액 <span class="stat-icon">₩</span></div><strong>${money(open.reduce((n,d)=>n+d.amountKRW,0))}</strong><small>예상치 · 매출 아님</small></div>
      <div class="card stat"><div class="stat-top">샘플 검토 <span class="stat-icon">◌</span></div><strong>${deals.filter(d=>d.stage==='sample').length}건</strong><small>피드백 대기 포함</small></div>
      <div class="card stat"><div class="stat-top">오늘까지 할 일 <span class="stat-icon">✓</span></div><strong>${due.length}건</strong><small>마감일이 지난 업무 포함</small></div>
    </div><div class="section-grid"><section class="card section"><div class="section-title"><div><h2>단계별 영업 기회</h2><p>전체 ${deals.length}건의 진행 현황</p></div><button class="link-button" data-go="pipeline">전체 보기 →</button></div>${stageRows}</section><section class="card section"><div class="section-title"><div><h2>다가오는 후속 업무</h2><p>다음에 해야 할 연락</p></div><button class="link-button" data-go="tasks">전체 보기 →</button></div>${tasks.length?tasks.map(taskPreview).join(''):'<div class="empty">예정된 후속 업무가 없습니다.</div>'}</section></div>`;
  }
  function taskPreview(d) { return `<div class="task-preview"><button class="task-check" data-toggle="${esc(d.id)}" aria-label="${esc(d.nextAction)} 완료">✓</button><div><strong>${esc(d.nextAction)}</strong><span>${esc(d.company)} · ${esc(d.owner)} · <span class="${isOverdue(d)?'overdue':''}">${esc(d.dueDate||'날짜 미정')}</span></span></div></div>`; }
  function filtered() { const q=query.trim().toLocaleLowerCase(); return deals.filter(d=>(stageFilter==='all'||d.stage===stageFilter)&&(!q||[d.title,d.company,d.contact,d.owner].some(v=>v.toLocaleLowerCase().includes(q)))); }
  function renderPipeline() {
    const matches=filtered();
    return `<div class="toolbar"><input class="search" id="search" type="search" placeholder="거래처·담당자·기회 검색" value="${esc(query)}" aria-label="영업 기회 검색"><select class="filter" id="stage-filter" aria-label="단계 필터"><option value="all">모든 단계</option>${STAGES.map(([k,v])=>`<option value="${k}" ${stageFilter===k?'selected':''}>${v}</option>`).join('')}</select><div class="toolbar-end"><button class="ghost" id="export-data">내보내기</button><button class="ghost" id="import-data">가져오기</button><button class="ghost" id="reset-data">데모 초기화</button></div></div><div class="board">${STAGES.map(([key,name])=>`<section class="column"><div class="column-head">${name}<span>${matches.filter(d=>d.stage===key).length}</span></div>${matches.filter(d=>d.stage===key).map(dealCard).join('')||'<div class="empty">기회 없음</div>'}</section>`).join('')}</div>`;
  }
  function dealCard(d) { return `<button type="button" class="deal-card" data-edit="${esc(d.id)}"><span class="company">${esc(d.company)}</span><strong>${esc(d.title)}</strong><div class="meta">${esc(d.contact||'담당자 미정')} · ${esc(d.owner)}</div><div class="amount">${money(d.amountKRW)}</div><div class="next">↗ ${esc(d.nextAction||'다음 행동 미정')} ${d.dueDate?'· '+esc(d.dueDate):''}</div></button>`; }
  function renderAccounts() {
    const map=new Map();
    for(const d of deals){ const row=map.get(d.company)||{company:d.company,contacts:new Set(),owner:new Set(),count:0,open:0};row.count++;if(!['won','lost'].includes(d.stage))row.open++;if(d.contact)row.contacts.add(d.contact);row.owner.add(d.owner);map.set(d.company,row); }
    const rows=[...map.values()].sort((a,b)=>a.company.localeCompare(b.company,'ko'));
    return `<div class="card list"><div class="list-head"><span>거래처</span><span>담당자</span><span>내부 담당</span><span>진행 기회</span><span>전체 기회</span></div>${rows.map(r=>`<div class="list-row"><strong>${esc(r.company)}</strong><span>${esc([...r.contacts].join(', ')||'미정')}</span><span>${esc([...r.owner].join(', '))}</span><span>${r.open}건</span><span>${r.count}건</span></div>`).join('')||'<div class="empty">거래처가 없습니다.</div>'}</div>`;
  }
  function renderTasks() {
    const tasks=deals.filter(d=>d.nextAction && d.stage!=='lost').sort((a,b)=>(a.taskDone-b.taskDone)||(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));
    return `<div class="card list task-list"><div class="list-head"><span></span><span>다음 행동</span><span>거래처 / 담당</span><span>마감일</span><span>상태</span></div>${tasks.map(d=>`<div class="list-row"><button class="task-check" data-toggle="${esc(d.id)}" aria-label="${esc(d.nextAction)} ${d.taskDone?'다시 열기':'완료'}">${d.taskDone?'✓':''}</button><div><strong class="${d.taskDone?'done-text':''}">${esc(d.nextAction)}</strong><small>${esc(d.title)}</small></div><span>${esc(d.company)} / ${esc(d.owner)}</span><span class="${!d.taskDone&&isOverdue(d)?'overdue':''}">${esc(d.dueDate||'날짜 미정')}</span><span>${d.taskDone?'완료':isOverdue(d)?'지연':'예정'}</span></div>`).join('')||'<div class="empty">후속 업무가 없습니다. 새 영업 기회를 만드세요.</div>'}</div>`;
  }
  function bindView() {
    document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.go)));
    document.querySelectorAll('[data-edit]').forEach(b=>b.addEventListener('click',()=>openForm(b.dataset.edit)));
    document.querySelectorAll('[data-toggle]').forEach(b=>b.addEventListener('click',()=>{const d=deals.find(x=>x.id===b.dataset.toggle);if(!d)return;d.taskDone=!d.taskDone;d.updatedAt=new Date().toISOString();save();render();toast(d.taskDone?'업무를 완료했습니다.':'업무를 다시 열었습니다.');}));
    $('#search')?.addEventListener('input',e=>{const pos=e.target.selectionStart;query=e.target.value;render();const next=$('#search');next.focus();next.setSelectionRange(pos,pos);});
    $('#stage-filter')?.addEventListener('change',e=>{stageFilter=e.target.value;render();});
    $('#export-data')?.addEventListener('click',exportData);
    $('#import-data')?.addEventListener('click',()=>$('#import-file').click());
    $('#reset-data')?.addEventListener('click',()=>{if(!confirm('데모 데이터를 초기화할까요? 이 브라우저의 현재 기록이 교체됩니다.'))return;deals=structuredClone(seed);save();render();toast('가상 데모 데이터로 초기화했습니다.');});
  }
  function openForm(id=null) {
    editingId=id;const d=deals.find(x=>x.id===id);const f=$('#deal-form');f.reset();
    $('#dialog-title').textContent=d?'영업 기회 수정':'새 영업 기회';$('#delete-deal').hidden=!d;$('#form-error').hidden=true;
    if(d) for(const name of ['title','company','contact','owner','amountKRW','stage','nextAction','dueDate','notes']) f.elements[name].value=d[name];
    $('#deal-dialog').showModal();f.elements.title.focus();
  }
  function closeForm() { $('#deal-dialog').close();editingId=null; }
  $('#deal-form').addEventListener('submit',e=>{
    e.preventDefault();const f=e.currentTarget;const value=name=>f.elements[name].value.trim();
    const title=value('title'),company=value('company'),owner=value('owner'),amount=Number(value('amountKRW')||'0');
    if(!title||!company||!owner||!Number.isSafeInteger(amount)||amount<0||amount>100000000000){$('#form-error').textContent='기회 이름, 거래처, 내부 담당과 올바른 금액을 입력하세요.';$('#form-error').hidden=false;return;}
    const previous=deals.find(d=>d.id===editingId);
    const next={id:previous?.id||((globalThis.crypto?.randomUUID?.())||`deal-${Date.now()}-${Math.random().toString(36).slice(2)}`),title,company,contact:value('contact'),owner,amountKRW:amount,stage:value('stage'),nextAction:value('nextAction'),dueDate:value('dueDate'),taskDone:previous?.taskDone||false,notes:value('notes'),updatedAt:new Date().toISOString()};
    if(!normalize(next)){ $('#form-error').textContent='입력값을 확인하세요.';$('#form-error').hidden=false;return; }
    if(previous){ if(previous.nextAction!==next.nextAction||previous.dueDate!==next.dueDate)next.taskDone=false;Object.assign(previous,next); }
    else deals.unshift(next);
    save();closeForm();render();toast('영업 기회를 저장했습니다.');
  });
  $('#delete-deal').addEventListener('click',()=>{if(!editingId||!confirm('이 영업 기회를 삭제할까요?'))return;deals=deals.filter(d=>d.id!==editingId);save();closeForm();render();toast('영업 기회를 삭제했습니다.');});
  $('#close-dialog').addEventListener('click',closeForm);$('#cancel-dialog').addEventListener('click',closeForm);
  $('#new-deal').addEventListener('click',()=>openForm());
  document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
  function exportData() {const blob=new Blob([JSON.stringify({version:1,exportedAt:new Date().toISOString(),deals},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='bidibi-crm-demo.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);toast('데모 데이터를 내보냈습니다.');}
  $('#import-file').addEventListener('change',async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;if(file.size>2_000_000){toast('2MB 이하 JSON 파일만 가져올 수 있습니다.');return;}try{const data=JSON.parse(await file.text());if(data.version!==1||!Array.isArray(data.deals)||data.deals.length>500)throw Error('schema');const normalized=data.deals.map(normalize);if(normalized.some(x=>!x)||new Set(normalized.map(x=>x.id)).size!==normalized.length)throw Error('records');if(!confirm(`검증된 ${normalized.length}건으로 현재 데모 기록을 교체할까요?`))return;deals=normalized;save();render();toast('데모 데이터를 가져왔습니다.');}catch{toast('올바른 버전 1 CRM JSON 파일이 아닙니다.');}});
  render();
})();

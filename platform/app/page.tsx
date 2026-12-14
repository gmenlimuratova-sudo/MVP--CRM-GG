import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { signOut } from './auth'
import { createAccount, createContact, createDeal, createTask, completeTask, setDealStage, createInquiry, resolveInquiry } from './actions'

const stageNames: Record<string, string> = { inquiry: '첫 문의', sample: '샘플', quote: '견적', won: '확정', lost: '종료' }

export default async function Home({ searchParams }: { searchParams: Promise<{ inquiryPage?: string }> }) {
  const requestedPage = Number((await searchParams).inquiryPage ?? 1)
  const inquiryPage = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
  const pageSize = 50
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: memberships, error: membershipError } = await supabase.from('crm_memberships')
    .select('organization_id,role').eq('user_id', user.id).limit(1)
  if (membershipError) throw new Error('CRM 멤버십을 확인할 수 없습니다.')
  const membership = memberships?.[0]
  if (!membership) return <main className="setup"><h1>CRM 접근 대기</h1><p>관리자가 이 계정을 CRM 조직에 초대해야 합니다.</p><form action={signOut}><button>로그아웃</button></form></main>
  const orgId = membership.organization_id as string
  const { data: inventoryAllowed } = await supabase.rpc('crm_inventory_authorized', { p_organization_id: orgId })
  const [orgResult, accountsResult, contactsResult, dealsResult, tasksResult, inquiriesResult, interactionsResult] = await Promise.all([
    supabase.from('crm_organizations').select('name').eq('id', orgId).single(),
    supabase.from('crm_accounts').select('id,name').eq('organization_id', orgId).order('name').limit(100),
    supabase.from('crm_contacts').select('id,name,email,phone_e164,account_id').eq('organization_id', orgId).order('created_at', { ascending: false }).limit(100),
    supabase.from('crm_deals').select('id,title,stage,amount_krw,account_id').eq('organization_id', orgId).order('created_at', { ascending: false }).limit(100),
    supabase.from('crm_tasks').select('id,title,due_on,done_at').eq('organization_id', orgId).is('done_at', null).order('due_on', { ascending: true, nullsFirst: false }).limit(100),
    supabase.from('crm_inquiries').select('id,source,customer_label,contact_method,summary,status,next_action,due_on,received_at', { count: 'exact' }).eq('organization_id', orgId).order('received_at', { ascending: false }).order('id', { ascending: false }).range((inquiryPage - 1) * pageSize, inquiryPage * pageSize - 1),
    supabase.from('crm_interactions').select('id,provider,kind,occurred_at').eq('organization_id', orgId).order('occurred_at', { ascending: false }).limit(20),
  ])
  if ([orgResult, accountsResult, contactsResult, dealsResult, tasksResult, inquiriesResult, interactionsResult].some(r => r.error)) {
    throw new Error('CRM 데이터를 읽을 수 없습니다. 데이터베이스 정책을 확인하세요.')
  }
  const accounts = accountsResult.data ?? []
  const contacts = contactsResult.data ?? []
  const deals = dealsResult.data ?? []
  const tasks = tasksResult.data ?? []
  const inquiries = inquiriesResult.data ?? []
  const inquiryCount = inquiriesResult.count ?? 0
  const interactions = interactionsResult.data ?? []
  const accountName = new Map(accounts.map(a => [a.id, a.name]))
  const money = (amount: number) => new Intl.NumberFormat('ko-KR').format(amount) + '원'

  return <div className="workspace"><aside className="sidebar">
    <div className="brand">B<span>BiDiBi CRM</span></div>
    <p className="sidebar-label">PRIVATE WORKSPACE</p>
    <nav><a href="#overview">개요</a><a href="#inquiries">문의 접수</a><a href="#accounts">거래처</a><a href="#deals">영업 기회</a><a href="#tasks">후속 업무</a><a href="#inbox">고객 접점</a><a href="/erp">매출 목표</a>{inventoryAllowed === true && <a href="/inventory">재고 입고</a>}</nav>
    <p className="sidebar-foot">CRM 전용 데이터베이스<br />결제 정보와 분리</p>
  </aside><main className="main"><header className="topbar">
    <div><small>점프업 클래스 2026 / CRM</small><strong>{orgResult.data?.name ?? 'CRM 조직'}</strong></div>
    <div className="user"><span>{user.email}</span><form action={signOut}><button className="ghost">로그아웃</button></form></div>
  </header><div className="content">
    <section id="overview" className="heading"><p className="eyebrow">SALES OPERATIONS</p><h1>고객 관계 관리</h1><p>고객, 영업 기회, 후속 업무를 한곳에서 관리합니다.</p></section>
    <div className="stats"><div><span>이번 페이지의 열린 문의</span><strong>{inquiries.filter(i => i.status !== 'resolved').length}</strong></div><div><span>진행 중 기회</span><strong>{deals.filter(d => !['won','lost'].includes(d.stage)).length}</strong></div><div><span>예상 금액</span><strong>{money(deals.filter(d => !['won','lost'].includes(d.stage)).reduce((sum,d) => sum + Number(d.amount_krw), 0))}</strong></div><div><span>열린 업무</span><strong>{tasks.length}</strong></div></div>
    <section id="inquiries" className="panel"><div className="panel-head"><div><h2>문의 접수</h2><p>개인 전화나 메신저로 받은 문의도 직원이 직접 기록할 수 있습니다.</p></div></div>
      <form action={createInquiry} className="inquiry-form"><input type="hidden" name="organization_id" value={orgId} />
        <label>접수 경로<select name="source" required defaultValue="personal_call"><option value="personal_call">직원 개인 전화</option><option value="business_phone">회사 전화</option><option value="whatsapp">WhatsApp</option><option value="telegram">Telegram</option><option value="email">이메일</option><option value="web">웹사이트</option><option value="meeting">미팅</option><option value="other">기타</option></select></label>
        <label>고객 이름·회사<input name="customer_label" maxLength={160} placeholder="알고 있는 경우" /></label>
        <label>회신 방법<input name="contact_method" maxLength={160} placeholder="이메일, 전화번호 또는 계정명" /></label>
        <label className="wide">문의 내용<textarea name="summary" maxLength={2000} required rows={3} placeholder="무엇을 요청했는지 적어 주세요" /></label>
        <label className="wide">다음 행동<input name="next_action" maxLength={240} placeholder="예: 제품 자료 보내기" /></label>
        <label>문의받은 시각<input name="received_at" type="datetime-local" /></label><label>다음 행동 마감일<input name="due_on" type="date" /></label><button className="primary">문의 저장</button>
      </form>
      <div className="rows">{inquiries.length ? inquiries.map(i => <div className="row inquiry" key={i.id}><div><strong>{i.customer_label || '이름 미확인'} <small>· {i.source}</small></strong><p>{i.summary}</p><span>{new Date(i.received_at).toLocaleString('ko-KR')} · {i.contact_method || '회신 방법 미기록'} · {i.next_action || '다음 행동 미기록'} {i.due_on ? `· ${i.due_on}` : ''}</span></div>{i.status !== 'resolved' ? <form action={resolveInquiry}><input type="hidden" name="organization_id" value={orgId} /><input type="hidden" name="inquiry_id" value={i.id} /><button className="ghost">처리 완료</button></form> : <span className="tag">완료</span>}</div>) : <p className="empty">접수된 문의가 없습니다.</p>}</div>
      <div className="pager"><span>전체 {inquiryCount}건 · {inquiryPage}페이지</span><div>{inquiryPage > 1 && <a href={`/?inquiryPage=${inquiryPage - 1}#inquiries`}>이전</a>}{inquiryPage * pageSize < inquiryCount && <a href={`/?inquiryPage=${inquiryPage + 1}#inquiries`}>다음</a>}</div></div>
    </section>
    <section id="accounts" className="panel"><div className="panel-head"><div><h2>거래처</h2><p>실제 고객 기록은 직원에게만 표시됩니다.</p></div></div>
      <form action={createAccount} className="inline-form"><input type="hidden" name="organization_id" value={orgId} /><label>회사명<input name="name" maxLength={160} required placeholder="회사명" /></label><button className="primary">거래처 추가</button></form>
      <div className="rows">{accounts.length ? accounts.map(a => <div className="row" key={a.id}><strong>{a.name}</strong><span>{contacts.filter(c => c.account_id === a.id).length}명 · {deals.filter(d => d.account_id === a.id).length}건</span></div>) : <p className="empty">등록된 거래처가 없습니다.</p>}</div>
    </section>
    <section className="panel"><div className="panel-head"><div><h2>담당자</h2><p>연락처는 CRM 전용 데이터베이스에 저장됩니다.</p></div></div>
      <form action={createContact} className="inline-form"><input type="hidden" name="organization_id" value={orgId} /><label>거래처<select name="account_id" required defaultValue=""><option value="" disabled>선택</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label>이름<input name="name" required maxLength={160} /></label><label>이메일<input name="email" type="email" /></label><label>전화번호<input name="phone_e164" placeholder="+821012345678" /></label><button className="primary" disabled={!accounts.length}>담당자 추가</button></form>
      <div className="rows">{contacts.map(c => <div className="row" key={c.id}><strong>{c.name}</strong><span>{accountName.get(c.account_id) ?? ''} · {c.email ?? c.phone_e164 ?? ''}</span></div>)}</div>
    </section>
    <section id="deals" className="panel"><div className="panel-head"><div><h2>영업 기회</h2><p>단계와 예상 금액을 공유합니다.</p></div></div>
      <form action={createDeal} className="inline-form"><input type="hidden" name="organization_id" value={orgId} /><label>거래처<select name="account_id" required defaultValue=""><option value="" disabled>선택</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label>기회 이름<input name="title" required maxLength={180} /></label><label>예상 금액<input name="amount_krw" type="number" min="0" max="100000000000" defaultValue="0" /></label><button className="primary" disabled={!accounts.length}>기회 추가</button></form>
      <div className="rows">{deals.map(d => <div className="row deal" key={d.id}><div><strong>{d.title}</strong><span>{accountName.get(d.account_id) ?? ''} · {money(Number(d.amount_krw))}</span></div><form action={setDealStage}><input type="hidden" name="organization_id" value={orgId} /><input type="hidden" name="deal_id" value={d.id} /><select name="stage" defaultValue={d.stage} aria-label={`${d.title} 단계`}>{Object.entries(stageNames).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select><button className="ghost">변경</button></form></div>)}</div>
    </section>
    <section id="tasks" className="panel"><div className="panel-head"><div><h2>후속 업무</h2><p>놓친 연락을 줄입니다.</p></div></div>
      <form action={createTask} className="inline-form"><input type="hidden" name="organization_id" value={orgId} /><label>할 일<input name="title" required maxLength={240} /></label><label>마감일<input name="due_on" type="date" /></label><button className="primary">업무 추가</button></form>
      <div className="rows">{tasks.map(t => <div className="row task" key={t.id}><div><strong>{t.title}</strong><span>{t.due_on || '마감일 없음'}</span></div><form action={completeTask}><input type="hidden" name="organization_id" value={orgId} /><input type="hidden" name="task_id" value={t.id} /><button className="ghost">완료</button></form></div>)}</div>
    </section>
    <section id="inbox" className="panel"><div className="panel-head"><div><h2>고객 접점</h2><p>검증된 채널 이벤트만 기록됩니다. 음성 통화 연결은 공급자 선정 후 활성화합니다.</p></div></div>
      <div className="rows">{interactions.length ? interactions.map(i => <div className="row" key={i.id}><strong>{i.provider} · {i.kind}</strong><span>{new Date(i.occurred_at).toLocaleString('ko-KR')}</span></div>) : <p className="empty">연결된 고객 채널이 없습니다.</p>}</div>
    </section>
  </div></main></div>
}

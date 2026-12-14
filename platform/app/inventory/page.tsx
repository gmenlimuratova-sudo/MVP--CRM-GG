import { redirect } from 'next/navigation'
import { inventoryIdentity } from '@/lib/inventory'
import { requestInventoryCode, verifyInventoryCode, createInventoryItem, recordInventoryReceipt } from './actions'

const messages: Record<string, string> = {
  denied: '재고 입고 권한이 없습니다. 회사 관리자에게 문의하세요.',
  telegram: '승인된 Telegram 대화가 없습니다. 회사 관리자가 직원의 대화 ID를 확인하고 등록해야 합니다.',
  wait: '인증번호는 1분에 한 번만 요청할 수 있습니다. 잠시 후 다시 시도하세요.',
  delivery: 'Telegram으로 인증번호를 보내지 못했습니다. 봇 연결을 확인하세요.',
  sent: '승인된 Telegram 대화로 8자리 인증번호를 보냈습니다. 5분 안에 입력하세요.',
  invalid: '인증번호가 틀렸거나 만료되었습니다. 5회 실패하면 새 번호를 요청해야 합니다.',
  expired: '재고 접근 시간이 끝났습니다. 새 인증번호를 요청하세요.',
  verified: '인증되었습니다. 재고 입고 페이지를 10분간 사용할 수 있습니다.',
  'item-invalid': 'SKU, 상품명, 단위를 확인하세요.',
  'item-error': '품목을 저장하지 못했습니다. 중복 SKU 또는 권한을 확인하세요.',
  'item-saved': '품목을 등록했습니다.',
  'receipt-invalid': '품목, 수량, 입고일과 메모를 확인하세요.',
  'receipt-error': '입고 기록을 저장하지 못했습니다. 권한과 품목을 확인하세요.',
  'receipt-saved': '입고 기록을 저장했습니다.',
}

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const { status, page } = await searchParams
  const requestedPage = Number(page ?? 1)
  const currentPage = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 1000) : 1
  const context = await inventoryIdentity()
  if (!context) redirect('/login')
  const notice = status && Object.hasOwn(messages, status) ? messages[status] : ''
  if (!context.authorized) return <main className="inventory-shell"><a href="/">← CRM 홈</a><div className="panel inventory-gate"><h1>재고 입고</h1><p>이 메뉴는 회사에서 별도로 승인한 직원만 사용할 수 있습니다.</p>{notice && <p role="status" className="inventory-notice">{notice}</p>}</div></main>

  const { data: verified, error: verificationError } = await context.supabase.rpc('crm_inventory_verified', {
    p_organization_id: context.organizationId,
  })
  if (verificationError) throw new Error('재고 인증 상태를 확인할 수 없습니다.')
  if (verified !== true) return <main className="inventory-shell"><a href="/">← CRM 홈</a>
    <div className="panel inventory-gate"><p className="eyebrow">직원 전용 · 추가 인증</p><h1>재고 입고</h1>
      <p>승인된 직원의 Telegram 대화로 일회용 번호를 보냅니다. 회사 CRM 로그인과 별도의 인증이 필요합니다.</p>
      {notice && <p role="status" className="inventory-notice">{notice}</p>}
      <div className="inventory-auth-forms"><form action={requestInventoryCode}><button className="primary">Telegram 인증번호 받기</button></form>
        <form action={verifyInventoryCode} className="inline-form"><label>8자리 인증번호<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}" minLength={8} maxLength={8} required /></label><button className="ghost">인증하기</button></form></div>
      <p className="inventory-help">번호는 5분간 유효하고 한 번만 사용할 수 있습니다. 5회 오류 시 새 번호를 요청하세요.</p>
    </div></main>

  const [itemsResult, receiptsResult] = await Promise.all([
    context.supabase.from('crm_inventory_items').select('id,sku,name,unit').eq('organization_id', context.organizationId).order('name').limit(200),
    context.supabase.from('crm_inventory_receipts').select('id,item_id,quantity,received_on,reference,notes,created_at', { count: 'exact' })
      .eq('organization_id', context.organizationId).order('created_at', { ascending: false })
      .range((currentPage - 1) * 50, currentPage * 50 - 1),
  ])
  if (itemsResult.error || receiptsResult.error) throw new Error('재고 입고 기록을 읽을 수 없습니다.')
  const items = itemsResult.data ?? []
  const receipts = receiptsResult.data ?? []
  const receiptCount = receiptsResult.count ?? 0
  const byId = new Map(items.map(item => [item.id, item]))
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

  return <main className="inventory-shell"><a href="/">← CRM 홈</a>
    <div className="inventory-heading"><div><p className="eyebrow">직원 전용 · 인증된 세션</p><h1>재고 입고</h1><p>입고 내역만 기록합니다. 판매·결제 데이터 및 출고 수량과 분리되어 있습니다.</p></div></div>
    {notice && <p role="status" className="inventory-notice">{notice}</p>}
    <div className="inventory-columns"><section className="panel"><h2>품목 등록</h2><p>입고 전에 상품을 SKU로 등록하세요.</p>
      <form action={createInventoryItem} className="inventory-form"><label>SKU<input name="sku" required maxLength={80} /></label><label>상품명<input name="name" required maxLength={160} /></label><label>단위<input name="unit" required maxLength={20} defaultValue="개" /></label><button className="primary">품목 저장</button></form>
      <div className="rows">{items.length ? items.map(item => <div className="row" key={item.id}><strong>{item.name}</strong><span>{item.sku} · {item.unit}</span></div>) : <p className="empty">등록된 품목이 없습니다.</p>}</div>
    </section><section className="panel"><h2>새 입고 기록</h2><p>실제 확인한 수량을 기록하세요. 기록은 감사 이력에 남습니다.</p>
      <form action={recordInventoryReceipt} className="inventory-form"><label>품목<select name="item_id" required defaultValue=""><option value="" disabled>품목 선택</option>{items.map(item => <option key={item.id} value={item.id}>{item.sku} · {item.name}</option>)}</select></label><label>입고 수량<input name="quantity" type="number" required min={1} max={1000000} step={1} /></label><label>입고일<input name="received_on" type="date" required defaultValue={today} /></label><label>참조번호<input name="reference" maxLength={100} placeholder="송장 또는 발주번호" /></label><label>메모<textarea name="notes" maxLength={1000} rows={3} /></label><button className="primary" disabled={!items.length}>입고 저장</button></form>
    </section></div>
    <section className="panel inventory-history"><h2>최근 입고 내역</h2><p>전체 {receiptCount}건 · {currentPage}페이지</p>
      <div className="rows">{receipts.length ? receipts.map(receipt => <div className="row" key={receipt.id}><div><strong>{byId.get(receipt.item_id)?.name ?? '품목 확인 필요'}</strong><p>{receipt.received_on} · {receipt.reference || '참조번호 없음'}{receipt.notes ? ` · ${receipt.notes}` : ''}</p></div><span>+{new Intl.NumberFormat('ko-KR').format(receipt.quantity)} {byId.get(receipt.item_id)?.unit ?? '개'}</span></div>) : <p className="empty">입고 내역이 없습니다.</p>}</div>
      <div className="pager"><span>페이지당 50건</span><div>{currentPage > 1 && <a href={`/inventory?page=${currentPage - 1}`}>이전</a>}{currentPage * 50 < receiptCount && <a href={`/inventory?page=${currentPage + 1}`}>다음</a>}</div></div>
    </section>
  </main>
}

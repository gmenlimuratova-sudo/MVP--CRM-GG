import { erpIdentity } from '@/lib/erp'
import { amountMinor, planUnits, roundedKrw, validMonth } from '@/lib/erp-math'
import { createErpProduct, updateErpProduct, saveMonthlyTarget, saveProductCost, recordSoldUnits, selectErpBank } from './actions'

const messages: Record<string, string> = {
  denied: '이 작업은 CEO 계정만 할 수 있습니다.',
  'product-invalid': 'SKU, 상품명, 판매가격과 통화를 확인하세요.',
  'product-error': '상품을 저장하지 못했습니다. 중복 SKU 또는 권한을 확인하세요.',
  'product-saved': '상품 정보를 저장했습니다.',
  'target-invalid': '목표 금액, 통화, 월과 환율 기준일을 확인하세요.',
  'target-error': '월간 목표를 저장하지 못했습니다.',
  'target-saved': '월간 목표를 저장했습니다.',
  'cost-invalid': '원가와 통화를 확인하세요.',
  'cost-error': '원가를 저장하지 못했습니다. CEO 권한을 확인하세요.',
  'cost-saved': 'CEO 전용 원가를 저장했습니다.',
  'sale-invalid': '상품, 판매일과 판매 수량을 확인하세요.',
  'sale-error': '판매 수량을 저장하지 못했습니다. 해당일 공식 은행 환율 또는 권한을 확인하세요.',
  'sale-saved': '판매 수량을 기록했습니다.',
  'bank-invalid': '은행 이름과 공식 HTTPS 환율 페이지를 확인하세요.',
  'bank-error': '은행 정보를 저장하지 못했습니다. 한 조직에는 한 은행만 등록할 수 있습니다.',
  'bank-saved': '은행 정보를 저장했습니다. 공식 환율 연결 전에는 외화 계산을 사용할 수 없습니다.',
}

const displayAmount = (amount: string | number, currency: string) => `${new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 }).format(Number(amount))} ${currency}`

export default async function ErpPage({ searchParams }: { searchParams: Promise<{ month?: string; status?: string }> }) {
  const params = await searchParams
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
  const month = params.month && validMonth(params.month) ? params.month : today.slice(0, 7)
  const monthStart = `${month}-01`
  const context = await erpIdentity()
  const [productsResult, targetsResult, salesResult, bankResult] = await Promise.all([
    context.supabase.from('crm_erp_products')
      .select('id,sku,name,unit,selling_price_amount,selling_currency,active')
      .eq('organization_id', context.organizationId).order('name').limit(200),
    context.supabase.from('crm_erp_monthly_targets')
      .select('product_id,target_amount,target_currency,rate_date')
      .eq('organization_id', context.organizationId).eq('target_month', monthStart),
    context.supabase.from('crm_erp_monthly_sales_summary')
      .select('product_id,sold_units,estimated_revenue_krw')
      .eq('organization_id', context.organizationId).eq('target_month', monthStart),
    context.supabase.from('crm_erp_bank_settings')
      .select('bank_name,bank_code,official_rates_url,selected_at')
      .eq('organization_id', context.organizationId).maybeSingle(),
  ])
  if (productsResult.error || targetsResult.error || salesResult.error || bankResult.error) {
    throw new Error('ERP 자료를 읽을 수 없습니다. CRM 프로젝트의 ERP 마이그레이션을 확인하세요.')
  }
  const products = productsResult.data ?? []
  const targets = targetsResult.data ?? []
  const sales = salesResult.data ?? []
  const targetByProduct = new Map(targets.map(target => [target.product_id, target]))
  const salesByProduct = new Map(sales.map(sale => [sale.product_id, sale]))
  const rateDates = [...new Set(targets.map(target => target.rate_date))]
  const ratesResult = rateDates.length
    ? await context.supabase.from('crm_erp_fx_rates')
      .select('rate_date,currency,krw_per_unit,bank_code,source_reference,fetched_at')
      .eq('organization_id', context.organizationId).in('rate_date', rateDates)
    : { data: [], error: null }
  if (ratesResult.error) throw new Error('은행 환율을 읽을 수 없습니다.')
  const rates = ratesResult.data ?? []
  const rateByDateCurrency = new Map(rates.map(rate => [`${rate.rate_date}:${rate.currency}`, rate]))
  const rateFor = (date: string, currency: string) => currency === 'KRW' ? '1' : rateByDateCurrency.get(`${date}:${currency}`)?.krw_per_unit
  // This query is never made for workers. RLS also denies their direct API requests.
  const costsResult = context.isCeo
    ? await context.supabase.from('crm_erp_product_costs')
      .select('product_id,unit_cost_amount,cost_currency').eq('organization_id', context.organizationId)
    : null
  if (costsResult?.error) throw new Error('CEO 원가 자료를 읽을 수 없습니다.')
  const costByProduct = new Map((costsResult?.data ?? []).map(cost => [cost.product_id, cost]))
  const rows = products.map(product => {
    const target = targetByProduct.get(product.id)
    const sale = salesByProduct.get(product.id)
    const targetRate = target && rateFor(target.rate_date, target.target_currency)
    const sellingRate = target && rateFor(target.rate_date, product.selling_currency)
    const plan = target && targetRate && sellingRate ? planUnits({
      targetAmount: target.target_amount, targetRate, sellingPrice: product.selling_price_amount,
      sellingRate, recordedRevenueKrw: sale?.estimated_revenue_krw ?? '0',
    }) : null
    return { product, target, sale, plan, targetRate, sellingRate }
  })
  const completePlans = rows.filter(row => row.plan)
  const totalTarget = completePlans.reduce((sum, row) => sum + row.plan!.targetKrwScale8, 0n)
  const totalRecorded = rows.reduce((sum, row) => sum + amountMinor(row.sale?.estimated_revenue_krw ?? '0') * 1_000_000n, 0n)
  const notice = params.status && Object.hasOwn(messages, params.status) ? messages[params.status] : ''

  return <main className="erp-shell"><a href="/">← CRM 홈</a><div className="erp-heading"><p className="eyebrow">ERP · 월간 판매 계획</p><h1>월간 매출 목표 계산</h1>
    <p>상품별 판매가격과 월 목표를 기준으로 필요한 판매 수량을 계산합니다. 기록된 판매는 운영 추정치이며 청구·결제·확정 매출과 별개입니다.</p></div>
    {notice && <p className="inventory-notice" role="status">{notice}</p>}
    <section className="panel erp-period"><form method="get" action="/erp" className="inline-form"><label>조회 월<input name="month" type="month" required defaultValue={month} /></label><button className="ghost">조회</button></form>
      <p>기준 은행: <strong>{bankResult.data?.bank_name ?? '미선택'}</strong> · 외화는 해당 날짜의 공식 은행 환율이 연결되어야 계산됩니다.</p>
    </section>
    <div className="erp-summary"><div><span>환율이 준비된 상품 목표 합계</span><strong>{roundedKrw(totalTarget)}</strong></div><div><span>수기 판매 기록의 예상 금액</span><strong>{roundedKrw(totalRecorded)}</strong></div><div><span>계산 가능한 목표</span><strong>{completePlans.length} / {targets.length}개 상품</strong></div></div>
    <section className="panel"><h2>상품별 목표와 필요 수량</h2><p>필요 수량은 목표 금액 ÷ 현재 판매가격을 올림한 값입니다. 이미 기록된 예상 매출을 빼고 추가로 필요한 수량도 표시합니다.</p>
      <div className="erp-grid">{rows.length ? rows.map(({ product, target, sale, plan }) => <article className="erp-card" key={product.id}>
        <div className="erp-card-head"><strong>{product.name}</strong><span>{product.sku}{product.active ? '' : ' · 비활성'}</span></div>
        <p>판매가격: {displayAmount(product.selling_price_amount, product.selling_currency)} / {product.unit}</p>
        <p>월 목표: {target ? displayAmount(target.target_amount, target.target_currency) : 'CEO 입력 대기'}</p>
        {target && <p>환율 기준일: {target.rate_date}</p>}
        <p>기록된 판매: {sale?.sold_units ?? 0} {product.unit} · 예상 {displayAmount(sale?.estimated_revenue_krw ?? '0', 'KRW')}</p>
        {plan ? <div className="erp-unit-plan"><span>목표 달성에 필요한 총수량 <strong>{plan.unitsForTarget.toLocaleString('ko-KR')} {product.unit}</strong></span><span>추가 필요 수량 <strong>{plan.additionalUnits.toLocaleString('ko-KR')} {product.unit}</strong></span></div>
          : <p className="erp-pending">{target ? '해당 기준일의 공식 은행 환율 연결이 필요합니다.' : '목표를 입력하면 필요 수량을 계산합니다.'}</p>}
      </article>) : <p className="empty">등록된 상품이 없습니다. CEO가 상품을 먼저 등록해야 합니다.</p>}</div>
    </section>
    <section className="panel"><h2>판매 수량 기록</h2><p>직원이 실제로 확인한 판매 수량을 입력합니다. 외화 상품은 판매일의 공식 은행 환율이 없으면 저장되지 않습니다.</p>
      <form action={recordSoldUnits} className="erp-form"><label>상품<select name="product_id" required defaultValue=""><option value="" disabled>상품 선택</option>{products.filter(product => product.active).map(product => <option key={product.id} value={product.id}>{product.sku} · {product.name}</option>)}</select></label>
        <label>판매일<input name="sold_on" type="date" required defaultValue={today} /></label><label>판매 수량<input name="quantity" type="number" required min={1} max={1000000} step={1} /></label><button className="primary" disabled={!products.some(product => product.active)}>수량 기록</button></form>
    </section>
    {context.isCeo && <section className="panel erp-ceo" aria-label="CEO 전용 관리"><p className="eyebrow">CEO 전용</p><h2>상품·목표·원가 관리</h2><p>원가는 CEO 권한으로만 조회하거나 수정할 수 있습니다. 다른 직원의 화면이나 API 결과에는 원가가 포함되지 않습니다.</p>
      <div className="erp-admin-grid"><div><h3>상품 등록</h3><form action={createErpProduct} className="erp-form"><label>SKU<input name="sku" required maxLength={80} /></label><label>상품명<input name="name" required maxLength={160} /></label><label>단위<input name="unit" required maxLength={20} defaultValue="개" /></label><label>판매가격<input name="selling_price_amount" type="number" required min="0.01" max="1000000000" step="0.01" /></label><label>판매 통화<input name="selling_currency" required pattern="[A-Za-z]{3}" maxLength={3} defaultValue="KRW" /></label><button className="primary">상품 등록</button></form></div>
        <div><h3>월 목표 입력</h3><form action={saveMonthlyTarget} className="erp-form"><label>상품<select name="product_id" required defaultValue=""><option value="" disabled>상품 선택</option>{products.map(product => <option key={product.id} value={product.id}>{product.sku} · {product.name}</option>)}</select></label><label>목표 월<input name="target_month" type="month" required defaultValue={month} /></label><label>목표 매출액<input name="target_amount" type="number" required min="0" max="1000000000000" step="0.01" /></label><label>목표 통화<input name="target_currency" required pattern="[A-Za-z]{3}" maxLength={3} defaultValue="KRW" /></label><label>환율 기준일<input name="rate_date" type="date" required defaultValue={today} /></label><button className="primary" disabled={!products.length}>월 목표 저장</button></form></div></div>
      <h3>상품별 원가와 판매가격</h3><div className="erp-grid">{products.map(product => <div className="erp-card" key={product.id}><strong>{product.name}</strong><p>현재 판매가격: {displayAmount(product.selling_price_amount, product.selling_currency)}</p>
        <form action={updateErpProduct} className="erp-form"><input type="hidden" name="product_id" value={product.id} /><label>판매가격<input name="selling_price_amount" type="number" required min="0.01" max="1000000000" step="0.01" defaultValue={product.selling_price_amount} /></label><label>판매 통화<input name="selling_currency" required maxLength={3} pattern="[A-Za-z]{3}" defaultValue={product.selling_currency} /></label><button className="ghost">가격 변경</button></form>
        <p className="erp-cost">CEO 전용 원가: {costByProduct.has(product.id) ? displayAmount(costByProduct.get(product.id)!.unit_cost_amount, costByProduct.get(product.id)!.cost_currency) : '미입력'}</p>
        <form action={saveProductCost} className="erp-form"><input type="hidden" name="product_id" value={product.id} /><label>단위 원가<input name="unit_cost_amount" type="number" required min="0" max="1000000000" step="0.01" defaultValue={costByProduct.get(product.id)?.unit_cost_amount ?? ''} /></label><label>원가 통화<input name="cost_currency" required maxLength={3} pattern="[A-Za-z]{3}" defaultValue={costByProduct.get(product.id)?.cost_currency ?? 'KRW'} /></label><button className="ghost">원가 저장</button></form></div>)}</div>
      <h3>협력 은행</h3>{bankResult.data ? <p>선택된 은행: <strong>{bankResult.data.bank_name}</strong> · 공식 환율 페이지: <a href={bankResult.data.official_rates_url} target="_blank" rel="noreferrer">확인</a>. 환율 연동 전까지 외화 계산은 잠겨 있습니다.</p>
        : <><p>법인 계좌 개설 후 은행과 공식 환율 페이지를 한 번 등록하세요. 등록만으로 자동 환율 수집이 시작되지는 않습니다. 선택한 은행의 공식 연동 방식이 확인된 후 연결합니다.</p><form action={selectErpBank} className="erp-form"><label>은행 종류<select name="bank_code" required defaultValue=""><option value="" disabled>선택</option><option value="kb">KB국민은행</option><option value="shinhan">신한은행</option><option value="hana">하나은행</option><option value="woori">우리은행</option><option value="other">기타 은행</option></select></label><label>은행 이름<input name="bank_name" required maxLength={120} /></label><label>공식 환율 페이지<input name="official_rates_url" type="url" required maxLength={300} placeholder="https://" /></label><button className="ghost">은행 등록</button></form></>}
    </section>}
  </main>
}

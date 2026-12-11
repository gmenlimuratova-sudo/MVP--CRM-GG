import { signIn } from './actions'

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams
  return <main className="login-shell"><section className="login-card">
    <div className="eyebrow">BIDIBI · PRIVATE WORKSPACE</div>
    <h1>CRM 로그인</h1><p>초대된 직원만 고객 기록을 볼 수 있습니다.</p>
    <form action={signIn} className="form-stack">
      <label>이메일<input name="email" type="email" autoComplete="email" required /></label>
      <label>비밀번호<input name="password" type="password" autoComplete="current-password" required /></label>
      {error && <p role="alert" className="error">로그인 정보를 확인하세요.</p>}
      <button className="primary">로그인</button>
    </form>
  </section></main>
}

import './globals.css'

export const metadata = { title: 'BiDiBi CRM', description: 'BiDiBi customer relationship management' }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body>{children}</body></html>
}

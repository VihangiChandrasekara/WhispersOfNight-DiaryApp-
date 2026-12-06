import Image from 'next/image'

export default function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="auth-page flex min-h-screen items-center justify-center px-5 py-8">
      <div className="w-full max-w-sm">
        <div className="mb-7 text-center">
          <div className="relative mx-auto mb-2 h-32 w-32">
            <Image src="/icons/whispers-book-logo.png" alt="Whispers of Night book and moon logo" fill priority sizes="128px" className="object-contain" />
          </div>
          <h1 className="auth-heading font-display text-2xl font-semibold text-white">Whispers of Night</h1>
          <p className="mt-1 text-sm text-lav-300">Write · Reflect · Remember</p>
        </div>
        <div className="auth-card card">
          <h2 className="text-center text-xl font-semibold text-white">{title}</h2>
          <p className="mb-6 mt-1 text-center text-sm text-slate-400">{subtitle}</p>
          {children}
        </div>
      </div>
    </main>
  )
}

import { AppProvider } from '@/components/AppContext'
import EncryptionGate from '@/components/EncryptionGate'
import LockGate from '@/components/LockGate'
import Nav from '@/components/Nav'
import Reminder from '@/components/Reminder'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppProvider>
      <LockGate>
        <EncryptionGate>
          <Nav />
          <Reminder />
          <main className="mx-auto max-w-5xl px-4 pb-28 pt-20 md:ml-52 md:max-w-none md:px-6 md:pb-10 md:pt-24">
            <div className="mx-auto w-full max-w-[1400px]">{children}</div>
          </main>
        </EncryptionGate>
      </LockGate>
    </AppProvider>
  )
}

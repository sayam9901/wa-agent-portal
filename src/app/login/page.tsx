import { redirect } from 'next/navigation'
import type { CSSProperties, ReactNode } from 'react'
import { Logo } from '@/components/icons'
import { LoginForm } from '@/components/LoginForm'
import { getUser, homePath } from '@/lib/auth'

export default async function LoginPage() {
  const user = await getUser()
  if (user) redirect(homePath(user))

  return (
    <div className="min-h-dvh flex flex-col lg:grid lg:grid-cols-2">
      <div className="bg-side px-6 py-4 lg:hidden">
        <Logo />
      </div>
      <main className="chat-wallpaper flex-1 flex items-center justify-center px-5 py-12">
        <div className="card w-full max-w-md p-7 sm:p-9 shadow-[0_12px_32px_-12px_rgb(27_42_74/0.25)]">
          <h1 className="page-title">Log in to your inbox</h1>
          <p className="text-muted mt-1 mb-7">
            See your chats and pick up the ones that need you.
          </p>
          <LoginForm />
          <p className="text-muted mt-6 pt-5 border-t border-line">
            Forgot your password? Ask your Relay contact to set a new one.
          </p>
        </div>
      </main>

      {/* The product in one picture: customer, agent, then a person. */}
      <aside className="hidden lg:flex bg-side text-white flex-col justify-between gap-10 p-12 xl:p-16">
        <div className="max-w-lg w-full mx-auto">
          <Logo />
        </div>
        <div className="max-w-lg w-full mx-auto">
          <p className="text-4xl font-semibold leading-tight mb-10 text-balance">
            Relay answers the routine questions. Your team gets the rest.
          </p>
          <div className="space-y-4 text-ink">
            <Sample at={0.4} who="Customer" className="bg-white">
              Sunday ko open ho?
            </Sample>
            <Sample at={1.3} typing who="Riya, agent" className="bg-[#cfdcf7] ml-auto">
              Sunday ko hum band rehte hain. Monday se Saturday, 8 AM to 9 PM.
            </Sample>
            <Sample at={3.6} who="Customer" className="bg-white">
              My parcel arrived broken.
            </Sample>
            <Sample at={4.7} typing who="Your team" className="bg-marigold ml-auto">
              Sorry about that. I&apos;m opening a claim for you now.
            </Sample>
          </div>
        </div>
        <p className="text-side-text max-w-lg w-full mx-auto">Example conversation</p>
      </aside>
    </div>
  )
}

function Sample({
  at,
  who,
  typing = false,
  className,
  children,
}: {
  /** Seconds before the message appears. */
  at: number
  who: string
  /** Show typing dots before the text. */
  typing?: boolean
  className: string
  children: ReactNode
}) {
  return (
    <div
      style={{ '--at': `${at}s` } as CSSProperties}
      className={`msg-in w-fit max-w-[80%] rounded-lg px-4 py-3 ${className}`}
    >
      <p className="text-sm font-medium opacity-75">{who}</p>
      <div className="relative">
        {typing ? (
          <span aria-hidden className="typing-dots absolute left-0 top-2 gap-1.5">
            <i className="size-2 rounded-full bg-ink" />
            <i className="size-2 rounded-full bg-ink" />
            <i className="size-2 rounded-full bg-ink" />
          </span>
        ) : null}
        <p className={typing ? 'msg-text' : undefined}>{children}</p>
      </div>
    </div>
  )
}

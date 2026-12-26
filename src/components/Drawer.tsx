'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { Icon } from './icons'

/** Slide-over panel. A native dialog, so Escape and focus work by themselves. */
export function Drawer({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    // Otherwise focus lands on the close button.
    dialog?.querySelector<HTMLElement>('form input, form textarea')?.focus()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className="drawer"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div className="flex items-center justify-between px-6 py-4 border-b border-line sticky top-0 bg-panel z-10">
        <h2 className="text-lg font-semibold">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="p-2 -mr-2 rounded-md text-muted hover:bg-panel-2 cursor-pointer"
        >
          <Icon name="close" />
        </button>
      </div>
      <div className="p-6">{children}</div>
    </dialog>
  )
}

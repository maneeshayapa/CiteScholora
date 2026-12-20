import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { IconButton } from './Button'

/** Modal built on <dialog>: bottom sheet on phones, centred on larger screens. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      aria-label={title}
      className="m-0 mt-auto max-h-[85dvh] w-full max-w-none rounded-t-2xl bg-surface text-ink backdrop:bg-black/50 sm:m-auto sm:max-w-lg sm:rounded-panel"
    >
      {open && (
        <div className="safe-bottom">
          <div className="flex items-center justify-between border-b border-line py-2 pr-2 pl-5">
            <h2 className="text-lg font-semibold">{title}</h2>
            <IconButton icon={X} label="Close" onClick={onClose} />
          </div>
          <div className="p-5">{children}</div>
        </div>
      )}
    </dialog>
  )
}

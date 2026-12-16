export type ConfirmDialogTone = 'danger' | 'warning' | 'info'

export interface ConfirmDialogOptions {
  tone?: ConfirmDialogTone
  eyebrow?: string
  title: string
  description: string
  itemLabel?: string
  itemMeta?: string
  requireAckText?: string
  confirmLabel?: string
  cancelLabel?: string
}

interface ConfirmDialogState {
  open: boolean
  options: ConfirmDialogOptions | null
}

let activeResolver: ((accepted: boolean) => void) | null = null

export function useConfirmDialog() {
  const state = useState<ConfirmDialogState>('nlc-admin-confirm-dialog', () => ({
    open: false,
    options: null,
  }))

  function openConfirm(options: ConfirmDialogOptions): Promise<boolean> {
    if (activeResolver) {
      activeResolver(false)
      activeResolver = null
    }
    state.value = {
      open: true,
      options: {
        tone: 'danger',
        cancelLabel: 'Cancel',
        confirmLabel: 'Confirm',
        ...options,
      },
    }
    return new Promise<boolean>((resolve) => {
      activeResolver = resolve
    })
  }

  function resolveConfirm(accepted: boolean) {
    state.value = {
      open: false,
      options: null,
    }
    if (activeResolver) {
      const fn = activeResolver
      activeResolver = null
      fn(accepted)
    }
  }

  return {
    state,
    openConfirm,
    resolveConfirm,
  }
}

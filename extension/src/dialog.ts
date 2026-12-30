export interface DialogFact {
  label: string
  value: string
}

export interface DialogOptions {
  kind: 'permission' | 'warning' | 'confirmation' | 'authorization'
  title: string
  description: string
  facts: DialogFact[]
  privacy: string
  allowLabel: string
  denyLabel: string
  destructive?: boolean
  icon?: 'shield' | 'update' | 'cleanup' | 'cookies' | 'blocking' | 'live' | 'reports'
}

let dialogOpen = false
const iconPaths: Record<NonNullable<DialogOptions['icon']>, string[]> = {
  shield: ['M24 5 39 11v11c0 10-6 17-15 21C15 39 9 32 9 22V11l15-6Z', 'm17 23 5 5 10-11'],
  update: ['M37 18a14 14 0 0 0-24-5L9 16', 'M9 8v8h8', 'M11 30a14 14 0 0 0 24 5l4-3', 'M39 40v-8h-8'],
  cleanup: ['M9 13h30', 'M15 13v23c0 2 1 3 3 3h12c2 0 3-1 3-3V13', 'M18 9h12l2 4H16l2-4Z', 'M20 19v12', 'M28 19v12'],
  cookies: ['M24 5a19 19 0 1 0 19 19c-6 0-10-4-10-9 0-2 1-4 2-6-4 0-8-1-11-4Z', 'M17 23h.1', 'M25 31h.1', 'M15 32h.1'],
  blocking: ['M24 5 39 11v11c0 10-6 17-15 21C15 39 9 32 9 22V11l15-6Z', 'M18 24h12'],
  live: ['M5 24s7-12 19-12 19 12 19 12-7 12-19 12S5 24 5 24Z', 'M24 19a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z'],
  reports: ['M13 6h16l7 7v29H13z', 'M29 6v8h7', 'M19 23h11', 'M19 29h11', 'M19 35h8'],
}

function setIcon(icon: NonNullable<DialogOptions['icon']>) {
  const svg = document.querySelector<SVGSVGElement>('.permission-emblem svg')!
  svg.replaceChildren()
  for (const data of iconPaths[icon]) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', data)
    svg.append(path)
  }
}

function setText(id: string, value: string) {
  document.querySelector<HTMLElement>(`#${id}`)!.textContent = value
}

export function showDialog(options: DialogOptions, onAllow: () => boolean | Promise<boolean>): Promise<boolean> {
  const backdrop = document.querySelector<HTMLElement>('#permission-dialog-backdrop')!
  const dialog = document.querySelector<HTMLElement>('#permission-dialog')!
  const allow = document.querySelector<HTMLButtonElement>('#permission-allow')!
  const deny = document.querySelector<HTMLButtonElement>('#permission-deny')!
  const facts = document.querySelector<HTMLDListElement>('#permission-dialog-facts')!
  const status = document.querySelector<HTMLElement>('#permission-dialog-status')!
  const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : undefined

  if (dialogOpen) return Promise.resolve(false)
  dialogOpen = true
  dialog.setAttribute('role', options.kind === 'warning' ? 'alertdialog' : 'dialog')
  dialog.setAttribute('aria-labelledby', 'permission-dialog-title')
  dialog.dataset.kind = options.kind
  dialog.dataset.icon = options.icon ?? 'shield'
  setIcon(options.icon ?? 'shield')
  setText('permission-dialog-kind', options.kind === 'permission' ? 'OPTIONAL PERMISSION' : options.kind === 'authorization' ? 'YOUR AUTHORIZATION' : options.kind === 'warning' ? 'DESTRUCTIVE ACTION' : 'CONFIRMATION')
  setText('permission-dialog-title', options.title)
  setText('permission-dialog-description', options.description)
  setText('permission-dialog-privacy', options.privacy)
  allow.querySelector('span')!.textContent = options.allowLabel
  deny.querySelector('span')!.textContent = options.denyLabel
  allow.classList.toggle('is-destructive', options.destructive === true)
  allow.disabled = false
  deny.disabled = false
  status.hidden = true
  status.textContent = ''
  facts.replaceChildren()
  for (const fact of options.facts) {
    const term = document.createElement('dt')
    const detail = document.createElement('dd')
    term.textContent = fact.label
    detail.textContent = fact.value
    facts.append(term, detail)
  }

  backdrop.hidden = false
  backdrop.classList.remove('is-closing', 'is-denied')
  dialog.classList.remove('is-closing', 'is-denied')

  return new Promise((resolve) => {
    let settled = false
    let closeFinished = false
    let actionSettled = false
    let actionResult = false
    const finish = (result: boolean | undefined, denied = false) => {
      if (settled) return
      settled = true
      backdrop.classList.add('is-closing')
      dialog.classList.add('is-closing')
      if (denied) {
        backdrop.classList.add('is-denied')
        dialog.classList.add('is-denied')
      }
      const close = () => {
        backdrop.hidden = true
        backdrop.classList.remove('is-closing', 'is-denied')
        dialog.classList.remove('is-closing', 'is-denied')
        dialogOpen = false
        document.removeEventListener('keydown', onKeyDown, true)
        backdrop.removeEventListener('click', onBackdropClick)
        allow.removeEventListener('click', onAllowClick)
        deny.removeEventListener('click', onDenyClick)
        previousFocus?.focus()
        closeFinished = true
        if (typeof result === 'boolean') resolve(result)
        else if (actionSettled) resolve(actionResult)
      }
      window.setTimeout(close, 190)
    }

    const onDenyClick = () => finish(false, true)
    const onBackdropClick = (event: MouseEvent) => {
      if (event.target === backdrop) finish(false, true)
    }
    const onAllowClick = () => {
      allow.disabled = true
      deny.disabled = true
      let result: boolean | Promise<boolean>
      try {
        result = onAllow()
      } catch {
        result = false
      }
      finish(undefined)
      Promise.resolve(result).then((value) => {
        actionResult = Boolean(value)
        actionSettled = true
        if (closeFinished) resolve(actionResult)
      }, () => {
        actionSettled = true
        if (closeFinished) resolve(false)
      })
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        finish(false, true)
        return
      }
      if (event.key !== 'Tab') return
      const focusable = [...dialog.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
        .filter((element) => element.offsetParent !== null)
      if (!focusable.length) {
        event.preventDefault()
        dialog.focus()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    allow.addEventListener('click', onAllowClick)
    deny.addEventListener('click', onDenyClick)
    backdrop.addEventListener('click', onBackdropClick)
    document.addEventListener('keydown', onKeyDown, true)
    deny.focus()
  })
}

export function requestBrowserPermission(
  permissions: string[],
  origins: string[],
): Promise<boolean> {
  return new Promise((resolve) => {
    chrome.permissions.request({ permissions, origins }, (granted) => {
      resolve(!chrome.runtime.lastError && granted)
    })
  })
}

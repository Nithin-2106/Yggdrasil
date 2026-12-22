/**
 * onKeyDown for a role="radiogroup" made of buttons: the arrow keys move to
 * the next or previous choice and pick it, as they do for real radio buttons.
 */
export function radioKeys(e) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
  if (!step || e.ctrlKey || e.metaKey || e.altKey) return
  const radios = [...e.currentTarget.querySelectorAll('[role="radio"]:not(:disabled)')]
  const i = radios.indexOf(e.target)
  if (i < 0) return
  e.preventDefault()
  const next = radios[(i + step + radios.length) % radios.length]
  next.focus()
  next.click()
}

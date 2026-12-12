// The Contra checkout on a package page. Contra's frame posts messages to this page; this script sizes the
// frame to its content and says what happened when a payment goes through or fails.
(() => {
  const EMAIL = 'apoorvdarshan@gmail.com'
  const frameOf = (source) => [...document.querySelectorAll('iframe[data-checkout]')].find((frame) => frame.contentWindow === source)
  const say = (frame, text, withEmail) => {
    const status = frame.closest('.book')?.querySelector('[data-checkout-status]')
    if (!status) return
    status.textContent = text
    if (withEmail) {
      const link = document.createElement('a')
      link.href = `mailto:${EMAIL}`
      link.textContent = EMAIL
      status.append(' ', link, '.')
    }
    status.scrollIntoView({ block: 'nearest' })
  }
  window.addEventListener('message', (event) => {
    if (event.origin !== 'https://contra.com' || event.data?.source !== 'contra-checkout') return
    const frame = frameOf(event.source)
    if (!frame) return
    const { type, payload } = event.data
    if (type === 'contra:resize') {
      const height = Number(payload?.height)
      if (height > 0) frame.style.height = `${Math.ceil(height)}px`
    } else if (type === 'contra:payment_succeeded') {
      say(frame, 'Payment received. Thank you. We will email you to take your brief.')
    } else if (type === 'contra:error') {
      if (payload?.code === 'LINK_UNAVAILABLE') say(frame, 'This checkout is not available right now. To book, email', true)
      else say(frame, 'The payment did not go through. Try again, or email', true)
    }
  })
})()

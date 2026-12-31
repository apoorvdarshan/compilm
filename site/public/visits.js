// The copyright year in the footer follows the calendar. The year in the HTML is the fallback.
for (const year of document.querySelectorAll('[data-year]')) year.textContent = String(new Date().getFullYear());

// The visitor count in the footer, from the counter at visits.apoorvdarshan.com. A browser adds at most one visit a
// day (it keeps the day in localStorage) and otherwise only reads the count; the counter also ignores a browser's
// repeat visits within six hours. Only the deployed site counts. If the count doesn't load, the footer shows nothing.
(() => {
  const VISITS_URL = 'https://visits.apoorvdarshan.com/v1/compilm'
  const VISIT_DAY_KEY = 'visit-day'
  const line = document.querySelector('[data-visits]')
  if (!line || !window.fetch) return
  if (location.protocol !== 'https:' || /^(localhost|127\.|\[::1\])/.test(location.hostname)) return
  const today = new Date().toISOString().slice(0, 10)
  let counted
  try {
    counted = localStorage.getItem(VISIT_DAY_KEY) === today
  } catch {
    counted = true // Storage is blocked: only read the count, so this browser can't inflate it.
  }
  fetch(VISITS_URL, { method: counted ? 'GET' : 'POST', headers: { Accept: 'application/json' } })
    .then((response) => (response.ok ? response.json() : null))
    .then((data) => {
      const visits = data?.visits
      if (typeof visits !== 'number' || !Number.isFinite(visits) || visits <= 0) return
      try {
        localStorage.setItem(VISIT_DAY_KEY, today)
      } catch {
        // Storage is blocked: still show the count.
      }
      line.textContent = `${new Intl.NumberFormat('en-US').format(visits)} ${visits === 1 ? 'visitor' : 'visitors'}`
      line.hidden = false
    })
    .catch(() => {})
})()

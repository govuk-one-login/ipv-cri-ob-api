import { apiFetch } from '../utils/api-client'

const ECOSPEND_DOMAIN = '.ecospend.com'
const MAX_REDIRECTS = 10
const TIMEOUT_MS = 10_000

export const authoriseAtMockBank = async (bankConsentUrl: string): Promise<void> => {
  const authorisePage = await fetch(bankConsentUrl, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  const authoriseUrl = new URL(authorisePage.url)
  const state = authoriseUrl.searchParams.get('state')
  if (!state) {
    throw new Error(`Bank consent URL did not redirect to the mock bank: ${authoriseUrl.href}`)
  }

  const response = await apiFetch(`${authoriseUrl.origin}${authoriseUrl.pathname}`, {
    body: JSON.stringify({
      AccountHolderNameMode: 'exact',
      AccountHolderNames: '',
      AccountNumber: '',
      RedirectUrl: authoriseUrl.searchParams.get('redirect_uri'),
      Result: 'confirm',
      SelectedAccount: 'Primary',
      SortCode: '',
      State: state
    }),
    headers: {
      'content-type': 'application/json; charset=UTF-8',
      'x-requested-with': 'XMLHttpRequest'
    },
    method: 'POST'
  })
  if (response.status() !== 200) {
    throw new Error(`Mock bank authorisation failed: ${response.status()} ${response.text()}`)
  }

  await completeEcospendRedirect(response.text())
}

// skips Ecospend's redirect pages and calls 'redirecting' directly
const completeEcospendRedirect = async (redirectUrl: string): Promise<void> => {
  const { hash } = new URL(redirectUrl)
  const redirectPage = await fetch(redirectUrl, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  const { origin } = new URL(redirectPage.url)
  const linkRedirectUrl = `${origin}/redirect/linkredirect?&${hash.slice(1)}`
  let url = new URL(`${origin}/redirect/redirecting?parameters=${linkRedirectUrl}`)

  // stop once Ecospend hands back to our return_url
  for (let hop = 0; hop < MAX_REDIRECTS; hop++) {
    if (!url.hostname.endsWith(ECOSPEND_DOMAIN)) return
    console.log(`→ GET ${url.origin}${url.pathname}`)
    const hopResponse = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS)
    })
    const location = hopResponse.headers.get('location')
    if (!location) {
      throw new Error(
        `Ecospend redirect stopped at ${url.origin}${url.pathname} [status: ${hopResponse.status}]`
      )
    }
    url = new URL(location, url)
  }
  throw new Error(`Ecospend redirect did not reach the return_url within ${MAX_REDIRECTS} hops`)
}

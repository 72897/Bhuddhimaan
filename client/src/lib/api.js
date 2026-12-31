import axios from 'axios'

// Empty means same origin, which the Vite dev server proxies to the API
axios.defaults.baseURL = import.meta.env.VITE_BASE_URL || ''

// Prefer the server's explanation over axios' "Request failed with status code 500"
export const getErrorMessage = (error, fallback = 'Something went wrong') => {
  const data = error.response?.data
  if (data?.error || data?.message) return data.error || data.message
  if (error.code === 'ERR_NETWORK') return 'Cannot reach the server. Please try again.'
  return error.message || fallback
}

// Local calendar date as YYYY-MM-DD (toISOString would give the UTC date)
export const toDateString = (date = new Date()) => {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export const USAGE_CHANGED = 'usage-changed'
export const LIMIT_REACHED = 'limit-reached'

// Every AI tool goes through axios, so usage is tracked here instead of on each page
axios.interceptors.response.use(
  (response) => {
    if (response.config.url?.startsWith('/api/ai/')) window.dispatchEvent(new Event(USAGE_CHANGED))
    return response
  },
  (error) => {
    if (error.response?.data?.code === 'FREE_LIMIT_REACHED') {
      window.dispatchEvent(new Event(USAGE_CHANGED))
      window.dispatchEvent(new Event(LIMIT_REACHED))
    }
    return Promise.reject(error)
  }
)

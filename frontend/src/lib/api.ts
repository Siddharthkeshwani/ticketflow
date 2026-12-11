import { supabase } from './supabase'

export class ApiError extends Error {
  status: number
  code: string
  retryAfter: number

  constructor(message: string, status = 0, code = 'network_error', retryAfter = 0) {
    super(message)
    this.status = status
    this.code = code
    this.retryAfter = retryAfter
  }
}

let refresh: Promise<string | undefined> | undefined

async function parse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    throw new ApiError(data?.error?.message ?? 'The request could not be completed.',
      response.status, data?.error?.code, Number(response.headers.get('Retry-After')) || 0)
  }
  return data as T
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (!supabase) throw new ApiError('TicketFlow sign-in is not configured.', 503, 'config_invalid')
  const client = supabase
  async function send(token?: string) {
    const headers = new Headers(options.headers)
    if (token) headers.set('Authorization', 'Bearer ' + token)
    if (options.body) headers.set('Content-Type', 'application/json')
    try {
      return await fetch('/api' + path, { ...options, headers })
    } catch (error) {
      if (options.signal?.aborted) throw error
      throw new ApiError('Could not connect to TicketFlow. Try again.')
    }
  }

  const { data: { session } } = await client.auth.getSession()
  let response = await send(session?.access_token)
  if (response.status === 401) {
    const { data } = await client.auth.getSession()
    let token = data.session?.access_token
    if (token === session?.access_token) {
      refresh ??= client.auth.refreshSession().then(result => result.data.session?.access_token)
        .catch(() => undefined).finally(() => { refresh = undefined })
      token = await refresh
    }
    if (token) response = await send(token)
    if (!token || response.status === 401) {
      await client.auth.signOut({ scope: 'local' })
      window.location.replace('/login')
    }
  }
  return parse<T>(response)
}

export function apiPath(path: string, values: Record<string, string | number | undefined>) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== '') params.set(key, String(value))
  }
  return path + (params.size ? '?' + params.toString() : '')
}

export function explain(error: unknown) {
  return error instanceof Error ? error.message : 'The request could not be completed.'
}

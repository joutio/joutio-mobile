import type { AbortSignalLike, HttpClient, HttpQuery } from '@joutio/client/core'
import type { ApiError } from '@joutio/client/core/types'

// Expo SDK 58 installe expo/fetch globalement. Son encodeur multipart refuse
// les pièces RN { uri, name, type }. Le transport XHR de whatwg-fetch garde
// ces fichiers locaux et laisse le réseau natif construire le multipart.
const { fetch: multipartFetch, Response: XhrResponse } = require('whatwg-fetch') as { fetch: typeof globalThis.fetch; Response: typeof globalThis.Response }

interface ApiClientConfig {
  baseUrl: string
  defaultHeaders?: Record<string, string>
  onError?: (error: ApiError) => void
  getAuthToken?: () => string | null
  onUnauthorized?: () => Promise<boolean>
  /** 401 encore après un renouvellement réussi : le token n'est pas accepté, la session doit finir. */
  onRejectedAfterRefresh?: () => void
}

interface RequestOptions extends Omit<RequestInit, 'body' | 'signal'> {
  /** Paramètres d'URL ; une valeur absente (`undefined`, `null`) n'est pas envoyée. */
  query?: HttpQuery
  /** Annulation : le `signal` de React Query (un `AbortSignal`, vu par la lib comme `AbortSignalLike`). */
  signal?: AbortSignalLike
  body?: unknown
  absolute?: boolean
  /**
   * Progression de l'envoi (0 à 1) d'un corps `FormData` : l'envoi passe par `XMLHttpRequest`, dont
   * `upload.onprogress` est alimenté nativement par le réseau React Native (`didSendNetworkData`).
   */
  onUploadProgress?: (fraction: number) => void
}

/** Envoi `FormData` avec progression ; la réponse est rendue en `Response` et traitée comme les autres. */
function sendWithProgress(
  url: string,
  method: string,
  headers: Record<string, string>,
  body: FormData,
  onProgress: (fraction: number) => void,
): Promise<Response> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(method, url)
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value)
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) onProgress(event.loaded / event.total)
    }
    xhr.onload = () => {
      onProgress(1)
      const empty = xhr.status === 204 || xhr.status === 205 || xhr.status === 304
      resolve(new XhrResponse(empty ? null : xhr.responseText, { status: xhr.status, statusText: xhr.statusText }))
    }
    xhr.onerror = () => reject(new TypeError('Network request failed'))
    xhr.ontimeout = () => reject(new TypeError('Network request timed out'))
    xhr.send(body)
  })
}

function buildUrl(baseUrl: string, path: string, query?: RequestOptions['query']): string {
  const root = baseUrl.replace(/\/$/, '')
  let url = path.startsWith('http') ? path : `${root}${path}`
  if (query) {
    const search = Object.entries(query)
      .filter(([, value]) => value !== undefined && value !== null)
      .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
      .join('&')
    if (search) url += `${url.includes('?') ? '&' : '?'}${search}`
  }
  return url
}

/**
 * Client fetch typé (React Native) : base URL, JSON, erreur centralisée, Bearer token. Implémente le `HttpClient` de
 * `@joutio/client` (`{ body, query, signal }`), fourni à `JoutioClientProvider`.
 * Volontairement sans `URL`/`URLSearchParams` (support RN hétérogène).
 */
export function createApiClient(clientConfig: ApiClientConfig) {
  const { baseUrl, defaultHeaders = {}, onError, getAuthToken, onUnauthorized, onRejectedAfterRefresh } = clientConfig

  async function request<T>(method: string, path: string, options: RequestOptions = {}, retried = false): Promise<T> {
    const { query, body, headers: reqHeaders, absolute, onUploadProgress, signal, ...fetchOptions } = options
    const url = buildUrl(baseUrl, path, query)
    void absolute

    const multipart = body instanceof FormData
    const headers: Record<string, string> = {
      ...(multipart ? {} : { 'Content-Type': 'application/json' }),
      ...defaultHeaders,
      ...(reqHeaders as Record<string, string> | undefined),
    }
    const token = getAuthToken?.()
    if (token) headers['Authorization'] = `Bearer ${token}`

    const transport = multipart ? multipartFetch : fetch
    let response: Response
    try {
      response =
        multipart && onUploadProgress
          ? await sendWithProgress(url, method, headers, body, onUploadProgress)
          : await transport(url, {
              method,
              headers,
              body: multipart ? body : body !== undefined ? JSON.stringify(body) : undefined,
              ...fetchOptions,
              signal: signal as AbortSignal | undefined,
            })
    } catch (cause) {
      if (signal?.aborted) throw cause
      // La requête n'a pas atteint le serveur (hors ligne, échec de `fetch`, délai dépassé).
      const failure: ApiError = { message: cause instanceof Error ? cause.message : 'Network request failed', network: true }
      throw failure
    }

    if (!response.ok) {
      if (response.status === 401 && !retried && onUnauthorized) {
        const refreshed = await onUnauthorized()
        if (refreshed) {
          return request<T>(method, path, options, true)
        }
      }
      if (response.status === 401 && retried) onRejectedAfterRefresh?.()
      const error: ApiError = await response.json().catch(() => ({
        message: response.statusText,
        statusCode: response.status,
      }))
      error.statusCode = error.statusCode ?? response.status
      onError?.(error)
      throw error
    }

    if (response.status === 204) return undefined as T
    const text = await response.text()
    if (!text) return undefined as T
    return JSON.parse(text) as T
  }

  return {
    get<T>(path: string, opts?: RequestOptions) {
      return request<T>('GET', path, opts)
    },
    post<T>(path: string, opts?: RequestOptions) {
      return request<T>('POST', path, opts)
    },
    put<T>(path: string, opts?: RequestOptions) {
      return request<T>('PUT', path, opts)
    },
    patch<T>(path: string, opts?: RequestOptions) {
      return request<T>('PATCH', path, opts)
    },
    delete<T>(path: string, opts?: RequestOptions) {
      return request<T>('DELETE', path, opts)
    },
  } satisfies HttpClient
}

export type ApiClient = ReturnType<typeof createApiClient>

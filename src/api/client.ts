const getApiBaseUrl = () => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL
  }
  if (import.meta.env.VITE_SOCKET_URL) {
    return import.meta.env.VITE_SOCKET_URL
  }
  if (import.meta.env.DEV) {
    return 'http://localhost:3001'
  }
  // Même origine que la page : le serveur Node sert aussi le front, sous le
  // même préfixe (ex. /test, voir server/index.js). Vide à la racine.
  return import.meta.env.BASE_URL.replace(/\/$/, '')
}

export const API_BASE_URL = getApiBaseUrl()

export const UNAUTHORIZED_MESSAGE = 'Réservé à l’éditeur de la banque.'

export class ApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    public response?: unknown
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export async function apiRequest<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`
  const config: RequestInit = {
    // Le cookie de session du compte part aussi vers un serveur d'une autre origine (dev)
    credentials: 'include',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  }

  try {
    const response = await fetch(url, config)

    if (!response.ok) {
      let errorMessage = 'API request failed'
      let errorData: Record<string, unknown> | null = null

      try {
        errorData = await response.json()
        if (typeof errorData?.error === 'string' && errorData.error) errorMessage = errorData.error
      } catch {
        errorMessage = response.statusText || errorMessage
      }
      // Les écritures de la banque de questions sont réservées
      // (server/config/writeGuard.js) : un message lisible si le serveur n'en
      // donne pas.
      if (response.status === 401 && !errorData?.error) {
        errorMessage = UNAUTHORIZED_MESSAGE
      }

      throw new ApiError(errorMessage, response.status, errorData)
    }

    if (response.status === 204 || response.headers.get('content-length') === '0') {
      return undefined as T
    }

    return await response.json()
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError(
      error instanceof Error ? error.message : 'Unknown error occurred',
      undefined,
      error
    )
  }
}

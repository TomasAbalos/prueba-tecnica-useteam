export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const DEFAULT_API_URL = 'http://localhost:3000/api/v1';
const DEFAULT_TIMEOUT_MS = 15_000;

function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_URL;
  if (configured !== undefined && configured.trim() !== '') {
    return configured.trim().replace(/\/$/, '');
  }
  return DEFAULT_API_URL;
}

export async function httpRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
  const headers: Record<string, string> = {};

  if (init.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const controller = init.signal ? null : new AbortController();
  const timeoutId = controller
    ? window.setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS)
    : null;

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      signal: init.signal ?? controller?.signal,
      headers: {
        ...headers,
        ...(init.headers ?? {}),
      },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error(
        'La solicitud tardó demasiado en responder. Verificá tu conexión e intentá nuevamente.',
      );
    }
    throw new Error(
      'No se pudo conectar con el servidor. Verificá que el backend esté en ejecución.',
    );
  } finally {
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
    }
  }

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    let errorMessage = `Error HTTP ${response.status}`;
    if (data && typeof data === 'object' && 'message' in data) {
      const msg = (data as { message: string | string[] }).message;
      errorMessage = Array.isArray(msg) ? msg.join(', ') : String(msg);
    } else if (typeof data === 'string' && data) {
      errorMessage = data;
    }
    throw new ApiError(response.status, errorMessage, data);
  }

  return data as T;
}

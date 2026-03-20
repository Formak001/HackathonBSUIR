const DEFAULT_BACKEND_URL = 'http://localhost:8000';

function normalizeBaseUrl(url: string) {
  return url.replace(/\/+$/, '');
}

function isNgrokUrl(url: string) {
  try {
    const { hostname } = new URL(url);

    return ['ngrok.app', 'ngrok-free.app'].some(
      (suffix) => hostname === suffix || hostname.endsWith(`.${suffix}`),
    );
  } catch {
    return false;
  }
}

export const BACKEND_URL = normalizeBaseUrl(
  import.meta.env.VITE_BACKEND_URL?.trim() || DEFAULT_BACKEND_URL,
);

const SHOULD_SKIP_NGROK_WARNING = isNgrokUrl(BACKEND_URL);

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function readErrorMessage(response: Response) {
  const fallbackMessage = `Ошибка запроса (${response.status})`;

  try {
    const payload = (await response.json()) as {
      detail?: Array<{ msg?: string }> | string;
      message?: string;
    };

    if (typeof payload.detail === 'string' && payload.detail.trim()) {
      return payload.detail;
    }

    if (Array.isArray(payload.detail) && payload.detail.length > 0) {
      const detailMessage = payload.detail
        .map((item) => item?.msg)
        .filter((message): message is string => Boolean(message))
        .join(', ');

      if (detailMessage) {
        return detailMessage;
      }
    }

    if (typeof payload.message === 'string' && payload.message.trim()) {
      return payload.message;
    }
  } catch {
    try {
      const text = await response.text();

      if (text.trim()) {
        return text;
      }
    } catch {
      return fallbackMessage;
    }
  }

  return fallbackMessage;
}

function buildRequestHeaders(init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  const isFormData = init.body instanceof FormData;

  if (
    SHOULD_SKIP_NGROK_WARNING &&
    !headers.has('ngrok-skip-browser-warning')
  ) {
    headers.set('ngrok-skip-browser-warning', '1');
  }

  if (init.body && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  return headers;
}

async function performApiRequest(path: string, init: RequestInit = {}) {
  const headers = buildRequestHeaders(init);
  const response = await fetch(`${BACKEND_URL}${path}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    throw new ApiError(await readErrorMessage(response), response.status);
  }

  return response;
}

export async function apiRequest<T>(path: string, init: RequestInit = {}) {
  const response = await performApiRequest(path, init);

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export async function apiRequestBlob(path: string, init: RequestInit = {}) {
  const response = await performApiRequest(path, init);

  return {
    blob: await response.blob(),
    response,
  };
}

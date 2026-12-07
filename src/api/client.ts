let memoryAuthToken: string | null = null;

export function setMemoryAuthToken(token: string | null): void {
  memoryAuthToken = token;
}

export function getMemoryAuthToken(): string | null {
  return memoryAuthToken;
}

export class ApiError extends Error {
  status: number;
  needsAdminClaim?: boolean;

  constructor(message: string, status: number, needsAdminClaim?: boolean) {
    super(message);
    this.status = status;
    this.needsAdminClaim = needsAdminClaim;
  }
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers ?? {});
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryAuthToken) {
    headers.set('Authorization', `Bearer ${memoryAuthToken}`);
  }

  const res = await fetch(path, {
    ...options,
    credentials: 'include',
    headers,
  });

  const contentType = res.headers.get('content-type') ?? '';
  if (!res.ok) {
    let message = 'خطا در ارتباط با سرور';
    let needsAdminClaim = false;
    if (contentType.includes('application/json')) {
      const errBody = (await res.json()) as { error?: string; needsAdminClaim?: boolean };
      if (errBody.error) message = errBody.error;
      if (errBody.needsAdminClaim) needsAdminClaim = true;
    }
    throw new ApiError(message, res.status, needsAdminClaim);
  }

  if (contentType.includes('application/json')) {
    return (await res.json()) as T;
  }
  return (await res.text()) as unknown as T;
}

export async function downloadAuthenticatedBlob(path: string, fallbackFilename: string): Promise<void> {
  const headers = new Headers({
    'X-Requested-With': 'XMLHttpRequest',
  });
  if (memoryAuthToken) {
    headers.set('Authorization', `Bearer ${memoryAuthToken}`);
  }

  const res = await fetch(path, {
    credentials: 'include',
    headers,
  });

  if (!res.ok) {
    throw new Error('خطا در دریافت فایل از سرور');
  }

  const disposition = res.headers.get('Content-Disposition') ?? '';
  let filename = fallbackFilename;
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      filename = decodeURIComponent(utf8Match[1]);
    } catch {
      // Keep fallback
    }
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

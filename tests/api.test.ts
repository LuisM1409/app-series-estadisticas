import { afterEach, describe, expect, it, vi } from 'vitest';
import { API_BASE_URL, API_REQUEST_TIMEOUT_MS, fetchApiHealth } from '../src/services/api.ts';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Cliente API en la nube', () => {
  it('apunta al backend de Render y no a un host local', () => {
    expect(API_BASE_URL).toBe('https://app-series-estadisticas.onrender.com');
    expect(API_BASE_URL).not.toMatch(/localhost|127\.0\.0\.1|10\.0\.2\.2/);
  });

  it('aborta la solicitud tras el timeout configurado', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn((_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const request = fetchApiHealth();
    const expectation = expect(request).rejects.toMatchObject({ code: 'SERVER_TIMEOUT' });

    await vi.advanceTimersByTimeAsync(API_REQUEST_TIMEOUT_MS);
    await expectation;

    expect(fetchMock).toHaveBeenCalledWith(
      'https://app-series-estadisticas.onrender.com/api/health',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });
});

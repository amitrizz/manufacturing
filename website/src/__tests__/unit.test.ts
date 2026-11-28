// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  api,
  ApiError,
  getApiBaseUrl,
  getStoredCompanyId,
  getStoredToken,
  itemId,
  setApiBaseUrl,
  setStoredCompanyId,
  setStoredToken,
  uid,
} from '../api/client';
import { downloadCsv, formatDate, formatDateTime } from '../components/ui';

describe('API Client Utilities', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('stores and normalizes API base URL', () => {
    setApiBaseUrl('http://localhost:5000/api/v1///');
    expect(getApiBaseUrl()).toBe('http://localhost:5000/api/v1');
  });

  it('persists and clears auth token and companyId', () => {
    setStoredToken('tok-123');
    setStoredCompanyId('GOOGLE');
    expect(getStoredToken()).toBe('tok-123');
    expect(getStoredCompanyId()).toBe('GOOGLE');

    setStoredToken(null);
    setStoredCompanyId(null);
    expect(getStoredToken()).toBeNull();
    expect(getStoredCompanyId()).toBeNull();
  });

  it('extracts itemId from id or _id and generates unique uids', () => {
    expect(itemId({ id: 'abc' })).toBe('abc');
    expect(itemId({ _id: 'mongo-1' })).toBe('mongo-1');
    expect(itemId({})).toBe('');

    const a = uid('wo');
    const b = uid('wo');
    expect(a.startsWith('wo-')).toBe(true);
    expect(a).not.toBe(b);
  });

  it('attaches Authorization and x-company-id headers on requests', async () => {
    setApiBaseUrl('https://example.test/api/v1');
    setStoredToken('web-token');
    setStoredCompanyId('APEX01');

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ status: 'ok' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await api.getHealth();
    expect(res).toEqual({ status: 'ok' });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://example.test/api/v1/health');
    expect(init.headers.Authorization).toBe('Bearer web-token');
    expect(init.headers['x-company-id']).toBe('APEX01');
  });

  it('throws ApiError with status and server error message on failure', async () => {
    setApiBaseUrl('https://example.test/api/v1');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        text: async () => JSON.stringify({ error: 'Order not found' }),
      })
    );

    await expect(api.getCollectionItem('production_orders', 'missing')).rejects.toThrow(ApiError);
    await expect(api.getCollectionItem('production_orders', 'missing')).rejects.toMatchObject({
      status: 404,
      message: 'Order not found',
    });
  });
});

describe('UI Formatters & CSV Export', () => {
  it('formats dates for millisecond and second epoch timestamps', () => {
    expect(formatDate(undefined)).toBe('—');
    expect(formatDate('invalid-date')).toBe('—');
    expect(formatDate(1700000000000)).not.toBe('—');
    expect(formatDate(1700000000)).not.toBe('—');
    expect(formatDateTime(1700000000000)).not.toBe('—');
  });

  it('generates and triggers CSV download without throwing', () => {
    const createObjectURL = vi.fn().mockReturnValue('blob:mock');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });

    const click = vi.fn();
    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = origCreate(tag);
      if (tag === 'a') el.click = click;
      return el;
    });

    downloadCsv('test.csv', [
      { _id: 'skip', code: 'M-1', name: 'Steel, "Grade A"', qty: 10 },
    ]);

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock');
  });
});

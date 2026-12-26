import { RequestState } from 'polpo-http-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DANSSHIP_ERROR_CATEGORY,
  DANSSHIP_ERROR_CODE,
  DansshipAPIError,
  DansshipTransportError,
  logger,
} from './api/dansship.error';
import { captureUnexpectedException, isExpectedAuthError, isExpectedBookingError } from './sentry';

const sentry = vi.hoisted(() => {
  const scope = {
    setLevel: vi.fn(),
    setFingerprint: vi.fn(),
    setTag: vi.fn(),
    setExtras: vi.fn(),
  };

  return {
    scope,
    addBreadcrumb: vi.fn(),
    captureMessage: vi.fn(),
    captureException: vi.fn(),
    withScope: (callback: (next: typeof scope) => void) => {
      callback(scope);
    },
  };
});

vi.mock('@sentry/react', () => ({
  setUser: vi.fn(),
  setTag: vi.fn(),
  addBreadcrumb: sentry.addBreadcrumb,
  withScope: sentry.withScope,
  captureException: sentry.captureException,
  captureMessage: sentry.captureMessage,
  startSpan: vi.fn(),
}));

describe('captureUnexpectedException transport policy', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('reports a network failure as a warning grouped by method and path', () => {
    const cause = new TypeError('Failed to fetch');

    captureUnexpectedException(
      new DansshipTransportError('network', 'GET', '/onboarding/status/550e8400-e29b-41d4-a716-446655440000', cause),
      { tags: { flow: 'onboarding.load' } },
    );

    expect(sentry.captureMessage).toHaveBeenCalledWith('HTTP transport failure');
    expect(sentry.captureException).not.toHaveBeenCalled();
    expect(sentry.scope.setFingerprint).toHaveBeenCalledWith(['http-transport', 'GET', '/onboarding/status/:id']);
    expect(sentry.scope.setTag).toHaveBeenCalledWith('transport.kind', 'network');
    expect(sentry.scope.setTag).toHaveBeenCalledWith('flow', 'onboarding.load');
    expect(sentry.scope.setExtras).toHaveBeenCalledWith(expect.objectContaining({ 'cause.name': 'TypeError' }));
  });

  describe('timeouts depending on page visibility', () => {
    const setVisibility = (state: DocumentVisibilityState) =>
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });

    afterEach(() => setVisibility('visible'));

    it('keeps a timeout in a hidden tab as a breadcrumb', () => {
      setVisibility('hidden');

      captureUnexpectedException(
        new DansshipTransportError('timeout', 'GET', '/events/teaching/upcoming-week', new Error('timed out')),
      );

      expect(sentry.captureMessage).not.toHaveBeenCalled();
      expect(sentry.addBreadcrumb).toHaveBeenCalledTimes(1);
    });

    it('still reports a timeout in a visible tab', () => {
      setVisibility('visible');

      captureUnexpectedException(
        new DansshipTransportError('timeout', 'GET', '/events/teaching/upcoming-week', new Error('timed out')),
      );

      expect(sentry.captureMessage).toHaveBeenCalledWith('HTTP transport failure');
    });
  });

  it('keeps aborted and offline failures as breadcrumbs', () => {
    captureUnexpectedException(
      new DansshipTransportError('aborted', 'GET', '/onboarding/status', new DOMException('', 'AbortError')),
    );
    captureUnexpectedException(new DansshipTransportError('offline', 'GET', '/classes', new TypeError('Load failed')));

    expect(sentry.captureMessage).not.toHaveBeenCalled();
    expect(sentry.captureException).not.toHaveBeenCalled();
    expect(sentry.addBreadcrumb).toHaveBeenCalledTimes(2);
  });
});

async function rejectRequest(method: string, path: string, status: number, code: DANSSHIP_ERROR_CODE) {
  const error = new DansshipAPIError(
    {
      category: DANSSHIP_ERROR_CATEGORY.VALIDATION_ERROR,
      error_code: code,
      message: code,
      status,
      timestamp: new Date(0).toISOString(),
      path,
      details: { next_action: '', resend_verification_endpoint: '' },
      request_id: null,
      trace_id: null,
    },
    status,
    code,
  );

  await logger({
    apiName: 'DANSSHIP',
    buildURL: new URL(`https://api.dansship.com${path}`),
    request: { method },
    urlParams: { url: undefined, baseURL: 'https://api.dansship.com', path, params: undefined },
    state: RequestState.REJECTED,
    response: { status, error },
  });

  return error;
}

describe('logger fingerprints', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('groups API errors by method, path, status, and error code', async () => {
    const error = new DansshipAPIError(
      {
        category: DANSSHIP_ERROR_CATEGORY.BUSINESS_RULE_VIOLATION,
        error_code: DANSSHIP_ERROR_CODE.METHOD_NOT_ALLOWED,
        message: 'Method not allowed',
        status: 405,
        timestamp: new Date(0).toISOString(),
        path: '/payments/intents/',
        details: { next_action: '', resend_verification_endpoint: '' },
        request_id: null,
        trace_id: null,
      },
      405,
      'Method not allowed',
    );

    await logger({
      apiName: 'DANSSHIP',
      buildURL: new URL('https://api.dansship.com/payments/intents/'),
      request: { method: 'GET' },
      urlParams: {
        url: undefined,
        baseURL: 'https://api.dansship.com',
        path: '/payments/intents/',
        params: undefined,
      },
      state: RequestState.REJECTED,
      response: { status: 405, error },
    });

    expect(sentry.scope.setFingerprint).toHaveBeenCalledWith([
      'api-error',
      'GET',
      '/payments/intents/',
      '405',
      DANSSHIP_ERROR_CODE.METHOD_NOT_ALLOWED,
    ]);
    expect(sentry.captureException).toHaveBeenCalledWith(error);
  });

  it('still reports a full participant-type quota so the team can open more seats', async () => {
    const error = new DansshipAPIError(
      {
        category: DANSSHIP_ERROR_CATEGORY.VALIDATION_ERROR,
        error_code: DANSSHIP_ERROR_CODE.EVENT_TYPE_QUOTA_FULL,
        message: 'This participant type is full',
        status: 422,
        timestamp: new Date(0).toISOString(),
        path: '/events/by-slug/clausura/signups/quote',
        details: { next_action: '', resend_verification_endpoint: '' },
        request_id: null,
        trace_id: null,
      },
      422,
      'This participant type is full',
    );

    expect(isExpectedBookingError(error)).toBe(false);
    expect(isExpectedAuthError(error)).toBe(false);

    await logger({
      apiName: 'DANSSHIP',
      buildURL: new URL('https://api.dansship.com/events/by-slug/clausura/signups/quote'),
      request: { method: 'POST' },
      urlParams: {
        url: undefined,
        baseURL: 'https://api.dansship.com',
        path: '/events/by-slug/clausura/signups/quote',
        params: undefined,
      },
      state: RequestState.REJECTED,
      response: { status: 422, error },
    });

    expect(sentry.captureException).toHaveBeenCalledWith(error);
  });

  it.each([
    ['an ended event', 'GET', '/events/participant-types/1/form', 409, DANSSHIP_ERROR_CODE.EVENT_FINISHED],
    [
      'overlapping payment dates',
      'POST',
      '/admin/payment-assignments',
      422,
      DANSSHIP_ERROR_CODE.PAYMENT_ASSIGNMENT_OVERLAP,
    ],
    ['a registered email', 'POST', '/auth/signup', 400, DANSSHIP_ERROR_CODE.BAD_REQUEST],
  ])('keeps %s as a breadcrumb', async (_case, method, path, status, code) => {
    await rejectRequest(method, path, status, code);

    expect(sentry.captureException).not.toHaveBeenCalled();
    expect(sentry.addBreadcrumb).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'api.expected_error', message: code }),
    );
  });

  it('still reports a bad request on any other endpoint', async () => {
    const error = await rejectRequest('POST', '/payments/intents', 400, DANSSHIP_ERROR_CODE.BAD_REQUEST);

    expect(sentry.captureException).toHaveBeenCalledWith(error);
  });
});

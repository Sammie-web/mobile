import type {
  ApiEnvelope,
  ApiList,
  AppNotification,
  Booking,
  BookingStatus,
  Customer,
  ProviderSummary,
  ProviderDashboard,
  ProviderProfile,
  ProviderService,
  Review,
  SavedLocation,
  Service,
  ServiceCategory,
  SupportTicket,
} from './types';

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:8000/api/v1';

let accessToken: string | null = null;

export class ApiError extends Error {
  status: number;
  code?: string;
  fields?: Record<string, string[]>;

  constructor(
    message: string,
    status: number,
    details?: { code?: string; fields?: Record<string, string[]> },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = details?.code;
    this.fields = details?.fields;
  }
}

type WireRecord = Record<string, unknown>;

type WireResponse<T> = {
  data: T;
  [key: string]: unknown;
};

function asRecord(value: unknown): WireRecord {
  return typeof value === 'object' && value !== null
    ? (value as WireRecord)
    : {};
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function normalizeSavedLocation(value: unknown): SavedLocation {
  const location = asRecord(value);
  return {
    id: asNumber(location.id) ?? 0,
    label: String(location.label ?? 'My place'),
    address: String(location.address ?? ''),
    latitude: asNumber(location.latitude) ?? 0,
    longitude: asNumber(location.longitude) ?? 0,
    is_default: Boolean(location.is_default),
  };
}

function normalizeCategory(value: unknown): ServiceCategory {
  const category = asRecord(value);
  return {
    id: asNumber(category.id) ?? 0,
    name: String(category.name ?? 'Other services'),
    slug: String(category.slug ?? ''),
    description:
      typeof category.description === 'string' ? category.description : null,
    icon:
      typeof category.icon === 'string'
        ? category.icon
        : typeof category.icon_url === 'string'
          ? category.icon_url
          : null,
    services_count: asNumber(category.services_count) ?? undefined,
  };
}

function normalizeProvider(value: unknown): ProviderSummary | null {
  if (!value) {
    return null;
  }
  const provider = asRecord(value);
  return {
    id: asNumber(provider.id) ?? 0,
    name: String(provider.name ?? provider.business_name ?? 'Local professional'),
    business_name:
      typeof provider.business_name === 'string'
        ? provider.business_name
        : undefined,
    skills: Array.isArray(provider.skills)
      ? provider.skills.filter((skill): skill is string => typeof skill === 'string')
      : undefined,
    portfolio: Array.isArray(provider.portfolio)
      ? provider.portfolio.map((item) => {
          const record = asRecord(item);
          return {
            id: asNumber(record.id) ?? 0,
            image_url: String(record.image_url ?? ''),
            caption: typeof record.caption === 'string' ? record.caption : null,
          };
        })
      : undefined,
    avatar_url:
      typeof provider.avatar_url === 'string' ? provider.avatar_url : null,
    bio: typeof provider.bio === 'string' ? provider.bio : null,
    rating:
      asNumber(provider.rating_average) ??
      asNumber(provider.rating) ??
      asNumber(provider.reviews_received_avg_rating),
    review_count:
      asNumber(provider.rating_count) ??
      asNumber(provider.review_count) ??
      asNumber(provider.reviews_received_count) ??
      0,
    is_verified: Boolean(provider.is_verified ?? true),
    is_available:
      typeof provider.is_available === 'boolean'
        ? provider.is_available
        : undefined,
    distance_km: asNumber(provider.distance_km),
    location_name:
      typeof provider.location_name === 'string'
        ? provider.location_name
        : null,
    latitude: asNumber(provider.latitude),
    longitude: asNumber(provider.longitude),
  };
}

function normalizeService(value: unknown): Service {
  const service = asRecord(value);
  const provider = asRecord(service.provider);
  const unit = String(service.price_unit ?? service.price_type ?? '');
  const priceType: Service['price_type'] = /hour/i.test(unit)
    ? 'hourly'
    : unit
      ? 'fixed'
      : service.base_price == null
        ? 'quote'
        : 'fixed';

  return {
    id: asNumber(service.id) ?? 0,
    name: String(service.name ?? 'Service'),
    description: String(service.description ?? ''),
    category: normalizeCategory(service.category),
    provider: normalizeProvider({
      ...provider,
      ...(service.distance_km !== undefined
        ? { distance_km: service.distance_km }
        : {}),
    }) ?? {
      id: 0,
      name: 'Local professional',
      is_verified: false,
    },
    price_from: asNumber(service.price_from ?? service.base_price),
    price_to: asNumber(service.price_to),
    price_type: priceType,
    duration_minutes: asNumber(service.duration_minutes),
    is_available: Boolean(service.is_available ?? true),
    images: Array.isArray(service.images)
      ? service.images.filter((image): image is string => typeof image === 'string')
      : [],
  };
}

function normalizeReview(value: unknown): Review {
  const review = asRecord(value);
  const customer = asRecord(review.customer);
  return {
    id: asNumber(review.id) ?? 0,
    customer_name: String(
      review.customer_name ?? customer.name ?? 'Neybor customer',
    ),
    rating: asNumber(review.rating) ?? 0,
    comment: typeof review.comment === 'string' ? review.comment : null,
    created_at:
      typeof review.created_at === 'string'
        ? review.created_at
        : new Date().toISOString(),
  };
}

function normalizeBooking(value: unknown): Booking {
  const booking = asRecord(value);
  const service = asRecord(booking.service);
  const status = String(booking.status ?? 'pending_matching');
  const provider = normalizeProvider(booking.provider);
  return {
    id: asNumber(booking.id) ?? 0,
    status: (status === 'pending_matching' ? 'matching' : status) as BookingStatus,
    service: {
      id: asNumber(service.id) ?? 0,
      name: String(service.name ?? 'Service'),
      price_type: /hour/i.test(String(service.price_unit ?? ''))
        ? 'hourly'
        : service.base_price == null
          ? 'quote'
          : 'fixed',
      price_from: asNumber(service.base_price),
    },
    provider,
    requested_address: String(booking.requested_address ?? ''),
    latitude: asNumber(booking.latitude),
    longitude: asNumber(booking.longitude),
    scheduled_at:
      typeof booking.scheduled_at === 'string' ? booking.scheduled_at : null,
    notes: typeof booking.notes === 'string' ? booking.notes : null,
    created_at:
      typeof booking.created_at === 'string'
        ? booking.created_at
        : new Date().toISOString(),
    quote_amount: asNumber(booking.quote_amount),
    customer: typeof booking.customer === 'object' && booking.customer !== null
      ? {
          id: asNumber(asRecord(booking.customer).id) ?? 0,
          name: String(asRecord(booking.customer).name ?? 'Customer'),
          phone: typeof asRecord(booking.customer).phone === 'string'
            ? String(asRecord(booking.customer).phone)
            : null,
        }
      : undefined,
    events: Array.isArray(booking.events)
      ? booking.events.map((event) => {
          const item = asRecord(event);
          return {
            status: String(item.status ?? item.to_status ?? status) as BookingStatus,
            note: typeof item.note === 'string' ? item.note : undefined,
            created_at:
              typeof item.created_at === 'string'
                ? item.created_at
                : new Date().toISOString(),
          };
        })
      : [],
    can_cancel:
      typeof booking.can_cancel === 'boolean'
        ? booking.can_cancel
        : ['pending_matching', 'offered', 'matched', 'accepted'].includes(status),
    can_review:
      typeof booking.can_review === 'boolean'
        ? booking.can_review
        : status === 'completed' && !booking.review,
    payment_id: asNumber(booking.payment_id),
    payment_status: typeof booking.payment_status === 'string'
      ? booking.payment_status
      : null,
    payment_gateway: booking.payment_gateway === 'paystack'
      || booking.payment_gateway === 'flutterwave'
      ? booking.payment_gateway
      : null,
    payments_available: booking.payments_available === true,
    matching:
      typeof booking.matching === 'object' && booking.matching !== null
        ? {
            attempt: asNumber(asRecord(booking.matching).attempt) ?? 1,
            stage: String(
              asRecord(booking.matching).stage ?? 'searching',
            ) as NonNullable<Booking['matching']>['stage'],
            offers_sent: asNumber(asRecord(booking.matching).offers_sent) ?? 0,
            offer_expires_at:
              typeof asRecord(booking.matching).offer_expires_at === 'string'
                ? (asRecord(booking.matching).offer_expires_at as string)
                : null,
          }
        : undefined,
  };
}

function listFromResponse<T>(response: unknown, map: (item: unknown) => T): T[] {
  const payload = asRecord(response);
  const items = Array.isArray(payload.data)
    ? payload.data
    : Array.isArray(asRecord(payload.data).data)
      ? (asRecord(payload.data).data as unknown[])
      : Array.isArray(payload.data)
        ? payload.data
        : [];
  return items.map(map);
}

export function setApiToken(token: string | null): void {
  accessToken = token;
}

export async function webPushRequest(path: string, method: string, body?: unknown): Promise<unknown> {
  return request(path, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch (error) {
    throw new ApiError(
      error instanceof Error ? error.message : 'Unable to reach Neybor.',
      0,
    );
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const errorBody =
      typeof body === 'object' && body !== null
        ? (body as {
            message?: string;
            code?: string;
            errors?: Record<string, string[]>;
          })
        : {};
    throw new ApiError(
      errorBody.message ?? 'Something went wrong. Please try again.',
      response.status,
      { code: errorBody.code, fields: errorBody.errors },
    );
  }

  return body as T;
}

function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}

function normalizeProviderService(value: unknown): ProviderService {
  const service = asRecord(value);
  return {
    id: asNumber(service.id) ?? 0,
    category_id: asNumber(service.category_id) ?? asNumber(asRecord(service.category).id) ?? 0,
    name: String(service.name ?? 'Service'),
    description: String(service.description ?? ''),
    base_price: asNumber(service.base_price),
    price_unit: typeof service.price_unit === 'string' ? service.price_unit : null,
    is_active: Boolean(service.is_active),
    category: service.category ? normalizeCategory(service.category) : undefined,
  };
}

function normalizeProviderProfile(value: unknown): ProviderProfile {
  const profile = asRecord(value);
  return {
    id: asNumber(profile.id) ?? 0,
    name: String(profile.name ?? ''),
    email: String(profile.email ?? ''),
    phone: typeof profile.phone === 'string' ? profile.phone : null,
    email_verified: Boolean(profile.email_verified),
    verification_status: String(profile.verification_status ?? 'pending') as ProviderProfile['verification_status'],
    business_name: typeof profile.business_name === 'string' ? profile.business_name : null,
    bio: typeof profile.bio === 'string' ? profile.bio : null,
    skills: Array.isArray(profile.skills) ? profile.skills.filter((skill): skill is string => typeof skill === 'string') : [],
    avatar_url: typeof profile.avatar_url === 'string' ? profile.avatar_url : null,
    latitude: asNumber(profile.latitude),
    longitude: asNumber(profile.longitude),
    coverage_radius_km: asNumber(profile.coverage_radius_km) ?? 15,
    is_available: Boolean(profile.is_available),
    identity_document_type: typeof profile.identity_document_type === 'string' ? profile.identity_document_type : null,
    identity_submitted_at: typeof profile.identity_submitted_at === 'string' ? profile.identity_submitted_at : null,
    has_identity_document: Boolean(profile.has_identity_document),
    portfolio: Array.isArray(profile.portfolio)
      ? profile.portfolio.map((item) => {
          const record = asRecord(item);
          return {
            id: asNumber(record.id) ?? 0,
            image_url: String(record.image_url ?? ''),
            caption: typeof record.caption === 'string' ? record.caption : null,
          };
        })
      : [],
    services: Array.isArray(profile.services) ? profile.services.map(normalizeProviderService) : [],
  };
}

async function uploadFile(
  path: string,
  field: string,
  uri: string,
  fileName: string,
  fields: Record<string, string> = {},
) {
  const fileResponse = await fetch(uri);
  if (!fileResponse.ok) {
    throw new ApiError('The selected file could not be read.', fileResponse.status);
  }
  const file = await fileResponse.blob();
  const form = new FormData();
  form.append(field, file, fileName);
  Object.entries(fields).forEach(([key, value]) => form.append(key, value));
  return request<{ data: Record<string, unknown> }>(path, {
    method: 'POST',
    body: form,
  });
}

function queryString(params: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && String(value).trim() !== '') {
      query.set(key, String(value));
    }
  });
  const serialized = query.toString();
  return serialized ? `?${serialized}` : '';
}

export const api = {
  async payoutWallet() {
    return request<{ data: { balance_kobo: number; withdrawal_available: boolean; withdrawals: { id: number; status: string; amount_kobo: number }[] } }>('/provider/wallet');
  },
  async payoutBanks() {
    return request<{ data: { name: string; code: string }[] }>('/provider/wallet/banks');
  },
  async payoutQuote(amount_kobo: number) {
    return request<{ data: { fee_kobo: number } }>('/provider/wallet/quote', { method: 'POST', body: jsonBody({ amount_kobo }) });
  },
  async payoutResolve(bank_code: string, account_number: string) {
    return request<{ data: { account_name: string | null } }>('/provider/wallet/resolve', { method: 'POST', body: jsonBody({ bank_code, account_number }) });
  },
  async payoutRequest(input: { amount_kobo: number; accepted_fee_kobo: number; bank_code: string; account_number: string; account_name: string; request_key: string }) {
    return request<{ data: { id: number; status: string } }>('/provider/wallet/withdraw', { method: 'POST', body: jsonBody(input) });
  },
  async login(email: string, password: string) {
    return request<{ data: Customer; token: string }>('/auth/login', {
      method: 'POST',
      body: jsonBody({ email, password }),
    });
  },

  async register(input: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    password_confirmation: string;
    role?: 'customer' | 'service_provider';
  }) {
    return request<{ data: Customer; token: string }>(
      '/auth/register',
      { method: 'POST', body: jsonBody(input) },
    );
  },

  async logout() {
    return request<{ message: string }>('/auth/logout', { method: 'POST' });
  },

  async me() {
    return request<ApiEnvelope<Customer>>('/auth/me');
  },

  async providerDashboard() {
    const response = await request<WireResponse<unknown>>('/provider/dashboard');
    const payload = asRecord(response.data);
    const stats = asRecord(payload.stats);
    const offers = Array.isArray(payload.offers) ? payload.offers : [];
    return {
      data: {
        verification_status: String(payload.verification_status ?? 'pending') as ProviderDashboard['verification_status'],
        email_verified: Boolean(payload.email_verified),
        profile: normalizeProviderProfile(payload.profile),
        stats: {
          incoming_requests: asNumber(stats.incoming_requests) ?? 0,
          active_bookings: asNumber(stats.active_bookings) ?? 0,
          completed_jobs: asNumber(stats.completed_jobs) ?? 0,
          earnings: asNumber(stats.earnings) ?? 0,
          rating_average: asNumber(stats.rating_average) ?? 0,
          review_count: asNumber(stats.review_count) ?? 0,
        },
        offers: offers.map((item) => {
          const offer = asRecord(item);
          const booking = asRecord(offer.booking);
          const customer = asRecord(booking.customer);
          return {
            id: asNumber(offer.id) ?? 0,
            expires_at: String(offer.expires_at ?? ''),
            distance_km: asNumber(offer.distance_km) ?? 0,
            booking: {
              id: asNumber(booking.id) ?? 0,
              location_preview: String(booking.location_preview ?? ''),
              customer_label: String(booking.customer_label ?? 'Neybor customer'),
              scheduled_at: typeof booking.scheduled_at === 'string' ? booking.scheduled_at : null,
              notes: typeof booking.notes === 'string' ? booking.notes : null,
              customer: customer.id
                ? { id: asNumber(customer.id) ?? 0, name: String(customer.name ?? 'Customer') }
                : undefined,
            },
            service: normalizeProviderService(offer.service),
          };
        }),
        bookings: Array.isArray(payload.bookings) ? payload.bookings.map(normalizeBooking) : [],
        notifications: Array.isArray(payload.notifications)
          ? payload.notifications.map((item) => {
              const notification = asRecord(item);
              return {
                id: String(notification.id ?? ''),
                data: asRecord(notification.data),
                read_at: typeof notification.read_at === 'string' ? notification.read_at : null,
                created_at: String(notification.created_at ?? ''),
              };
            })
          : [],
        reviews: Array.isArray(payload.reviews) ? payload.reviews.map(normalizeReview) : [],
      } satisfies ProviderDashboard,
    };
  },

  async providerProfile() {
    const response = await request<WireResponse<unknown>>('/provider/profile');
    return { data: normalizeProviderProfile(response.data) };
  },

  async updateProviderProfile(input: {
    name?: string;
    phone?: string;
    business_name?: string;
    bio?: string;
    skills?: string[];
    latitude?: number | null;
    longitude?: number | null;
    coverage_radius_km?: number;
  }) {
    const response = await request<WireResponse<unknown>>('/provider/profile', {
      method: 'PATCH',
      body: jsonBody(input),
    });
    return { data: normalizeProviderProfile(response.data) };
  },

  async uploadProviderPhoto(uri: string, fileName: string) {
    return uploadFile('/provider/profile/photo', 'photo', uri, fileName);
  },

  async uploadProviderIdentity(uri: string, fileName: string, documentType: string) {
    return uploadFile('/provider/identity-document', 'document', uri, fileName, {
      document_type: documentType,
    });
  },

  async submitProviderForApproval() {
    return request<{ message: string; data: { verification_status: ProviderProfile['verification_status'] } }>(
      '/provider/submit-for-approval',
      { method: 'POST' },
    );
  },

  async providerCategories() {
    const response = await request<WireResponse<unknown[]>>('/provider/categories');
    return { data: response.data.map(normalizeCategory) };
  },

  async providerServices() {
    const response = await request<WireResponse<unknown[]>>('/provider/services');
    return { data: response.data.map(normalizeProviderService) };
  },

  async saveProviderService(input: {
    id?: number;
    category_id: number;
    name: string;
    description: string;
    base_price: number | null;
    price_unit: string | null;
    is_active: boolean;
  }) {
    const path = input.id ? `/provider/services/${input.id}` : '/provider/services';
    const response = await request<WireResponse<unknown>>(path, {
      method: input.id ? 'PATCH' : 'POST',
      body: jsonBody(input),
    });
    return { data: normalizeProviderService(response.data) };
  },

  async deactivateProviderService(serviceId: number) {
    return request<{ message: string }>(`/provider/services/${serviceId}`, { method: 'DELETE' });
  },

  async uploadPortfolioItem(uri: string, fileName: string, caption?: string) {
    return uploadFile('/provider/portfolio', 'image', uri, fileName, caption ? { caption } : {});
  },

  async deletePortfolioItem(itemId: number) {
    return request<{ message: string }>(`/provider/portfolio/${itemId}`, { method: 'DELETE' });
  },

  async providerOffersRespond(offerId: number, decision: 'accept' | 'reject') {
    return request<{ message: string; data?: unknown }>(
      `/provider/offers/${offerId}/respond`,
      { method: 'POST', body: jsonBody({ decision }) },
    );
  },

  async setProviderAvailability(input: {
    is_available: boolean;
    latitude?: number;
    longitude?: number;
    coverage_radius_km?: number;
  }) {
    return request<ApiEnvelope<{ is_available: boolean }>>('/provider/availability', {
      method: 'PATCH',
      body: jsonBody(input),
    });
  },

  async registerProviderPushToken(token: string, platform: 'ios' | 'android') {
    return request<{ message?: string }>('/provider/push-tokens', {
      method: 'POST',
      body: jsonBody({ token, platform }),
    });
  },

  async providerBookings(status: 'active' | 'completed' = 'active') {
    const response = await request<unknown>(`/provider/bookings?status=${status}`);
    return { data: listFromResponse(response, normalizeBooking) };
  },

  async updateProviderBooking(bookingId: number, status: BookingStatus, quoteAmount?: number) {
    const response = await request<WireResponse<unknown>>(`/provider/bookings/${bookingId}`, {
      method: 'PATCH',
      body: jsonBody({ status, ...(quoteAmount === undefined ? {} : { quote_amount: quoteAmount }) }),
    });
    return { data: normalizeBooking(response.data) };
  },

  async cancelProviderBooking(bookingId: number, reason: string) {
    const response = await request<WireResponse<unknown>>(
      `/provider/bookings/${bookingId}/cancel`,
      { method: 'POST', body: jsonBody({ reason }) },
    );
    return { data: normalizeBooking(response.data) };
  },

  async providerNotifications() {
    const response = await request<unknown>('/provider/notifications');
    return {
      data: listFromResponse(response, (item) => {
        const notification = asRecord(item);
        const content = asRecord(notification.data);
        return {
          id: String(notification.id ?? ''),
          title: String(content.title ?? 'Neybor update'),
          body: String(content.body ?? content.message ?? ''),
          data: content,
          read_at: typeof notification.read_at === 'string' ? notification.read_at : null,
          created_at: String(notification.created_at ?? ''),
        } satisfies AppNotification;
      }),
    };
  },

  async readProviderNotification(notificationId: string) {
    return request<{ message: string }>(
      `/provider/notifications/${encodeURIComponent(notificationId)}/read`,
      { method: 'POST' },
    );
  },

  async requestPasswordReset(email: string) {
    return request<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: jsonBody({ email }),
    });
  },

  async resetPassword(input: {
    email: string;
    token: string;
    password: string;
    password_confirmation: string;
  }) {
    return request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: jsonBody(input),
    });
  },

  async sendVerificationEmail() {
    return request<{ message: string }>(
      '/auth/email/verification-notification',
      { method: 'POST' },
    );
  },

  async verifyEmail(code: string) {
    return request<{ message: string; data?: Customer }>('/auth/email/verify', {
      method: 'POST',
      body: jsonBody({ code }),
    });
  },

  async updateProfile(input: { name?: string; phone?: string }) {
    return request<ApiEnvelope<Customer>>('/customer/profile', {
      method: 'PATCH',
      body: jsonBody(input),
    });
  },

  async categories() {
    const response = await request<WireResponse<unknown[]>>('/customer/categories');
    return {
      data: response.data.map(normalizeCategory),
    };
  },

  async services(params: {
    search?: string;
    category_id?: number;
    latitude?: number;
    longitude?: number;
    radius_km?: number;
  } = {}) {
    const response = await request<WireResponse<unknown[]>>(
      `/customer/services${queryString(params)}`,
    );
    return { data: response.data.map(normalizeService) };
  },

  async service(serviceId: number) {
    const response = await request<WireResponse<unknown>>(
      `/customer/services/${serviceId}`,
    );
    return { data: normalizeService(response.data) };
  },

  async provider(providerId: number) {
    const response = await request<
      WireResponse<unknown> & {
        services?: unknown[];
        reviews?: unknown;
        rating_average?: number;
        rating_count?: number;
      }
    >(`/customer/providers/${providerId}`);
    const provider = normalizeProvider({
      ...asRecord(response.data),
      rating_average: response.rating_average,
      rating_count: response.rating_count,
      is_verified: true,
    });
    const reviews = Array.isArray(response.reviews)
      ? response.reviews
      : asRecord(response.reviews).data;
    return {
      data: {
        provider: {
          ...(provider ?? {
            id: providerId,
            name: 'Local professional',
            is_verified: true,
          }),
          services: (response.services ?? []).map(normalizeService),
        },
        reviews: Array.isArray(reviews) ? reviews.map(normalizeReview) : [],
      },
    };
  },

  async bookings() {
    const response = await request<unknown>('/customer/bookings');
    return { data: listFromResponse(response, normalizeBooking) };
  },

  async booking(bookingId: number) {
    const response = await request<WireResponse<unknown>>(
      `/customer/bookings/${bookingId}`,
    );
    return { data: normalizeBooking(response.data) };
  },

  async createBooking(input: {
    service_id: number;
    saved_location_id?: number;
    address: string;
    latitude: number;
    longitude: number;
    scheduled_at?: string | null;
    notes?: string;
  }) {
    const response = await request<WireResponse<unknown>>('/customer/bookings', {
      method: 'POST',
      body: jsonBody(input),
    });
    return { data: normalizeBooking(response.data) };
  },

  async cancelBooking(bookingId: number, reason: string) {
    const response = await request<WireResponse<unknown>>(
      `/customer/bookings/${bookingId}/cancel`,
      { method: 'POST', body: jsonBody({ reason }) },
    );
    return { data: normalizeBooking(response.data) };
  },

  async retryMatching(bookingId: number) {
    const response = await request<WireResponse<unknown>>(
      `/customer/bookings/${bookingId}/retry-matching`,
      { method: 'POST' },
    );
    return { data: normalizeBooking(response.data) };
  },

  async completeBooking(bookingId: number) {
    const response = await request<WireResponse<unknown>>(
      `/customer/bookings/${bookingId}/complete`,
      { method: 'POST' },
    );
    return { data: normalizeBooking(response.data) };
  },

  async checkoutBooking(bookingId: number, gateway: 'paystack' | 'flutterwave') {
    return request<WireResponse<{
      id: number;
      reference: string;
      status: string;
      checkout_url: string;
      amount_kobo: number;
    }>>(`/customer/bookings/${bookingId}/checkout`, {
      method: 'POST',
      body: jsonBody({ gateway }),
    });
  },

  async verifyPayment(paymentId: number) {
    return request<WireResponse<{
      status: string;
      amount_kobo: number;
      currency: string;
    }>>(`/customer/payments/${paymentId}/verify`, {
      method: 'POST',
    });
  },

  async reviewBooking(bookingId: number, rating: number, comment: string) {
    const response = await request<WireResponse<unknown>>(
      `/customer/bookings/${bookingId}/review`,
      { method: 'POST', body: jsonBody({ rating, comment }) },
    );
    return { data: normalizeReview(response.data) };
  },

  async savedLocations() {
    const response = await request<unknown>('/customer/saved-locations');
    return {
      data: listFromResponse(response, normalizeSavedLocation),
    };
  },

  async saveLocation(input: Omit<SavedLocation, 'id'>) {
    const response = await request<ApiEnvelope<unknown>>('/customer/saved-locations', {
      method: 'POST',
      body: jsonBody(input),
    });
    return { ...response, data: normalizeSavedLocation(response.data) };
  },

  async deleteLocation(locationId: number) {
    return request<{ message: string }>(
      `/customer/saved-locations/${locationId}`,
      { method: 'DELETE' },
    );
  },

  async setDefaultLocation(locationId: number) {
    const response = await request<ApiEnvelope<unknown>>(
      `/customer/saved-locations/${locationId}`,
      { method: 'PATCH', body: jsonBody({ is_default: true }) },
    );
    return { ...response, data: normalizeSavedLocation(response.data) };
  },

  async notifications() {
    const response = await request<unknown>('/customer/notifications');
    return {
      data: listFromResponse(response, (item) => {
        const notification = asRecord(item);
        const content = asRecord(notification.data);
        return {
          id: String(notification.id ?? ''),
          title: String(content.title ?? 'Neybor update'),
          body: String(content.body ?? content.message ?? ''),
          data:
            typeof content === 'object' ? content : undefined,
          read_at:
            typeof notification.read_at === 'string'
              ? notification.read_at
              : null,
          created_at: String(notification.created_at ?? new Date().toISOString()),
        } satisfies AppNotification;
      }),
    };
  },

  async readNotification(notificationId: string) {
    return request<{ message: string }>(
      `/customer/notifications/${encodeURIComponent(notificationId)}/read`,
      { method: 'POST' },
    );
  },

  async registerPushToken(token: string, platform: 'ios' | 'android') {
    return request<{ message: string }>('/customer/push-tokens', {
      method: 'POST',
      body: jsonBody({ token, platform }),
    });
  },

  async unregisterPushToken(token: string, provider: boolean) {
    return request(provider ? '/provider/push-tokens' : '/customer/push-tokens', {
      method: 'DELETE', body: jsonBody({ token }),
    });
  },

  async supportTickets() {
    return request<ApiEnvelope<SupportTicket[]>>('/customer/support-tickets');
  },

  async createSupportTicket(input: { subject: string; message: string }) {
    return request<ApiEnvelope<SupportTicket>>('/customer/support-tickets', {
      method: 'POST',
      body: jsonBody(input),
    });
  },
};

export function serializeApiError(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  return error instanceof Error ? error.message : 'Something went wrong.';
}

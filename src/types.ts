import type { NavigatorScreenParams } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';

export type RootStackParamList = {
  Welcome: undefined;
  Login: { serviceId?: number } | undefined;
  Register: undefined;
  ForgotPassword: undefined;
  VerifyAccount: undefined;
  MainTabs: NavigatorScreenParams<CustomerTabParamList> | undefined;
  ProviderTabs: NavigatorScreenParams<ProviderTabParamList> | undefined;
  ProviderApplication: undefined;
  Search: { query?: string } | undefined;
  Categories: undefined;
  Category: { categoryId: number; title: string };
  Service: { serviceId: number };
  Provider: { providerId: number };
  Request: { serviceId: number };
  LocationPicker: { returnToRequest?: boolean } | undefined;
  SavedLocations: undefined;
  Matching: { bookingId: number };
  Booking: { bookingId: number };
  Notifications: undefined;
  Settings: undefined;
  Support: undefined;
  Review: { bookingId: number; providerName: string };
};

export type ProviderTabParamList = {
  Dashboard: undefined;
  Jobs: undefined;
  Business: undefined;
  Activity: undefined;
  Settings: undefined;
};

export type CustomerTabParamList = {
  Discover: undefined;
  Bookings: undefined;
  Activity: undefined;
  Account: undefined;
};

export type Customer = {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  email_verified_at?: string | null;
  email_verified?: boolean;
  role: 'customer' | 'service_provider';
  provider_verification_status?: 'not_applicable' | 'pending' | 'verified' | 'rejected';
  avatar_url?: string | null;
};

export type ProviderService = {
  id: number;
  category_id: number;
  name: string;
  description: string;
  base_price: number | null;
  price_unit: string | null;
  is_active: boolean;
  category?: ServiceCategory;
};

export type ProviderPortfolioItem = {
  id: number;
  image_url: string;
  caption?: string | null;
};

export type ProviderProfile = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  email_verified: boolean;
  verification_status: 'pending' | 'verified' | 'rejected' | 'not_applicable';
  business_name: string | null;
  bio: string | null;
  skills: string[];
  avatar_url: string | null;
  latitude: number | null;
  longitude: number | null;
  coverage_radius_km: number;
  is_available: boolean;
  identity_document_type: string | null;
  identity_submitted_at: string | null;
  has_identity_document: boolean;
  portfolio: ProviderPortfolioItem[];
  services: ProviderService[];
};

export type ProviderDashboard = {
  verification_status: ProviderProfile['verification_status'];
  email_verified: boolean;
  profile: ProviderProfile;
  stats: {
    incoming_requests: number;
    active_bookings: number;
    completed_jobs: number;
    earnings: number;
    rating_average: number;
    review_count: number;
  };
  offers: Array<{
    id: number;
    expires_at: string;
    distance_km: number;
    booking: {
      id: number;
      requested_address?: string | null;
      location_preview?: string;
      customer_label?: string;
      scheduled_at: string | null;
      notes: string | null;
      customer?: { id: number; name: string };
    };
    service: ProviderService;
  }>;
  bookings: Booking[];
  notifications: Array<{
    id: string;
    data: Record<string, unknown>;
    read_at: string | null;
    created_at: string;
  }>;
  reviews: Review[];
};

export type ServiceCategory = {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  icon?: string | null;
  services_count?: number;
};

export type ProviderSummary = {
  id: number;
  name: string;
  avatar_url?: string | null;
  business_name?: string | null;
  skills?: string[];
  portfolio?: ProviderPortfolioItem[];
  bio?: string | null;
  rating?: number | null;
  review_count?: number;
  is_verified: boolean;
  is_available?: boolean;
  /** Present on booking payloads so the customer can call the professional. */
  phone?: string | null;
  distance_km?: number | null;
  location_name?: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

export type Service = {
  id: number;
  name: string;
  description: string;
  category: ServiceCategory;
  provider: ProviderSummary;
  price_from?: number | null;
  price_to?: number | null;
  price_type: 'fixed' | 'hourly' | 'quote';
  duration_minutes?: number | null;
  is_available: boolean;
  images?: string[];
};

export type Review = {
  id: number;
  customer_name: string;
  rating: number;
  comment?: string | null;
  created_at: string;
};

export type SavedLocation = {
  id: number;
  label: string;
  address: string;
  latitude: number;
  longitude: number;
  is_default: boolean;
};

export type BookingStatus =
  | 'pending_matching'
  | 'offered'
  | 'matched'
  | 'matching'
  | 'requested'
  | 'accepted'
  | 'en_route'
  | 'arrived'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'no_provider_available';

export type Booking = {
  id: number;
  status: BookingStatus;
  payment_id?: number | null;
  payment_status?: string | null;
  payment_gateway?: 'paystack' | 'flutterwave' | null;
  payments_available?: boolean;
  service: Pick<Service, 'id' | 'name' | 'price_type'> & {
    price_from?: number | null;
  };
  provider?: ProviderSummary | null;
  requested_address: string;
  latitude?: number | null;
  longitude?: number | null;
  cancellation_reason?: string | null;
  scheduled_at?: string | null;
  notes?: string | null;
  created_at: string;
  quote_amount?: number | null;
  customer?: { id: number; name: string; phone?: string | null };
  events?: Array<{ status: BookingStatus; note?: string; created_at: string }>;
  can_cancel?: boolean;
  can_review?: boolean;
  matching?: {
    attempt: number;
    stage: 'searching' | 'awaiting_provider' | 'confirmed' | 'no_providers_available' | 'closed';
    offers_sent: number;
    offer_expires_at?: string | null;
  };
};

export type AppNotification = {
  id: string;
  title: string;
  body: string;
  data?: Record<string, unknown> | null;
  read_at?: string | null;
  created_at: string;
};

export type SupportTicket = {
  id: number;
  subject: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved';
  created_at: string;
};

export type ApiPage<T> = {
  data: T[];
  current_page: number;
  last_page: number;
  total: number;
};

export type ApiList<T> = T[] | ApiPage<T>;

export function listData<T>(result: ApiList<T> | { data: ApiList<T> }): T[] {
  const data = 'data' in result ? result.data : result;
  return Array.isArray(data) ? data : data.data;
}

export type ApiEnvelope<T> = { data: T };

export type CustomerTabScreenProps<T extends keyof CustomerTabParamList> = {
  navigation: BottomTabNavigationProp<CustomerTabParamList, T>;
};

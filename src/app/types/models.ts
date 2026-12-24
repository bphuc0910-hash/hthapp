export type StoreStatus = 'pending' | 'approved' | 'rejected' | 'closed';

export interface Profile {
  id: string;
  display_name: string;
  avatar_url: string | null;
  role: string;
  is_banned: boolean;
  email?: string;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  icon: string | null;
}

export interface Subcategory {
  id: number;
  category_id: number;
  slug: string;
  name: string;
  icon: string | null;
}

export interface LocationRow {
  province_name: string;
  ward_name: string | null;
  store_count: number;
}

export interface Store {
  id: string;
  category_id?: number;
  category_slug?: string;
  category_name?: string;
  category_icon?: string | null;
  name: string;
  aliases?: string[] | null;
  sub_types?: string[] | null;
  province_name?: string | null;
  ward_name?: string | null;
  address_text: string;
  latitude: number | null;
  longitude: number | null;
  maps_url: string | null;
  direction_note: string | null;
  opening_hours: string | null;
  phone: string | null;
  price_range: string | null;
  photo_url: string | null;
  photo_urls: string[] | null;
  avg_rating: number | null;
  review_count: number | null;
  status: StoreStatus;
  rejection_reason?: string | null;
  distance_km?: number | null;
  total_count?: number;
  categories?: { slug?: string; name?: string; icon?: string | null } | null;
}

export interface StoreReview {
  id: string;
  store_id?: string;
  user_id: string;
  author_name: string | null;
  rating: number;
  comment: string | null;
  created_at: string;
  updated_at?: string | null;
}

export type SortMode = 'default' | 'distance' | 'rating';

export interface LocationFilter {
  mode: 'all' | 'area' | 'gps';
  province: string;
  ward: string;
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
  sortBy: SortMode;
  maxDistanceKm: number | null;
}
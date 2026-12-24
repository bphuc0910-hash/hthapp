const RAW_SUPABASE_URL = 'https://ynbfgzeddlzadyjdcmlj.supabase.co/rest/v1/';
const RAW_SUPABASE_ANON_KEY = 'sb_publishable_3OXSEDNSn0_J-yp0KzQClg_jt0NmnpM';

function cleanSupabaseUrl(raw = ''): string {
  const value = String(raw).trim();
  if (!value || value.includes('DAN_PROJECT_URL')) return '';
  const match = value.match(/^(https?:\/\/[^/]+)/i);
  if (!match) return '';
  const origin = match[1];
  if (origin.toLowerCase().includes('supabase.com')) return '';
  return origin;
}

export const SUPABASE_URL = cleanSupabaseUrl(RAW_SUPABASE_URL);
export const SUPABASE_ANON_KEY = String(RAW_SUPABASE_ANON_KEY).trim();

export const STORAGE_BUCKET = 'store-photos';
export const PAGE_SIZE = 12;
export const MAX_STORE_PHOTOS = 10;
export const WEB_BASE_URL = 'https://hoangthuhuong.pages.dev';

export const isSupabaseConfigured =
  SUPABASE_URL.startsWith('https://') &&
  SUPABASE_ANON_KEY.length > 15 &&
  !SUPABASE_ANON_KEY.includes('DAN_ANON_HOAC_PUBLISHABLE_KEY');

export const REPORT_TYPE_LABELS: Record<string, string> = {
  wrong_location: 'Sai vị trí / ghim lệch',
  wrong_info: 'Sai thông tin (giờ mở, SĐT, giá...)',
  closed: 'Quán đã đóng cửa / chuyển đi',
  duplicate: 'Quán bị trùng lặp',
  other: 'Lý do khác',
};

export const STATUS_LABELS: Record<string, string> = {
  pending: 'Chờ duyệt',
  approved: 'Đang hiển thị',
  rejected: 'Bị từ chối',
  closed: 'Đã đóng cửa',
};

export const COMMON_PROVINCES = [
  'Thành phố Hà Nội',
  'Thành phố Hồ Chí Minh',
  'Thành phố Đà Nẵng',
  'Thành phố Hải Phòng',
  'Thành phố Cần Thơ',
  'Thành phố Huế',
];

export const STAR_LABELS: Record<number, string> = {
  1: '1/5 — Tệ',
  2: '2/5 — Chưa hài lòng',
  3: '3/5 — Tạm ổn',
  4: '4/5 — Khá ưng',
  5: '5/5 — Rất tuyệt',
};

export const COLORS = {
  primary: '#c92a58',
  primaryDark: '#9f1d44',
  primarySoft: '#fde8ee',
  cream: '#fef3c7',
  amber: '#f59e0b',
  amberDark: '#b45309',
  bg: '#faf6f0',
  white: '#ffffff',
  text: '#1f1a17',
  textSecondary: '#4a423b',
  muted: '#736b63',
  border: '#e9e1d6',
  okBg: '#dcfce7',
  okText: '#15803d',
  warnBg: '#fef3c7',
  warnText: '#92400e',
  errBg: '#fee2e2',
  errText: '#dc2626',
  infoBg: '#e0f2fe',
  infoText: '#075985',
};
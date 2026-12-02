export const APP_NAME = 'Ryders Arena';
export const APP_DESCRIPTION = 'Business Intelligence Dashboard';
export const STORE_URL = 'https://www.rydersarena.in/';
export const STORE_LOCATION = 'Lalbagh Road, Shanthinagar, Bangalore';

export const BRANDS = [
  'AGV', 'SMK', 'Axor', 'LS2', 'Alpinestars', 'Spidi', 'Ixon',
  'Solace', 'Viaterra', 'Carbonado', 'BBG', 'Cramster', 'DSG',
  'Raida', 'Rynox', 'Royal Enfield', 'Mo-Tek', 'Shad', 'Dirtsack',
  'GrandPitStop', 'Carbon Racing', 'Barkbusters', 'Sena', 'Cardo',
  'BOBO', 'Mad Dog', 'BMC', 'K&N', 'Brembo', 'SC Project',
] as const;

export const CATEGORIES = [
  'Helmets',
  'Riding Jackets',
  'Riding Pants',
  'Gloves',
  'Boots',
  'Motorcycle Accessories',
  'Touring & Luggage',
  'Electronics & Communication',
  'Performance Parts',
  'Bike Care & Maintenance',
] as const;

export const BIKE_MODELS = [
  'Royal Enfield Classic 350',
  'Royal Enfield Meteor 350',
  'Royal Enfield Himalayan 450',
  'Royal Enfield Continental GT 650',
  'Royal Enfield Interceptor 650',
  'KTM Duke 250 / 390',
  'KTM Adventure 390',
  'Bajaj Dominar 400',
  'Honda Hness CB350',
  'Yamaha R15 / MT-15',
  'BMW G 310 GS',
  'Triumph Speed 400',
  'Universal Fit',
] as const;

export const RIDING_STYLES = [
  'Touring',
  'Adventure',
  'Racing',
  'Commuting',
  'Off-Road',
] as const;

export const HELMET_TYPES = [
  'Full Face',
  'Modular',
  'Open Face',
  'Off-Road',
  'Carbon',
] as const;

export const STORE_LOCATIONS = [
  'Bangalore Flagship (Lalbagh Rd)',
  'Bangalore Warehouse (Peenya)',
  'Mumbai Fulfillment Hub',
] as const;

export const DEFAULT_LOW_STOCK_THRESHOLD = 5;
export const ITEMS_PER_PAGE = 20;

export const DATE_RANGES = [
  { value: '7d', label: 'Last 7 Days' },
  { value: '30d', label: 'Last 30 Days' },
  { value: '90d', label: 'Last 90 Days' },
  { value: 'mtd', label: 'Month to Date' },
  { value: 'ytd', label: 'Year to Date' },
  { value: '12m', label: 'Last 12 Months' },
] as const;

export const CHART_COLORS = {
  primary: '#10b981',
  secondary: '#3b82f6',
  tertiary: '#f59e0b',
  quaternary: '#ef4444',
  quinary: '#8b5cf6',
  cyan: '#06b6d4',
  muted: '#6b7280',
  grid: '#1f2937',
  text: '#9ca3af',
  background: '#111111',
} as const;

export const STATUS_COLORS: Record<string, string> = {
  paid: '#10b981',
  pending: '#f59e0b',
  refunded: '#ef4444',
  partially_refunded: '#f97316',
  partially_paid: '#3b82f6',
  voided: '#6b7280',
  fulfilled: '#10b981',
  unfulfilled: '#f59e0b',
  partial: '#3b82f6',
  restocked: '#8b5cf6',
  active: '#10b981',
  draft: '#f59e0b',
  archived: '#6b7280',
};

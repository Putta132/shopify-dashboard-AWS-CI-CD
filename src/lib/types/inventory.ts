export interface InventoryItem {
  productId: string;
  variantId: string;
  productTitle: string;
  variantTitle: string;
  sku: string;
  vendor: string;
  category: string;
  inventoryQuantity: number;
  price: number;
  costPrice?: number;
  inventoryValue?: number;
  size?: string;
  color?: string;
  location: string;
  status: 'in-stock' | 'low-stock' | 'out-of-stock';
  imageUrl: string;
  lowStockThreshold: number;
  reorderSuggestion: number;
  unitsSold30d?: number;
  dailySalesVelocity?: number;
  daysOfStockRemaining?: number | null;
  reorderBasis?: 'velocity' | 'threshold';
}

export interface InventoryOverview {
  totalUnits: number;
  availableUnits: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalInventoryValue: number | null;
  inventoryByBrand: { name: string; units: number; value: number }[];
  inventoryByCategory: { name: string; units: number; value: number }[];
  inventoryByLocation: { location: string; units: number; skuCount: number }[];
  lowStockAlerts: InventoryItem[];
  outOfStockItems: InventoryItem[];
}

export interface InventorySettings {
  defaultLowStockThreshold: number;
  categoryThresholds: Record<string, number>;
  enableAlerts: boolean;
  alertEmail?: string;
}

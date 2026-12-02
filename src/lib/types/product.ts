export interface ProductVariant {
  id: string;
  title: string;
  sku: string;
  price: number;
  compareAtPrice?: number;
  inventoryQuantity: number;
  size?: string;
  color?: string;
  weight?: number;
  weightUnit?: string;
}

export interface Product {
  id: string;
  title: string;
  handle: string;
  vendor: string;
  productType: string;
  category: string;
  tags: string[];
  status: 'active' | 'draft' | 'archived';
  imageUrl: string;
  images: string[];
  variants: ProductVariant[];
  totalInventory: number;
  createdAt: string;
  updatedAt: string;
  bikeCompatibility: string[];
  ridingStyle: string[];
}

export interface ProductAnalytics {
  productId: string;
  title: string;
  vendor: string;
  category: string;
  productType: string;
  imageUrl: string;
  unitsSold: number;
  revenue: number;
  inventoryQuantity: number;
  status: 'active' | 'draft' | 'archived';
  bikeCompatibility: string[];
  variants: ProductVariant[];
}

export interface ProductPerformance {
  totalProducts: number;
  totalProductsSold: number;
  totalProductRevenue: number;
  noSalesCount: number;
  topSellingProducts: ProductAnalytics[];
  lowPerformingProducts: ProductAnalytics[];
  noSalesProducts: ProductAnalytics[];
  productsByCategory: { name: string; count: number; revenue: number }[];
  productsByBrand: { name: string; count: number; revenue: number }[];
}

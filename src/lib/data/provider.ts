import { DashboardOverview, SalesData, PaginationParams, FilterState } from '@/lib/types/dashboard';
import { Product, ProductAnalytics, ProductPerformance } from '@/lib/types/product';
import { Order, OrdersOverview } from '@/lib/types/order';
import { CustomerAnalytics, CustomerSummary } from '@/lib/types/customer';
import { InventoryItem, InventoryOverview } from '@/lib/types/inventory';

export interface DataProvider {
  getDashboardOverview(from: Date, to: Date, threshold?: number): Promise<DashboardOverview>;
  getSalesAnalytics(from: Date, to: Date, granularity?: 'daily' | 'weekly' | 'monthly' | 'yearly'): Promise<SalesData & { salesByBikeModel: { name: string; value: number; count: number }[] }>;
  getProductPerformance(from: Date, to: Date): Promise<ProductPerformance>;
  getProductsPaginated(params: {
    page: number;
    pageSize: number;
    from: Date;
    to: Date;
    filters?: FilterState;
  }): Promise<{ items: ProductAnalytics[]; pagination: PaginationParams; rawProducts?: Product[] }>;
  getInventoryOverview(threshold?: number): Promise<InventoryOverview>;
  getInventoryPaginated(params: {
    page: number;
    pageSize: number;
    threshold?: number;
    filters?: FilterState;
  }): Promise<{ items: InventoryItem[]; pagination: PaginationParams }>;
  getOrdersOverview(from: Date, to: Date): Promise<OrdersOverview>;
  getOrdersPaginated(params: {
    page: number;
    pageSize: number;
    from: Date;
    to: Date;
    filters?: FilterState;
  }): Promise<{ items: Order[]; pagination: PaginationParams }>;
  getOrderById(id: string): Promise<Order | null>;
  getCustomerAnalytics(from: Date, to: Date): Promise<CustomerAnalytics>;
  getCustomersPaginated(params: {
    page: number;
    pageSize: number;
    from?: Date;
    to?: Date;
    search?: string;
    segment?: 'all' | 'new' | 'returning';
  }): Promise<{ items: CustomerSummary[]; pagination: PaginationParams }>;
}

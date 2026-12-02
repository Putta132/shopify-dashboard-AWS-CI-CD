export interface DateRange {
  from: Date;
  to: Date;
  label: string;
}

export interface KPIData {
  title: string;
  value: string | number;
  previousValue?: string | number;
  change?: number;
  changeType: 'increase' | 'decrease' | 'neutral';
  prefix?: string;
  suffix?: string;
  tooltip: string;
}

export interface ChartDataPoint {
  date: string;
  label: string;
  value: number;
  previousValue?: number;
}

export interface PaginationParams {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface FilterState {
  brand?: string;
  category?: string;
  productType?: string;
  bikeModel?: string;
  stockStatus?: 'all' | 'in-stock' | 'low-stock' | 'out-of-stock';
  dateRange?: DateRange;
  search?: string;
  orderStatus?: string;
  paymentStatus?: string;
  fulfillmentStatus?: string;
  segment?: 'all' | 'new' | 'returning';
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export interface DashboardOverview {
  totalSales: number;
  netSales: number;
  totalOrders: number;
  averageOrderValue: number;
  totalProducts: number;
  lowStockProducts: number;
  outOfStockProducts: number;
  returningCustomers: number;
  previousPeriod: {
    totalSales: number;
    netSales: number;
    totalOrders: number;
    averageOrderValue: number;
  };
}

export interface SalesData {
  grossSales: number;
  netSales: number;
  discounts: number;
  refunds: number;
  totalOrders: number;
  averageOrderValue: number;
  revenueOverTime: ChartDataPoint[];
  ordersOverTime: ChartDataPoint[];
  salesByCategory: { name: string; value: number; count: number }[];
  salesByBrand: { name: string; value: number; count: number }[];
  previousPeriod: {
    grossSales: number;
    netSales: number;
    discounts: number;
    refunds: number;
    totalOrders: number;
    averageOrderValue: number;
  };
}

export interface ReportConfig {
  type: 'sales' | 'products' | 'inventory' | 'orders' | 'customers';
  title: string;
  dateRange: DateRange;
  filters?: FilterState;
}

export interface Customer {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  ordersCount: number;
  totalSpent: number;
  createdAt: string;
  lastOrderAt?: string;
  city?: string;
  province?: string;
  tags: string[];
  isReturning: boolean;
}

export interface CustomerSummary {
  id: string;
  initials: string;
  displayLabel: string;
  ordersCount: number;
  totalSpent: number;
  lastOrderAt: string;
  city?: string;
  province?: string;
}

export interface CustomerAnalytics {
  totalCustomers: number;
  newCustomers: number;
  returningCustomers: number;
  repeatPurchaseRate: number;
  averageOrderValue: number;
  avgPurchaseFrequency: number;
  customerTrends: { date: string; label: string; newCustomers: number; returningCustomers: number }[];
  customersByCity: { name: string; count: number; revenue: number }[];
  customersByState: { name: string; count: number; revenue: number }[];
  topCustomersBySpend: CustomerSummary[];
  topCustomersByOrders: CustomerSummary[];
}

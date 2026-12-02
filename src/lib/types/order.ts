export interface OrderLineItem {
  id: string;
  title: string;
  variantTitle: string;
  quantity: number;
  price: number;
  totalDiscount: number;
  sku: string;
  vendor: string;
  productId: string;
  category: string;
  bikeCompatibility?: string[];
  imageUrl?: string;
}

export interface OrderCustomer {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  ordersCount: number;
}

export interface Address {
  city: string;
  province: string;
  country: string;
  zip: string;
}

export interface Refund {
  id: string;
  createdAt: string;
  amount: number;
  reason?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  createdAt: string;
  updatedAt: string;
  totalPrice: number;
  subtotalPrice: number;
  totalDiscounts: number;
  totalTax: number;
  currency: string;
  financialStatus: 'pending' | 'paid' | 'partially_paid' | 'refunded' | 'partially_refunded' | 'voided';
  fulfillmentStatus: 'unfulfilled' | 'fulfilled' | 'partial' | 'restocked';
  cancelledAt?: string;
  cancelReason?: string;
  customer: OrderCustomer;
  lineItems: OrderLineItem[];
  shippingAddress?: Address;
  note?: string;
  tags: string[];
  refunds: Refund[];
  shopifyAdminUrl?: string;
}

export interface OrdersOverview {
  totalOrders: number;
  pendingOrders: number;
  fulfilledOrders: number;
  cancelledOrders: number;
  refundedOrders: number;
  orderStatusBreakdown: { status: string; count: number; color: string }[];
}

import { Customer } from '@/lib/types/customer';
import { Order } from '@/lib/types/order';

export function generateMockCustomers(orders: Order[]): Customer[] {
  const map = new Map<string, Customer>();

  for (const order of orders) {
    const existing = map.get(order.customer.id);
    const spent = order.financialStatus === 'refunded' || order.cancelledAt ? 0 : order.totalPrice;

    if (!existing) {
      map.set(order.customer.id, {
        id: order.customer.id,
        firstName: order.customer.firstName,
        lastName: order.customer.lastName,
        email: order.customer.email || '',
        ordersCount: 1,
        totalSpent: spent,
        createdAt: order.createdAt,
        lastOrderAt: order.createdAt,
        city: order.shippingAddress?.city,
        province: order.shippingAddress?.province,
        tags: [],
        isReturning: false,
      });
    } else {
      existing.ordersCount += 1;
      existing.totalSpent += spent;
      if (new Date(order.createdAt) < new Date(existing.createdAt)) {
        existing.createdAt = order.createdAt;
      }
      if (!existing.lastOrderAt || new Date(order.createdAt) > new Date(existing.lastOrderAt)) {
        existing.lastOrderAt = order.createdAt;
      }
      existing.isReturning = existing.ordersCount > 1;
    }
  }

  const customers = Array.from(map.values());
  for (const c of customers) {
    c.isReturning = c.ordersCount > 1;
    if (c.totalSpent >= 30000) c.tags.push('VIP Rider');
    if (c.isReturning) c.tags.push('Repeat Buyer');
  }

  return customers.sort((a, b) => b.totalSpent - a.totalSpent);
}

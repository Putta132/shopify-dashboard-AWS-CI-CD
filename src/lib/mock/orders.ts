import { Order, OrderLineItem } from '@/lib/types/order';
import { Product } from '@/lib/types/product';

function createRng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const FIRST_NAMES = [
  'Aarav', 'Vivaan', 'Aditya', 'Vihaan', 'Arjun', 'Sai', 'Rohan', 'Karthik',
  'Siddharth', 'Vikram', 'Nikhil', 'Pranav', 'Rahul', 'Varun', 'Karan',
  'Ananya', 'Diya', 'Priya', 'Meera', 'Kavya', 'Sneha', 'Riya', 'Pooja',
  'Harsh', 'Dev', 'Ishaan', 'Manish', 'Suresh', 'Gaurav', 'Abhishek',
];

const LAST_NAMES = [
  'Sharma', 'Patel', 'Reddy', 'Nair', 'Kulkarni', 'Joshi', 'Rao', 'Iyer',
  'Menon', 'Verma', 'Gupta', 'Singh', 'Mehta', 'Desai', 'Shetty',
  'Chauhan', 'Bhat', 'Hegde', 'Gowda', 'Agarwal', 'Kapoor', 'Malhotra',
];

const CITIES = [
  { city: 'Bengaluru', province: 'Karnataka', zip: '560027' },
  { city: 'Mumbai', province: 'Maharashtra', zip: '400001' },
  { city: 'Pune', province: 'Maharashtra', zip: '411004' },
  { city: 'New Delhi', province: 'Delhi', zip: '110001' },
  { city: 'Hyderabad', province: 'Telangana', zip: '500001' },
  { city: 'Chennai', province: 'Tamil Nadu', zip: '600001' },
  { city: 'Kochi', province: 'Kerala', zip: '682001' },
  { city: 'Chandigarh', province: 'Chandigarh', zip: '160001' },
  { city: 'Coimbatore', province: 'Tamil Nadu', zip: '641001' },
  { city: 'Ahmedabad', province: 'Gujarat', zip: '380001' },
  { city: 'Jaipur', province: 'Rajasthan', zip: '302001' },
  { city: 'Kolkata', province: 'West Bengal', zip: '700001' },
];

export function generateMockOrders(products: Product[]): Order[] {
  const rng = createRng(98765);
  const orders: Order[] = [];
  const totalOrders = 550;

  // Pool of 260 customers so many are repeat buyers
  const customerPool = Array.from({ length: 260 }, (_, idx) => {
    const firstName = FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)];
    const lastName = LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)];
    const loc = CITIES[Math.floor(rng() * CITIES.length)];
    return {
      id: `cust_${1001 + idx}`,
      firstName,
      lastName,
      email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}${idx}@example.in`,
      loc,
    };
  });

  const activeProducts = products.filter((p) => p.status === 'active');

  // Generate orders across last 365 days, weighted slightly higher in recent 30-90 days
  for (let i = 0; i < totalOrders; i++) {
    const recencyRoll = rng();
    let daysAgo: number;
    if (recencyRoll < 0.28) {
      daysAgo = Math.floor(rng() * 30);
    } else if (recencyRoll < 0.58) {
      daysAgo = Math.floor(rng() * 90);
    } else {
      daysAgo = Math.floor(rng() * 365);
    }

    const createdDate = new Date();
    createdDate.setDate(createdDate.getDate() - daysAgo);
    createdDate.setHours(Math.floor(rng() * 14) + 8, Math.floor(rng() * 60), 0, 0);

    // Bias towards earlier customers to create realistic repeat purchase distribution
    const custIdx = Math.min(customerPool.length - 1, Math.floor(Math.pow(rng(), 1.45) * customerPool.length));
    const cust = customerPool[custIdx];

    const numItems = rng() < 0.62 ? 1 : rng() < 0.88 ? 2 : 3;
    const lineItems: OrderLineItem[] = [];
    let subtotal = 0;

    for (let li = 0; li < numItems; li++) {
      // Skew product selection so some products are top sellers and a few have 0 sales
      const prodIdx = Math.floor(Math.pow(rng(), 1.3) * (activeProducts.length - 8));
      const prod = activeProducts[prodIdx];
      const variant = prod.variants[Math.floor(rng() * prod.variants.length)];
      const quantity = rng() < 0.85 ? 1 : 2;
      const lineTotal = variant.price * quantity;
      subtotal += lineTotal;

      lineItems.push({
        id: `li_${i}_${li}`,
        title: prod.title,
        variantTitle: variant.title,
        quantity,
        price: variant.price,
        totalDiscount: 0,
        sku: variant.sku,
        vendor: prod.vendor,
        productId: prod.id,
        category: prod.category,
        bikeCompatibility: prod.bikeCompatibility,
        imageUrl: prod.imageUrl,
      });
    }

    const hasDiscount = rng() < 0.28;
    const discountRate = hasDiscount ? (rng() < 0.6 ? 0.05 : 0.1) : 0;
    const totalDiscounts = Math.round(subtotal * discountRate);
    const totalPrice = Math.max(0, subtotal - totalDiscounts);
    const totalTax = Math.round(totalPrice * 0.18 / 1.18); // Inclusive 18% GST

    const finRoll = rng();
    let financialStatus: Order['financialStatus'] = 'paid';
    if (finRoll < 0.72) financialStatus = 'paid';
    else if (finRoll < 0.83) financialStatus = 'pending';
    else if (finRoll < 0.89) financialStatus = 'refunded';
    else if (finRoll < 0.94) financialStatus = 'partially_refunded';
    else if (finRoll < 0.97) financialStatus = 'partially_paid';
    else financialStatus = 'voided';

    const fulRoll = rng();
    let fulfillmentStatus: Order['fulfillmentStatus'] = 'fulfilled';
    if (daysAgo < 3 && fulRoll < 0.65) {
      fulfillmentStatus = 'unfulfilled';
    } else if (fulRoll < 0.70) {
      fulfillmentStatus = 'fulfilled';
    } else if (fulRoll < 0.88) {
      fulfillmentStatus = 'unfulfilled';
    } else if (fulRoll < 0.95) {
      fulfillmentStatus = 'partial';
    } else {
      fulfillmentStatus = 'restocked';
    }

    const isCancelled = financialStatus === 'voided' || (rng() < 0.04 && financialStatus !== 'paid');
    const cancelledAt = isCancelled ? createdDate.toISOString() : undefined;

    const refunds =
      financialStatus === 'refunded'
        ? [{ id: `ref_${i}`, createdAt: createdDate.toISOString(), amount: totalPrice, reason: 'Customer size exchange / return' }]
        : financialStatus === 'partially_refunded'
          ? [{ id: `ref_${i}`, createdAt: createdDate.toISOString(), amount: Math.round(totalPrice * 0.4), reason: 'Partial item return' }]
          : [];

    const orderNum = 2401 + i;

    orders.push({
      id: `ord_${orderNum}`,
      orderNumber: `#RA${orderNum}`,
      createdAt: createdDate.toISOString(),
      updatedAt: createdDate.toISOString(),
      totalPrice,
      subtotalPrice: subtotal,
      totalDiscounts,
      totalTax,
      currency: 'INR',
      financialStatus,
      fulfillmentStatus,
      cancelledAt,
      cancelReason: isCancelled ? 'Customer requested cancellation' : undefined,
      customer: {
        id: cust.id,
        firstName: cust.firstName,
        lastName: cust.lastName,
        email: cust.email,
        ordersCount: 1, // updated below
      },
      lineItems,
      shippingAddress: {
        city: cust.loc.city,
        province: cust.loc.province,
        country: 'India',
        zip: cust.loc.zip,
      },
      tags: ['online-store', cust.loc.city.toLowerCase()],
      refunds,
      shopifyAdminUrl: `https://admin.shopify.com/store/rydersarena/orders/${orderNum}`,
    });
  }

  // Sort newest first
  orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // Compute accurate customer ordersCount
  const countMap = new Map<string, number>();
  for (const o of orders) {
    countMap.set(o.customer.id, (countMap.get(o.customer.id) || 0) + 1);
  }
  for (const o of orders) {
    o.customer.ordersCount = countMap.get(o.customer.id) || 1;
  }

  return orders;
}

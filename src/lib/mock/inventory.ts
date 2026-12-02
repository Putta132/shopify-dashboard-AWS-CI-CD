import { InventoryItem } from '@/lib/types/inventory';
import { Order } from '@/lib/types/order';
import { Product } from '@/lib/types/product';
import { DEFAULT_LOW_STOCK_THRESHOLD, STORE_LOCATIONS } from '@/lib/utils/constants';

const TARGET_COVER_DAYS = 21; // Target 3 weeks of stock cover when sales velocity data exists

export function generateMockInventory(
  products: Product[],
  threshold = DEFAULT_LOW_STOCK_THRESHOLD,
  orders: Order[] = []
): InventoryItem[] {
  const items: InventoryItem[] = [];

  // Compute 30-day sales velocity per SKU from non-cancelled orders
  const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const skuSales30d = new Map<string, number>();
  for (const o of orders) {
    if (o.cancelledAt) continue;
    if (new Date(o.createdAt).getTime() < thirtyDaysAgo) continue;
    for (const li of o.lineItems) {
      skuSales30d.set(li.sku, (skuSales30d.get(li.sku) || 0) + li.quantity);
    }
  }

  for (let pIdx = 0; pIdx < products.length; pIdx++) {
    const product = products[pIdx];
    for (let vIdx = 0; vIdx < product.variants.length; vIdx++) {
      const variant = product.variants[vIdx];
      const qty = variant.inventoryQuantity;

      const status: InventoryItem['status'] =
        qty === 0 ? 'out-of-stock' : qty <= threshold ? 'low-stock' : 'in-stock';

      // Assign location deterministically
      const location = STORE_LOCATIONS[(pIdx + vIdx) % STORE_LOCATIONS.length];

      // Shopify provides costPerItem on InventoryItem only when merchant enters COGS.
      // For ~75% of items we simulate available COGS (~62% of retail); for 25% we leave costPrice undefined.
      const hasCostData = (pIdx + vIdx) % 4 !== 0;
      const costPrice = hasCostData ? Math.round(variant.price * 0.62) : undefined;
      const inventoryValue = costPrice !== undefined ? costPrice * qty : undefined;

      const unitsSold30d = skuSales30d.get(variant.sku) || 0;
      const dailySalesVelocity = Math.round((unitsSold30d / 30) * 100) / 100;
      const daysOfStockRemaining =
        dailySalesVelocity > 0 ? Math.round((qty / dailySalesVelocity) * 10) / 10 : null;

      let reorderSuggestion = 0;
      let reorderBasis: 'velocity' | 'threshold' = 'threshold';

      if (dailySalesVelocity > 0) {
        const targetUnits = Math.ceil(dailySalesVelocity * TARGET_COVER_DAYS);
        const minTarget = Math.max(targetUnits, threshold * 2);
        if (qty <= threshold || (daysOfStockRemaining !== null && daysOfStockRemaining < 14)) {
          reorderSuggestion = Math.max(0, minTarget - qty);
          reorderBasis = 'velocity';
        }
      } else if (status === 'out-of-stock') {
        reorderSuggestion = Math.max(10, threshold * 2);
      } else if (status === 'low-stock') {
        reorderSuggestion = Math.max(5, threshold * 2 - qty);
      }

      items.push({
        productId: product.id,
        variantId: variant.id,
        productTitle: product.title,
        variantTitle: variant.title,
        sku: variant.sku,
        vendor: product.vendor,
        category: product.category,
        inventoryQuantity: qty,
        price: variant.price,
        costPrice,
        inventoryValue,
        size: variant.size,
        color: variant.color,
        location,
        status,
        imageUrl: product.imageUrl,
        lowStockThreshold: threshold,
        reorderSuggestion,
        unitsSold30d,
        dailySalesVelocity,
        daysOfStockRemaining,
        reorderBasis,
      });
    }
  }

  return items;
}

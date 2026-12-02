import { generateMockProducts } from './products';
import { generateMockOrders } from './orders';
import { generateMockCustomers } from './customers';
import { generateMockInventory } from './inventory';

let cachedData: ReturnType<typeof generateAllMockData> | null = null;

function generateAllMockData() {
  const products = generateMockProducts();
  const orders = generateMockOrders(products);
  const customers = generateMockCustomers(orders);
  const inventory = generateMockInventory(products);
  return { products, orders, customers, inventory };
}

export function getMockData() {
  if (!cachedData) {
    cachedData = generateAllMockData();
  }
  return cachedData;
}

export { generateMockProducts } from './products';
export { generateMockOrders } from './orders';
export { generateMockCustomers } from './customers';
export { generateMockInventory } from './inventory';

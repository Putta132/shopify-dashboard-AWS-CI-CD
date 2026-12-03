import { NextRequest, NextResponse } from 'next/server';
import { getDataProvider } from '@/lib/data';
import { getDateRange } from '@/lib/utils/dates';
import { DEFAULT_LOW_STOCK_THRESHOLD } from '@/lib/utils/constants';
import { requireApiSession } from '@/lib/auth/session';

export async function GET(req: NextRequest) {
  const unauthorized = await requireApiSession(req.cookies);
  if (unauthorized) return unauthorized;
  try {
    const sp = req.nextUrl.searchParams;
    const type = sp.get('type') || 'sales';
    const range = sp.get('range') || '30d';
    const customFrom = sp.get('from') || undefined;
    const customTo = sp.get('to') || undefined;

    const search = sp.get('search') || undefined;
    const brand = sp.get('brand') || undefined;
    const category = sp.get('category') || undefined;
    const bikeModel = sp.get('bikeModel') || undefined;
    const stockStatus = (sp.get('stockStatus') as 'all' | 'in-stock' | 'low-stock' | 'out-of-stock') || undefined;
    const paymentStatus = sp.get('paymentStatus') || undefined;
    const fulfillmentStatus = sp.get('fulfillmentStatus') || undefined;
    const segment = (sp.get('segment') as 'all' | 'new' | 'returning') || 'all';
    const granularity = (sp.get('granularity') as 'daily' | 'weekly' | 'monthly' | 'yearly') || 'daily';
    const threshold = Math.max(1, Number(sp.get('threshold') || String(DEFAULT_LOW_STOCK_THRESHOLD)));

    const { from, to } = getDateRange(range, customFrom, customTo);
    const provider = getDataProvider();

    if (type === 'sales') {
      const sales = await provider.getSalesAnalytics(from, to, granularity);
      return NextResponse.json({
        type,
        rows: sales.revenueOverTime.map((r, i) => ({
          Period: r.date,
          Label: r.label,
          Orders: sales.ordersOverTime[i]?.value || 0,
          Gross_Revenue_INR: r.value,
          Previous_Period_INR: r.previousValue || 0,
        })),
      });
    }

    if (type === 'products') {
      const res = await provider.getProductsPaginated({
        page: 1,
        pageSize: 1000,
        from,
        to,
        filters: { search, brand, category, bikeModel, stockStatus },
      });
      return NextResponse.json({
        type,
        rows: res.items.map((p) => ({
          Product_ID: p.productId,
          Product_Name: p.title,
          Brand: p.vendor,
          Category: p.category,
          Units_Sold: p.unitsSold,
          Revenue_INR: p.revenue,
          Inventory_Qty: p.inventoryQuantity,
          Status: p.status,
        })),
      });
    }

    if (type === 'inventory') {
      const res = await provider.getInventoryPaginated({
        page: 1,
        pageSize: 2000,
        threshold,
        filters: { search, brand, category, stockStatus },
      });
      return NextResponse.json({
        type,
        rows: res.items.map((i) => ({
          SKU: i.sku,
          Product: i.productTitle,
          Variant: i.variantTitle,
          Brand: i.vendor,
          Category: i.category,
          Location: i.location,
          Quantity: i.inventoryQuantity,
          Units_Sold_30d: i.unitsSold30d ?? 0,
          Daily_Velocity: i.dailySalesVelocity ?? 0,
          Days_Remaining: i.daysOfStockRemaining ?? 'N/A',
          Retail_Price_INR: i.price,
          Status: i.status,
          Reorder_Suggestion: i.reorderSuggestion,
          Reorder_Basis: i.reorderBasis || 'threshold',
        })),
      });
    }

    if (type === 'orders') {
      const res = await provider.getOrdersPaginated({
        page: 1,
        pageSize: 2000,
        from,
        to,
        filters: { search, paymentStatus, fulfillmentStatus },
      });
      return NextResponse.json({
        type,
        rows: res.items.map((o) => ({
          Order_Number: o.orderNumber,
          Date: o.createdAt.split('T')[0],
          Customer_Label: `${o.customer.firstName} ${o.customer.lastName}`.trim(),
          City: o.shippingAddress?.city || '',
          State: o.shippingAddress?.province || '',
          Items_Count: o.lineItems.reduce((s, l) => s + l.quantity, 0),
          Subtotal_INR: o.subtotalPrice,
          Discounts_INR: o.totalDiscounts,
          Refunds_INR: o.refunds.reduce((s, r) => s + r.amount, 0),
          Total_INR: o.totalPrice,
          Payment_Status: o.financialStatus,
          Fulfillment_Status: o.cancelledAt ? 'cancelled' : o.fulfillmentStatus,
        })),
      });
    }

    if (type === 'customers') {
      const res = await provider.getCustomersPaginated({
        page: 1,
        pageSize: 2000,
        from,
        to,
        search,
        segment,
      });
      return NextResponse.json({
        type,
        rows: res.items.map((c) => ({
          Customer_ID: c.id,
          Label: c.displayLabel,
          City: c.city || '',
          State: c.province || '',
          Orders_Count: c.ordersCount,
          Total_Spent_INR: c.totalSpent,
          Last_Order_Date: c.lastOrderAt.split('T')[0],
        })),
      });
    }

    return NextResponse.json({ error: 'Invalid report type' }, { status: 400 });
  } catch (error) {
    console.error('[API /reports] Error:', error);
    return NextResponse.json({ error: 'Failed to generate report' }, { status: 500 });
  }
}

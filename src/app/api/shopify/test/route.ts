
import { NextRequest, NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/auth/session';
import { ShopifyAdminClient } from '@/lib/shopify/client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const sessionToken =
    req.cookies.get(SESSION_COOKIE_NAME)?.value;

  const session = await verifySessionToken(sessionToken);

  if (!session) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  try {
    const client = new ShopifyAdminClient();

    if (!client.isConfigured()) {
      return NextResponse.json(
        { error: 'Shopify credentials are missing' },
        { status: 500 }
      );
    }

    const data = await client.graphql<{
      shop: {
        name: string;
        myshopifyDomain: string;
      };
      products: {
        nodes: Array<{
          id: string;
          title: string;
        }>;
      };
      currentAppInstallation: {
        accessScopes: Array<{
          handle: string;
        }>;
      };
    }>(`
      query ShopifyConnectionTest {
        shop {
          name
          myshopifyDomain
        }
        products(first: 3) {
          nodes {
            id
            title
          }
        }
        currentAppInstallation {
          accessScopes {
            handle
          }
        }
      }
    `);

    return NextResponse.json({
      connected: true,
      shop: data.shop,
      sampleProducts: data.products.nodes,
      grantedScopes:
        data.currentAppInstallation.accessScopes.map(
          (scope) => scope.handle
        ),
    });
  } catch (error) {
    console.error(
      '[Shopify Test]',
      error instanceof Error ? error.message : 'Unknown error'
    );

    return NextResponse.json(
      {
        connected: false,
        error: 'Shopify connection failed. Check Vercel logs.',
      },
      { status: 502 }
    );
  }
}

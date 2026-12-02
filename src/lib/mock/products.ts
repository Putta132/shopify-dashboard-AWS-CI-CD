import { Product, ProductVariant } from '@/lib/types/product';

// Deterministic seeded PRNG so mock data is consistent across server restarts and requests
function createRng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

interface CatalogTemplate {
  title: string;
  vendor: string;
  category: string;
  productType: string;
  basePrice: number;
  sizes: string[];
  colors: string[];
  bikes: string[];
  styles: string[];
}

const CATALOG_TEMPLATES: CatalogTemplate[] = [
  // Helmets
  { title: 'AGV K3 SV Full Face Helmet', vendor: 'AGV', category: 'Helmets', productType: 'Full Face Helmet', basePrice: 21500, sizes: ['S', 'M', 'L', 'XL'], colors: ['Matte Black', 'Valentino Rossi Replica', 'Gloss White'], bikes: ['Universal Fit'], styles: ['Racing', 'Touring'] },
  { title: 'AGV K1 S E2206 Helmet', vendor: 'AGV', category: 'Helmets', productType: 'Full Face Helmet', basePrice: 19900, sizes: ['S', 'M', 'L', 'XL'], colors: ['Matte Black', 'Nardo Grey'], bikes: ['Universal Fit'], styles: ['Racing'] },
  { title: 'SMK Stellar Sports Helmet', vendor: 'SMK', category: 'Helmets', productType: 'Full Face Helmet', basePrice: 4450, sizes: ['M', 'L', 'XL'], colors: ['Gloss Black/Red', 'Matte Blue', 'Neon Yellow'], bikes: ['Universal Fit'], styles: ['Commuting', 'Touring'] },
  { title: 'SMK Typhoon Modular Helmet', vendor: 'SMK', category: 'Helmets', productType: 'Modular Helmet', basePrice: 5499, sizes: ['M', 'L', 'XL', 'XXL'], colors: ['Matte Black', 'Anthracite'], bikes: ['Universal Fit'], styles: ['Touring'] },
  { title: 'Axor Apex Venomous Helmet', vendor: 'Axor', category: 'Helmets', productType: 'Full Face Helmet', basePrice: 4994, sizes: ['S', 'M', 'L', 'XL'], colors: ['Black/Green', 'Black/Orange', 'White/Blue'], bikes: ['Universal Fit'], styles: ['Commuting', 'Racing'] },
  { title: 'Axor X-Cross Dual Sport Helmet', vendor: 'Axor', category: 'Helmets', productType: 'Off-Road Helmet', basePrice: 6450, sizes: ['M', 'L', 'XL'], colors: ['Matte Black', 'Desert Sand'], bikes: ['Royal Enfield Himalayan 450', 'KTM Adventure 390', 'BMW G 310 GS'], styles: ['Adventure', 'Off-Road'] },
  { title: 'LS2 FF320 Stream II Helmet', vendor: 'LS2', category: 'Helmets', productType: 'Full Face Helmet', basePrice: 7200, sizes: ['S', 'M', 'L', 'XL'], colors: ['Matte Black', 'Titanium'], bikes: ['Universal Fit'], styles: ['Touring', 'Commuting'] },
  { title: 'LS2 MX701 Explorer Carbon Helmet', vendor: 'LS2', category: 'Helmets', productType: 'Carbon Helmet', basePrice: 36500, sizes: ['M', 'L', 'XL'], colors: ['Carbon Gloss', 'Carbon Matte'], bikes: ['Royal Enfield Himalayan 450', 'KTM Adventure 390'], styles: ['Adventure', 'Touring'] },
  { title: 'Royal Enfield Street Prime Open Face', vendor: 'Royal Enfield', category: 'Helmets', productType: 'Open Face Helmet', basePrice: 3200, sizes: ['M', 'L', 'XL'], colors: ['Olive Green', 'Classic Black'], bikes: ['Royal Enfield Classic 350', 'Royal Enfield Meteor 350'], styles: ['Commuting'] },

  // Riding Jackets
  { title: 'Rynox Tornado Pro 4 Riding Jacket', vendor: 'Rynox', category: 'Riding Jackets', productType: 'Mesh Touring Jacket', basePrice: 8950, sizes: ['S', 'M', 'L', 'XL', 'XXL'], colors: ['Black/Hi-Viz', 'Grey/Red', 'All Black'], bikes: ['Universal Fit'], styles: ['Touring', 'Commuting'] },
  { title: 'Rynox Stealth Evo 3 Adventure Jacket', vendor: 'Rynox', category: 'Riding Jackets', productType: 'All-Weather Jacket', basePrice: 13750, sizes: ['M', 'L', 'XL', 'XXL'], colors: ['Charcoal/Orange', 'Sand/Black'], bikes: ['Universal Fit'], styles: ['Adventure', 'Touring'] },
  { title: 'Alpinestars T-GP Plus R V3 Air Jacket', vendor: 'Alpinestars', category: 'Riding Jackets', productType: 'Sport Textile Jacket', basePrice: 22500, sizes: ['S', 'M', 'L', 'XL'], colors: ['Black/White/Red', 'Black/Fluo Yellow'], bikes: ['Universal Fit'], styles: ['Racing', 'Commuting'] },
  { title: 'Spidi Teker 2 Leather Jacket', vendor: 'Spidi', category: 'Riding Jackets', productType: 'Leather Jacket', basePrice: 34900, sizes: ['48', '50', '52', '54'], colors: ['Black/White', 'Black/Red'], bikes: ['Universal Fit'], styles: ['Racing'] },
  { title: 'Solace Rival Urban V3 Jacket', vendor: 'Solace', category: 'Riding Jackets', productType: 'Mesh Jacket', basePrice: 7499, sizes: ['S', 'M', 'L', 'XL'], colors: ['Black/Grey', 'Navy/Neon'], bikes: ['Universal Fit'], styles: ['Commuting', 'Touring'] },
  { title: 'DSG Race Pro V2 Riding Jacket', vendor: 'DSG', category: 'Riding Jackets', productType: 'Textile Jacket', basePrice: 6850, sizes: ['M', 'L', 'XL', 'XXL'], colors: ['Black/Red', 'Black/Green'], bikes: ['Universal Fit'], styles: ['Commuting', 'Touring'] },
  { title: 'Ixon Striker Air WP Jacket', vendor: 'Ixon', category: 'Riding Jackets', productType: 'Waterproof Jacket', basePrice: 15800, sizes: ['S', 'M', 'L', 'XL'], colors: ['Black/Anthracite'], bikes: ['Universal Fit'], styles: ['Touring'] },

  // Riding Pants
  { title: 'Rynox Bastion Bionic Riding Pants', vendor: 'Rynox', category: 'Riding Pants', productType: 'Touring Pants', basePrice: 7950, sizes: ['S', 'M', 'L', 'XL', 'XXL'], colors: ['Black', 'Grey/Black'], bikes: ['Universal Fit'], styles: ['Touring', 'Adventure'] },
  { title: 'Solace Coolpro Mesh Riding Pants', vendor: 'Solace', category: 'Riding Pants', productType: 'Mesh Pants', basePrice: 6999, sizes: ['M', 'L', 'XL'], colors: ['Black'], bikes: ['Universal Fit'], styles: ['Touring', 'Commuting'] },
  { title: 'Alpinestars Copper V2 Riding Denim', vendor: 'Alpinestars', category: 'Riding Pants', productType: 'Riding Denim', basePrice: 14500, sizes: ['30', '32', '34', '36'], colors: ['Indigo Rinse', 'Washed Black'], bikes: ['Universal Fit'], styles: ['Commuting'] },
  { title: 'Viaterra Spencer Riding Pants', vendor: 'Viaterra', category: 'Riding Pants', productType: 'Adventure Pants', basePrice: 9499, sizes: ['S', 'M', 'L', 'XL'], colors: ['Charcoal'], bikes: ['Universal Fit'], styles: ['Adventure', 'Touring'] },

  // Gloves
  { title: 'Alpinestars SP-8 V3 Leather Gloves', vendor: 'Alpinestars', category: 'Gloves', productType: 'Full Gauntlet Gloves', basePrice: 9999, sizes: ['S', 'M', 'L', 'XL'], colors: ['Black/White/Red', 'Black/Black'], bikes: ['Universal Fit'], styles: ['Racing', 'Touring'] },
  { title: 'Rynox Storm Evo 3 Gloves', vendor: 'Rynox', category: 'Gloves', productType: 'Full Gauntlet Gloves', basePrice: 3650, sizes: ['S', 'M', 'L', 'XL'], colors: ['Black', 'Black/Orange'], bikes: ['Universal Fit'], styles: ['Touring', 'Racing'] },
  { title: 'Viaterra Holeshot Pro Short Gloves', vendor: 'Viaterra', category: 'Gloves', productType: 'Short Cuff Gloves', basePrice: 3150, sizes: ['S', 'M', 'L', 'XL'], colors: ['Black/Grey', 'Tan/Black'], bikes: ['Universal Fit'], styles: ['Commuting', 'Adventure'] },
  { title: 'Raida Airwave Mesh Gloves', vendor: 'Raida', category: 'Gloves', productType: 'Short Cuff Gloves', basePrice: 1850, sizes: ['M', 'L', 'XL'], colors: ['Black/Red', 'All Black'], bikes: ['Universal Fit'], styles: ['Commuting'] },
  { title: 'BBG Apex Carbon Knuckle Gloves', vendor: 'BBG', category: 'Gloves', productType: 'Touring Gloves', basePrice: 2450, sizes: ['M', 'L', 'XL'], colors: ['Black'], bikes: ['Universal Fit'], styles: ['Touring'] },

  // Boots
  { title: 'Alpinestars SMX-6 V2 Riding Boots', vendor: 'Alpinestars', category: 'Boots', productType: 'Racing Boots', basePrice: 24999, sizes: ['UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'], colors: ['Black/White', 'Black/Red'], bikes: ['Universal Fit'], styles: ['Racing'] },
  { title: 'Raida Discover Waterproof Touring Boots', vendor: 'Raida', category: 'Boots', productType: 'Touring Boots', basePrice: 6450, sizes: ['UK 7', 'UK 8', 'UK 9', 'UK 10'], colors: ['Black', 'Brown'], bikes: ['Universal Fit'], styles: ['Touring', 'Adventure'] },
  { title: 'Royal Enfield Cabo WP Boots', vendor: 'Royal Enfield', category: 'Boots', productType: 'Adventure Boots', basePrice: 7500, sizes: ['UK 8', 'UK 9', 'UK 10'], colors: ['Olive', 'Black'], bikes: ['Royal Enfield Himalayan 450', 'Royal Enfield Classic 350'], styles: ['Adventure', 'Touring'] },
  { title: 'Cramster Flux Short Riding Boots', vendor: 'Cramster', category: 'Boots', productType: 'Urban Boots', basePrice: 4499, sizes: ['UK 7', 'UK 8', 'UK 9', 'UK 10'], colors: ['Black'], bikes: ['Universal Fit'], styles: ['Commuting'] },

  // Touring & Luggage
  { title: 'Viaterra Claw Tail Bag 72L', vendor: 'Viaterra', category: 'Touring & Luggage', productType: 'Tail Bag', basePrice: 3899, sizes: ['72L'], colors: ['Black/Grey'], bikes: ['Universal Fit'], styles: ['Touring', 'Adventure'] },
  { title: 'Viaterra Oxus Magnetic Tank Bag', vendor: 'Viaterra', category: 'Touring & Luggage', productType: 'Tank Bag', basePrice: 2999, sizes: ['13L'], colors: ['Black'], bikes: ['Royal Enfield Classic 350', 'Royal Enfield Interceptor 650'], styles: ['Touring'] },
  { title: 'Shad SH40 Top Case 40L', vendor: 'Shad', category: 'Touring & Luggage', productType: 'Top Box', basePrice: 8900, sizes: ['40L'], colors: ['Matte Black'], bikes: ['Royal Enfield Himalayan 450', 'KTM Adventure 390', 'BMW G 310 GS'], styles: ['Touring', 'Adventure'] },
  { title: 'Dirtsack Frogman Saddlebags', vendor: 'Dirtsack', category: 'Touring & Luggage', productType: 'Saddlebag', basePrice: 5999, sizes: ['60L Pair'], colors: ['Black/Yellow'], bikes: ['Universal Fit'], styles: ['Adventure', 'Touring'] },
  { title: 'Carbonado Modpac 30L Backpack', vendor: 'Carbonado', category: 'Touring & Luggage', productType: 'Riding Backpack', basePrice: 4299, sizes: ['30L'], colors: ['Carbon Black'], bikes: ['Universal Fit'], styles: ['Commuting', 'Touring'] },

  // Motorcycle Accessories (Bike-Specific & Universal)
  { title: 'Mo-Tek Rally Tall Windscreen', vendor: 'Mo-Tek', category: 'Motorcycle Accessories', productType: 'Windscreen', basePrice: 3450, sizes: ['Standard'], colors: ['Clear', 'Light Smoke'], bikes: ['KTM Adventure 390', 'Royal Enfield Himalayan 450'], styles: ['Adventure', 'Touring'] },
  { title: 'Mo-Tek Heavy Duty Bash Plate', vendor: 'Mo-Tek', category: 'Motorcycle Accessories', productType: 'Engine Guard', basePrice: 4200, sizes: ['Standard'], colors: ['Anodized Black', 'Silver'], bikes: ['Royal Enfield Himalayan 450', 'Triumph Speed 400'], styles: ['Adventure', 'Off-Road'] },
  { title: 'Barkbusters Storm Handguard Kit', vendor: 'Barkbusters', category: 'Motorcycle Accessories', productType: 'Handguards', basePrice: 11200, sizes: ['22mm', '28.6mm'], colors: ['Black'], bikes: ['KTM Adventure 390', 'BMW G 310 GS', 'Royal Enfield Himalayan 450'], styles: ['Adventure', 'Off-Road'] },
  { title: 'Carbon Racing Crash Guard with Sliders', vendor: 'Carbon Racing', category: 'Motorcycle Accessories', productType: 'Crash Guard', basePrice: 4850, sizes: ['Standard'], colors: ['Matte Black'], bikes: ['Bajaj Dominar 400', 'KTM Duke 250 / 390'], styles: ['Touring', 'Commuting'] },
  { title: 'GrandPitStop Air Comfy Gel Seat', vendor: 'GrandPitStop', category: 'Motorcycle Accessories', productType: 'Seat Cushion', basePrice: 1799, sizes: ['Cruiser', 'Sport'], colors: ['Black'], bikes: ['Royal Enfield Classic 350', 'Royal Enfield Meteor 350', 'Honda Hness CB350'], styles: ['Touring'] },
  { title: 'Mo-Tek CNC Aluminum Side Stand Extender', vendor: 'Mo-Tek', category: 'Motorcycle Accessories', productType: 'Stand Extender', basePrice: 950, sizes: ['Standard'], colors: ['Black/Silver'], bikes: ['Royal Enfield Classic 350', 'Royal Enfield Continental GT 650'], styles: ['Touring', 'Commuting'] },

  // Electronics & Communication
  { title: 'Cardo Packtalk Edge Single Intercom', vendor: 'Cardo', category: 'Electronics & Communication', productType: 'Bluetooth Intercom', basePrice: 28999, sizes: ['Single Pack'], colors: ['Black'], bikes: ['Universal Fit'], styles: ['Touring', 'Adventure'] },
  { title: 'Sena 50S Mesh Intercom System', vendor: 'Sena', category: 'Electronics & Communication', productType: 'Bluetooth Intercom', basePrice: 26500, sizes: ['Single Pack'], colors: ['Matte Black'], bikes: ['Universal Fit'], styles: ['Touring'] },
  { title: 'Mad Dog Scout-X Auxiliary Lights', vendor: 'Mad Dog', category: 'Electronics & Communication', productType: 'Aux Lights', basePrice: 6250, sizes: ['Pair'], colors: ['6000K White'], bikes: ['Royal Enfield Himalayan 450', 'KTM Adventure 390', 'Bajaj Dominar 400'], styles: ['Adventure', 'Touring'] },
  { title: 'BOBO BM10 Pro Vibration Damper Phone Mount', vendor: 'BOBO', category: 'Electronics & Communication', productType: 'Phone Mount', basePrice: 2199, sizes: ['Universal'], colors: ['Black'], bikes: ['Universal Fit'], styles: ['Touring', 'Commuting'] },

  // Performance Parts
  { title: 'BMC High-Performance Air Filter', vendor: 'BMC', category: 'Performance Parts', productType: 'Air Filter', basePrice: 5400, sizes: ['Standard'], colors: ['Red'], bikes: ['Royal Enfield Interceptor 650', 'Royal Enfield Continental GT 650', 'KTM Duke 250 / 390'], styles: ['Racing', 'Touring'] },
  { title: 'K&N Replacement Air Filter', vendor: 'K&N', category: 'Performance Parts', productType: 'Air Filter', basePrice: 6200, sizes: ['Standard'], colors: ['Red'], bikes: ['Yamaha R15 / MT-15', 'Honda Hness CB350'], styles: ['Racing', 'Commuting'] },
  { title: 'Brembo Sintered Front Brake Pads', vendor: 'Brembo', category: 'Performance Parts', productType: 'Brake Pads', basePrice: 3850, sizes: ['Standard'], colors: ['Red Compound'], bikes: ['KTM Duke 250 / 390', 'Triumph Speed 400'], styles: ['Racing', 'Touring'] },
  { title: 'SC Project Slip-On Exhaust Replica', vendor: 'SC Project', category: 'Performance Parts', productType: 'Exhaust', basePrice: 12500, sizes: ['51mm'], colors: ['Titanium/Carbon'], bikes: ['Yamaha R15 / MT-15', 'KTM Duke 250 / 390'], styles: ['Racing'] },

  // Bike Care & Maintenance
  { title: 'GrandPitStop Puncture Repair Kit Pro', vendor: 'GrandPitStop', category: 'Bike Care & Maintenance', productType: 'Repair Kit', basePrice: 1199, sizes: ['Standard'], colors: ['Black Pouch'], bikes: ['Universal Fit'], styles: ['Touring', 'Adventure'] },
  { title: 'Mo-Tek Heavy Duty Paddock Stand', vendor: 'Mo-Tek', category: 'Bike Care & Maintenance', productType: 'Paddock Stand', basePrice: 2850, sizes: ['Universal'], colors: ['Matte Black/Green'], bikes: ['Yamaha R15 / MT-15', 'KTM Duke 250 / 390', 'Royal Enfield Continental GT 650'], styles: ['Racing', 'Commuting'] },
];

const EXTRA_VARIANTS_BY_INDEX = [
  'Edition II', 'Pro', 'SE', '2025 Model', 'Stealth Edition', 'Rally Spec'
];

export function generateMockProducts(): Product[] {
  const rng = createRng(42067);
  const products: Product[] = [];
  const targetCount = 150;

  for (let i = 0; i < targetCount; i++) {
    const tpl = CATALOG_TEMPLATES[i % CATALOG_TEMPLATES.length];
    const cycle = Math.floor(i / CATALOG_TEMPLATES.length);
    const suffix = cycle > 0 ? ` — ${EXTRA_VARIANTS_BY_INDEX[(cycle - 1) % EXTRA_VARIANTS_BY_INDEX.length]}` : '';
    const title = `${tpl.title}${suffix}`;
    const id = `prod_${String(1001 + i).padStart(4, '0')}`;
    const handle = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

    const variants: ProductVariant[] = [];
    const numSizes = Math.min(tpl.sizes.length, 3);
    const color = tpl.colors[Math.floor(rng() * tpl.colors.length)];

    // Force realistic stock distribution: ~10% out of stock, ~18% low stock, rest healthy
    const stockTier = rng();

    for (let v = 0; v < numSizes; v++) {
      const size = tpl.sizes[v];
      let qty = 0;
      if (stockTier < 0.08) {
        qty = 0; // out of stock
      } else if (stockTier < 0.24) {
        qty = Math.floor(rng() * 5) + 1; // low stock (1-5)
      } else {
        qty = Math.floor(rng() * 45) + 6; // healthy stock (6-50)
      }

      const priceVariation = cycle * 250;
      const price = tpl.basePrice + priceVariation;

      variants.push({
        id: `${id}_var_${v + 1}`,
        title: `${size} / ${color}`,
        sku: `RA-${tpl.vendor.slice(0, 3).toUpperCase()}-${1000 + i}-${size.replace(/\s+/g, '')}`,
        price,
        compareAtPrice: rng() > 0.65 ? Math.round(price * 1.15) : undefined,
        inventoryQuantity: qty,
        size,
        color,
      });
    }

    const totalInventory = variants.reduce((sum, v) => sum + v.inventoryQuantity, 0);
    const daysAgo = Math.floor(rng() * 360) + 5;
    const createdDate = new Date();
    createdDate.setDate(createdDate.getDate() - daysAgo);

    const statusRoll = rng();
    const status: Product['status'] = statusRoll > 0.06 ? 'active' : statusRoll > 0.02 ? 'draft' : 'archived';

    products.push({
      id,
      title,
      handle,
      vendor: tpl.vendor,
      productType: tpl.productType,
      category: tpl.category,
      tags: [...tpl.bikes, ...tpl.styles, tpl.vendor, tpl.category],
      status,
      imageUrl: `https://placehold.co/120x120/141414/10b981?text=${encodeURIComponent(tpl.vendor)}`,
      images: [`https://placehold.co/400x400/141414/10b981?text=${encodeURIComponent(tpl.vendor)}`],
      variants,
      totalInventory,
      createdAt: createdDate.toISOString(),
      updatedAt: new Date().toISOString(),
      bikeCompatibility: tpl.bikes,
      ridingStyle: tpl.styles,
    });
  }

  return products;
}

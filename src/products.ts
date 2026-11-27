type Product = { product_name?: string; generic_name?: string; brands?: string };

export async function lookupBarcode(code: string) {
  if (!/^\d{8,14}$/.test(code)) throw new Error('Enter a UPC or EAN barcode with 8–14 digits.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(
      `https://world.openfoodfacts.org/api/v3/product/${code}.json?fields=product_name,generic_name,brands`,
      { headers: { 'User-Agent': 'HGGSNative/1.0' }, signal: controller.signal }
    );
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('Barcode lookup is temporarily unavailable.');
    const { product } = await response.json() as { product?: Product };
    if (!product?.product_name?.trim()) return null;
    return { name: product.product_name.trim(), description: product.generic_name || product.brands || '' };
  } finally {
    clearTimeout(timer);
  }
}

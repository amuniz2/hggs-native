 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }

export async function lookupBarcode(code) {
  if (!/^\d{8,14}$/.test(code)) throw new Error('Enter a UPC or EAN barcode with 8–14 digits.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(
      `https://world.openfoodfacts.org/api/v3/product/${code}.json?fields=product_name,generic_name,brands`,
      { headers: { 'User-Agent': 'HGGSNative/1.0' }, signal: controller.signal }
    );
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('Barcode lookup is temporarily unavailable.');
    const { product } = await response.json() ;
    if (!_optionalChain([product, 'optionalAccess', _ => _.product_name, 'optionalAccess', _2 => _2.trim, 'call', _3 => _3()])) return null;
    return { name: product.product_name.trim(), description: product.generic_name || product.brands || '' };
  } finally {
    clearTimeout(timer);
  }
}

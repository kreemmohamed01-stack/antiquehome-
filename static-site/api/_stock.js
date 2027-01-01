// One rule for stock, used wherever it is read or changed:
//   one size      -> the dashboard's "Stock Quantity" is that size's stock
//   several sizes -> the product's stock is the sizes added together
// so a card and the product's own page can never disagree.
function withStock(p) {
  const v = p && p.variants;
  if (!Array.isArray(v) || !v.length || p.stock_qty === undefined) return p;
  if (v.length === 1) return { ...p, variants: [{ ...v[0], stock: Number(p.stock_qty) || 0 }] };
  return { ...p, stock_qty: v.reduce((s, x) => s + Math.max(0, Number(x.stock) || 0), 0) };
}
module.exports = { withStock };

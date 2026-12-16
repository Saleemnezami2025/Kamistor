const pool = require('../config/db');
const { parseJson } = require('./json');

// The variant (stock per size/colour) an order line refers to
const findVariant = (variants, item) => variants.find(v =>
  (!v.size || v.size === item.size) && (!v.color || v.color === item.color)
);

// Cancels an order exactly once and puts its items back in stock, atomically.
// Returns true if this call cancelled it, false if it was already cancelled (or doesn't exist).
async function cancelOrderAndRestock(orderId) {
  return pool.transaction(async (tx) => {
    const [result] = await tx.query(
      "UPDATE orders SET status = 'cancelled', updated_date = NOW() WHERE id = ? AND status <> 'cancelled' RETURNING items",
      [orderId]
    );
    if (!result.rows || result.rows.length === 0) return false;
    for (const item of parseJson(result.rows[0].items, [])) {
      const qty = Number(item.quantity) || 0;
      const [locked] = await tx.query('SELECT variants FROM products WHERE id = ? FOR UPDATE', [item.product_id]);
      const variants = parseJson(locked[0]?.variants, []);
      const v = variants.length ? findVariant(variants, item) : null;
      if (v) {
        v.stock = (Number(v.stock) || 0) + qty;
        await tx.query('UPDATE products SET variants = ?, stock = stock + ? WHERE id = ?', [JSON.stringify(variants), qty, item.product_id]);
      } else {
        await tx.query('UPDATE products SET stock = stock + ? WHERE id = ?', [qty, item.product_id]);
      }
    }
    // Sellers must not ship items from a cancelled order
    await tx.query("UPDATE vendor_shipments SET status = 'cancelled' WHERE order_id = ? AND status = 'pending'", [orderId]);
    return true;
  });
}

module.exports = { cancelOrderAndRestock, findVariant };

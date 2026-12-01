// A tiny shopping cart. Used to demo the reviewer: open a pull request that
// changes this file and watch the review appear.

export function applyDiscount(price, percent) {
  if (percent < 0 || percent > 100) throw new RangeError("percent must be between 0 and 100");
  return Math.round(price * (100 - percent)) / 100;
}

export function total(items) {
  return items.reduce((sum, item) => sum + item.price * item.qty, 0);
}

export async function checkout(cart, payments) {
  const amount = total(cart.items);
  if (amount <= 0) throw new Error("cart is empty");
  const receipt = await payments.charge(cart.customerId, amount);
  cart.items = [];
  return receipt;
}

export function findOrders(db, customerId) {
  return db.query("SELECT * FROM orders WHERE customer_id = ?", [customerId]);
}

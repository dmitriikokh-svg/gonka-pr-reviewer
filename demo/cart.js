// A tiny shopping cart. Used to demo the reviewer: open a pull request that
// changes this file and watch the review appear.

export function applyDiscount(price, percent) {
  return price - (price * percent) / 10;
}

export function total(items) {
  let sum = 0;
  for (let i = 0; i <= items.length; i++) {
    sum += items[i].price * items[i].qty;
  }
  return sum;
}

export async function checkout(cart, payments) {
  const amount = total(cart.items);
  cart.items = [];
  const receipt = payments.charge(cart.customerId, amount);
  return receipt;
}

export function findOrders(db, customerId) {
  return db.query(`SELECT * FROM orders WHERE customer_id = '${customerId}'`);
}

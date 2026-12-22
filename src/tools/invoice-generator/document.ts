import { InputError, type L } from '../../shared/quick-tool/types.ts';

export type DocumentKind = {
  id: string; title: L; number: string; from: L; to: L; date: L; due?: L; note?: L;
  /** `slip` lists quantities only; `expense` lists dated amounts. */
  layout: 'priced' | 'slip' | 'expense';
};
const date: L = ['Date', 'Ngày'], from: L = ['From', 'Bên gửi'], billTo: L = ['Bill to', 'Bên nhận'];
export const kinds: readonly DocumentKind[] = [
  { id: 'invoice-generator', title: ['Invoice', 'Hóa đơn'], number: 'INV-001', from, to: billTo, date, due: ['Due date', 'Hạn thanh toán'], layout: 'priced' },
  { id: 'quote-generator', title: ['Quote', 'Báo giá'], number: 'QUO-001', from, to: ['Prepared for', 'Khách hàng'], date, due: ['Valid until', 'Có hiệu lực đến'], layout: 'priced' },
  { id: 'receipt-generator', title: ['Receipt', 'Biên nhận'], number: 'REC-001', from: ['Received by', 'Bên nhận tiền'], to: ['Received from', 'Bên trả tiền'], date: ['Paid on', 'Ngày thanh toán'], layout: 'priced' },
  { id: 'purchase-order-generator', title: ['Purchase order', 'Đơn đặt hàng'], number: 'PO-001', from: ['Buyer', 'Bên mua'], to: ['Supplier', 'Nhà cung cấp'], date, due: ['Deliver by', 'Giao trước ngày'], layout: 'priced' },
  { id: 'proforma-invoice-generator', title: ['Proforma invoice', 'Hóa đơn chiếu lệ'], number: 'PRO-001', from, to: billTo, date, due: ['Valid until', 'Có hiệu lực đến'], note: ['This is not a tax invoice.', 'Đây không phải hóa đơn thuế.'], layout: 'priced' },
  { id: 'credit-note-generator', title: ['Credit note', 'Phiếu ghi có'], number: 'CN-001', from, to: ['Credit to', 'Ghi có cho'], date, layout: 'priced' },
  { id: 'packing-slip-generator', title: ['Packing slip', 'Phiếu đóng gói'], number: 'PS-001', from: ['Ship from', 'Gửi từ'], to: ['Ship to', 'Giao đến'], date: ['Shipped on', 'Ngày gửi'], layout: 'slip' },
  { id: 'bill-generator', title: ['Bill', 'Phiếu tính tiền'], number: 'BILL-001', from, to: ['Customer', 'Khách hàng'], date, layout: 'priced' },
  { id: 'expense-report-generator', title: ['Expense report', 'Bảng kê chi phí'], number: 'EXP-001', from: ['Employee', 'Người đề nghị'], to: ['Company', 'Công ty'], date, layout: 'expense' },
];

/** Decimal places from ISO 4217. */
export const currencies: Readonly<Record<string, number>> = { USD: 2, EUR: 2, GBP: 2, VND: 0, JPY: 0, KRW: 0, INR: 2, AUD: 2, CAD: 2, SGD: 2, THB: 2, CNY: 2, CHF: 2 };
export type Item = { description: string; quantity: string; price: string; date: string };
export type Draft = { from: string; to: string; number: string; date: string; due: string; currency: string; items: Item[]; discount: string; tax: string; shipping: string; paid: string; note: string };
export const emptyItem: Item = { description: '', quantity: '1', price: '', date: '' };

/** A decimal typed by the user as an exact fraction, so 0.1 × 3 is 0.3. */
function decimal(text: string, name: L): { value: bigint; scale: number } {
  const clean = text.trim() || '0';
  if (!/^\d{1,12}(?:\.\d{1,6})?$/.test(clean)) throw new InputError(`${typeof name === 'string' ? name : name[0]}: enter a number such as 1250.50.`, `${typeof name === 'string' ? name : name[1]}: hãy nhập số, ví dụ 1250.50.`);
  const [whole, fraction = ''] = clean.split('.');
  return { value: BigInt(whole + fraction), scale: fraction.length };
}
/** Rounds half up to the currency's smallest unit. All later sums use whole units. */
const units = (value: bigint, scale: number, digits: number) => { const shift = scale - digits; if (shift <= 0) return value * 10n ** BigInt(-shift); const by = 10n ** BigInt(shift); return (value + by / 2n) / by; };

export function totals(draft: Pick<Draft, 'items' | 'discount' | 'tax' | 'shipping' | 'paid' | 'currency'>, layout: DocumentKind['layout']) {
  const digits = currencies[draft.currency] ?? 2, money = (text: string, name: L) => { const { value, scale } = decimal(text, name); return units(value, scale, digits); };
  const lines = draft.items.map((item) => {
    const price = decimal(item.price, ['Price', 'Đơn giá']), quantity = layout === 'expense' ? { value: 1n, scale: 0 } : decimal(item.quantity, ['Quantity', 'Số lượng']);
    return units(price.value * quantity.value, price.scale + quantity.scale, digits);
  });
  const percent = (base: bigint, text: string, name: L) => { const { value, scale } = decimal(text, name); if (value > 100n * 10n ** BigInt(scale)) throw new InputError(`${name[0]} must be at most 100%.`, `${name[1]} tối đa là 100%.`); return units(base * value, scale + 2, 0); };
  const subtotal = lines.reduce((sum, line) => sum + line, 0n), discount = percent(subtotal, draft.discount, ['Discount', 'Giảm giá']), tax = percent(subtotal - discount, draft.tax, ['Tax', 'Thuế']);
  const shipping = money(draft.shipping, ['Shipping', 'Phí vận chuyển']), paid = money(draft.paid, ['Already paid', 'Đã thanh toán']), total = subtotal - discount + tax + shipping;
  return { digits, lines, subtotal, discount, tax, shipping, paid, total, due: total - paid };
}
export function formatMoney(value: bigint, currency: string, digits: number, locale: string) {
  // The string form keeps every digit of large amounts; TypeScript's library types do not list it yet.
  const sign = value < 0n ? '-' : '', text = String(value < 0n ? -value : value).padStart(digits + 1, '0'), exact = digits ? text.slice(0, -digits) + '.' + text.slice(-digits) : text;
  return new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US', { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format((sign + exact) as unknown as number);
}

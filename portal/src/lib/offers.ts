/** Year-end CET Test Series offer (code CET27). Everything switches itself off after 31 Dec 2026 IST. */
export const CET27 = {
  code: 'CET27',
  plan: 'cet-ts',
  /** Offer stops at midnight IST on 1 Jan 2027. The coupon in Admin → Coupons is valid till 31 Dec 2026 too. */
  endsAt: Date.parse('2027-01-01T00:00:00+05:30'),
  price: '₹1,399',
  was: '₹1,800',
  off: '₹401',
  href: '/checkout?plan=cet-ts&coupon=CET27',
} as const;

export const cet27Live = (now = Date.now()) => now < CET27.endsAt;

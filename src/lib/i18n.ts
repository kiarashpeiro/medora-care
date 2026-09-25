/**
 * Localization architecture. UI strings come from these dictionaries
 * (never hard-coded in components); CMS content is multilingual via the CMS.
 */
export const dictionaries = {
  fa: {
    dir: "rtl" as const,
    shop: "فروشگاه", cart: "سبد خرید", checkout: "تسویه حساب", login: "ورود",
    register: "ثبت‌نام", logout: "خروج", account: "حساب من", orders: "سفارش‌ها",
    search: "جستجو", searchPlaceholder: "جستجوی محصول، برند یا کد کالا…",
    addToCart: "افزودن به سبد خرید", outOfStock: "ناموجود", available: "موجود",
    productDetails: "مشخصات محصول", description: "توضیحات", relatedProducts: "محصولات مرتبط",
    quantity: "تعداد", unitPrice: "قیمت واحد", lineTotal: "جمع", subtotal: "جمع سبد",
    discount: "تخفیف", shipping: "ارسال", tax: "مالیات", total: "مبلغ قابل پرداخت",
    couponCode: "کد تخفیف", giftCardCode: "کد هدیه", apply: "اعمال", remove: "حذف",
    continueShopping: "ادامه خرید", emptyCart: "سبد خرید شما خالی است",
    placeOrder: "پرداخت و ثبت سفارش", orderSummary: "خلاصه سفارش",
    blog: "مجله", contact: "تماس با ما", about: "درباره ما",
    forgotPassword: "فراموشی رمز عبور", resetPassword: "بازیابی رمز عبور",
    verifyPhone: "تایید شماره موبایل", enterCode: "کد پیامک‌شده را وارد کنید",
    dashboard: "پیشخوان", profile: "پروفایل", addresses: "آدرس‌ها", password: "رمز عبور",
    orderDetails: "جزئیات سفارش", orderNumber: "شماره سفارش", status: "وضعیت",
    date: "تاریخ", products: "محصولات", categories: "دسته‌بندی‌ها", brands: "برندها",
    featured: "محصولات ویژه", newArrivals: "جدیدترین محصولات", popular: "محصولات پرطرفدار",
    noProducts: "محصولی یافت نشد", filters: "فیلترها", sortBy: "ترتیب", price: "قیمت",
    newest: "جدیدترین", cheapest: "ارزان‌ترین", expensive: "گران‌ترین",
    requiredField: "این فیلد الزامی است", invalidValue: "مقدار نامعتبر است",
    prev: "قبلی", next: "بعدی", page: "صفحه", all: "همه", viewAll: "مشاهده همه",
    stockStatus: "وضعیت موجودی", sku: "کد کالا", brand: "برند", manufacturer: "سازنده",
    warranty: "گارانتی", returns: "بازگشت کالا", warnings: "هشدارها",
    usage: "روش استفاده", ingredients: "ترکیبات", contraindications: "منع مصرف",
    downloads: "دانلودها", submit: "ثبت", saving: "در حال ذخیره…", saved: "ذخیره شد",
  },
  en: {
    dir: "ltr" as const,
    shop: "Shop", cart: "Cart", checkout: "Checkout", login: "Sign in",
    register: "Register", logout: "Sign out", account: "My account", orders: "Orders",
    search: "Search", searchPlaceholder: "Search products, brands or SKU…",
    addToCart: "Add to cart", outOfStock: "Out of stock", available: "In stock",
    productDetails: "Specifications", description: "Description", relatedProducts: "Related products",
    quantity: "Quantity", unitPrice: "Unit price", lineTotal: "Total", subtotal: "Subtotal",
    discount: "Discount", shipping: "Shipping", tax: "Tax", total: "Total",
    couponCode: "Coupon code", giftCardCode: "Gift card code", apply: "Apply", remove: "Remove",
    continueShopping: "Continue shopping", emptyCart: "Your cart is empty",
    placeOrder: "Pay & place order", orderSummary: "Order summary",
    blog: "Blog", contact: "Contact", about: "About",
    forgotPassword: "Forgot password", resetPassword: "Reset password",
    verifyPhone: "Verify phone", enterCode: "Enter the code sent to you",
    dashboard: "Dashboard", profile: "Profile", addresses: "Addresses", password: "Password",
    orderDetails: "Order details", orderNumber: "Order number", status: "Status",
    date: "Date", products: "Products", categories: "Categories", brands: "Brands",
    featured: "Featured", newArrivals: "New arrivals", popular: "Popular",
    noProducts: "No products found", filters: "Filters", sortBy: "Sort by", price: "Price",
    newest: "Newest", cheapest: "Cheapest", expensive: "Most expensive",
    requiredField: "This field is required", invalidValue: "Invalid value",
    prev: "Prev", next: "Next", page: "Page", all: "All", viewAll: "View all",
    stockStatus: "Availability", sku: "SKU", brand: "Brand", manufacturer: "Manufacturer",
    warranty: "Warranty", returns: "Returns", warnings: "Warnings",
    usage: "Usage", ingredients: "Ingredients", contraindications: "Contraindications",
    downloads: "Downloads", submit: "Submit", saving: "Saving…", saved: "Saved",
  },
} as const;

export type Locale = keyof typeof dictionaries;
export type Dict = typeof dictionaries.fa;

export function dict(locale?: string): Dict {
  return (dictionaries[(locale as Locale) ?? "fa"] ?? dictionaries.fa) as Dict;
}

export function formatPrice(amount, currency = 'USD') {
    const numeric =
        typeof amount === 'number'
            ? amount
            : typeof amount === 'string' && amount.trim() !== '' && Number.isFinite(Number(amount))
              ? Number(amount)
              : NaN;
    if (!Number.isFinite(numeric)) return 'Price on request';

    if (currency === 'INR') {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0,
        }).format(numeric);
    }
    if (currency === 'Rs') {
        return `Rs ${new Intl.NumberFormat('en-IN', {
            maximumFractionDigits: 0,
        }).format(numeric)}`;
    }

    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency,
        maximumFractionDigits: 0,
    }).format(numeric);
}
export function discountPercent(price, originalPrice) {
    if (
        !Number.isFinite(Number(price)) ||
        !Number.isFinite(Number(originalPrice)) ||
        originalPrice <= price
    )
        return 0;
    return Math.round(((originalPrice - price) / originalPrice) * 100);
}

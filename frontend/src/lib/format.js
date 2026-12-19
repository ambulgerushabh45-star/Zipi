export function formatPrice(amount, currency = 'USD') {
    if (currency === 'Rs') {
        return `Rs ${new Intl.NumberFormat('en-IN', {
            maximumFractionDigits: 0,
        }).format(amount)}`;
    }

    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency,
        maximumFractionDigits: 0,
    }).format(amount);
}
export function discountPercent(price, originalPrice) {
    if (!originalPrice || originalPrice <= price)
        return 0;
    return Math.round(((originalPrice - price) / originalPrice) * 100);
}

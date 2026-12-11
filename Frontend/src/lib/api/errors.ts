export function apiErrorMessage(error: unknown): string {
  const status = error && typeof error === 'object' && 'status' in error ? error.status : undefined;
  switch (status) {
    case 400:
    case 422:
      return 'Please check the information you entered.';
    case 401:
      return 'Please sign in to continue.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'We could not find what you were looking for.';
    case 409:
      return 'This information has changed. Refresh and try again.';
    case 429:
      return 'Too many requests. Please wait a moment and try again.';
    case 'FETCH_ERROR':
    case 'TIMEOUT_ERROR':
      return 'We cannot connect right now. Please try again.';
    default:
      return 'Something went wrong. Please try again.';
  }
}

// Only these known product conflicts are safe, actionable messages. Keep unknown
// server responses behind the generic error text, including database diagnostics.
export function productErrorMessage(error: unknown): string {
  if (
    error &&
    typeof error === 'object' &&
    'status' in error &&
    error.status === 409 &&
    'data' in error &&
    error.data &&
    typeof error.data === 'object' &&
    'message' in error.data
  ) {
    switch (error.data.message) {
      case 'Resource already exists':
        return 'A product with this SKU or URL slug already exists. Use a unique value.';
      case 'Product has order history; disable its visibility instead':
        return 'This product has order history. Deactivate it instead of deleting it.';
      case 'A selected product has order history. No products were deleted; deactivate it instead.':
        return 'A selected product has order history. No products were deleted. Deactivate it instead.';
      case 'This product changed after you opened it. Reload the editor before saving.':
        return 'Another change was saved after you opened this product. Cancel and reopen the editor before saving again.';
    }
  }
  return apiErrorMessage(error);
}

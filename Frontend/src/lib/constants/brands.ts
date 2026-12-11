export function brandCatalogHref(name: string) {
  return '/products?' + new URLSearchParams({ brand: name });
}

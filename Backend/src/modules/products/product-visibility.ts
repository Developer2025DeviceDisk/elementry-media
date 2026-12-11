import { Filter } from "mongodb";
import { ProductDocument } from "../../infrastructure/mongodb/models";
// Missing status remains compatible with existing records.
export const publishedProducts: Filter<ProductDocument> = {
  active: true,
  status: { $nin: ["draft", "inactive"] },
};
export function isPublished(
  product?: ProductDocument | null,
): product is ProductDocument {
  return Boolean(
    product?.active &&
    product.status !== "draft" &&
    product.status !== "inactive",
  );
}
export function isPurchasable(
  product?: ProductDocument | null,
): product is ProductDocument {
  return isPublished(product) && !product.availability && product.stock > 0;
}

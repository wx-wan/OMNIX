import type { ProductMasterDetail } from "@/api/products/product-master";

export type ProductTabProps = {
  productId: string;
  product: ProductMasterDetail;
  /** 写入后刷新详情缓存（由详情页统一提供）。 */
  onChanged: () => void | Promise<void>;
};

/**
 * 联系人名片的统一文件口径。
 *
 * 列表接口、详情接口与表单上传返回的文件对象字段宽严不一，这里只依赖
 * `url` 作为唯一键；去重规则由本文件单点持有，列表头像、详情只读、
 * 编辑弹窗与客户数据适配器都复用它。
 */
export type BusinessCardImageFile = {
  id?: string;
  url: string;
  thumbnailUrl?: string;
  filename?: string;
};

/** 按 url 去重并保持传入顺序；null / 空 url 一律丢弃。 */
export function uniqueBusinessCardFiles<T extends BusinessCardImageFile>(
  files: Array<T | null | undefined>,
): T[] {
  const seen = new Set<string>();
  return files.filter((file): file is T => {
    if (!file?.url || seen.has(file.url)) return false;
    seen.add(file.url);
    return true;
  });
}

"use client";

/**
 * 圆形国旗：255 面旗全部随 bundle 内联为 data URI，运行时零网络请求。
 * 取代 react-circle-flags —— 该包运行时从作者 CDN 拉图，下拉展开会并发约 255 个跨域请求。
 */
const FLAG_MODULES = import.meta.glob<string>("../../assets/images/flags/*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** code -> 本地 SVG 原文；构建时一次性收集，不产生任何请求。 */
const RAW_FLAGS: Record<string, string> = Object.fromEntries(
  Object.entries(FLAG_MODULES).map(([path, svg]) => [
    path.slice(path.lastIndexOf("/") + 1, -4).toLowerCase(),
    svg,
  ]),
);

/** 常用 10 国（小写 alpha2），下拉列表据此置顶，全项目唯一定义。 */
export const COMMON_COUNTRY_CODES = ["cn", "hk", "tw", "us", "ca", "mx", "br", "de", "gb", "fr"];

/** data URI 按 code 懒生成并缓存，避免首屏为 255 面旗做无用的编码。 */
const srcCache = new Map<string, string>();

function flagSrc(code: string): string | undefined {
  const raw = RAW_FLAGS[code];
  if (!raw) return undefined;
  let src = srcCache.get(code);
  if (!src) {
    src = `data:image/svg+xml,${encodeURIComponent(raw)}`;
    srcCache.set(code, src);
  }
  return src;
}

export function CountryFlag({
  countryCode,
  className = "size-full",
}: {
  countryCode: string;
  className?: string;
}) {
  const src = flagSrc(countryCode.toLowerCase());
  if (!src) return null;

  return (
    <img
      src={src}
      alt=""
      aria-hidden
      className={`${className} shrink-0 object-cover`}
      loading="lazy"
      decoding="async"
    />
  );
}

export default CountryFlag;

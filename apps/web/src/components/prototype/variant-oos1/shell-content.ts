export const PRODUCT_MENU = [
  { id: "personal-care", label: "个人护理" },
  { id: "functional-food", label: "功能性食品" },
  { id: "human-nutrition", label: "人类营养健康" },
  { id: "pet-health", label: "宠物健康" },
] as const;

export const NAV_ITEMS = [
  { label: "首页", href: "#top" },
  { label: "关于我们", href: "#about" },
  { label: "产品与应用", href: "#products" },
  { label: "行业洞察", href: "#insights" },
  { label: "新闻资讯", href: "#news" },
  { label: "联系我们", href: "#contact" },
] as const;

export const CTA = {
  title: "一起开启下一个突破",
  action: { label: "联系我们", href: "#top" },
} as const;

export const COPYRIGHT = "© 2026 FENCHEM 泛成. All rights reserved.";
export const FOOTER_LOGO_ALT = "FENCHEM";

export type FooterLink = {
  label: string;
  page?: "about" | "products" | "insights" | "news" | "contact";
};

export const FOOTER_COLUMNS: readonly { heading: string; links: readonly FooterLink[] }[] = [
  {
    heading: "公司",
    links: [
      { label: "关于我们", page: "about" },
      { label: "产品与应用", page: "products" },
      { label: "联系我们", page: "contact" },
    ],
  },
  {
    heading: "资讯与资源",
    links: [
      { label: "行业洞察", page: "insights" },
      { label: "新闻资讯", page: "news" },
    ],
  },
  { heading: "法律与合规", links: [{ label: "隐私声明" }, { label: "合规准则" }] },
];

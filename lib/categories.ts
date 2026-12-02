import {
  Backpack,
  Headphones,
  Heart,
  KeyRound,
  Package,
  Smartphone,
  Umbrella,
  Wallet,
  Watch,
  type LucideIcon,
} from "lucide-react";

export const CATEGORIES = [
  "鍵",
  "財布・カード",
  "スマホ・電子機器",
  "イヤホン",
  "バッグ・ポーチ",
  "傘・衣類",
  "メガネ・時計",
  "ぬいぐるみ・推し活",
  "その他",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_ICON: Record<Category, LucideIcon> = {
  鍵: KeyRound,
  "財布・カード": Wallet,
  "スマホ・電子機器": Smartphone,
  イヤホン: Headphones,
  "バッグ・ポーチ": Backpack,
  "傘・衣類": Umbrella,
  "メガネ・時計": Watch,
  "ぬいぐるみ・推し活": Heart,
  その他: Package,
};

export function isCategory(value: string): value is Category {
  return (CATEGORIES as readonly string[]).includes(value);
}

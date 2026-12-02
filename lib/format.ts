import { isCategory } from "@/lib/categories";
import type { Category, ItemStatus, ThanksLog } from "@/lib/types";

export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export function formatWhen(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60000);
  if (Number.isNaN(minutes)) return "";
  if (minutes < 1) return "たった今";
  if (minutes < 60) return `${minutes}分前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}時間前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}日前`;
  return new Intl.DateTimeFormat("ja-JP", { month: "short", day: "numeric" }).format(new Date(iso));
}

export function cleanText(value: string, label: string, max: number) {
  const next = value.trim();
  if (!next) throw new Error(`${label}を入力してください`);
  if ([...next].length > max) throw new Error(`${label}は${max}文字以内にしてください`);
  return next;
}

export function sanitizeIlike(value: string) {
  return value.trim().replace(/[%_,().]/g, "").slice(0, 60);
}

export function sameArea(typed: string, stored: string) {
  const a = typed.trim().toLocaleLowerCase("ja-JP");
  const b = stored.trim().toLocaleLowerCase("ja-JP");
  if (a.length < 2 || b.length < 1) return false;
  return b.includes(a) || a.includes(b);
}

export function asLogs(value: unknown): ThanksLog[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const row = entry as Partial<ThanksLog>;
    if (!row.item_id || !row.created_at) return [];
    return [
      {
        item_id: String(row.item_id),
        item_title: String(row.item_title ?? "目撃"),
        from_user_id: String(row.from_user_id ?? ""),
        from_nickname: String(row.from_nickname ?? "ゲスト"),
        points: Number(row.points ?? 50),
        note: String(row.note ?? ""),
        created_at: String(row.created_at),
      },
    ];
  });
}

export function isItemStatus(value: string): value is ItemStatus {
  return value === "目撃中" || value === "交番届出済" || value === "解決済";
}

export function assertCategory(value: string): Category {
  if (!isCategory(value)) throw new Error("カテゴリを選んでください");
  return value;
}

export type { Category } from "./categories";
import type { Category } from "@/lib/categories";

export type ItemStatus = "目撃中" | "交番届出済" | "解決済";

export const ITEM_STATUSES: ItemStatus[] = ["目撃中", "交番届出済", "解決済"];

export type ThanksLog = {
  item_id: string;
  item_title: string;
  from_user_id: string;
  from_nickname: string;
  points: number;
  note: string;
  created_at: string;
};

export type Profile = {
  id: string;
  nickname: string;
  goodwill_points: number;
  thanks_logs: ThanksLog[];
};

export type Item = {
  id: string;
  category: Category;
  title: string;
  area_name: string;
  secret_question: string;
  witness_count: number;
  last_witnessed_at: string;
  image_url: string | null;
  status: ItemStatus;
  creator_id: string;
  created_at: string;
  witnessed: boolean;
};

export type ItemDetail = Item & {
  secret_location: string | null;
  unlocked: boolean;
  thanked: boolean;
  is_creator: boolean;
};

export type ChatMessage = {
  id: string;
  item_id: string;
  sender_id: string;
  counterpart_id: string;
  content: string;
  is_system: boolean;
  created_at: string;
};

export type ThreadSummary = {
  userId: string;
  nickname: string;
  createdAt: string;
};

export type CreateItemInput = {
  category: Category;
  title: string;
  areaName: string;
  secretLocation: string;
  secretQuestion: string;
  secretAnswer: string;
  image: Blob;
};

export type ItemFilter = {
  q: string;
  category: Category | null;
};

export const ITEM_COLUMNS =
  "id, category, title, area_name, secret_question, witness_count, last_witnessed_at, image_url, status, creator_id, created_at";

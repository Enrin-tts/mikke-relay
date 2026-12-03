'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Camera,
  Award,
  MapPin,
  Clock,
  Heart,
  MessageCircle,
  Sparkles,
  CheckCircle2,
  X,
  Send,
  KeyRound,
  Wallet,
  Smartphone,
  Headphones,
  Briefcase,
  Umbrella,
  Glasses,
  SmilePlus,
  Package,
  Compass,
  PlusCircle,
  Trophy,
  Image as ImageIcon,
  Tag,
  Inbox,
  Lock,
  Trash2,
} from 'lucide-react';

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://czqjksvkhgmochxanhb.supabase.co';
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

async function fetchPostsFromSupabase() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/posts?select=data&order=updated_at.desc`,
    {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      cache: 'no-store',
    }
  );
  if (!res.ok) return null;
  const rows = await res.json();
  return Array.isArray(rows) ? rows.map((r: { data: unknown }) => r.data) : null;
}

async function upsertPostToSupabase(post: { id: string }) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
  await fetch(`${SUPABASE_URL}/rest/v1/posts?on_conflict=id`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify({
      id: post.id,
      data: post,
      updated_at: new Date().toISOString(),
    }),
  });
}

async function deletePostFromSupabase(postId: string) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
  await fetch(`${SUPABASE_URL}/rest/v1/posts?id=eq.${encodeURIComponent(postId)}`, {
    method: 'DELETE',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      Prefer: 'return=minimal',
    },
  });
}

type Category =
  | '鍵'
  | '財布・カード'
  | 'スマホ・電子機器'
  | 'イヤホン'
  | 'バッグ・ポーチ'
  | '傘・衣類'
  | 'メガネ・時計'
  | 'ぬいぐるみ・推し活'
  | 'その他';

type StatusType = '目撃中' | '照合中' | 'つながった';

interface ChatMessage {
  id: string;
  sender: 'finder' | 'owner';
  text: string;
  time: string;
}

interface ThankYouLog {
  id: string;
  itemTitle: string;
  area: string;
  message: string;
  points: number;
  time: string;
}

interface SightingPost {
  id: string;
  category: Category;
  title: string;
  area: string;
  detailSpot: string;
  hasBonusMemo: boolean;
  createdAt: number;
  status: StatusType;
  witnessCount: number;
  photoUrls: string[];
  featureTags: string[];
  featureHint: string;
  finderPasscode?: string;
  finderName: string;
  messages: ChatMessage[];
}

const STORAGE_KEYS = {
  posts: 'mikke_relay_posts_v1',
  points: 'mikke_relay_points_v1',
  thanks: 'mikke_relay_thanks_v1',
  verified: 'mikke_relay_verified_v1',
  sentThanks: 'mikke_relay_sent_thanks_v1',
};

const MY_POST_IDS_KEY = 'mikke_relay_my_post_ids';
const MAX_PHOTOS = 3;

const PREFECTURES = [
  '宮城県',
  '東京都',
  '愛知県',
  '大阪府',
  '北海道',
  '神奈川県',
  '福岡県',
  'その他（手入力）',
];

const CITY_WARD_OPTIONS: Record<string, string[]> = {
  宮城県: [
    '仙台市 太白区',
    '仙台市 青葉区',
    '仙台市 宮城野区',
    '仙台市 若林区',
    '仙台市 泉区',
    '名取市',
    '多賀城市',
    '刈田郡',
    '柴田郡',
    '宮城郡',
    'その他・手入力',
  ],
  東京都: ['千代田区', '新宿区', '渋谷区', '豊島区', '品川区', '西多摩郡', 'その他・手入力'],
  愛知県: ['名古屋市 中区', '名古屋市 中村区', '名古屋市 熱田区', '犬山市', '愛知郡', 'その他・手入力'],
  大阪府: ['大阪市 北区', '大阪市 中央区', '吹田市', '三島郡', 'その他・手入力'],
  北海道: ['札幌市 中央区', '札幌市 北区', '石狩郡', 'その他・手入力'],
  神奈川県: ['横浜市 西区', '川崎市 川崎区', '三浦郡', 'その他・手入力'],
  福岡県: ['福岡市 博多区', '福岡市 中央区', '糟屋郡', 'その他・手入力'],
  'その他（手入力）': ['手入力で指定'],
};

const TOWN_COUNTY_OPTIONS: Record<string, string[]> = {
  '仙台市 太白区': ['長町', '長町南', 'あすと長町', '西多賀', '中田', '指定しない', '町・郡 手入力'],
  '仙台市 青葉区': ['中央（仙台駅西口）', '一番町', '国分町', '勾当台', '片平', '指定しない', '町・郡 手入力'],
  '仙台市 宮城野区': ['榴岡（仙台駅東口）', '小田原', '鶴ケ谷', '指定しない', '町・郡 手入力'],
  '仙台市 若林区': ['荒井', '卸町', '河原町', '指定しない', '町・郡 手入力'],
  '仙台市 泉区': ['泉中央', '八乙女', '将監', '指定しない', '町・郡 手入力'],
  名取市: ['増田', '名取駅周辺', '指定しない', '町・郡 手入力'],
  多賀城市: ['中央', '多賀城駅周辺', '指定しない', '町・郡 手入力'],
  刈田郡: ['七ヶ宿町', '蔵王町', '町・郡 手入力'],
  柴田郡: ['大河原町', '柴田町', '川崎町', '村田町', '町・郡 手入力'],
  宮城郡: ['松島町', '利府町', '七ヶ浜町', '町・郡 手入力'],
};

const CHOME_OPTIONS = [
  '指定しない',
  '1丁目',
  '2丁目',
  '3丁目',
  '4丁目',
  '5丁目',
  '6丁目',
];

const PLACE_OPTIONS = [
  '駅ロータリー・改札付近',
  'ペデストリアンデッキ・2階通路',
  '商業施設・ショッピングモール',
  '道の駅・観光案内所付近',
  'ベンチ・休憩スペース',
  '自販機・券売機の横',
  '階段・エスカレーター付近',
  '出入口・柱のわき',
  '公園・広場・歩道',
];

const CATEGORIES: Category[] = [
  '鍵',
  '財布・カード',
  'スマホ・電子機器',
  'イヤホン',
  'バッグ・ポーチ',
  '傘・衣類',
  'メガネ・時計',
  'ぬいぐるみ・推し活',
  'その他',
];

const FEATURE_TAGS = [
  'チャーム・キーホルダー付き',
  '色・柄に特徴あり',
  'シール・デコあり',
  'ケース・カバー付き',
  '紐・ストラップ付き',
  '文字・ロゴ入り',
];

const CATEGORY_META: Record<
  Category,
  { icon: React.ReactNode; badgeClass: string; placeholderClass: string }
> = {
  鍵: {
    icon: <KeyRound className="w-4 h-4" />,
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    placeholderClass: 'from-amber-100 via-orange-50 to-yellow-100 text-amber-600',
  },
  '財布・カード': {
    icon: <Wallet className="w-4 h-4" />,
    badgeClass: 'bg-orange-100 text-orange-800 border-orange-200',
    placeholderClass: 'from-orange-100 via-amber-50 to-rose-100 text-orange-600',
  },
  'スマホ・電子機器': {
    icon: <Smartphone className="w-4 h-4" />,
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
    placeholderClass: 'from-sky-100 via-indigo-50 to-cyan-100 text-sky-600',
  },
  イヤホン: {
    icon: <Headphones className="w-4 h-4" />,
    badgeClass: 'bg-purple-100 text-purple-800 border-purple-200',
    placeholderClass: 'from-purple-100 via-pink-50 to-fuchsia-100 text-purple-600',
  },
  'バッグ・ポーチ': {
    icon: <Briefcase className="w-4 h-4" />,
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
    placeholderClass: 'from-rose-100 via-orange-50 to-pink-100 text-rose-600',
  },
  '傘・衣類': {
    icon: <Umbrella className="w-4 h-4" />,
    badgeClass: 'bg-teal-100 text-teal-800 border-teal-200',
    placeholderClass: 'from-teal-100 via-emerald-50 to-cyan-100 text-teal-600',
  },
  'メガネ・時計': {
    icon: <Glasses className="w-4 h-4" />,
    badgeClass: 'bg-lime-100 text-lime-800 border-lime-200',
    placeholderClass: 'from-lime-100 via-amber-50 to-emerald-100 text-lime-700',
  },
  'ぬいぐるみ・推し活': {
    icon: <SmilePlus className="w-4 h-4" />,
    badgeClass: 'bg-pink-100 text-pink-800 border-pink-200',
    placeholderClass: 'from-pink-100 via-rose-50 to-amber-100 text-pink-600',
  },
  その他: {
    icon: <Package className="w-4 h-4" />,
    badgeClass: 'bg-stone-100 text-stone-700 border-stone-200',
    placeholderClass: 'from-stone-100 via-orange-50 to-amber-100 text-stone-600',
  },
};

const RANKS = [
  { rank: 1, name: '見習いミッケ隊', minPt: 0 },
  { rank: 2, name: '街角ウォッチャー', minPt: 10 },
  { rank: 3, name: 'おもいやり発見者', minPt: 25 },
  { rank: 4, name: 'リレーサポーター', minPt: 50 },
  { rank: 5, name: 'エリアナビゲーター', minPt: 90 },
  { rank: 6, name: '安心パスファインダー', minPt: 145 },
  { rank: 7, name: '街のシグナルキーパー', minPt: 220 },
  { rank: 8, name: 'ベテランミッケマスター', minPt: 320 },
  { rank: 9, name: 'グランドリレーヤー', minPt: 460 },
  { rank: 10, name: '伝説のミッケリレー', minPt: 650 },
];

function getRankInfo(pt: number) {
  let current = RANKS[0];
  let next: (typeof RANKS)[number] | null = RANKS[1] ?? null;

  for (let i = 0; i < RANKS.length; i++) {
    if (pt >= RANKS[i].minPt) {
      current = RANKS[i];
      next = RANKS[i + 1] ?? null;
    }
  }

  if (!next) {
    return { current, next: null, progress: 100, remaining: 0 };
  }

  const span = next.minPt - current.minPt;
  const gained = pt - current.minPt;
  const progress = Math.max(0, Math.min(100, Math.round((gained / span) * 100)));
  const remaining = Math.max(0, next.minPt - pt);

  return { current, next, progress, remaining };
}

function formatRelativeTime(createdAt: number, nowMs: number): string {
  const diffMin = Math.max(0, Math.floor((nowMs - createdAt) / 60000));
  if (diffMin < 1) return 'たった今';
  if (diffMin < 60) return `${diffMin}分前`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}時間前`;
  const diffDay = Math.floor(diffHour / 24);
  return `${diffDay}日前`;
}

const SYNONYM_GROUPS: string[][] = [
  ['猫', 'ねこ', 'ネコ', 'キャット', 'cat', 'にゃんこ', 'ジジ', 'キティ', 'ハチワレ', '黒猫', '白猫'],
  ['犬', 'いぬ', 'イヌ', 'ドッグ', 'dog', 'わんこ', 'ポチャッコ', 'シナモン', 'スヌーピー', '柴犬'],
  ['兎', 'うさぎ', 'ウサギ', 'ラビット', 'rabbit', 'ミッフィー', 'マイメロ', 'ちいかわ'],
  ['熊', 'くま', 'クマ', 'ベア', 'bear', 'リラックマ', 'ダッフィー', 'プーさん'],
  ['鳥', 'とり', 'トリ', 'バード', 'bird', 'ぴよ'],
  ['赤', 'あか', 'アカ', 'レッド', 'red', '赤色'],
  ['青', 'あお', 'アオ', 'ブルー', 'blue', '青色'],
  ['水色', 'みずいろ', 'ミズイロ', 'ライトブルー', 'スカイブルー'],
  ['黒', 'くろ', 'クロ', 'ブラック', 'black', '黒色'],
  ['白', 'しろ', 'シロ', 'ホワイト', 'white', '白色'],
  ['緑', 'みどり', 'ミドリ', 'グリーン', 'green', '緑色'],
  ['黄', 'きいろ', 'キイロ', '黄色', 'イエロー', 'yellow'],
  ['ピンク', 'ぴんく', '桃色', 'ももいろ', 'pink'],
  ['紫', 'むらさき', 'ムラサキ', 'パープル', 'purple', '紫色'],
  ['茶', 'ちゃいろ', 'チャイロ', '茶色', 'ブラウン', 'brown'],
  ['銀', 'ぎん', 'ギン', 'シルバー', 'silver', '銀色'],
  ['金', 'きん', 'キン', 'ゴールド', 'gold', '金色'],
  ['星', 'ほし', 'ホシ', 'スター', 'star'],
  ['花', 'はな', 'ハナ', 'フラワー', 'flower'],
  ['ハート', 'はーと', 'heart'],
  ['リボン', 'りぼん', 'ribbon'],
  ['鍵', 'かぎ', 'カギ', 'キー', 'key'],
  ['革', 'かわ', 'カワ', 'レザー', 'leather'],
  ['キャラクター', 'キャラ', 'マスコット', 'キーホルダー', 'チャーム'],
];

const PLACE_ALIASES: string[][] = [
  ['七ヶ宿', '七ケ宿', '七ヵ宿', 'しちかしゅく', 'シチカシュク'],
  ['刈田', 'かった', 'カッタ'],
  ['鶴ヶ谷', '鶴ケ谷', 'つるがや', 'ツルガヤ'],
  ['長町', 'ながまち', 'ナガマチ'],
  ['太白', 'たいはく', 'タイハク'],
  ['青葉', 'あおば', 'アオバ'],
  ['勾当台', 'こうとうだい', 'コウトウダイ'],
  ['名取', 'なとり', 'ナトリ'],
  ['多賀城', 'たがじょう', 'タガジョウ'],
];

function normalizeSearchKey(raw: string): string {
  const kataToHira = raw.replace(/[\u30a1-\u30f6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60)
  );
  return kataToHira
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ヶケヵ]/g, 'け')
    .replace(/[\s・、。！？!?,./／ー〜～「」『』()（）]/g, '');
}

function matchesFlexibleSearch(query: string, targetText: string): boolean {
  const normQuery = normalizeSearchKey(query);
  if (!normQuery) return true;

  const normTarget = normalizeSearchKey(targetText);
  if (normTarget.includes(normQuery)) return true;

  for (const group of PLACE_ALIASES) {
    const normGroup = group.map((g) => normalizeSearchKey(g));
    if (
      normGroup.some((g) => g.includes(normQuery) || normQuery.includes(g)) &&
      normGroup.some((g) => normTarget.includes(g))
    ) {
      return true;
    }
  }

  return false;
}

function normalizeText(raw: string): string {
  const kataToHira = raw.replace(/[\u30a1-\u30f6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60)
  );
  return kataToHira
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ヶケヵ]/g, 'け')
    .replace(/[\s・、。！？!?,./／ー〜～「」『』()（）]/g, '')
    .replace(/(です|ます|だよ|だよね|かな|ですね|色|の|がついてる|がついている|ついてる|ついている)$/g, '');
}

function expandWithSynonyms(normTerm: string): string[] {
  const results = new Set<string>([normTerm]);
  for (const group of SYNONYM_GROUPS) {
    const normGroup = group.map((w) => normalizeText(w)).filter(Boolean);
    if (normGroup.some((w) => normTerm === w || normTerm.includes(w))) {
      for (const w of normGroup) {
        results.add(w);
      }
    }
  }
  return Array.from(results);
}

function isFlexibleOwnerMatch(
  userInput: string,
  selectedTags: string[],
  post: SightingPost
): boolean {
  if (
    post.featureTags.length > 0 &&
    selectedTags.some((t) => post.featureTags.includes(t))
  ) {
    return true;
  }

  const normUser = normalizeText(userInput);

  if (!post.featureHint.trim()) {
    return selectedTags.length > 0 || normUser.length >= 2;
  }

  if (!normUser) return false;

  const combinedSource = `${post.featureHint} ${post.title}`;
  const baseCandidates = combinedSource
    .split(/[、,／/・\s]+/)
    .map((part) => normalizeText(part))
    .filter((part) => part.length > 0);

  const expandedCandidates = new Set<string>();
  for (const seed of baseCandidates) {
    for (const variant of expandWithSynonyms(seed)) {
      expandedCandidates.add(variant);
    }
  }

  for (const cand of expandedCandidates) {
    if (!cand) continue;
    if (normUser.includes(cand)) return true;
    if (normUser.length >= 2 && cand.includes(normUser)) return true;
  }

  return false;
}

function readImageAsCompressedDataUrl(file: File, maxSize = 960): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(typeof reader.result === 'string' ? reader.result : '');
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => {
        if (typeof reader.result === 'string') resolve(reader.result);
        else reject(new Error('Image load error'));
      };
      img.src = typeof reader.result === 'string' ? reader.result : '';
    };
    reader.onerror = () => reject(new Error('File read error'));
    reader.readAsDataURL(file);
  });
}

function readMyPostIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(MY_POST_IDS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function MikkeRelayPage() {
  const [activeTab, setActiveTab] = useState<'search' | 'post' | 'rank' | 'inbox'>('search');
  const [posts, setPosts] = useState<SightingPost[]>([]);
  const [myPostIds, setMyPostIds] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<'すべて' | Category>('すべて');
  const [searchQuery, setSearchQuery] = useState('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [hydrated, setHydrated] = useState(false);

  const [points, setPoints] = useState<number>(0);
  const [thankYouLogs, setThankYouLogs] = useState<ThankYouLog[]>([]);
  const [toastText, setToastText] = useState<string | null>(null);

  const [prefecture, setPrefecture] = useState<string>('宮城県');
  const [cityWard, setCityWard] = useState<string>('');
  const [townCounty, setTownCounty] = useState<string>('');
  const [customTownCounty, setCustomTownCounty] = useState<string>('');
  const [chome, setChome] = useState<string>('指定しない');
  const [customAreaText, setCustomAreaText] = useState<string>('');
  const [placeChoice, setPlaceChoice] = useState<string>('');
  const [placeMemo, setPlaceMemo] = useState<string>('');

  const [newCategory, setNewCategory] = useState<Category>('鍵');
  const [newTitle, setNewTitle] = useState('');
  const [newFeatureTags, setNewFeatureTags] = useState<string[]>([]);
  const [newFeatureHint, setNewFeatureHint] = useState('');
  const [newFinderPasscode, setNewFinderPasscode] = useState('');
  const [newPhotoDataUrls, setNewPhotoDataUrls] = useState<string[]>([]);

  // 持ち主側モーダル用
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [answerInput, setAnswerInput] = useState('');
  const [selectedVerifyTags, setSelectedVerifyTags] = useState<string[]>([]);
  const [answerError, setAnswerError] = useState<string | null>(null);
  const [verifiedPostIds, setVerifiedPostIds] = useState<Record<string, boolean>>({});
  const [chatInput, setChatInput] = useState('');
  const [thanksMessageInput, setThanksMessageInput] = useState(
    '目撃情報を教えていただき、本当にありがとうございます！'
  );
  const [sentThanksPostIds, setSentThanksPostIds] = useState<Record<string, boolean>>({});

  // 投稿者メッセージタブ用（合言葉照合＆発見者返信）
  const [passcodeUnlockInput, setPasscodeUnlockInput] = useState('');
  const [passcodeUnlockError, setPasscodeUnlockError] = useState<string | null>(null);
  const [finderReplyInputs, setFinderReplyInputs] = useState<Record<string, string>>({});

  // トーストは必ず3秒で自動消去
  useEffect(() => {
    if (!toastText) return;
    const timer = window.setTimeout(() => {
      setToastText(null);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [toastText]);

  // 初期データ読み込み
  useEffect(() => {
    try {
      const savedPosts = localStorage.getItem(STORAGE_KEYS.posts);
      const savedPoints = localStorage.getItem(STORAGE_KEYS.points);
      const savedThanks = localStorage.getItem(STORAGE_KEYS.thanks);
      const savedVerified = localStorage.getItem(STORAGE_KEYS.verified);
      const savedSentThanks = localStorage.getItem(STORAGE_KEYS.sentThanks);

      setMyPostIds(readMyPostIds());
      if (savedPosts) setPosts(JSON.parse(savedPosts));

      fetchPostsFromSupabase().then((remotePosts) => {
        if (Array.isArray(remotePosts) && remotePosts.length > 0) {
          setPosts(remotePosts as SightingPost[]);
        }
      });

      if (savedPoints) setPoints(Number(savedPoints) || 0);
      if (savedThanks) setThankYouLogs(JSON.parse(savedThanks));
      if (savedVerified) setVerifiedPostIds(JSON.parse(savedVerified));
      if (savedSentThanks) setSentThanksPostIds(JSON.parse(savedSentThanks));
    } catch {
      // Ignore storage read error
    } finally {
      setHydrated(true);
    }

    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  // 状態保存
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEYS.posts, JSON.stringify(posts));
      localStorage.setItem(MY_POST_IDS_KEY, JSON.stringify(myPostIds));
      if (Array.isArray(posts)) {
        posts.forEach((p) => {
          if (p && typeof p.id === 'string') {
            upsertPostToSupabase(p);
          }
        });
      }
      localStorage.setItem(STORAGE_KEYS.points, String(points));
      localStorage.setItem(STORAGE_KEYS.thanks, JSON.stringify(thankYouLogs));
      localStorage.setItem(STORAGE_KEYS.verified, JSON.stringify(verifiedPostIds));
      localStorage.setItem(STORAGE_KEYS.sentThanks, JSON.stringify(sentThanksPostIds));
    } catch {
      // Ignore storage quota error
    }
  }, [hydrated, posts, myPostIds, points, thankYouLogs, verifiedPostIds, sentThanksPostIds]);

  const showToast = (msg: string) => {
    setToastText(msg);
  };

  const registerMyPostId = (postId: string) => {
    setMyPostIds((prev) => (prev.includes(postId) ? prev : [...prev, postId]));
  };

  const unregisterMyPostId = (postId: string) => {
    setMyPostIds((prev) => prev.filter((id) => id !== postId));
  };

  const rankInfo = useMemo(() => getRankInfo(points), [points]);

  const activePost = useMemo(
    () => posts.find((p) => p.id === activePostId) ?? null,
    [posts, activePostId]
  );

  // 投稿者本人のみ閲覧できる自分の投稿一覧（解決済みも含め履歴確認可・返信可）
  const myOwnedPosts = useMemo(() => {
    return posts.filter((p) => myPostIds.includes(p.id));
  }, [posts, myPostIds]);

  // 持ち主からのメッセージ件数合計（バッジ表示用）
  const incomingOwnerMessageCount = useMemo(() => {
    return myOwnedPosts.reduce((sum, p) => {
      if (p.status === 'つながった') return sum;
      const ownerMsgs = Array.isArray(p.messages)
        ? p.messages.filter((m) => m.sender === 'owner').length
        : 0;
      return sum + ownerMsgs;
    }, 0);
  }, [myOwnedPosts]);

  const cityWardChoices = useMemo(
    () => CITY_WARD_OPTIONS[prefecture] ?? ['手入力で指定'],
    [prefecture]
  );

  const townCountyChoices = useMemo(
    () => TOWN_COUNTY_OPTIONS[cityWard] ?? ['指定しない', '町・郡 手入力'],
    [cityWard]
  );

  const isCustomCitySelected =
    cityWard.includes('その他') || cityWard.includes('手入力');

  const combinedPublicArea = useMemo(() => {
    const parts: string[] = [];
    if (prefecture && !prefecture.includes('その他')) {
      parts.push(prefecture);
    }
    if (cityWard && !isCustomCitySelected) {
      parts.push(cityWard);
    }
    if (!isCustomCitySelected) {
      if (customTownCounty.trim()) {
        parts.push(customTownCounty.trim());
      } else if (
        townCounty &&
        townCounty !== '指定しない' &&
        !townCounty.includes('手入力')
      ) {
        parts.push(townCounty);
      }
    }
    if (chome && chome !== '指定しない') {
      parts.push(chome);
    }
    if (customAreaText.trim()) {
      parts.push(customAreaText.trim());
    }
    return parts.length > 0 ? parts.join(' ') : 'エリア未指定';
  }, [
    prefecture,
    cityWard,
    townCounty,
    customTownCounty,
    chome,
    customAreaText,
    isCustomCitySelected,
  ]);

  const combinedDetailSpot = useMemo(() => {
    const parts = [placeChoice, placeMemo.trim()].filter(Boolean);
    return parts.join('（') + (placeChoice && placeMemo.trim() ? '）' : '');
  }, [placeChoice, placeMemo]);

  const hasDetailMemo = combinedDetailSpot.length > 0;
  const earnedPreviewPoints = hasDetailMemo ? 8 : 5;

  // 「つながった」を除外した一覧対象
  const visiblePosts = useMemo(() => {
    return posts.filter((post) => {
      if (post.status === 'つながった') return false;
      const matchesCat =
        selectedCategory === 'すべて' || post.category === selectedCategory;
      const searchableBlob = `${post.area} ${post.title} ${post.category} ${post.detailSpot}`;
      const matchesQuery = matchesFlexibleSearch(searchQuery, searchableBlob);
      return matchesCat && matchesQuery;
    });
  }, [posts, selectedCategory, searchQuery]);

  const activePostsCount = useMemo(
    () => posts.filter((p) => p.status !== 'つながった').length,
    [posts]
  );

  const handleDeletePost = async (postId: string) => {
    if (!myPostIds.includes(postId)) {
      showToast('自分が投稿した内容のみ削除できます');
      return;
    }

    if (!window.confirm('この投稿を削除しますか？')) return;

    setPosts((prev) => {
      const next = prev.filter((item) => item.id !== postId);
      try {
        localStorage.setItem(STORAGE_KEYS.posts, JSON.stringify(next));
      } catch {}
      return next;
    });

    unregisterMyPostId(postId);

    if (activePostId === postId) {
      setActivePostId(null);
    }

    await deletePostFromSupabase(postId);
    showToast('投稿を削除しました');
  };

  const handlePrefectureChange = (nextPref: string) => {
    setPrefecture(nextPref);
    const nextCities = CITY_WARD_OPTIONS[nextPref] ?? ['手入力で指定'];
    const firstCity = nextCities[0] ?? '';
    setCityWard(firstCity);
    const nextTowns = TOWN_COUNTY_OPTIONS[firstCity] ?? ['指定しない', '町・郡 手入力'];
    setTownCounty(nextTowns[0] ?? '指定しない');
    setCustomTownCounty('');
    setChome('指定しない');
  };

  const handleCityWardChange = (nextCity: string) => {
    setCityWard(nextCity);
    const nextTowns = TOWN_COUNTY_OPTIONS[nextCity] ?? ['指定しない', '町・郡 手入力'];
    setTownCounty(nextTowns[0] ?? '指定しない');
    setCustomTownCounty('');
    setChome('指定しない');
  };

  const handlePhotoFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const remainingSlots = MAX_PHOTOS - newPhotoDataUrls.length;
    if (remainingSlots <= 0) {
      showToast(`写真は最大${MAX_PHOTOS}枚まで追加できます`);
      e.target.value = '';
      return;
    }

    const targets = files.slice(0, remainingSlots);
    try {
      const compressedList = await Promise.all(
        targets.map((file) => readImageAsCompressedDataUrl(file))
      );
      setNewPhotoDataUrls((prev) => [...prev, ...compressedList.filter(Boolean)]);
      if (files.length > remainingSlots) {
        showToast(`最大${MAX_PHOTOS}枚までのため、最初の${remainingSlots}枚を追加しました`);
      }
    } catch {
      showToast('写真の読み込みに失敗しました');
    } finally {
      e.target.value = '';
    }
  };

  const removePhotoAt = (index: number) => {
    setNewPhotoDataUrls((prev) => prev.filter((_, idx) => idx !== index));
  };

  const toggleNewFeatureTag = (tag: string) => {
    setNewFeatureTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const toggleVerifyTag = (tag: string) => {
    setSelectedVerifyTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    const titleText = newTitle.trim() || `${newCategory}の落とし物`;
    const bonus = hasDetailMemo;
    const gainedPt = bonus ? 8 : 5;
    const createdTimestamp = Date.now();

    const created: SightingPost = {
      id: `post-${createdTimestamp}`,
      category: newCategory,
      title: titleText,
      area: combinedPublicArea,
      detailSpot: combinedDetailSpot || '目撃エリアの周辺（写真とチャットで確認できます）',
      hasBonusMemo: bonus,
      createdAt: createdTimestamp,
      status: '目撃中',
      witnessCount: 1,
      photoUrls: newPhotoDataUrls,
      featureTags: newFeatureTags,
      featureHint: newFeatureHint.trim(),
      finderPasscode: newFinderPasscode.trim() || undefined,
      finderName: '目撃者',
      messages: [
        {
          id: `m-${createdTimestamp}`,
          sender: 'finder',
          text: bonus
            ? `拾わずそのまま撮影して投稿しました！場所メモ：「${combinedDetailSpot}」`
            : '拾わずそのまま撮影して共有しました。持ち主さんに届きますように！',
          time: 'たった今',
        },
      ],
    };

    setPosts((prev) => [created, ...prev]);
    registerMyPostId(created.id);
    setPoints((prev) => prev + gainedPt);
    setNewTitle('');
    setCustomTownCounty('');
    setCustomAreaText('');
    setPlaceChoice('');
    setPlaceMemo('');
    setNewFeatureTags([]);
    setNewFeatureHint('');
    setNewFinderPasscode('');
    setNewPhotoDataUrls([]);
    setActiveTab('search');
    showToast(
      bonus
        ? '目撃情報＋場所メモを投稿しました（+8 善意pt）'
        : '3秒目撃投稿が完了しました（+5 善意pt）'
    );
  };

  const handleWitnessAgain = (postId: string) => {
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, witnessCount: p.witnessCount + 1 } : p
      )
    );
    setPoints((prev) => prev + 2);
    showToast('「まだあったよ」を伝えました（+2 善意pt）');
  };

  const openPostModal = (postId: string) => {
    setActivePostId(postId);
    setAnswerInput('');
    setSelectedVerifyTags([]);
    setAnswerError(null);
    setChatInput('');
  };

  const handleVerifyAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePost) return;

    if (!answerInput.trim() && selectedVerifyTags.length === 0) {
      setAnswerError('特徴タグを選ぶか、見た目・キャラ名などを少し入力してください');
      return;
    }

    if (isFlexibleOwnerMatch(answerInput, selectedVerifyTags, activePost)) {
      const summaryParts = [
        ...selectedVerifyTags,
        answerInput.trim() ? `「${answerInput.trim()}」` : '',
      ].filter(Boolean);

      setVerifiedPostIds((prev) => ({ ...prev, [activePost.id]: true }));
      setAnswerError(null);
      setPosts((prev) =>
        prev.map((p) => {
          if (p.id !== activePost.id) return p;
          const autoLog: ChatMessage = {
            id: `msg-verify-${Date.now()}`,
            sender: 'owner',
            text: `【照合メモ】${summaryParts.join(' / ')} で照合しました！`,
            time: 'たった今',
          };
          return {
            ...p,
            status: p.status === '目撃中' ? '照合中' : p.status,
            messages: [...p.messages, autoLog],
          };
        })
      );
      showToast('照合クリア！詳しい場所メモと写真・チャットが開きました');
    } else {
      setAnswerError(
        '特徴がうまく一致しませんでした。別の特徴タグを選ぶか、色・形・キャラ名などを入れてみてください'
      );
    }
  };

  // 持ち主側チャット送信
  const handleSendOwnerChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePost || !chatInput.trim()) return;
    const msg: ChatMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender: 'owner',
      text: chatInput.trim(),
      time: 'たった今',
    };
    setPosts((prev) =>
      prev.map((p) =>
        p.id === activePost.id ? { ...p, messages: [...p.messages, msg] } : p
      )
    );
    setChatInput('');
    showToast('目撃者へメッセージを送信しました');
  };

  // 投稿者（発見者）側チャット返信
  const handleSendFinderReply = (postId: string) => {
    const draft = (finderReplyInputs[postId] ?? '').trim();
    if (!draft) return;

    const msg: ChatMessage = {
      id: `msg-finder-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender: 'finder',
      text: draft,
      time: 'たった今',
    };

    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, messages: [...p.messages, msg] } : p
      )
    );
    setFinderReplyInputs((prev) => ({ ...prev, [postId]: '' }));
    showToast('持ち主へ返信を送信しました');
  };

  // 合言葉または投稿IDでの投稿者照合（別端末から開く用）
  const handleUnlockFinderPosts = (e: React.FormEvent) => {
    e.preventDefault();
    const key = passcodeUnlockInput.trim();
    if (!key) {
      setPasscodeUnlockError('投稿時に設定した合言葉、または投稿IDを入力してください');
      return;
    }

    const matched = posts.filter(
      (p) =>
        (p.finderPasscode && p.finderPasscode === key) ||
        p.id === key
    );

    if (matched.length === 0) {
      setPasscodeUnlockError('一致する投稿が見つかりませんでした');
      return;
    }

    setMyPostIds((prev) => {
      const next = new Set(prev);
      matched.forEach((p) => next.add(p.id));
      return Array.from(next);
    });
    setPasscodeUnlockInput('');
    setPasscodeUnlockError(null);
    showToast(`${matched.length}件の投稿者メッセージを開放しました`);
  };

  const handleSendThanks = () => {
    if (!activePost || sentThanksPostIds[activePost.id]) return;

    const log: ThankYouLog = {
      id: `thx-${Date.now()}`,
      itemTitle: activePost.title,
      area: activePost.area,
      message: thanksMessageInput.trim() || 'ありがとうございました！',
      points: 10,
      time: 'たった今',
    };

    setThankYouLogs((prev) => [log, ...prev]);
    setSentThanksPostIds((prev) => ({ ...prev, [activePost.id]: true }));
    setPoints((prev) => prev + 10);
    setPosts((prev) =>
      prev.map((p) =>
        p.id === activePost.id ? { ...p, status: 'つながった' } : p
      )
    );
    setActivePostId(null);
    showToast('「ありがとう」を送りました（+10 善意pt）');
  };

  return (
    <div className="min-h-screen bg-[#FFFDF9] text-stone-800 pb-24 md:pb-10">
      {toastText && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md bg-stone-900/95 text-white text-xs sm:text-sm font-medium px-4 py-3 rounded-2xl shadow-lg flex items-start gap-2 border border-orange-300/30">
          <Sparkles className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <span className="leading-relaxed break-words">{toastText}</span>
        </div>
      )}

      <header className="sticky top-0 z-30 bg-[#FFFDF9]/90 backdrop-blur-md border-b border-orange-100">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-orange-400 to-rose-400 text-white flex items-center justify-center shadow-sm shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-stone-800 truncate">
                ミッケリレー
              </h1>
              <p className="text-xs text-stone-500 truncate">
                拾わず繋ぐ、やさしい落とし物目撃リレー
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('rank')}
            className="shrink-0 flex items-center gap-2 bg-gradient-to-r from-amber-100 to-orange-100 hover:from-amber-200 hover:to-orange-200 text-amber-900 border border-amber-200/80 px-3.5 py-2 rounded-full text-xs sm:text-sm font-bold transition shadow-2xs"
          >
            <Award className="w-4 h-4 text-orange-500" />
            <span>Rank {rankInfo.current.rank}</span>
            <span className="text-orange-600">{points}pt</span>
          </button>
        </div>

        <div className="hidden md:block max-w-5xl mx-auto px-4 pb-2.5">
          <div className="inline-flex bg-orange-50/90 p-1 rounded-2xl border border-orange-100 gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('search')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition ${
                activeTab === 'search'
                  ? 'bg-white text-orange-600 shadow-xs'
                  : 'text-stone-600 hover:text-stone-800'
              }`}
            >
              <Search className="w-4 h-4" />
              <span>さがす</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('post')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition ${
                activeTab === 'post'
                  ? 'bg-white text-orange-600 shadow-xs'
                  : 'text-stone-600 hover:text-stone-800'
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>3秒で目撃投稿</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rank')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition ${
                activeTab === 'rank'
                  ? 'bg-white text-orange-600 shadow-xs'
                  : 'text-stone-600 hover:text-stone-800'
              }`}
            >
              <Trophy className="w-4 h-4" />
              <span>ランク・ありがとう</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('inbox')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition ${
                activeTab === 'inbox'
                  ? 'bg-white text-orange-600 shadow-xs'
                  : 'text-stone-600 hover:text-stone-800'
              }`}
            >
              <Inbox className="w-4 h-4" />
              <span>投稿者メッセージ</span>
              {incomingOwnerMessageCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold leading-none">
                  {incomingOwnerMessageCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-5 space-y-6">
        {activeTab === 'search' && (
          <div className="space-y-5">
            <section className="bg-white rounded-3xl p-4 sm:p-5 border border-orange-100/90 shadow-xs space-y-4">
              <div className="relative">
                <Search className="w-4 h-4 text-orange-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="町・郡・市町村・駅・品名でさがす（例：七ヶ宿、長町、イヤホン）"
                  className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#FFFDF9] border border-orange-200/80 focus:outline-none focus:ring-2 focus:ring-orange-300 text-sm"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('すべて')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
                    selectedCategory === 'すべて'
                      ? 'bg-gradient-to-r from-orange-400 to-rose-400 text-white border-transparent shadow-xs'
                      : 'bg-orange-50/70 text-stone-600 border-orange-100 hover:bg-orange-100/70'
                  }`}
                >
                  すべて ({activePostsCount})
                </button>
                {CATEGORIES.map((cat) => {
                  const meta = CATEGORY_META[cat];
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
                        active
                          ? 'bg-gradient-to-r from-orange-400 to-rose-400 text-white border-transparent shadow-xs'
                          : `${meta.badgeClass} hover:opacity-90`
                      }`}
                    >
                      {meta.icon}
                      <span>{cat}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {activePostsCount === 0 ? (
              <div className="bg-white rounded-3xl p-10 text-center border border-orange-100 space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-orange-100 text-orange-500 flex items-center justify-center mx-auto">
                  <Camera className="w-7 h-7" />
                </div>
                <div className="space-y-1.5">
                  <p className="text-base font-extrabold text-stone-800">
                    表示中の目撃投稿がありません
                  </p>
                  <p className="text-xs text-stone-500 max-w-md mx-auto leading-relaxed">
                    街で見かけた落とし物を、拾わずその場で3秒記録して持ち主へつなぎましょう。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('post')}
                  className="inline-flex items-center gap-1.5 px-5 py-3 rounded-2xl bg-gradient-to-r from-orange-400 to-rose-400 hover:from-orange-500 hover:to-rose-500 text-white text-xs font-extrabold shadow-xs transition"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>最初の目撃情報を投稿する</span>
                </button>
              </div>
            ) : visiblePosts.length === 0 ? (
              <div className="bg-white rounded-3xl p-10 text-center border border-orange-100 space-y-2">
                <p className="text-base font-bold text-stone-700">
                  条件に合う目撃情報が見つかりませんでした
                </p>
                <p className="text-xs text-stone-500">
                  カテゴリを「すべて」に戻すか、別の町名・キーワードで探してみてください。
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {visiblePosts.map((post) => {
                  const meta = CATEGORY_META[post.category];
                  const coverPhoto = post.photoUrls[0];
                  const extraPhotoCount = Math.max(0, post.photoUrls.length - 1);
                  const isMine = myPostIds.includes(post.id);
                  return (
                    <article
                      key={post.id}
                      className="bg-white rounded-3xl overflow-hidden border border-orange-100/90 shadow-xs hover:shadow-md transition flex flex-col"
                    >
                      <div className="relative h-44 w-full overflow-hidden">
                        {coverPhoto ? (
                          <img
                            src={coverPhoto}
                            alt={post.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div
                            className={`w-full h-full bg-gradient-to-br ${meta.placeholderClass} flex flex-col items-center justify-center gap-2 p-4`}
                          >
                            <div className="w-14 h-14 rounded-2xl bg-white/80 backdrop-blur-xs flex items-center justify-center shadow-xs">
                              {React.cloneElement(
                                meta.icon as React.ReactElement<{ className?: string }>,
                                {
                                  className: 'w-7 h-7',
                                }
                              )}
                            </div>
                            <span className="text-xs font-bold bg-white/85 px-3 py-1 rounded-full text-stone-700">
                              拾わずその場で目撃記録
                            </span>
                          </div>
                        )}

                        <span
                          className={`absolute top-3 left-3 px-3 py-1 rounded-full text-xs font-extrabold shadow-xs ${
                            post.status === '目撃中'
                              ? 'bg-orange-500 text-white'
                              : post.status === '照合中'
                              ? 'bg-amber-400 text-stone-900'
                              : 'bg-emerald-500 text-white'
                          }`}
                        >
                          {post.status}
                        </span>

                        <span className="absolute top-3 right-3 bg-stone-900/75 text-white text-[11px] font-bold px-2.5 py-1 rounded-full inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatRelativeTime(post.createdAt, nowMs)}
                        </span>

                        {extraPhotoCount > 0 && (
                          <span className="absolute bottom-2.5 right-3 bg-stone-900/80 text-white text-[11px] font-extrabold px-2.5 py-1 rounded-full inline-flex items-center gap-1 shadow-xs">
                            <ImageIcon className="w-3 h-3 text-amber-300" />
                            <span>他{extraPhotoCount}枚（照合後に表示）</span>
                          </span>
                        )}
                      </div>

                      {isMine && (
                        <div className="px-4 pt-2.5 flex items-center justify-between">
                          <span className="text-[10px] font-bold text-orange-600 bg-orange-50 border border-orange-200/70 px-2 py-0.5 rounded-full">
                            あなたの投稿
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeletePost(post.id)}
                            className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-600 text-[10px] font-bold hover:bg-rose-100"
                          >
                            削除
                          </button>
                        </div>
                      )}

                      <div className="p-4 sm:p-5 pt-3 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${meta.badgeClass}`}
                            >
                              {meta.icon}
                              <span>{post.category}</span>
                            </span>
                            <div className="flex items-center gap-1.5">
                              {post.hasBonusMemo && (
                                <span className="text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                                  場所メモあり
                                </span>
                              )}
                              <span className="text-xs text-stone-400">
                                {post.finderName}
                              </span>
                            </div>
                          </div>

                          <h2 className="text-base font-extrabold text-stone-800 leading-snug">
                            {post.title}
                          </h2>

                          <p className="text-xs text-stone-600 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                            <span className="truncate">{post.area}</span>
                          </p>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleWitnessAgain(post.id)}
                            className="flex-1 py-2.5 px-3 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80 text-xs font-extrabold transition flex items-center justify-center gap-1.5"
                          >
                            <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400" />
                            <span>まだあったよ ({post.witnessCount})</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openPostModal(post.id)}
                            className="flex-1 py-2.5 px-3 rounded-2xl bg-gradient-to-r from-orange-400 to-rose-400 hover:from-orange-500 hover:to-rose-500 text-white text-xs font-extrabold transition shadow-xs flex items-center justify-center gap-1.5"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>持ち主照合・連絡</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'post' && (
          <section className="max-w-xl mx-auto bg-white rounded-3xl p-4 sm:p-6 border border-orange-100 shadow-xs">
            <div className="flex items-center justify-between gap-2.5 mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-stone-800">
                    3秒で目撃投稿
                  </h2>
                  <p className="text-xs text-stone-500">
                    寄り・引きの写真を最大{MAX_PHOTOS}枚まで登録できます
                  </p>
                </div>
              </div>
              <span className="text-xs font-extrabold bg-amber-100 text-amber-900 border border-amber-200 px-3 py-1 rounded-full shrink-0">
                獲得 +{earnedPreviewPoints} pt
              </span>
            </div>

            <form onSubmit={handleCreatePost} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-extrabold text-stone-700">
                    ① 写真を撮る / 選ぶ（最大{MAX_PHOTOS}枚・任意）
                  </label>
                  <span className="text-[11px] font-bold text-orange-600">
                    {newPhotoDataUrls.length} / {MAX_PHOTOS}枚
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 mb-2">
                  <label
                    className={`flex items-center justify-center gap-2 py-3 px-3 rounded-2xl text-xs font-extrabold shadow-2xs transition ${
                      newPhotoDataUrls.length >= MAX_PHOTOS
                        ? 'bg-stone-200 text-stone-400 cursor-not-allowed'
                        : 'bg-gradient-to-r from-orange-400 to-rose-400 hover:from-orange-500 hover:to-rose-500 text-white cursor-pointer'
                    }`}
                  >
                    <Camera className="w-4 h-4 shrink-0" />
                    <span>カメラで撮影する</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      disabled={newPhotoDataUrls.length >= MAX_PHOTOS}
                      onChange={handlePhotoFiles}
                      className="hidden"
                    />
                  </label>

                  <label
                    className={`flex items-center justify-center gap-2 py-3 px-3 rounded-2xl border text-xs font-extrabold transition ${
                      newPhotoDataUrls.length >= MAX_PHOTOS
                        ? 'bg-stone-100 text-stone-400 border-stone-200 cursor-not-allowed'
                        : 'bg-[#FFFDF9] hover:bg-orange-50 text-stone-700 border-orange-200 cursor-pointer'
                    }`}
                  >
                    <ImageIcon className="w-4 h-4 text-orange-500 shrink-0" />
                    <span>写真から選ぶ（複数OK）</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={newPhotoDataUrls.length >= MAX_PHOTOS}
                      onChange={handlePhotoFiles}
                      className="hidden"
                    />
                  </label>
                </div>

                {newPhotoDataUrls.length > 0 && (
                  <div className="rounded-2xl border border-orange-200 bg-[#FFFDF9] p-3 space-y-2">
                    <div className="grid grid-cols-3 gap-2">
                      {newPhotoDataUrls.map((url, idx) => (
                        <div
                          key={`${idx}-${url.slice(0, 24)}`}
                          className="relative aspect-square rounded-xl overflow-hidden border border-orange-200/80 bg-white"
                        >
                          <img
                            src={url}
                            alt={`選択写真 ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute bottom-1 left-1 bg-stone-900/75 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                            {idx === 0 ? '1枚目' : `${idx + 1}枚目`}
                          </span>
                          <button
                            type="button"
                            onClick={() => removePhotoAt(idx)}
                            aria-label={`${idx + 1}枚目を削除`}
                            className="absolute top-1 right-1 w-6 h-6 rounded-full bg-stone-900/75 hover:bg-rose-500 text-white flex items-center justify-center transition"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] text-stone-500">
                      ※ 1枚目は一覧表示、2〜3枚目（周辺の引き写真など）は照合クリア後に持ち主へ公開されます
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-extrabold text-stone-700 mb-1.5">
                  ② カテゴリをタップ
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setNewCategory(cat)}
                      className={`py-2.5 px-3 rounded-2xl text-xs font-bold border text-left flex items-center gap-2 transition leading-tight ${
                        newCategory === cat
                          ? 'bg-orange-500 text-white border-orange-500 shadow-2xs'
                          : 'bg-[#FFFDF9] text-stone-700 border-orange-100 hover:bg-orange-50'
                      }`}
                    >
                      <span className="shrink-0">{CATEGORY_META[cat].icon}</span>
                      <span className="break-words">{cat}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-orange-50/50 rounded-2xl p-3.5 border border-orange-100 space-y-2.5">
                <div>
                  <label className="block text-xs font-extrabold text-stone-700">
                    ③ エリアを選択・入力（町・郡の選択肢＆手入力対応）
                  </label>
                  <p className="text-[11px] text-stone-500 mt-0.5">
                    町・郡は選択肢から選ぶことも、右の手入力欄にそのまま書くこともできます
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="block text-[10px] font-bold text-stone-500 mb-1">県</span>
                    <select
                      value={prefecture}
                      onChange={(e) => handlePrefectureChange(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-orange-200 text-xs font-bold text-stone-800 focus:outline-none focus:ring-2 focus:ring-orange-300"
                    >
                      {PREFECTURES.map((pref) => (
                        <option key={pref} value={pref}>
                          {pref}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <span className="block text-[10px] font-bold text-stone-500 mb-1">市・区・郡</span>
                    <select
                      value={cityWard}
                      onChange={(e) => handleCityWardChange(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-orange-200 text-xs font-bold text-stone-800 focus:outline-none focus:ring-2 focus:ring-orange-300"
                    >
                      {cityWardChoices.map((cw) => (
                        <option key={cw} value={cw}>
                          {cw}
                        </option>
                      ))}
                    </select>
                  </div>

                  {!isCustomCitySelected && (
                    <>
                      <div>
                        <span className="block text-[10px] font-bold text-stone-500 mb-1">
                          町・郡（選択肢）
                        </span>
                        <select
                          value={townCounty}
                          onChange={(e) => {
                            const val = e.target.value;
                            setTownCounty(val);
                            if (!val.includes('手入力')) {
                              setCustomTownCounty('');
                            }
                          }}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-orange-200 text-xs font-bold text-stone-800 focus:outline-none focus:ring-2 focus:ring-orange-300"
                        >
                          {townCountyChoices.map((tw) => (
                            <option key={tw} value={tw}>
                              {tw}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <span className="block text-[10px] font-bold text-stone-500 mb-1">
                          町・郡（手入力OK）
                        </span>
                        <input
                          type="text"
                          value={customTownCounty}
                          onChange={(e) => setCustomTownCounty(e.target.value)}
                          placeholder="例：七ヶ宿町 / 刈田郡"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-orange-200 text-xs focus:outline-none focus:ring-2 focus:ring-orange-300"
                        />
                      </div>
                    </>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <span className="block text-[10px] font-bold text-stone-500 mb-1">丁目</span>
                    <select
                      value={chome}
                      onChange={(e) => setChome(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-orange-200 text-xs font-bold text-stone-800 focus:outline-none focus:ring-2 focus:ring-orange-300"
                    >
                      {CHOME_OPTIONS.map((ch) => (
                        <option key={ch} value={ch}>
                          {ch}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <span className="block text-[10px] font-bold text-stone-600 mb-1">
                      その他・細かい地名（手入力OK）
                    </span>
                    <input
                      type="text"
                      value={customAreaText}
                      onChange={(e) => setCustomAreaText(e.target.value)}
                      placeholder="例：滑津 / 駅東口 付近"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-orange-200 text-xs focus:outline-none focus:ring-2 focus:ring-orange-300"
                    />
                  </div>
                </div>

                <p className="text-[11px] font-bold text-orange-800 bg-white/90 border border-orange-200/70 rounded-xl px-3 py-2">
                  公開エリア：{combinedPublicArea}
                </p>
              </div>

              <div className="bg-emerald-50/75 rounded-2xl p-4 border border-emerald-200/80 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold text-emerald-900">
                      できればお願い！場所の選択肢＆一言メモ（任意）
                    </p>
                    <p className="text-[11px] text-emerald-800/85 mt-0.5 leading-relaxed">
                      「駅ロータリー・改札付近」「2階通路」「自販機の横」など選択肢から選ぶだけでもOK！補足があれば一言書いてくれるとすごく助かります。
                    </p>
                  </div>
                  <span className="shrink-0 bg-emerald-600 text-white text-[11px] font-extrabold px-2.5 py-1 rounded-full shadow-2xs">
                    入力で +3pt
                  </span>
                </div>

                <div>
                  <span className="block text-[10px] font-bold text-emerald-900 mb-1">
                    場所の種類（選択肢）
                  </span>
                  <select
                    value={placeChoice}
                    onChange={(e) => setPlaceChoice(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-emerald-200 text-xs font-bold text-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-300"
                  >
                    <option value="">選択しない（任意）</option>
                    {PLACE_OPTIONS.map((pl) => (
                      <option key={pl} value={pl}>
                        {pl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-[10px] font-bold text-emerald-900 mb-1">
                    細かい場所メモ（任意・例：自販機の横、ベンチの下）
                  </span>
                  <input
                    type="text"
                    value={placeMemo}
                    onChange={(e) => setPlaceMemo(e.target.value)}
                    placeholder="例：自販機の横、2階デッキの階段わき"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-emerald-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300"
                  />
                </div>
              </div>

              <details className="bg-amber-50/60 rounded-2xl p-3.5 border border-amber-200/70">
                <summary className="text-xs font-extrabold text-amber-900 cursor-pointer select-none">
                  品名・照合ヒント・別端末用の合言葉を設定する（任意・タップで開く）
                </summary>
                <div className="mt-3 space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-1">
                      品名・色（空欄なら「{newCategory}の落とし物」になります）
                    </label>
                    <input
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="例：黒のワイヤレスイヤホンケース"
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-amber-200 text-xs focus:outline-none focus:ring-2 focus:ring-amber-300"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-1">
                      見えている特徴タグ（照合に使えます）
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {FEATURE_TAGS.map((tag) => {
                        const active = newFeatureTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleNewFeatureTag(tag)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                              active
                                ? 'bg-amber-500 text-white border-amber-500'
                                : 'bg-white text-stone-600 border-amber-200'
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-1">
                      特徴キーワード（例：猫、水色、リボン — キャラ名や表記ゆれも自動対応）
                    </label>
                    <input
                      type="text"
                      value={newFeatureHint}
                      onChange={(e) => setNewFeatureHint(e.target.value)}
                      placeholder="例：猫のキーホルダー"
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-amber-200 text-xs focus:outline-none focus:ring-2 focus:ring-amber-300"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-1">
                      別端末でも投稿者メッセージを見る合言葉（任意・4桁数字や好きな言葉）
                    </label>
                    <input
                      type="text"
                      value={newFinderPasscode}
                      onChange={(e) => setNewFinderPasscode(e.target.value)}
                      placeholder="例：1234 や 仙台駅メモ（設定しなくてもこの端末では自動表示）"
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-amber-200 text-xs focus:outline-none focus:ring-2 focus:ring-amber-300"
                    />
                  </div>
                </div>
              </details>

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-orange-400 to-rose-400 hover:from-orange-500 hover:to-rose-500 text-white font-extrabold text-sm shadow-sm transition flex items-center justify-center gap-1.5"
              >
                <PlusCircle className="w-4 h-4" />
                <span>
                  {hasDetailMemo
                    ? '目撃情報＋場所メモを投稿する（+8 善意pt）'
                    : 'このまま目撃情報を投稿する（+5 善意pt）'}
                </span>
              </button>
            </form>
          </section>
        )}

        {activeTab === 'rank' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-7 bg-white rounded-3xl p-5 sm:p-6 border border-orange-100 shadow-xs space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 bg-orange-50 px-3 py-1 rounded-full border border-orange-200/70">
                    換金不可・善意ポイント
                  </span>
                  <h2 className="text-xl font-extrabold text-stone-800 mt-2">
                    Rank {rankInfo.current.rank}：{rankInfo.current.name}
                  </h2>
                  <p className="text-sm text-stone-600 mt-0.5">
                    現在の善意pt：<span className="font-extrabold text-orange-600">{points} pt</span>
                  </p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-300 to-orange-400 text-white flex items-center justify-center shadow-xs shrink-0">
                  <Trophy className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-[#FFFDF9] p-4 rounded-2xl border border-orange-100 space-y-2">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-stone-600">
                    {rankInfo.next
                      ? `次の「${rankInfo.next.name}」まで あと ${rankInfo.remaining} pt`
                      : '最高ランク達成！'}
                  </span>
                  <span className="text-orange-600">{rankInfo.progress}%</span>
                </div>
                <div className="w-full h-3 rounded-full bg-orange-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-orange-400 to-rose-400 transition-all duration-300"
                    style={{ width: `${rankInfo.progress}%` }}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-extrabold text-stone-500 uppercase tracking-wider">
                  全10段階ランク（場所選択肢・メモ記入で +3pt ボーナス）
                </h3>
                <div className="divide-y divide-orange-50 border border-orange-100 rounded-2xl overflow-hidden">
                  {RANKS.map((r) => {
                    const unlocked = points >= r.minPt;
                    const isCurrent = rankInfo.current.rank === r.rank;
                    return (
                      <div
                        key={r.rank}
                        className={`px-4 py-2.5 flex items-center justify-between text-xs sm:text-sm ${
                          isCurrent
                            ? 'bg-orange-50/90 font-extrabold text-orange-900'
                            : unlocked
                            ? 'bg-white text-stone-700'
                            : 'bg-stone-50/50 text-stone-400'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-14 shrink-0 font-bold">Rank {r.rank}</span>
                          <span className="truncate">{r.name}</span>
                        </div>
                        <span className="shrink-0 font-bold ml-2">{r.minPt} pt</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            <section className="lg:col-span-5 bg-white rounded-3xl p-5 sm:p-6 border border-orange-100 shadow-xs space-y-4">
              <div className="flex items-center gap-2">
                <Heart className="w-5 h-5 text-rose-400 fill-rose-400" />
                <h2 className="text-lg font-extrabold text-stone-800">
                  ありがとうログ
                </h2>
              </div>
              <p className="text-xs text-stone-500">
                落とし主さんから届いた温かい感謝のメッセージ履歴です。
              </p>

              {thankYouLogs.length === 0 ? (
                <div className="p-6 rounded-2xl bg-orange-50/50 border border-orange-100 text-center space-y-1">
                  <p className="text-xs font-bold text-stone-600">
                    まだありがとうメッセージはありません
                  </p>
                  <p className="text-[11px] text-stone-400">
                    目撃投稿が持ち主につながると、ここに感謝のログが届きます。
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {thankYouLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-4 rounded-2xl bg-gradient-to-br from-rose-50/70 via-orange-50/50 to-amber-50/60 border border-rose-100 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-[11px] text-stone-500">
                        <span className="font-bold text-rose-600">+{log.points} 善意pt</span>
                        <span>{log.time}</span>
                      </div>
                      <p className="text-xs font-extrabold text-stone-800">
                        {log.itemTitle}（{log.area}）
                      </p>
                      <p className="text-xs text-stone-700 leading-relaxed">
                        “{log.message}”
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'inbox' && (
          <div className="max-w-3xl mx-auto space-y-5">
            <section className="bg-white rounded-3xl p-5 sm:p-6 border border-orange-100 shadow-xs space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Inbox className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-stone-800">
                      投稿者メッセージ（発見者専用）
                    </h2>
                    <p className="text-xs text-stone-500">
                      自分が投稿した目撃情報に届いた持ち主からの連絡を確認・返信できます
                    </p>
                  </div>
                </div>
                <span className="text-xs font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-full shrink-0">
                  照合済み {myOwnedPosts.length}件
                </span>
              </div>

              {/* 別端末から開くための合言葉照合フォーム */}
              <form
                onSubmit={handleUnlockFinderPosts}
                className="bg-orange-50/60 rounded-2xl p-3.5 border border-orange-100 space-y-2"
              >
                <p className="text-xs font-bold text-stone-700 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-orange-500" />
                  <span>別スマホ・PCから開く場合（合言葉で投稿者照合）</span>
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={passcodeUnlockInput}
                    onChange={(e) => setPasscodeUnlockInput(e.target.value)}
                    placeholder="投稿時に設定した合言葉を入力..."
                    className="flex-1 px-3.5 py-2 rounded-xl bg-white border border-orange-200 text-xs focus:outline-none focus:ring-2 focus:ring-orange-300"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold shrink-0"
                  >
                    照合する
                  </button>
                </div>
                {passcodeUnlockError && (
                  <p className="text-xs font-bold text-rose-500">{passcodeUnlockError}</p>
                )}
              </form>
            </section>

            {myOwnedPosts.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 text-center border border-orange-100 space-y-3">
                <p className="text-sm font-extrabold text-stone-700">
                  まだ照合された自分の投稿がありません
                </p>
                <p className="text-xs text-stone-500 max-w-md mx-auto leading-relaxed">
                  この端末で「3秒で目撃投稿」を行うと自動的にここへ表示されます。別の端末で投稿した場合は上の欄に合言葉を入れて照合してください。
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {myOwnedPosts.map((post) => {
                  const isResolved = post.status === 'つながった';
                  return (
                    <section
                      key={post.id}
                      className="bg-white rounded-3xl p-5 border border-orange-100 shadow-xs space-y-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                                isResolved
                                  ? 'bg-emerald-500 text-white'
                                  : post.status === '照合中'
                                  ? 'bg-amber-400 text-stone-900'
                                  : 'bg-orange-500 text-white'
                              }`}
                            >
                              {post.status}
                            </span>
                            <span className="text-xs font-bold text-stone-500">
                              {post.category}
                            </span>
                            {post.finderPasscode && (
                              <span className="text-[10px] font-bold bg-stone-100 text-stone-600 px-2 py-0.5 rounded-full">
                                合言葉設定あり
                              </span>
                            )}
                          </div>
                          <h3 className="text-base font-extrabold text-stone-800">
                            {post.title}
                          </h3>
                          <p className="text-xs text-stone-500 flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                            <span>{post.area}</span>
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeletePost(post.id)}
                          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>削除</span>
                        </button>
                      </div>

                      <div className="bg-[#FFFDF9] rounded-2xl p-3.5 border border-orange-100 space-y-2.5 max-h-64 overflow-y-auto">
                        {post.messages.map((m) => (
                          <div
                            key={m.id}
                            className={`p-2.5 rounded-2xl text-xs max-w-[88%] ${
                              m.sender === 'finder'
                                ? 'ml-auto bg-emerald-600 text-white'
                                : 'bg-orange-50 text-stone-800 border border-orange-200/80'
                            }`}
                          >
                            <p className="text-[10px] font-bold opacity-85 mb-0.5">
                              {m.sender === 'finder' ? 'あなた（発見者）' : '持ち主からの連絡'}
                            </p>
                            <p className="leading-relaxed break-words">{m.text}</p>
                            <span
                              className={`block text-[10px] mt-1 ${
                                m.sender === 'finder' ? 'text-emerald-100' : 'text-stone-400'
                              }`}
                            >
                              {m.time}
                            </span>
                          </div>
                        ))}
                      </div>

                      {isResolved ? (
                        <p className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                          ✓ 持ち主とつながりました（解決済み・一覧からは非表示中）
                        </p>
                      ) : (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleSendFinderReply(post.id);
                          }}
                          className="flex gap-2"
                        >
                          <input
                            type="text"
                            value={finderReplyInputs[post.id] ?? ''}
                            onChange={(e) =>
                              setFinderReplyInputs((prev) => ({
                                ...prev,
                                [post.id]: e.target.value,
                              }))
                            }
                            placeholder="持ち主へ返信する（例：自販機の右横のベンチ下にあります）..."
                            className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FFFDF9] border border-emerald-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-300"
                          />
                          <button
                            type="submit"
                            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1 shrink-0"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>返信</span>
                          </button>
                        </form>
                      )}
                    </section>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-orange-100 px-2 py-2">
        <div className="max-w-md mx-auto grid grid-cols-4 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('search')}
            className={`py-2 rounded-2xl flex flex-col items-center gap-0.5 text-[11px] font-extrabold transition ${
              activeTab === 'search'
                ? 'bg-orange-50 text-orange-600'
                : 'text-stone-500'
            }`}
          >
            <Search className="w-4 h-4" />
            <span>さがす</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('post')}
            className={`py-2 rounded-2xl flex flex-col items-center gap-0.5 text-[11px] font-extrabold transition ${
              activeTab === 'post'
                ? 'bg-orange-50 text-orange-600'
                : 'text-stone-500'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>3秒投稿</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rank')}
            className={`py-2 rounded-2xl flex flex-col items-center gap-0.5 text-[11px] font-extrabold transition ${
              activeTab === 'rank'
                ? 'bg-orange-50 text-orange-600'
                : 'text-stone-500'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>ランク</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('inbox')}
            className={`relative py-2 rounded-2xl flex flex-col items-center gap-0.5 text-[11px] font-extrabold transition ${
              activeTab === 'inbox'
                ? 'bg-orange-50 text-orange-600'
                : 'text-stone-500'
            }`}
          >
            <Inbox className="w-4 h-4" />
            <span>メッセージ</span>
            {incomingOwnerMessageCount > 0 && (
              <span className="absolute top-1 right-3 px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-extrabold">
                {incomingOwnerMessageCount}
              </span>
            )}
          </button>
        </div>
      </nav>

      {activePost && (
        <div className="fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-[#FFFDF9] w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-orange-100 shadow-xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-orange-600">
                  {activePost.category}・{activePost.status}
                </span>
                <h3 className="text-lg font-extrabold text-stone-800">
                  {activePost.title}
                </h3>
                <p className="text-xs text-stone-500 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-rose-400" />
                  {activePost.area}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePostId(null)}
                className="p-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 transition"
                aria-label="閉じる"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!verifiedPostIds[activePost.id] ? (
              <form
                onSubmit={handleVerifyAnswer}
                className="bg-white rounded-2xl p-4 border border-orange-100 space-y-3"
              >
                <div className="text-xs font-bold text-amber-900 bg-amber-50 px-3 py-2.5 rounded-xl border border-amber-200/70 space-y-1">
                  <p>持ち去り防止のため、持ち主さんの特徴を教えてください</p>
                  <p className="text-[11px] font-normal text-amber-800/85">
                    ※ 一致するとすぐ詳しい場所メモと全写真が開きます（キャラ名やひらがな・漢字の違いも対応）
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-bold text-stone-600 mb-1.5 flex items-center gap-1">
                    <Tag className="w-3.5 h-3.5 text-orange-500" />
                    <span>あてはまる特徴をタップ（複数OK）</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {FEATURE_TAGS.map((tag) => {
                      const active = selectedVerifyTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleVerifyTag(tag)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                            active
                              ? 'bg-orange-500 text-white border-orange-500'
                              : 'bg-[#FFFDF9] text-stone-600 border-orange-200 hover:bg-orange-50'
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-stone-600 mb-1">
                    色・キャラ名・シールなどの特徴（自由記述）
                  </label>
                  <input
                    type="text"
                    value={answerInput}
                    onChange={(e) => setAnswerInput(e.target.value)}
                    placeholder="例：黒猫のキーホルダー、水色の紐 など"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFDF9] border border-orange-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300"
                  />
                </div>

                {answerError && (
                  <p className="text-xs font-bold text-rose-500">{answerError}</p>
                )}
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-orange-400 to-rose-400 text-white text-xs font-extrabold shadow-xs"
                >
                  特徴を照合して詳しい場所メモを見る
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                {activePost.photoUrls.length > 0 && (
                  <div className="bg-white rounded-2xl p-3 border border-orange-100 space-y-2">
                    <p className="text-xs font-extrabold text-stone-700">
                      登録された目撃写真（{activePost.photoUrls.length}枚）
                    </p>
                    <div
                      className={`grid gap-2 ${
                        activePost.photoUrls.length === 1
                          ? 'grid-cols-1'
                          : activePost.photoUrls.length === 2
                          ? 'grid-cols-2'
                          : 'grid-cols-3'
                      }`}
                    >
                      {activePost.photoUrls.map((url, idx) => (
                        <div
                          key={`modal-photo-${idx}`}
                          className="relative rounded-xl overflow-hidden border border-orange-100 bg-stone-50"
                        >
                          <img
                            src={url}
                            alt={`目撃写真 ${idx + 1}`}
                            className="w-full h-32 object-cover"
                          />
                          <span className="absolute bottom-1 left-1 bg-stone-900/75 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                            {idx + 1}枚目
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="bg-emerald-50/85 border border-emerald-200/80 rounded-2xl p-3.5 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>照合完了：詳しい場所メモ</span>
                  </div>
                  <p className="text-xs text-stone-800 font-medium leading-relaxed">
                    {activePost.detailSpot}
                  </p>
                </div>

                {myPostIds.includes(activePost.id) && (
                  <button
                    type="button"
                    onClick={() => handleDeletePost(activePost.id)}
                    className="w-full py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-600 text-xs font-bold hover:bg-rose-100"
                  >
                    この投稿を削除する
                  </button>
                )}

                <div className="bg-white rounded-2xl p-3.5 border border-orange-100 space-y-3">
                  <p className="text-xs font-extrabold text-stone-700">
                    1対1チャット（目撃者：{activePost.finderName}）
                  </p>

                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {activePost.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`p-2.5 rounded-2xl text-xs max-w-[88%] ${
                          m.sender === 'owner'
                            ? 'ml-auto bg-orange-500 text-white'
                            : 'bg-emerald-50 text-stone-800 border border-emerald-200/80'
                        }`}
                      >
                        <p className="text-[10px] font-bold opacity-80 mb-0.5">
                          {m.sender === 'owner' ? 'あなた（持ち主）' : `目撃者（${activePost.finderName}）`}
                        </p>
                        <p className="leading-relaxed break-words">{m.text}</p>
                        <span
                          className={`block text-[10px] mt-1 ${
                            m.sender === 'owner' ? 'text-orange-100' : 'text-stone-400'
                          }`}
                        >
                          {m.time}
                        </span>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleSendOwnerChat} className="flex gap-2">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="目撃者にメッセージを送る..."
                      className="flex-1 px-3.5 py-2 rounded-xl bg-[#FFFDF9] border border-orange-200 text-xs focus:outline-none focus:ring-2 focus:ring-orange-300"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold flex items-center gap-1"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>送信</span>
                    </button>
                  </form>
                </div>

                <div className="bg-rose-50/70 rounded-2xl p-3.5 border border-rose-100 space-y-2.5">
                  <p className="text-xs font-extrabold text-rose-800">
                    見つかったら「ありがとう」を送る（+10 善意pt）
                  </p>
                  {sentThanksPostIds[activePost.id] ? (
                    <p className="text-xs font-bold text-emerald-700">
                      ✓ ありがとうメッセージを送信済みです！
                    </p>
                  ) : (
                    <>
                      <input
                        type="text"
                        value={thanksMessageInput}
                        onChange={(e) => setThanksMessageInput(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-rose-200 text-xs focus:outline-none focus:ring-2 focus:ring-rose-300"
                      />
                      <button
                        type="button"
                        onClick={handleSendThanks}
                        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-rose-400 to-orange-400 text-white text-xs font-extrabold shadow-2xs"
                      >
                        ありがとうを送る
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

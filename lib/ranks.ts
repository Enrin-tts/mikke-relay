export const POINTS = {
  post: 30,
  witness: 10,
  thanks: 50,
} as const;

export const WITNESS_LABEL = "私もこれを見ました！（+10pt）";

export const RANKS = [
  { level: 1, name: "通りすがり", min: 0 },
  { level: 2, name: "気づき屋", min: 30 },
  { level: 3, name: "リレー見習い", min: 70 },
  { level: 4, name: "街角の目", min: 130 },
  { level: 5, name: "ミッケ隊員", min: 220 },
  { level: 6, name: "頼れる目撃者", min: 360 },
  { level: 7, name: "エリアの守り手", min: 560 },
  { level: 8, name: "伝説のリレー", min: 900 },
  { level: 9, name: "街の守護神", min: 1400 },
  { level: 10, name: "ミッケの極み", min: 2100 },
] as const;

export function rankFor(points: number) {
  let current: (typeof RANKS)[number] = RANKS[0];
  for (const rank of RANKS) {
    if (points >= rank.min) current = rank;
  }
  const next = RANKS.find((rank) => rank.level === current.level + 1) ?? null;
  const ratio = next ? Math.min(1, (points - current.min) / (next.min - current.min)) : 1;
  return {
    current,
    next,
    ratio,
    remaining: next ? next.min - points : 0,
  };
}

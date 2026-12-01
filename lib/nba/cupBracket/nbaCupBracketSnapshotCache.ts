/**
 * `/api/nba/cup-bracket` のクライアント共有キャッシュ。
 */
import type { NbaCupBracketApiPayload } from "./nbaCupBracketTypes";
import {
  createSnapshotFetchCache,
  NBA_SNAPSHOT_CACHE_TTL_MS,
} from "@/lib/nba/snapshotFetchCache";

export const nbaCupBracketSnapshotCache =
  createSnapshotFetchCache<NbaCupBracketApiPayload>(NBA_SNAPSHOT_CACHE_TTL_MS);

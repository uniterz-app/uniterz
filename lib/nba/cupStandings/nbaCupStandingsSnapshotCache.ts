/**
 * `/api/nba/cup-standings` のクライアント共有キャッシュ。
 * CUP ↔ STANDINGS 往復で空シェルを出さない。
 */
import type { NbaCupStandingsApiPayload } from "./nbaCupStandingsTypes";
import {
  createSnapshotFetchCache,
  NBA_SNAPSHOT_CACHE_TTL_MS,
} from "@/lib/nba/snapshotFetchCache";

export const nbaCupStandingsSnapshotCache =
  createSnapshotFetchCache<NbaCupStandingsApiPayload>(NBA_SNAPSHOT_CACHE_TTL_MS);

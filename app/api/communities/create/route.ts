import { NextResponse } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { requireUidFromRequest } from "@/lib/communities/serverAuth";
import {
  generateInviteCode,
  hashInviteCode,
} from "@/lib/communities/inviteCode";
import {
  countActiveOwnedGroups,
  getEffectivePlan,
  maxOwnedGroupsForPlan,
  pruneStaleGroupMirrors,
} from "@/lib/communities/limits";
import {
  parseCommunityPeriod,
  type CommunityPeriodType,
} from "@/lib/communities/types";
import { parseCommunityGamesScope } from "@/lib/communities/communityGamesScope";
import {
  parseRankingTeamIds,
  validateRankingTeamIds,
} from "@/lib/communities/rankingTeams";
import {
  parseRankingEndDateKey,
  parseRankingPeriodMonthKey,
  parseRankingSeasonKey,
} from "@/lib/communities/resolveCommunityDateKeys";
import {
  sanitizeGroupDescription,
  sanitizeHeaderImageUrl,
} from "@/lib/communities/validate";
import { DEFAULT_HEADER_IMAGE_POSITION_Y } from "@/lib/communities/headerImagePosition";
import { TIMEZONE_JST, toDateKeyInTimeZone, getZonedYMD } from "@/lib/time/zonedTime";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function currentMonthKeyJst(now = new Date()): string {
  const { year, month } = getZonedYMD(now, TIMEZONE_JST);
  return `${year}-${pad2(month)}`;
}

export async function POST(req: Request) {
  try {
    const uid = await requireUidFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const name = String(body?.name ?? "").trim();
    if (name.length < 1 || name.length > 60) {
      return NextResponse.json(
        { ok: false, error: "invalid_name" },
        { status: 400 }
      );
    }

    const description = sanitizeGroupDescription(body?.description);
    const headerImageUrl = sanitizeHeaderImageUrl(body?.headerImageUrl);
    const rankingMetric = "totalPoints" as const;
    const rankingLeague = "nba" as const;
    const periodType: CommunityPeriodType = parseCommunityPeriod(
      body?.periodType
    );
    const rankingGamesScope = parseCommunityGamesScope(body?.rankingGamesScope);
    const teamParsed = parseRankingTeamIds(body?.rankingTeamIds);
    const teamOk = validateRankingTeamIds(teamParsed, rankingLeague);
    if (!teamOk.ok) {
      return NextResponse.json(
        { ok: false, error: teamOk.error },
        { status: 400 }
      );
    }
    const rankingTeamIds = teamOk.ids;

    const rankingStartInstant = new Date();
    const rankingStartAt = Timestamp.fromDate(rankingStartInstant);
    const rankingStartDateKey = toDateKeyInTimeZone(
      rankingStartInstant,
      TIMEZONE_JST
    );

    const rankingSeasonKey = parseRankingSeasonKey(
      body?.rankingSeasonKey ?? CURRENT_NBA_SEASON_KEY
    );
    const rankingPeriodMonthKey =
      periodType === "calendar_month"
        ? parseRankingPeriodMonthKey(body?.rankingPeriodMonthKey) ??
          currentMonthKeyJst(rankingStartInstant)
        : null;
    const rankingEndDateKey =
      periodType === "from_now"
        ? parseRankingEndDateKey(body?.rankingEndDateKey)
        : null;

    if (periodType === "calendar_month" && !rankingPeriodMonthKey) {
      return NextResponse.json(
        { ok: false, error: "invalid_period_month" },
        { status: 400 }
      );
    }

    const plan = await getEffectivePlan(adminDb, uid);
    const maxOwned = maxOwnedGroupsForPlan(plan);
    await pruneStaleGroupMirrors(adminDb, uid);
    const owned = await countActiveOwnedGroups(adminDb, uid);
    if (owned >= maxOwned) {
      return NextResponse.json(
        {
          ok: false,
          error: "owned_group_limit",
          maxOwned,
          owned,
          plan,
        },
        { status: 403 }
      );
    }

    // 作成直後のメンバーは本人だけ。作成バッチに顔写真も含め、再集計を省く。
    const ownerPhoto = await adminDb
      .getAll(adminDb.doc(`cumulative_stats/${uid}`), { fieldMask: ["photoURL"] })
      .then(([snap]) => snap.data()?.photoURL)
      .catch(() => null);

    for (let attempt = 0; attempt < 8; attempt++) {
      const invitePlain = generateInviteCode();
      const hash = hashInviteCode(invitePlain);
      const clash = await adminDb
        .collection("groups")
        .where("inviteCodeHash", "==", hash)
        .limit(1)
        .get();
      if (!clash.empty) continue;

      const groupRef = adminDb.collection("groups").doc();
      const rankingFields = {
        rankingMetric,
        periodType,
        rankingLeague,
        rankingTeamIds,
        rankingGamesScope,
        rankingStartDateKey,
        rankingStartAt,
        rankingSeasonKey,
        rankingPeriodMonthKey,
        rankingEndDateKey,
      };
      const batch = adminDb.batch();
      batch.set(groupRef, {
        name,
        description: description ?? null,
        ownerUid: uid,
        inviteCodeHash: hash,
        /** オーナー向け表示用（summary API で owner のみ返却） */
        inviteCode: invitePlain,
        memberCount: 1,
        memberPreviewsUpdatedAt: FieldValue.serverTimestamp(),
        memberPreviews: [
          {
            uid,
            photoURL: typeof ownerPhoto === "string" && ownerPhoto ? ownerPhoto : null,
            role: "owner" as const,
          },
        ],
        headerImageUrl: headerImageUrl ?? null,
        headerImagePositionY: DEFAULT_HEADER_IMAGE_POSITION_Y,
        ...rankingFields,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      batch.set(groupRef.collection("members").doc(uid), {
        role: "owner",
        joinedAt: FieldValue.serverTimestamp(),
      });
      batch.set(adminDb.doc(`users/${uid}/groups/${groupRef.id}`), {
        groupId: groupRef.id,
        groupName: name,
        description: description ?? null,
        role: "owner",
        memberCount: 1,
        headerImageUrl: headerImageUrl ?? null,
        headerImagePositionY: DEFAULT_HEADER_IMAGE_POSITION_Y,
        rankingMetric,
        periodType,
        rankingLeague,
        rankingTeamIds,
        rankingGamesScope,
        joinedAt: FieldValue.serverTimestamp(),
      });
      await batch.commit();

      return NextResponse.json({
        ok: true,
        groupId: groupRef.id,
        inviteCode: invitePlain,
        ...rankingFields,
        group: {
          id: groupRef.id,
          name,
          description: description ?? null,
          memberCount: 1,
          headerImageUrl: headerImageUrl ?? null,
          rankingMetric,
          periodType,
          rankingLeague,
          rankingTeamIds,
          rankingGamesScope,
          rankingPeriodMonthKey,
          rankingEndDateKey,
          rankingSeasonKey,
          rankingStartDateKey,
          role: "owner",
        },
      });
    }

    return NextResponse.json(
      { ok: false, error: "invite_collision" },
      { status: 500 }
    );
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "error";
    if (msg === "unauthorized") {
      return NextResponse.json(
        { ok: false, error: "unauthorized" },
        { status: 401 }
      );
    }
    console.error("[communities/create]", e);
    return NextResponse.json({ ok: false, error: "internal" }, { status: 500 });
  }
}

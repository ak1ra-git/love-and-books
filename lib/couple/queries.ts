import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import {
  duoComments,
  duoReadings,
  profiles,
  recommendations,
  shelfItems,
  works,
} from "@/lib/db/schema";
import type {
  PublicationStatus,
  ShelfStatus,
  WorkType,
  WorkUnit,
} from "@/lib/shelf/constants";

export interface CoupleProfileShelfItem {
  shelfItemId: string;
  profileId: string;
  status: ShelfStatus;
  currentProgress: number;
  rating: number | null;
  isFavorite: boolean;
  work: {
    id: string;
    type: WorkType;
    title: string;
    author: string | null;
    coverUrl: string | null;
    total: number | null;
    unit: WorkUnit;
    publicationStatus: PublicationStatus | null;
  };
}

export interface CoupleOverviewData {
  currentProfileId: string;
  profiles: {
    id: string;
    name: string;
    color: "purple" | "yellow";
    items: CoupleProfileShelfItem[];
  }[];
  myWorkIds: string[];
  stats: {
    totalWorks: number;
    pendingRecommendations: number;
    activeDuos: number;
    totalDone: number;
  };
}

export interface RecommendationEntry {
  id: string;
  status: "new" | "accepted" | "dismissed";
  message: string | null;
  createdAt: string;
  fromProfile: { id: string; name: string; color: "purple" | "yellow" };
  toProfile: { id: string; name: string; color: "purple" | "yellow" };
  work: {
    id: string;
    type: WorkType;
    title: string;
    author: string | null;
    coverUrl: string | null;
  };
}

export interface RecommendableWorkOption {
  workId: string;
  title: string;
  author: string | null;
}

export interface DuoReadingEntry {
  id: string;
  isActive: boolean;
  createdAt: string;
  work: {
    id: string;
    type: WorkType;
    title: string;
    author: string | null;
    coverUrl: string | null;
    total: number | null;
    unit: WorkUnit;
  };
  participants: {
    profileId: string;
    name: string;
    color: "purple" | "yellow";
    shelfItemId: string | null;
    currentProgress: number | null;
  }[];
  comments: {
    id: string;
    profileId: string;
    profileName: string;
    profileColor: "purple" | "yellow";
    text: string;
    createdAt: string;
  }[];
}

export async function getCoupleOverview(
  currentProfileId: string
): Promise<CoupleOverviewData> {
  const db = getDb();

  const [allProfiles, allShelfRows, newRecRows, activeDuoRows] =
    await Promise.all([
      db
        .select({
          id: profiles.id,
          name: profiles.name,
          color: profiles.color,
        })
        .from(profiles)
        .orderBy(asc(profiles.createdAt)),
      db
        .select({
          shelfItemId: shelfItems.id,
          profileId: shelfItems.profileId,
          status: shelfItems.status,
          currentProgress: shelfItems.currentProgress,
          rating: shelfItems.rating,
          isFavorite: shelfItems.isFavorite,
          work: {
            id: works.id,
            type: works.type,
            title: works.title,
            author: works.author,
            coverUrl: works.coverUrl,
            total: works.total,
            unit: works.unit,
            publicationStatus: works.publicationStatus,
          },
        })
        .from(shelfItems)
        .innerJoin(works, eq(shelfItems.workId, works.id))
        .orderBy(desc(shelfItems.updatedAt)),
      db
        .select({ id: recommendations.id })
        .from(recommendations)
        .where(eq(recommendations.status, "new")),
      db
        .select({ id: duoReadings.id })
        .from(duoReadings)
        .where(eq(duoReadings.isActive, true)),
    ]);

  const myWorkIds = allShelfRows
    .filter((row) => row.profileId === currentProfileId)
    .map((row) => row.work.id);

  const uniqueWorkIds = new Set(allShelfRows.map((r) => r.work.id));
  const totalDone = allShelfRows.filter((r) => r.status === "done").length;

  return {
    currentProfileId,
    profiles: allProfiles.map((p) => ({
      ...p,
      items: allShelfRows.filter((r) => r.profileId === p.id),
    })),
    myWorkIds,
    stats: {
      totalWorks: uniqueWorkIds.size,
      pendingRecommendations: newRecRows.length,
      activeDuos: activeDuoRows.length,
      totalDone,
    },
  };
}

export async function getRecommendationsData(currentProfileId: string): Promise<{
  partnerName: string | null;
  received: RecommendationEntry[];
  sent: RecommendationEntry[];
  myWorks: RecommendableWorkOption[];
}> {
  const db = getDb();

  const [allProfiles, allRecs, myShelfWorks] = await Promise.all([
    db
      .select({ id: profiles.id, name: profiles.name, color: profiles.color })
      .from(profiles)
      .orderBy(asc(profiles.createdAt)),
    db
      .select({
        id: recommendations.id,
        status: recommendations.status,
        message: recommendations.message,
        createdAt: recommendations.createdAt,
        fromProfileId: recommendations.fromProfileId,
        toProfileId: recommendations.toProfileId,
        work: {
          id: works.id,
          type: works.type,
          title: works.title,
          author: works.author,
          coverUrl: works.coverUrl,
        },
      })
      .from(recommendations)
      .innerJoin(works, eq(recommendations.workId, works.id))
      .orderBy(desc(recommendations.createdAt)),
    db
      .select({
        workId: works.id,
        title: works.title,
        author: works.author,
      })
      .from(shelfItems)
      .innerJoin(works, eq(shelfItems.workId, works.id))
      .where(eq(shelfItems.profileId, currentProfileId))
      .orderBy(desc(shelfItems.updatedAt)),
  ]);

  const profileMap = new Map(allProfiles.map((p) => [p.id, p]));
  const partner = allProfiles.find((p) => p.id !== currentProfileId) ?? null;

  const mapped: RecommendationEntry[] = allRecs
    .map((rec) => {
      const fromProfile = profileMap.get(rec.fromProfileId);
      const toProfile = profileMap.get(rec.toProfileId);
      if (!fromProfile || !toProfile) return null;

      return {
        id: rec.id,
        status: rec.status,
        message: rec.message,
        createdAt: rec.createdAt.toISOString(),
        fromProfile,
        toProfile,
        work: rec.work,
      };
    })
    .filter((item): item is RecommendationEntry => item !== null);

  return {
    partnerName: partner?.name ?? null,
    received: mapped.filter((r) => r.toProfile.id === currentProfileId),
    sent: mapped.filter((r) => r.fromProfile.id === currentProfileId),
    myWorks: myShelfWorks,
  };
}

export async function getDuoReadingsData(): Promise<{
  readings: DuoReadingEntry[];
  availableWorks: RecommendableWorkOption[];
}> {
  const db = getDb();

  const [allProfiles, duoRows, allShelf, allComments, allWorks] =
    await Promise.all([
      db
        .select({ id: profiles.id, name: profiles.name, color: profiles.color })
        .from(profiles)
        .orderBy(asc(profiles.createdAt)),
      db
        .select({
          id: duoReadings.id,
          isActive: duoReadings.isActive,
          createdAt: duoReadings.createdAt,
          work: {
            id: works.id,
            type: works.type,
            title: works.title,
            author: works.author,
            coverUrl: works.coverUrl,
            total: works.total,
            unit: works.unit,
          },
        })
        .from(duoReadings)
        .innerJoin(works, eq(duoReadings.workId, works.id))
        .orderBy(desc(duoReadings.isActive), desc(duoReadings.createdAt)),
      db
        .select({
          id: shelfItems.id,
          profileId: shelfItems.profileId,
          workId: shelfItems.workId,
          currentProgress: shelfItems.currentProgress,
        })
        .from(shelfItems),
      db
        .select({
          id: duoComments.id,
          duoReadingId: duoComments.duoReadingId,
          profileId: duoComments.profileId,
          text: duoComments.text,
          createdAt: duoComments.createdAt,
        })
        .from(duoComments)
        .orderBy(asc(duoComments.createdAt)),
      db
        .select({
          workId: works.id,
          title: works.title,
          author: works.author,
        })
        .from(works)
        .orderBy(desc(works.createdAt)),
    ]);

  const profileMap = new Map(allProfiles.map((p) => [p.id, p]));

  const readings: DuoReadingEntry[] = duoRows.map((duo) => ({
    id: duo.id,
    isActive: duo.isActive,
    createdAt: duo.createdAt.toISOString(),
    work: duo.work,
    participants: allProfiles.map((p) => {
      const shelf = allShelf.find(
        (s) => s.profileId === p.id && s.workId === duo.work.id
      );
      return {
        profileId: p.id,
        name: p.name,
        color: p.color,
        shelfItemId: shelf?.id ?? null,
        currentProgress: shelf?.currentProgress ?? null,
      };
    }),
    comments: allComments
      .filter((c) => c.duoReadingId === duo.id)
      .map((c) => {
        const author = profileMap.get(c.profileId);
        return {
          id: c.id,
          profileId: c.profileId,
          profileName: author?.name ?? "Leitor",
          profileColor: author?.color ?? "purple",
          text: c.text,
          createdAt: c.createdAt.toISOString(),
        };
      }),
  }));

  return {
    readings,
    availableWorks: allWorks,
  };
}

import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

// Enums nativos do PostgreSQL garantem integridade no banco desde a Fase 0.
export const profileColorEnum = pgEnum("profile_color", ["purple", "yellow"]);

export const workTypeEnum = pgEnum("work_type", [
  "book",
  "ebook",
  "manga",
  "manhwa",
]);

export const workSourceEnum = pgEnum("work_source", [
  "google_books",
  "anilist",
  "manual",
]);

export const workUnitEnum = pgEnum("work_unit", [
  "page",
  "chapter",
  "volume",
]);

export const publicationStatusEnum = pgEnum("publication_status", [
  "releasing",
  "finished",
  "hiatus",
]);

export const shelfStatusEnum = pgEnum("shelf_status", [
  "want",
  "reading",
  "done",
  "paused",
]);

export const recommendationStatusEnum = pgEnum("recommendation_status", [
  "new",
  "accepted",
  "dismissed",
]);

// Perfis do casal: no máximo um perfil roxo e um amarelo.
// A restrição única em `color` torna o seed idempotente e evita duplicidade.
export const profiles = pgTable("profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  color: profileColorEnum("color").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// Catálogo compartilhado de obras (livros, e-books, mangás e manhwas).
export const works = pgTable(
  "works",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    type: workTypeEnum("type").notNull(),
    title: text("title").notNull(),
    author: text("author"),
    coverUrl: text("cover_url"),
    source: workSourceEnum("source").notNull(),
    // Fica nulo quando `source` é "manual"; no Postgres NULLs são distintos no UNIQUE.
    externalId: text("external_id"),
    isbn: text("isbn"),
    // Opcional porque obras em andamento (ex.: mangá/manhwa) muitas vezes não têm total fechado.
    total: integer("total"),
    unit: workUnitEnum("unit").notNull(),
    publicationStatus: publicationStatusEnum("publication_status"),
    synopsis: text("synopsis"),
    publisher: text("publisher"),
    publishedYear: text("published_year"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    unique("works_source_external_id_unique").on(
      table.source,
      table.externalId
    ),
    index("works_isbn_idx").on(table.isbn),
  ]
);

// Itens na estante de cada perfil, ligando um perfil a uma obra.
export const shelfItems = pgTable(
  "shelf_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    workId: uuid("work_id")
      .notNull()
      .references(() => works.id, { onDelete: "cascade" }),
    status: shelfStatusEnum("status").notNull(),
    currentProgress: integer("current_progress").default(0).notNull(),
    rating: smallint("rating"),
    isFavorite: boolean("is_favorite").default(false).notNull(),
    notes: text("notes"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    unique("shelf_items_profile_work_unique").on(table.profileId, table.workId),
    index("shelf_items_profile_id_idx").on(table.profileId),
    index("shelf_items_work_id_idx").on(table.workId),
    index("shelf_items_profile_status_idx").on(table.profileId, table.status),
    check(
      "shelf_items_rating_range_check",
      sql`${table.rating} IS NULL OR (${table.rating} >= 1 AND ${table.rating} <= 5)`
    ),
  ]
);

// Histórico de avanços de leitura para gráficos e linha do tempo.
export const progressLogs = pgTable(
  "progress_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    shelfItemId: uuid("shelf_item_id")
      .notNull()
      .references(() => shelfItems.id, { onDelete: "cascade" }),
    fromValue: integer("from_value").notNull(),
    toValue: integer("to_value").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("progress_logs_shelf_item_id_idx").on(table.shelfItemId)]
);

// Citações e trechos salvos vinculados a um item da estante.
export const quotes = pgTable(
  "quotes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    shelfItemId: uuid("shelf_item_id")
      .notNull()
      .references(() => shelfItems.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    location: text("location"),
    isFavorite: boolean("is_favorite").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("quotes_shelf_item_id_idx").on(table.shelfItemId)]
);

// Metas anuais de leitura por perfil.
export const goals = pgTable(
  "goals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    target: integer("target").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    unique("goals_profile_year_unique").on(table.profileId, table.year),
    index("goals_profile_id_idx").on(table.profileId),
  ]
);

// Indicações de leitura trocadas entre os dois perfis do casal.
export const recommendations = pgTable(
  "recommendations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    fromProfileId: uuid("from_profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    toProfileId: uuid("to_profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    workId: uuid("work_id")
      .notNull()
      .references(() => works.id, { onDelete: "cascade" }),
    message: text("message"),
    status: recommendationStatusEnum("status").default("new").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("recommendations_from_profile_id_idx").on(table.fromProfileId),
    index("recommendations_to_profile_id_idx").on(table.toProfileId),
    index("recommendations_work_id_idx").on(table.workId),
    index("recommendations_to_profile_status_idx").on(
      table.toProfileId,
      table.status
    ),
  ]
);

// Configurações globais do app (usada na Fase 1 para guardar o hash do PIN do casal).
export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// Controle persistente de tentativas de PIN (proteção contra força bruta em ambiente serverless).
export const pinAttempts = pgTable("pin_attempts", {
  key: text("key").primaryKey(),
  attempts: integer("attempts").default(0).notNull(),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// Leituras em dupla compartilhadas pelo casal (status conjunto e comentários).
export const duoReadings = pgTable(
  "duo_readings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workId: uuid("work_id")
      .notNull()
      .references(() => works.id, { onDelete: "cascade" }),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("duo_readings_work_id_idx").on(table.workId)]
);

export const duoComments = pgTable(
  "duo_comments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    duoReadingId: uuid("duo_reading_id")
      .notNull()
      .references(() => duoReadings.id, { onDelete: "cascade" }),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("duo_comments_duo_reading_id_idx").on(table.duoReadingId),
    index("duo_comments_profile_id_idx").on(table.profileId),
  ]
);

// --- Relações do Drizzle para queries relacionais tipadas ---

export const profilesRelations = relations(profiles, ({ many }) => ({
  shelfItems: many(shelfItems),
  goals: many(goals),
  sentRecommendations: many(recommendations, {
    relationName: "sentRecommendations",
  }),
  receivedRecommendations: many(recommendations, {
    relationName: "receivedRecommendations",
  }),
}));

export const worksRelations = relations(works, ({ many }) => ({
  shelfItems: many(shelfItems),
  recommendations: many(recommendations),
  duoReadings: many(duoReadings),
}));

export const duoReadingsRelations = relations(duoReadings, ({ one, many }) => ({
  work: one(works, {
    fields: [duoReadings.workId],
    references: [works.id],
  }),
  comments: many(duoComments),
}));

export const duoCommentsRelations = relations(duoComments, ({ one }) => ({
  duoReading: one(duoReadings, {
    fields: [duoComments.duoReadingId],
    references: [duoReadings.id],
  }),
  profile: one(profiles, {
    fields: [duoComments.profileId],
    references: [profiles.id],
  }),
}));

export const shelfItemsRelations = relations(shelfItems, ({ one, many }) => ({
  profile: one(profiles, {
    fields: [shelfItems.profileId],
    references: [profiles.id],
  }),
  work: one(works, {
    fields: [shelfItems.workId],
    references: [works.id],
  }),
  progressLogs: many(progressLogs),
  quotes: many(quotes),
}));

export const progressLogsRelations = relations(progressLogs, ({ one }) => ({
  shelfItem: one(shelfItems, {
    fields: [progressLogs.shelfItemId],
    references: [shelfItems.id],
  }),
}));

export const quotesRelations = relations(quotes, ({ one }) => ({
  shelfItem: one(shelfItems, {
    fields: [quotes.shelfItemId],
    references: [shelfItems.id],
  }),
}));

export const goalsRelations = relations(goals, ({ one }) => ({
  profile: one(profiles, {
    fields: [goals.profileId],
    references: [profiles.id],
  }),
}));

export const recommendationsRelations = relations(
  recommendations,
  ({ one }) => ({
    fromProfile: one(profiles, {
      fields: [recommendations.fromProfileId],
      references: [profiles.id],
      relationName: "sentRecommendations",
    }),
    toProfile: one(profiles, {
      fields: [recommendations.toProfileId],
      references: [profiles.id],
      relationName: "receivedRecommendations",
    }),
    work: one(works, {
      fields: [recommendations.workId],
      references: [works.id],
    }),
  })
);

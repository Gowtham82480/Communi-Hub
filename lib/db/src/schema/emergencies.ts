import { pgTable, serial, text, numeric, boolean, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const emergencyTypeEnum = pgEnum("emergency_type", ["flood", "fire", "medical", "rescue"]);
export const emergencyStatusEnum = pgEnum("emergency_status", ["pending", "in_progress", "completed"]);

export const emergenciesTable = pgTable("emergencies", {
  id: serial("id").primaryKey(),
  reporterName: text("reporter_name").notNull(),
  reporterPhone: text("reporter_phone").notNull(),
  latitude: numeric("latitude", { precision: 10, scale: 7 }).notNull(),
  longitude: numeric("longitude", { precision: 10, scale: 7 }).notNull(),
  emergencyType: emergencyTypeEnum("emergency_type").notNull(),
  description: text("description").notNull(),
  status: emergencyStatusEnum("status").notNull().default("pending"),
  imageUrl: text("image_url"),
  voiceNoteUrl: text("voice_note_url"),
  aiVerified: boolean("ai_verified").notNull().default(false),
  aiLabel: text("ai_label"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertEmergencySchema = createInsertSchema(emergenciesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertEmergency = z.infer<typeof insertEmergencySchema>;
export type Emergency = typeof emergenciesTable.$inferSelect;

import { pgTable, serial, integer, text, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const taskStatusEnum = pgEnum("task_status", ["active", "completed", "cancelled"]);

export const tasksTable = pgTable("tasks", {
  id: serial("id").primaryKey(),
  emergencyId: integer("emergency_id").notNull(),
  volunteerId: integer("volunteer_id").notNull(),
  status: taskStatusEnum("status").notNull().default("active"),
  acceptedAt: timestamp("accepted_at").notNull().defaultNow(),
  completedAt: timestamp("completed_at"),
});

export const insertTaskSchema = createInsertSchema(tasksTable).omit({ id: true, acceptedAt: true });
export type InsertTask = z.infer<typeof insertTaskSchema>;
export type Task = typeof tasksTable.$inferSelect;

import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  real,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial().primaryKey(),
  fullName: text("full_name").notNull(),
  documentNumber: text("document_number").notNull().unique(),
  email: text("email").notNull(),
  isBlocked: boolean("is_blocked").notNull().default(false),
  attemptsCount: integer("attempts_count").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const exams = pgTable("exams", {
  id: serial().primaryKey(),
  title: text("title").notNull(),
  totalQuestions: integer("total_questions").notNull(),
  passingScore: integer("passing_score").notNull().default(70),
  createdAt: timestamp("created_at").defaultNow(),
});

export const questions = pgTable("questions", {
  id: serial().primaryKey(),
  examId: integer("exam_id")
    .notNull()
    .references(() => exams.id),
  question: text("question").notNull(),
  optionA: text("option_a").notNull(),
  optionB: text("option_b").notNull(),
  optionC: text("option_c").notNull(),
  optionD: text("option_d").notNull(),
  correctAnswer: text("correct_answer").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const attempts = pgTable("attempts", {
  id: serial().primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  examId: integer("exam_id")
    .notNull()
    .references(() => exams.id),
  score: integer("score").notNull(),
  correctAnswers: integer("correct_answers").notNull(),
  incorrectAnswers: integer("incorrect_answers").notNull(),
  percentage: real("percentage").notNull(),
  totalQuestions: integer("total_questions").notNull(),
  startedAt: timestamp("started_at").notNull(),
  finishedAt: timestamp("finished_at").notNull(),
  totalTimeSeconds: integer("total_time_seconds").notNull(),
  forcedSubmit: boolean("forced_submit").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const settings = pgTable("settings", {
  id: serial().primaryKey(),
  documentNumber: text("document_number"),
  timerEnabled: boolean("timer_enabled").notNull().default(true),
  timerMinutes: integer("timer_minutes").notNull().default(60),
  examEnabled: boolean("exam_enabled").notNull().default(true),
  maxAttempts: integer("max_attempts").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow(),
});

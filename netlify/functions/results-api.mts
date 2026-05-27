import type { Config, Context } from "@netlify/functions";
import { db } from "../../db/index.js";
import { attempts, users } from "../../db/schema.js";
import { eq, and, gte, lte, or, ilike, sql } from "drizzle-orm";

export default async (req: Request, context: Context) => {
  const action = context.params.action;

  if (req.method === "POST" && action === "submit") {
    const body = await req.json();
    const {
      documentNumber,
      examId,
      score,
      correctAnswers,
      incorrectAnswers,
      percentage,
      totalQuestions,
      startedAt,
      finishedAt,
      totalTimeSeconds,
      forcedSubmit,
    } = body;

    if (!documentNumber || !examId) {
      return Response.json({ error: "Datos incompletos" }, { status: 400 });
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.documentNumber, documentNumber))
      .limit(1);

    if (!user) {
      return Response.json({ error: "Usuario no encontrado" }, { status: 404 });
    }

    const [attempt] = await db
      .insert(attempts)
      .values({
        userId: user.id,
        examId: Number(examId),
        score,
        correctAnswers,
        incorrectAnswers,
        percentage,
        totalQuestions,
        startedAt: new Date(startedAt),
        finishedAt: new Date(finishedAt),
        totalTimeSeconds,
        forcedSubmit: forcedSubmit || false,
      })
      .returning();

    await db
      .update(users)
      .set({ attemptsCount: sql`${users.attemptsCount} + 1` })
      .where(eq(users.id, user.id));

    return Response.json({ ok: true, attempt }, { status: 201 });
  }

  if (req.method === "GET" && action === "list") {
    const url = new URL(req.url);
    const search = url.searchParams.get("search") || "";
    const dateFrom = url.searchParams.get("dateFrom");
    const dateTo = url.searchParams.get("dateTo");
    const page = Math.max(1, Number(url.searchParams.get("page") || "1"));
    const pageSize = Math.min(50, Math.max(1, Number(url.searchParams.get("pageSize") || "10")));
    const sortBy = url.searchParams.get("sortBy") || "date";
    const sortDir = url.searchParams.get("sortDir") || "desc";

    const conditions = [];

    if (search) {
      conditions.push(
        or(
          ilike(users.fullName, `%${search}%`),
          ilike(users.documentNumber, `%${search}%`),
          ilike(users.email, `%${search}%`)
        )
      );
    }

    if (dateFrom) {
      conditions.push(gte(attempts.createdAt, new Date(`${dateFrom}T00:00:00`)));
    }

    if (dateTo) {
      conditions.push(lte(attempts.createdAt, new Date(`${dateTo}T23:59:59`)));
    }

    const whereClause =
      conditions.length > 0 ? and(...conditions) : undefined;

    const sortColumn: Record<string, any> = {
      name: users.fullName,
      idNumber: users.documentNumber,
      email: users.email,
      date: attempts.createdAt,
      score: attempts.score,
      percent: attempts.percentage,
      timeUsed: attempts.totalTimeSeconds,
    };

    const orderCol = sortColumn[sortBy] || attempts.createdAt;
    const orderFn = sortDir === "asc" ? sql`${orderCol} ASC` : sql`${orderCol} DESC`;

    const rows = await db
      .select({
        id: attempts.id,
        name: users.fullName,
        idNumber: users.documentNumber,
        email: users.email,
        date: attempts.createdAt,
        score: attempts.score,
        percent: attempts.percentage,
        correct: attempts.correctAnswers,
        incorrect: attempts.incorrectAnswers,
        timeUsed: attempts.totalTimeSeconds,
        totalQuestions: attempts.totalQuestions,
        forcedSubmit: attempts.forcedSubmit,
      })
      .from(attempts)
      .innerJoin(users, eq(attempts.userId, users.id))
      .where(whereClause)
      .orderBy(orderFn)
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    const [{ count: totalCount }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(attempts)
      .innerJoin(users, eq(attempts.userId, users.id))
      .where(whereClause);

    return Response.json({
      rows,
      total: Number(totalCount),
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(Number(totalCount) / pageSize)),
    });
  }

  if (req.method === "GET" && action === "stats") {
    const [stats] = await db
      .select({
        total: sql<number>`count(*)`,
        avgScore: sql<number>`coalesce(round(avg(${attempts.score})), 0)`,
        passCount: sql<number>`count(*) filter (where ${attempts.percentage} >= 70)`,
      })
      .from(attempts);

    const blockedResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(eq(users.isBlocked, true));

    const total = Number(stats.total);
    const passRate = total > 0 ? Math.round((Number(stats.passCount) / total) * 100) : 0;

    return Response.json({
      total,
      avgScore: Number(stats.avgScore),
      passCount: Number(stats.passCount),
      passRate,
      blockedCount: Number(blockedResult[0].count),
    });
  }

  if (req.method === "GET" && action === "chart") {
    const buckets = await db
      .select({
        bucket: sql<string>`
          CASE
            WHEN ${attempts.percentage} < 40 THEN '0-39'
            WHEN ${attempts.percentage} < 60 THEN '40-59'
            WHEN ${attempts.percentage} < 80 THEN '60-79'
            ELSE '80-100'
          END`,
        count: sql<number>`count(*)`,
      })
      .from(attempts)
      .groupBy(sql`1`);

    const result = { "0-39": 0, "40-59": 0, "60-79": 0, "80-100": 0 };
    for (const b of buckets) {
      result[b.bucket as keyof typeof result] = Number(b.count);
    }

    return Response.json(result);
  }

  return Response.json({ error: "Accion no encontrada" }, { status: 404 });
};

export const config: Config = {
  path: "/api/results/:action",
};

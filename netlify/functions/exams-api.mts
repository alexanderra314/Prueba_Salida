import type { Config, Context } from "@netlify/functions";
import { db } from "../../db/index.js";
import { exams, questions } from "../../db/schema.js";
import { eq } from "drizzle-orm";

export default async (req: Request, context: Context) => {
  const action = context.params.action;

  if (req.method === "GET" && action === "questions") {
    const examId = new URL(req.url).searchParams.get("examId");

    let examRow;
    if (examId) {
      [examRow] = await db
        .select()
        .from(exams)
        .where(eq(exams.id, Number(examId)))
        .limit(1);
    } else {
      [examRow] = await db.select().from(exams).limit(1);
    }

    if (!examRow) {
      return Response.json({ error: "Examen no encontrado" }, { status: 404 });
    }

    const rows = await db
      .select()
      .from(questions)
      .where(eq(questions.examId, examRow.id));

    const formatted = rows.map((q) => ({
      id: q.id,
      question: q.question,
      options: [q.optionA, q.optionB, q.optionC, q.optionD],
      answer: q.correctAnswer,
    }));

    return Response.json({ exam: examRow, questions: formatted });
  }

  if (req.method === "POST" && action === "seed") {
    const { title, questions: questionsData } = await req.json();

    if (!title || !Array.isArray(questionsData) || questionsData.length === 0) {
      return Response.json({ error: "Datos invalidos" }, { status: 400 });
    }

    const [exam] = await db
      .insert(exams)
      .values({
        title,
        totalQuestions: questionsData.length,
        passingScore: 70,
      })
      .returning();

    const questionRows = questionsData.map((q: any) => ({
      examId: exam.id,
      question: q.question,
      optionA: q.options[0],
      optionB: q.options[1],
      optionC: q.options[2],
      optionD: q.options[3],
      correctAnswer: q.answer,
    }));

    await db.insert(questions).values(questionRows);

    return Response.json({ ok: true, examId: exam.id, count: questionsData.length }, { status: 201 });
  }

  return Response.json({ error: "Accion no encontrada" }, { status: 404 });
};

export const config: Config = {
  path: "/api/exams/:action",
};

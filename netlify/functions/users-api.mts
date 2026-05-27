import type { Config, Context } from "@netlify/functions";
import { db } from "../../db/index.js";
import { users, settings } from "../../db/schema.js";
import { eq, sql } from "drizzle-orm";

export default async (req: Request, context: Context) => {
  const action = context.params.action;

  if (req.method === "POST" && action === "register") {
    const { fullName, documentNumber, email } = await req.json();

    if (!fullName || !documentNumber || !email) {
      return Response.json({ error: "Todos los campos son obligatorios" }, { status: 400 });
    }

    if (!/^\d+$/.test(documentNumber)) {
      return Response.json({ error: "La cedula solo acepta numeros" }, { status: 400 });
    }

    const existing = await db
      .select()
      .from(users)
      .where(eq(users.documentNumber, documentNumber))
      .limit(1);

    if (existing.length > 0) {
      return Response.json({ user: existing[0] });
    }

    const [user] = await db
      .insert(users)
      .values({ fullName, documentNumber, email })
      .returning();

    return Response.json({ user }, { status: 201 });
  }

  if (req.method === "POST" && action === "validate") {
    const { documentNumber } = await req.json();

    if (!documentNumber) {
      return Response.json({ error: "Cedula requerida" }, { status: 400 });
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.documentNumber, documentNumber))
      .limit(1);

    if (!user) {
      return Response.json({ ok: true, canStart: true });
    }

    if (user.isBlocked) {
      return Response.json({
        ok: false,
        canStart: false,
        reason: "Tu usuario esta bloqueado. Contacta al administrador.",
      });
    }

    const userSetting = await db
      .select()
      .from(settings)
      .where(eq(settings.documentNumber, documentNumber))
      .limit(1);

    if (userSetting.length > 0 && !userSetting[0].examEnabled) {
      return Response.json({
        ok: false,
        canStart: false,
        reason: "El examen esta deshabilitado para esta cedula.",
      });
    }

    const globalSetting = await db
      .select()
      .from(settings)
      .where(sql`${settings.documentNumber} IS NULL`)
      .limit(1);

    const maxAttempts = userSetting[0]?.maxAttempts ?? globalSetting[0]?.maxAttempts ?? 1;

    if (user.attemptsCount >= maxAttempts) {
      return Response.json({
        ok: false,
        canStart: false,
        reason: "Ya existe un intento registrado para esta cedula.",
      });
    }

    const timerEnabled =
      userSetting[0]?.timerEnabled ?? globalSetting[0]?.timerEnabled ?? true;
    const timerMinutes =
      userSetting[0]?.timerMinutes ?? globalSetting[0]?.timerMinutes ?? 60;

    return Response.json({
      ok: true,
      canStart: true,
      timerEnabled,
      timerMinutes,
      userId: user.id,
    });
  }

  if (req.method === "POST" && action === "block") {
    const { documentNumber, blocked } = await req.json();

    if (!documentNumber) {
      return Response.json({ error: "Cedula requerida" }, { status: 400 });
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.documentNumber, documentNumber))
      .limit(1);

    if (!user) {
      return Response.json({ error: "Usuario no encontrado" }, { status: 404 });
    }

    await db
      .update(users)
      .set({ isBlocked: blocked })
      .where(eq(users.documentNumber, documentNumber));

    return Response.json({ ok: true, blocked });
  }

  if (req.method === "POST" && action === "reset-attempts") {
    const { documentNumber } = await req.json();

    if (!documentNumber) {
      return Response.json({ error: "Cedula requerida" }, { status: 400 });
    }

    await db
      .update(users)
      .set({ attemptsCount: 0 })
      .where(eq(users.documentNumber, documentNumber));

    return Response.json({ ok: true });
  }

  return Response.json({ error: "Accion no encontrada" }, { status: 404 });
};

export const config: Config = {
  path: "/api/users/:action",
};

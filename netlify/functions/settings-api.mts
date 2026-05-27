import type { Config, Context } from "@netlify/functions";
import { db } from "../../db/index.js";
import { settings } from "../../db/schema.js";
import { eq, sql } from "drizzle-orm";

export default async (req: Request, context: Context) => {
  const action = context.params.action;

  if (req.method === "GET" && action === "global") {
    const [global] = await db
      .select()
      .from(settings)
      .where(sql`${settings.documentNumber} IS NULL`)
      .limit(1);

    if (!global) {
      const [created] = await db
        .insert(settings)
        .values({
          documentNumber: null,
          timerEnabled: true,
          timerMinutes: 60,
          examEnabled: true,
          maxAttempts: 1,
        })
        .returning();
      return Response.json(created);
    }

    return Response.json(global);
  }

  if (req.method === "POST" && action === "global") {
    const { timerEnabled, timerMinutes, maxAttempts } = await req.json();

    const [existing] = await db
      .select()
      .from(settings)
      .where(sql`${settings.documentNumber} IS NULL`)
      .limit(1);

    if (existing) {
      const updates: any = {};
      if (typeof timerEnabled === "boolean") updates.timerEnabled = timerEnabled;
      if (typeof timerMinutes === "number" && timerMinutes > 0) updates.timerMinutes = timerMinutes;
      if (typeof maxAttempts === "number" && maxAttempts > 0) updates.maxAttempts = maxAttempts;

      await db
        .update(settings)
        .set(updates)
        .where(eq(settings.id, existing.id));
    } else {
      await db.insert(settings).values({
        documentNumber: null,
        timerEnabled: timerEnabled ?? true,
        timerMinutes: timerMinutes ?? 60,
        examEnabled: true,
        maxAttempts: maxAttempts ?? 1,
      });
    }

    return Response.json({ ok: true });
  }

  if (req.method === "POST" && action === "user-time") {
    const { documentNumber, timerMinutes } = await req.json();

    if (!documentNumber || !timerMinutes) {
      return Response.json({ error: "Cedula y minutos requeridos" }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(settings)
      .where(eq(settings.documentNumber, documentNumber))
      .limit(1);

    if (existing) {
      await db
        .update(settings)
        .set({ timerMinutes })
        .where(eq(settings.id, existing.id));
    } else {
      await db.insert(settings).values({
        documentNumber,
        timerMinutes,
        timerEnabled: true,
        examEnabled: true,
        maxAttempts: 1,
      });
    }

    return Response.json({ ok: true });
  }

  if (req.method === "POST" && action === "toggle-exam") {
    const { documentNumber, enabled } = await req.json();

    if (!documentNumber) {
      return Response.json({ error: "Cedula requerida" }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(settings)
      .where(eq(settings.documentNumber, documentNumber))
      .limit(1);

    if (existing) {
      await db
        .update(settings)
        .set({ examEnabled: enabled })
        .where(eq(settings.id, existing.id));
    } else {
      await db.insert(settings).values({
        documentNumber,
        examEnabled: enabled,
        timerEnabled: true,
        timerMinutes: 60,
        maxAttempts: 1,
      });
    }

    return Response.json({ ok: true });
  }

  return Response.json({ error: "Accion no encontrada" }, { status: 404 });
};

export const config: Config = {
  path: "/api/settings/:action",
};

import { strToU8, zipSync } from "fflate";
import { z } from "zod";
import { status } from "./modules/billing";
import { exportProtection } from "./modules/gamification";
import { exportGyms } from "./modules/gyms";
import {
  claimExport,
  type EmailLookup,
  exportCleanupJob,
  exportEmailJob,
  exportJob,
  failExport,
  finishExport,
  forgetExport,
  listConsents,
  queueNotification,
  readyExportOwner,
} from "./modules/identity";
import { exportNutrition } from "./modules/nutrition";
import { getProgram } from "./modules/programming";
import { listWeights, photoMetadata } from "./modules/progress";
import { exportSocial, listGroups } from "./modules/social";
import { exportActivities, exportSessions } from "./modules/training";
import type { Tx } from "./platform/db";
import type { Mailer } from "./platform/email";
import type { SignedObjectStorage } from "./platform/storage";

/** Everything the account owner can take with them (LGPD portability). */
export async function collectAccountData(db: Tx, userId: string) {
  const [plan, training, alimentacao, academias, grupos, assinatura, medidas] =
    await Promise.all([
      getProgram(db, userId),
      exportSessions(db, userId),
      exportNutrition(db, userId),
      exportGyms(db, userId),
      listGroups(db, userId),
      status(db, userId, 0, {}),
      listWeights(db, userId),
    ]);
  return {
    conta: { id: userId },
    consentimentos: (await listConsents(db, userId)).history,
    plano: plan ?? null,
    treinos: training,
    atividades: await exportActivities(db, userId),
    alimentacao,
    medidas,
    protecoesDeSequencia: await exportProtection(db, userId),
    fotos: await photoMetadata(db, userId),
    academias: academias.items,
    grupos: grupos.items,
    social: await exportSocial(db, userId),
    assinatura,
  };
}

const photoLimit = 1_200_000;
export async function buildArchive(
  db: Tx,
  userId: string,
  photos?: Pick<SignedObjectStorage, "download">,
) {
  const data = await collectAccountData(db, userId);
  const files: Record<string, Uint8Array> = Object.fromEntries(
    Object.entries(data).map(([name, value]) => [
      `${name}.json`,
      strToU8(JSON.stringify(value ?? null, null, 2)),
    ]),
  );
  if (data.fotos.length && !photos) throw new Error("Photo storage missing");
  for (const photo of data.fotos)
    if (photos)
      files[`fotos/${photo.takenOn}-${photo.pose}-${photo.id}.jpg`] =
        await photos.download(`${userId}/${photo.id}.jpg`, photoLimit);
  return zipSync(files, { level: 5 });
}

const payload = z.object({ id: z.uuid(), userId: z.uuid() });
/** No link in the message: the archive is only downloadable inside the app. */
export const exportEmail = {
  subject: "Seus dados do Rigor estão prontos",
  text: [
    "Olá,",
    "",
    "A exportação dos seus dados que você pediu no Rigor está pronta.",
    "Abra o app em Perfil > Conta > Exportar meus dados para baixar o arquivo. Ele fica disponível por 7 dias e depois é apagado.",
    "",
    "Se não foi você quem pediu, entre no app e revise o acesso à sua conta.",
    "",
    "Rigor",
  ].join("\n"),
};
export function exportJobs(
  archives?: Pick<SignedObjectStorage, "put" | "remove">,
  photos?: Pick<SignedObjectStorage, "download">,
  delivery?: { mailer: Mailer; email: EmailLookup },
) {
  return new Map([
    [
      exportEmailJob,
      async (tx: Tx, job: { payload: unknown }) => {
        const { id } = z.object({ id: z.uuid() }).parse(job.payload);
        // Without a provider the push notification remains the only notice.
        if (!delivery) return;
        const userId = await readyExportOwner(tx, id);
        if (!userId) return;
        const to = await delivery.email(userId);
        if (!to) return;
        await delivery.mailer.send({
          to,
          ...exportEmail,
          idempotencyKey: `export:${id}`,
        });
      },
    ],
    [
      exportJob,
      async (
        tx: Tx,
        job: { payload: unknown; attempts: number; maxAttempts: number },
      ) => {
        const { id, userId } = payload.parse(job.payload);
        const claim = await claimExport(tx, userId, id);
        if (!claim) return;
        try {
          if (!archives) throw new Error("Export storage missing");
          const zip = await buildArchive(tx, userId, photos);
          await archives.put(
            claim.path,
            new Uint8Array(zip),
            "application/zip",
          );
        } catch (error) {
          // Keep retrying through the queue; give up visibly on the last attempt.
          if (job.attempts + 1 < job.maxAttempts) throw error;
          await failExport(tx, id);
          return;
        }
        await finishExport(tx, id, claim.path);
        await queueNotification(tx, userId, `export:${id}`, {
          kind: "export_ready",
          route: "/perfil/conta",
        });
      },
    ],
    [
      exportCleanupJob,
      async (tx: Tx, job: { payload: unknown }) => {
        const { id, path } = z
          .object({
            id: z.uuid(),
            path: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.zip$/),
          })
          .parse(job.payload);
        if (archives) await archives.remove(path);
        else throw new Error("Export storage missing");
        await forgetExport(tx, id);
      },
    ],
  ]);
}

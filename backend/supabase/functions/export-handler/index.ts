// @ts-ignore: pdf-lib has no type declarations available via remote import
import { PDFDocument, StandardFonts } from "https://esm.sh/pdf-lib@1.17.1";
import { getUserFromRequest, supabaseServiceRole } from "../_shared/client.ts";

const BUCKET_NAME = "exports";

const denoEnv = (globalThis as { Deno?: { env: { get(key: string): string | undefined } } }).Deno?.env;

const UUID_REGEX =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/;

function assertUuid(value: unknown, field: string): asserts value is string {
  if (typeof value !== "string" || !UUID_REGEX.test(value)) {
    throw new Error(`${field} doit être un UUID valide`);
  }
}

type SessionRecord = {
  id: string;
  user_id: string;
  class_id: string;
  session_date: string | null;
  sport: string | null;
  activity_type: string | null;
  session_summary: string | null;
  session_transcript: string | null;
  auto_generated_notes: Record<string, unknown> | null;
  classes: {
    name: string;
    level: string | null;
    sport: string | null;
    academic_year: string | null;
  } | null;
  student_evaluations: Array<{
    student_id: string;
    evaluation_text: string | null;
    performance_score: number | null;
    technical_skills: Record<string, number> | null;
    physical_skills: Record<string, number> | null;
    attitude_score: number | null;
    students: {
      first_name: string;
      last_name: string;
    } | null;
  }>;
};

async function fetchSession(userId: string, sessionId: string): Promise<SessionRecord> {
  const { data, error } = await supabaseServiceRole
    .from("live_sessions")
    .select(`
      id,
      user_id,
      class_id,
      session_date,
      sport,
      activity_type,
      session_summary,
      session_transcript,
      auto_generated_notes,
      classes ( name, level, sport, academic_year ),
      student_evaluations (
        student_id,
        evaluation_text,
        performance_score,
        technical_skills,
        physical_skills,
        attitude_score,
        students:student_id ( first_name, last_name )
      )
    `)
    .eq("id", sessionId)
    .eq("user_id", userId)
    .single();

  if (error || !data) {
    throw new Error("Session introuvable ou accès non autorisé");
  }

  return data as SessionRecord;
}

function formatDate(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("fr-FR", {
    dateStyle: "long",
    timeStyle: "short",
  });
}

async function generatePdf(session: SessionRecord, includeTranscript: boolean) {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  let currentPage = pdfDoc.addPage([595.28, 841.89]);
  const { height: pageHeight } = currentPage.getSize();

  const titleFontSize = 18;
  const labelFontSize = 12;
  const lineHeight = 16;
  const marginTop = 60;
  const marginBottom = 60;

  let cursorY = pageHeight - marginTop;

  function wrapText(text: string, maxChars: number): string[] {
    const words = text.split(" ");
    const lines: string[] = [];
    let current = "";

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (candidate.length <= maxChars) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function ensureSpace(lineCount: number) {
    if (cursorY - lineCount * lineHeight < marginBottom) {
      currentPage = pdfDoc.addPage([595.28, 841.89]);
      cursorY = currentPage.getSize().height - marginTop;
    }
  }

  function drawText(text: string, size = labelFontSize) {
    const wrapped = wrapText(text, 90);
    ensureSpace(wrapped.length);
    wrapped.forEach((line) => {
      currentPage.drawText(line, {
        x: 50,
        y: cursorY,
        size,
        font,
      });
      cursorY -= lineHeight;
    });
  }

  drawText("Carnet Numérique Sport - Rapport de séance", titleFontSize);
  cursorY -= lineHeight;

  const classe = session.classes;
  drawText(`Classe : ${classe?.name ?? ""}`);
  drawText(`Niveau : ${classe?.level ?? ""}`);
  drawText(`Sport principal : ${classe?.sport ?? session.sport ?? ""}`);
  drawText(`Année scolaire : ${classe?.academic_year ?? ""}`);
  cursorY -= lineHeight;

  drawText(`Séance du : ${formatDate(session.session_date)}`);
  drawText(`Type d'activité : ${session.activity_type ?? ""}`);
  cursorY -= lineHeight;

  if (session.session_summary) {
    drawText("Résumé de la séance :");
    drawText(session.session_summary);
    cursorY -= lineHeight;
  }

  drawText("Évaluations élèves :", titleFontSize - 2);
  cursorY -= lineHeight;

  session.student_evaluations.forEach((evaluation: SessionRecord["student_evaluations"][number], index: number) => {
    const studentName = `${evaluation.students?.first_name ?? ""} ${evaluation.students?.last_name ?? ""}`.trim();
    drawText(`${index + 1}. ${studentName || evaluation.student_id}`);
    if (evaluation.performance_score !== null) {
      drawText(`Score de performance : ${evaluation.performance_score}/20`);
    }
    if (evaluation.attitude_score !== null) {
      drawText(`Attitude : ${evaluation.attitude_score}/20`);
    }
    if (evaluation.technical_skills) {
      drawText(`Compétences techniques : ${JSON.stringify(evaluation.technical_skills)}`);
    }
    if (evaluation.physical_skills) {
      drawText(`Compétences physiques : ${JSON.stringify(evaluation.physical_skills)}`);
    }
    if (evaluation.evaluation_text) {
      drawText(`Commentaire : ${evaluation.evaluation_text}`);
    }
    cursorY -= lineHeight;
  });

  if (includeTranscript && session.session_transcript) {
    cursorY -= lineHeight;
    drawText("Transcription de la séance :", titleFontSize - 2);
    drawText(session.session_transcript);
  }

  if (session.auto_generated_notes) {
    cursorY -= lineHeight;
    drawText("Notes automatiques :", titleFontSize - 2);
    drawText(JSON.stringify(session.auto_generated_notes, null, 2));
  }

  const pdfBytes = await pdfDoc.save();
  return {
    data: pdfBytes,
    contentType: "application/pdf",
    extension: "pdf",
  };
}

function generateCsv(session: SessionRecord, includeTranscript: boolean) {
  const headers = [
    "Eleve",
    "Performance",
    "Attitude",
    "Compétences techniques",
    "Compétences physiques",
    "Commentaire",
  ];

  const rows = session.student_evaluations.map((evaluation: SessionRecord["student_evaluations"][number]) => {
    const studentName = `${evaluation.students?.first_name ?? ""} ${evaluation.students?.last_name ?? ""}`.trim();
    return [
      studentName || evaluation.student_id,
      evaluation.performance_score ?? "",
      evaluation.attitude_score ?? "",
      evaluation.technical_skills ? JSON.stringify(evaluation.technical_skills) : "",
      evaluation.physical_skills ? JSON.stringify(evaluation.physical_skills) : "",
      evaluation.evaluation_text ?? "",
    ];
  });

  let csv = `${headers.join(";")}`;
  rows.forEach((row) => {
    csv += `\n${row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(";")}`;
  });

  if (includeTranscript && session.session_transcript) {
    csv += `\n\n"Transcription";"${session.session_transcript.replace(/"/g, '""')}"`;
  }

  if (session.auto_generated_notes) {
    csv += `\n"Notes automatiques";"${JSON.stringify(session.auto_generated_notes).replace(/"/g, '""')}"`;
  }

  const encoder = new TextEncoder();
  const data = encoder.encode(csv);
  return {
    data,
    contentType: "text/csv",
    extension: "csv",
  };
}

async function uploadExport(userId: string, sessionId: string, payload: { data: Uint8Array; contentType: string; extension: string }) {
  const fileName = `${sessionId}/${payload.extension}-${crypto.randomUUID()}.${payload.extension}`;
  const bytes = payload.data instanceof Uint8Array ? payload.data.slice(0) : new Uint8Array(payload.data);
  const blob = new Blob([bytes], { type: payload.contentType });

  const { error: uploadError } = await supabaseServiceRole.storage.from(BUCKET_NAME).upload(fileName, blob, {
    contentType: payload.contentType,
    upsert: false,
  });

  if (uploadError) {
    throw new Error(`Erreur lors de l'upload du fichier: ${uploadError.message}`);
  }

  const { data: signedData, error: signedError } = await supabaseServiceRole.storage
    .from(BUCKET_NAME)
    .createSignedUrl(fileName, 60 * 60 * 24 * 7); // 7 jours

  if (signedError || !signedData) {
    throw new Error(`Impossible de générer une URL signée: ${signedError?.message}`);
  }

  const { data: exportRecord, error: exportError } = await supabaseServiceRole
    .from("exports")
    .insert({
      user_id: userId,
      session_id: sessionId,
      export_type: payload.extension,
      file_url: fileName,
    })
    .select("id, created_at")
    .single();

  if (exportError) {
    throw new Error(`Impossible d'enregistrer l'export: ${exportError.message}`);
  }

  return {
    file_path: fileName,
    signed_url: signedData.signedUrl,
    export_id: exportRecord.id,
    created_at: exportRecord.created_at,
  };
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
  }

  try {
    const user = await getUserFromRequest(request);
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }

    const body = await request.json();

    assertUuid(body.session_id, "session_id");
    const exportType = body.export_type === "csv" ? "csv" : "pdf";
    const includeTranscript = Boolean(body.include_transcript);

    const session = await fetchSession(user.id, body.session_id);

    const payload = exportType === "pdf"
      ? await generatePdf(session, includeTranscript)
      : generateCsv(session, includeTranscript);

    const result = await uploadExport(user.id, session.id, {
      data: payload.data,
      contentType: payload.contentType,
      extension: payload.extension,
    });

    return new Response(JSON.stringify({
      success: true,
      export: result,
    }), {
      headers: { "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("export-handler error", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), { status: 400 });
  }
}

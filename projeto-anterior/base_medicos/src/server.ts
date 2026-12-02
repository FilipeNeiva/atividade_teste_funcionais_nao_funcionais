/**
 * ============================================================
 * Painel de Medicacao - Servidor HTTP
 * ============================================================
 * Isto e um "Hello World": so a rota de saude e o servidor
 * estatico. As quatro rotas da atividade (listar, criar, obter
 * um, remover) ainda nao existem — sao o que voce vai construir.
 */
import express from "express";
import { db } from "./database";

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static("public"));

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok" });
});

// ============================================================
// PASSO 1 — GET /api/medications
//   db.prepare("SELECT ... FROM medication_orders").all()
//   Nao esqueca de traduzir snake_case -> camelCase antes de responder.
// ============================================================

app.get("/api/medications", (_request, response) => {
  const medications = db
    .prepare(`
      SELECT
        id,
        patient_name,
        medication_name,
        dosage,
        route,
        scheduled_at
      FROM medication_orders
      ORDER BY scheduled_at
    `)
    .all() as {
      id: number;
      patient_name: string;
      medication_name: string;
      dosage: string;
      route: string;
      scheduled_at: string;
    }[];

  const result = medications.map((medication) => ({
    id: medication.id,
    patientName: medication.patient_name,
    medicationName: medication.medication_name,
    dosage: medication.dosage,
    route: medication.route,
    scheduledAt: medication.scheduled_at,
  }));

  response.json(result);
});

// ============================================================
// PASSO 3 — POST /api/medications
//   valide patientName, medicationName, dosage, route, scheduledAt
//   INSERT parametrizado -> responda 201 com o registro criado
// ============================================================

app.post("/api/medications", (request, response) => {
  const {
    patientName,
    medicationName,
    dosage,
    route,
    scheduledAt,
  } = request.body;

  // Validação dos campos obrigatórios
  if (
    typeof patientName !== "string" ||
    !patientName.trim() ||
    typeof medicationName !== "string" ||
    !medicationName.trim() ||
    typeof dosage !== "string" ||
    !dosage.trim() ||
    typeof route !== "string" ||
    !route.trim() ||
    typeof scheduledAt !== "string" ||
    !scheduledAt.trim()
  ) {
    return response.status(400).json({
      error: "Todos os campos são obrigatórios.",
    });
  }

  const result = db
    .prepare(`
      INSERT INTO medication_orders (
        patient_name,
        medication_name,
        dosage,
        route,
        scheduled_at
      )
      VALUES (?, ?, ?, ?, ?)
    `)
    .run(
      patientName.trim(),
      medicationName.trim(),
      dosage.trim(),
      route.trim(),
      scheduledAt.trim()
    );

  const medication = db
    .prepare(`
      SELECT
        id,
        patient_name,
        medication_name,
        dosage,
        route,
        scheduled_at
      FROM medication_orders
      WHERE id = ?
    `)
    .get(result.lastInsertRowid) as {
      id: number;
      patient_name: string;
      medication_name: string;
      dosage: string;
      route: string;
      scheduled_at: string;
    };

  return response.status(201).json({
    id: medication.id,
    patientName: medication.patient_name,
    medicationName: medication.medication_name,
    dosage: medication.dosage,
    route: medication.route,
    scheduledAt: medication.scheduled_at,
  });
});

// ============================================================
// PASSO 4 — GET /api/medications/:id
//   db.prepare("SELECT ... WHERE id = ?").get(id)
//   undefined -> 404
// ============================================================

app.get("/api/medications/:id", (request, response) => {
  const id = Number(request.params.id);

  if (!Number.isInteger(id)) {
    return response.status(400).json({
      error: "ID inválido.",
    });
  }

  const medication = db
    .prepare(`
      SELECT
        id,
        patient_name,
        medication_name,
        dosage,
        route,
        scheduled_at
      FROM medication_orders
      WHERE id = ?
    `)
    .get(id) as
    | {
        id: number;
        patient_name: string;
        medication_name: string;
        dosage: string;
        route: string;
        scheduled_at: string;
      }
    | undefined;

  if (!medication) {
    return response.status(404).json({
      error: "Medicação não encontrada.",
    });
  }

  return response.json({
    id: medication.id,
    patientName: medication.patient_name,
    medicationName: medication.medication_name,
    dosage: medication.dosage,
    route: medication.route,
    scheduledAt: medication.scheduled_at,
  });
});

// ============================================================
// PASSO 5 — DELETE /api/medications/:id
//   db.prepare("DELETE FROM medication_orders WHERE id = ?").run(id)
//   responda 204, sem corpo
// ============================================================

app.delete("/api/medications/:id", (request, response) => {
  const id = Number(request.params.id);

  if (!Number.isInteger(id)) {
    return response.status(400).json({
      error: "ID inválido.",
    });
  }

  db.prepare(`
    DELETE FROM medication_orders
    WHERE id = ?
  `).run(id);

  return response.status(204).send();
});

app.listen(PORT, () => {
  console.log(`Painel de Medicacao no ar em http://localhost:${PORT}`);
});

/**
 * ============================================================
 * RENDERIZAÇÃO
 * ------------------------------------------------------------
 * Desenha o estado na tela. Não decide nada. Mesmo padrão do
 * Mini-Prontuário.
 * ============================================================
 */

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatDateTime(isoDateTime) {
  const [datePart, timePart] = isoDateTime.split("T");
  const [year, month, day] = datePart.split("-");
  return `${day}/${month}/${year} às ${timePart}`;
}

function medicationCardTemplate(med) {
  return `
    <li class="medication-card" data-medication-id="${med.id}" role="button" tabindex="0">
      <h2 class="medication-card__name">${escapeHtml(med.medicationName)} — ${escapeHtml(med.dosage)}</h2>
      <p class="medication-card__meta">${escapeHtml(med.patientName)}</p>
      <p class="medication-card__meta">${escapeHtml(med.route)} · ${formatDateTime(med.scheduledAt)}</p>
    </li>
  `;
}

function emptyStateTemplate() {
  return `
    <li>
      <div class="empty-state">
        <p class="empty-state__title">Nada por aqui</p>
        <p class="m-0">Nenhuma prescrição cadastrada ainda.</p>
      </div>
    </li>
  `;
}

// ============================================================
// PASSO 2 — implemente renderMedicationList(medications, container)
//   vazio -> emptyStateTemplate(); senão -> map + join('') com medicationCardTemplate
// ============================================================

export function renderMedicationList(medications, container) {

  if (medications.length === 0) {

    container.innerHTML = emptyStateTemplate();

    return;

  }

  container.innerHTML = medications
    .map(medicationCardTemplate)
    .join("");

}

export function renderCounter(count, container) {
  container.textContent = `${count} prescrição(ões) no painel`;
}

export function renderLoading(container) {
  container.innerHTML = `<li><div class="empty-state"><p class="empty-state__title">Carregando…</p></div></li>`;
}

export function renderError(message, container) {
  container.innerHTML = `<li><div class="empty-state"><p class="empty-state__title">Algo deu errado</p><p class="m-0">${escapeHtml(message)}</p></div></li>`;
}

// ============================================================
// PASSO 4 — implemente renderDetail(state, container)
//   sem selectedMedication -> container.hidden = true; container.innerHTML = ""
//   com selectedMedication -> desenhe nome, paciente, dosagem, via, horário,
//   observações (se houver) e um botão <button id="remove-button">Suspender</button>
//   dica: veja o padrão renderDetail do Mini-Prontuário (gabarito da Atividade 01)
// ============================================================

export function renderDetail(state, container) {

  if (!state.selectedMedication) {

    container.hidden = true;

    container.innerHTML = "";

    return;

  }

  container.hidden = false;

  const medication = state.selectedMedication;

  const observations = medication.observations
    ? `
      <div>
        <p class="detail-panel__label">Observações</p>
        <p class="m-0">${escapeHtml(medication.observations)}</p>
      </div>
    `
    : "";

  container.innerHTML = `

    <div class="detail-panel__header">

      <div>

        <p class="detail-panel__eyebrow">Prescrição</p>

        <h2 class="detail-panel__title">
          ${escapeHtml(medication.medicationName)}
        </h2>

      </div>

      <button
        id="remove-button"
        class="btn btn-danger btn-sm"
        type="button"
      >
        Suspender
      </button>

    </div>

    <div class="detail-panel__form">

      <div>
        <p class="form-label">Paciente</p>
        <p class="m-0">${escapeHtml(medication.patientName)}</p>
      </div>

      <div>
        <p class="form-label">Dosagem</p>
        <p class="m-0">${escapeHtml(medication.dosage)}</p>
      </div>

      <div>
        <p class="form-label">Via</p>
        <p class="m-0">${escapeHtml(medication.route)}</p>
      </div>

      <div>
        <p class="form-label">Horário</p>
        <p class="m-0">${formatDateTime(medication.scheduledAt)}</p>
      </div>

      ${observations}

    </div>

  `;

}

/**
 * ============================================================
 * ORQUESTRAÇÃO
 * ------------------------------------------------------------
 * evento -> ação -> estado -> render -> tela. Sempre nesse sentido.
 * ============================================================
 */
import { listMedications, createMedication, getMedication, removeMedication } from "./api.js";
import { subscribe, getState, setMedications, addMedication, selectMedication, removeMedicationFromState } from "./state.js";
import { renderCounter, renderLoading, renderError, renderMedicationList, renderDetail } from "./render.js";

const medicationListElement = document.querySelector("#medication-list");
const resultCounterElement = document.querySelector("#result-counter");
const detailPanelElement = document.querySelector("#detail-panel");

const patientNameInput = document.querySelector("#patient-name-input");
const medicationNameInput = document.querySelector("#medication-name-input");
const dosageInput = document.querySelector("#dosage-input");
const routeInput = document.querySelector("#route-input");
const scheduledAtInput = document.querySelector("#scheduled-at-input");
const notesInput = document.querySelector("#notes-input");
const saveButton = document.querySelector("#save-button");
const formFeedbackElement = document.querySelector("#form-feedback");

/** A única função que desenha a tela inteira. */
function renderApp(state) {
  if (state.errorMessage) {
    renderError(state.errorMessage, medicationListElement);
    resultCounterElement.textContent = "";
    return;
  }
  if (state.isLoading) {
    renderLoading(medicationListElement);
    resultCounterElement.textContent = "";
    return;
  }

  // PASSO 2: chame renderMedicationList aqui
  renderMedicationList(state.medications, medicationListElement);
  // PASSO 4: chame renderDetail(state, detailPanelElement) aqui
  renderDetail(state, detailPanelElement);

  renderCounter(state.medications.length, resultCounterElement);
}

subscribe(renderApp);

// ============================================================
// PASSO 2 — carga inicial
async function start() {
  renderApp(getState());
  try {
    const medications = await listMedications();
    setMedications(medications);
  } catch (error) {
    setError(error.message);
  }
}
start();
// ============================================================


// ============================================================
// PASSO 3 — clique em "Cadastrar prescrição"
//   ler os inputs, chamar createMedication(), addMedication(),
//   limpar o formulário, mostrar feedback de sucesso/erro
// ============================================================


saveButton.addEventListener("click", async () => {

  formFeedbackElement.textContent = "";

  const medication = {
    patientName: patientNameInput.value.trim(),
    medicationName: medicationNameInput.value.trim(),
    dosage: dosageInput.value.trim(),
    route: routeInput.value.trim(),
    scheduledAt: scheduledAtInput.value,
    observations: notesInput.value.trim(),
  };

  try {

    saveButton.disabled = true;

    const createdMedication = await createMedication(medication);

    addMedication(createdMedication);

    patientNameInput.value = "";
    medicationNameInput.value = "";
    dosageInput.value = "";
    routeInput.value = "";
    scheduledAtInput.value = "";
    notesInput.value = "";

    formFeedbackElement.textContent =
      "Prescrição cadastrada com sucesso.";

  } catch (error) {

    formFeedbackElement.textContent =
      error instanceof Error
        ? error.message
        : "Não foi possível cadastrar a prescrição.";

  } finally {

    saveButton.disabled = false;

  }

});

// ============================================================
// PASSO 4 — clique num cartão da lista (delegação de evento no <ul>)
//   event.target.closest('[data-medication-id]') -> selectMedication(id)
//   -> buscar o detalhe com getMedication(id) -> tratar 404
// ============================================================


medicationListElement.addEventListener("click", async (event) => {

  const card = event.target.closest("[data-medication-id]");

  if (!card) {
    return;
  }

  const id = Number(card.dataset.medicationId);

  selectMedication(id);

  try {

    const medication = await getMedication(id);

    /*
     * O estado utiliza selectedMedication como um valor
     * derivado de medications. Portanto, neste fluxo,
     * basta garantir que o registro selecionado esteja na
     * lista.
     *
     * Se a API retornar o registro atualizado, substituímos
     * a versão existente na lista.
     */

    const currentState = getState();

    const medications = currentState.medications.map((item) =>
      item.id === medication.id
        ? medication
        : item
    );

    setMedications(medications);

    selectMedication(id);

  } catch (error) {

    setDetailError(
      error instanceof Error
        ? error.message
        : "Não foi possível carregar a prescrição."
    );

  }

});

// ============================================================
// PASSO 5 — clique em "Suspender" dentro do painel de detalhe
//   (delegação de evento no #detail-panel, já que ele é redesenhado)
//   removeMedication(id) -> removeMedicationFromState(id)
// ============================================================

detailPanelElement.addEventListener("click", async (event) => {

  const removeButton = event.target.closest("#remove-button");

  if (!removeButton) {
    return;
  }

  const state = getState();

  if (!state.selectedMedication) {
    return;
  }

  const id = state.selectedMedication.id;

  try {

    removeButton.disabled = true;

    await removeMedication(id);

    removeMedicationFromState(id);

  } catch (error) {

    setDetailError(
      error instanceof Error
        ? error.message
        : "Não foi possível suspender a prescrição."
    );

  }

});
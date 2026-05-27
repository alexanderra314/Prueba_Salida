(() => {
  "use strict";

  const SESSION_KEY = "bootcamp_test_active_session_v1";
  const ADMIN_SESSION_KEY = "bootcamp_admin_session_v1";
  const THEME_KEY = "bootcamp_theme_v1";
  const PER_PAGE = 5;

  const state = {
    user: null,
    preparedQuestions: [],
    answers: [],
    page: 0,
    startedAt: 0,
    endsAt: null,
    timerInterval: null,
    submitted: false,
    examId: null,
    timerEnabled: false,
    timerMinutes: 60,
    userId: null,
  };

  const el = {
    welcomeSection: document.getElementById("welcomeSection"),
    examSection: document.getElementById("examSection"),
    resultSection: document.getElementById("resultSection"),
    adminLoginSection: document.getElementById("adminLoginSection"),
    adminSection: document.getElementById("adminSection"),
    startForm: document.getElementById("startForm"),
    fullName: document.getElementById("fullName"),
    idNumber: document.getElementById("idNumber"),
    email: document.getElementById("email"),
    adminAccessBtn: document.getElementById("adminAccessBtn"),
    adminBackBtn: document.getElementById("adminBackBtn"),
    backHomeBtn: document.getElementById("backHomeBtn"),
    progressLabel: document.getElementById("progressLabel"),
    answeredCounter: document.getElementById("answeredCounter"),
    progressBar: document.getElementById("progressBar"),
    timerLabel: document.getElementById("timerLabel"),
    questionsContainer: document.getElementById("questionsContainer"),
    prevBtn: document.getElementById("prevBtn"),
    nextBtn: document.getElementById("nextBtn"),
    submitBtn: document.getElementById("submitBtn"),
    resultScore: document.getElementById("resultScore"),
    resultCorrect: document.getElementById("resultCorrect"),
    resultIncorrect: document.getElementById("resultIncorrect"),
    resultPercent: document.getElementById("resultPercent"),
    resultMessage: document.getElementById("resultMessage"),
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    loader: document.getElementById("loader"),
    toastContainer: document.getElementById("toastContainer"),
    confirmModal: document.getElementById("confirmModal"),
    confirmTitle: document.getElementById("confirmTitle"),
    confirmText: document.getElementById("confirmText"),
    confirmCancelBtn: document.getElementById("confirmCancelBtn"),
    confirmAcceptBtn: document.getElementById("confirmAcceptBtn"),
  };

  function setTheme(mode) {
    document.body.classList.toggle("dark", mode === "dark");
    el.themeToggleBtn.textContent = mode === "dark" ? "Modo claro" : "Modo oscuro";
    localStorage.setItem(THEME_KEY, mode);
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    const preferredDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    setTheme(saved || (preferredDark ? "dark" : "light"));
  }

  function showLoader(show) {
    el.loader.classList.toggle("hidden", !show);
  }

  function showToast(message, type = "info") {
    const node = document.createElement("div");
    node.className = `toast toast-${type}`;
    node.textContent = message;
    el.toastContainer.appendChild(node);
    requestAnimationFrame(() => node.classList.add("show"));
    setTimeout(() => {
      node.classList.remove("show");
      setTimeout(() => node.remove(), 250);
    }, 2800);
  }

  function showSection(section) {
    [el.welcomeSection, el.examSection, el.resultSection, el.adminLoginSection, el.adminSection].forEach((item) => {
      item.classList.add("hidden");
      item.classList.remove("active");
    });
    section.classList.remove("hidden");
    section.classList.add("active");
  }

  function validateStartForm() {
    const name = el.fullName.value.trim();
    const idNumber = el.idNumber.value.trim();
    const email = el.email.value.trim();

    let valid = true;
    clearFieldErrors(el.startForm);

    if (!name) {
      setFieldError(el.fullName, "El nombre es obligatorio");
      valid = false;
    }

    if (!/^\d+$/.test(idNumber)) {
      setFieldError(el.idNumber, "La cedula solo acepta numeros");
      valid = false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFieldError(el.email, "Correo no valido");
      valid = false;
    }

    return valid;
  }

  function setFieldError(input, message) {
    const field = input.closest(".field");
    if (!field) return;
    field.classList.add("has-error");
    const small = field.querySelector(".error-text");
    if (small) small.textContent = message;
  }

  function clearFieldErrors(form) {
    form.querySelectorAll(".field").forEach((field) => {
      field.classList.remove("has-error");
      const small = field.querySelector(".error-text");
      if (small) small.textContent = "";
    });
  }

  function shuffleArray(source) {
    const arr = [...source];
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function prepareQuestions(rawQuestions) {
    return shuffleArray(rawQuestions).map((q) => {
      const optionOrder = shuffleArray(q.options);
      return {
        id: q.id,
        prompt: q.question,
        options: optionOrder,
        correctAnswer: q.answer,
      };
    });
  }

  function formatDuration(seconds) {
    const sec = Math.max(0, Math.floor(seconds));
    const mm = String(Math.floor(sec / 60)).padStart(2, "0");
    const ss = String(sec % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  }

  function persistSession() {
    const payload = {
      user: state.user,
      preparedQuestions: state.preparedQuestions,
      answers: state.answers,
      page: state.page,
      startedAt: state.startedAt,
      endsAt: state.endsAt,
      submitted: state.submitted,
      examId: state.examId,
      userId: state.userId,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(payload));
  }

  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
  }

  function restoreSession() {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return false;

    let session;
    try {
      session = JSON.parse(raw);
    } catch {
      return false;
    }

    if (!session || session.submitted) return false;
    if (!session.user || !Array.isArray(session.preparedQuestions) || !Array.isArray(session.answers)) return false;

    state.user = session.user;
    state.preparedQuestions = session.preparedQuestions;
    state.answers = session.answers;
    state.page = session.page || 0;
    state.startedAt = session.startedAt;
    state.endsAt = session.endsAt;
    state.submitted = false;
    state.examId = session.examId;
    state.userId = session.userId;

    renderExam();
    showSection(el.examSection);
    startTimerIfNeeded();
    showToast("Sesion restaurada", "info");
    return true;
  }

  function updateProgress() {
    const total = state.preparedQuestions.length;
    const answered = state.answers.filter(Boolean).length;
    const start = state.page * PER_PAGE;
    const current = Math.min(total, start + 1);

    el.progressLabel.textContent = `Pregunta ${current} de ${total}`;
    el.answeredCounter.textContent = `Respondidas: ${answered} / ${total}`;

    const percent = total ? Math.round((answered / total) * 100) : 0;
    el.progressBar.style.width = `${percent}%`;

    el.prevBtn.disabled = state.page === 0;
    el.nextBtn.disabled = start + PER_PAGE >= total;
  }

  function renderExam() {
    const start = state.page * PER_PAGE;
    const end = Math.min(start + PER_PAGE, state.preparedQuestions.length);
    const subset = state.preparedQuestions.slice(start, end);

    el.questionsContainer.innerHTML = "";

    subset.forEach((question, offset) => {
      const index = start + offset;
      const card = document.createElement("article");
      card.className = "question-card";

      const title = document.createElement("h3");
      title.textContent = `${index + 1}. ${question.prompt}`;
      card.appendChild(title);

      const optionsWrap = document.createElement("div");
      optionsWrap.className = "options-wrap";

      question.options.forEach((option, optIndex) => {
        const id = `q${index}_o${optIndex}`;

        const label = document.createElement("label");
        label.className = "option-item";
        label.htmlFor = id;

        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = `question_${index}`;
        radio.id = id;
        radio.value = option;
        radio.checked = state.answers[index] === option;
        radio.disabled = state.submitted;

        radio.addEventListener("change", () => {
          state.answers[index] = option;
          persistSession();
          updateProgress();
        });

        const span = document.createElement("span");
        span.textContent = option;

        label.appendChild(radio);
        label.appendChild(span);
        optionsWrap.appendChild(label);
      });

      card.appendChild(optionsWrap);
      el.questionsContainer.appendChild(card);
    });

    updateProgress();
  }

  function startTimerIfNeeded() {
    clearInterval(state.timerInterval);
    state.timerInterval = null;

    if (!state.endsAt) {
      el.timerLabel.classList.add("hidden");
      return;
    }

    el.timerLabel.classList.remove("hidden");

    const tick = () => {
      const remaining = Math.floor((state.endsAt - Date.now()) / 1000);
      el.timerLabel.textContent = `Tiempo: ${formatDuration(remaining)}`;

      if (remaining <= 0) {
        clearInterval(state.timerInterval);
        state.submitted = true;
        autoSubmit("El tiempo termino. Envio automatico.");
      }
    };

    tick();
    state.timerInterval = setInterval(tick, 1000);
  }

  function getPerformanceMessage(percent) {
    if (percent >= 90) return "Rendimiento excelente. Perfil listo para etapa avanzada.";
    if (percent >= 75) return "Muy buen resultado. Mantienes una base solida.";
    if (percent >= 60) return "Buen avance. Te recomendamos reforzar algunos temas.";
    return "Necesitas mas practica. Revisa fundamentos y vuelve a intentarlo cuando el admin habilite un nuevo intento.";
  }

  function computeResult() {
    let correct = 0;
    state.preparedQuestions.forEach((question, index) => {
      if (state.answers[index] === question.correctAnswer) correct += 1;
    });

    const total = state.preparedQuestions.length;
    const incorrect = total - correct;
    const percent = Math.round((correct / total) * 100);
    const score = Math.round(percent);

    return { correct, incorrect, percent, score };
  }

  async function submitResultToServer(resultMetrics, forced) {
    const now = new Date();
    const elapsedSeconds = Math.floor((Date.now() - state.startedAt) / 1000);

    const payload = {
      documentNumber: state.user.idNumber,
      examId: state.examId,
      score: resultMetrics.score,
      correctAnswers: resultMetrics.correct,
      incorrectAnswers: resultMetrics.incorrect,
      percentage: resultMetrics.percent,
      totalQuestions: state.preparedQuestions.length,
      startedAt: new Date(state.startedAt).toISOString(),
      finishedAt: now.toISOString(),
      totalTimeSeconds: elapsedSeconds,
      forcedSubmit: forced,
    };

    try {
      const res = await fetch("/api/results/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        showToast(data.error || "Error al guardar resultado", "error");
      }
    } catch {
      showToast("Error de conexion al guardar resultado", "error");
    }
  }

  function showResult(resultMetrics) {
    el.resultScore.textContent = `${resultMetrics.score} / 100`;
    el.resultCorrect.textContent = String(resultMetrics.correct);
    el.resultIncorrect.textContent = String(resultMetrics.incorrect);
    el.resultPercent.textContent = `${resultMetrics.percent}%`;
    el.resultMessage.textContent = getPerformanceMessage(resultMetrics.percent);
    showSection(el.resultSection);
  }

  async function finalizeSubmission(forced = false) {
    if (state.submitted && !forced) return;

    state.submitted = true;
    clearInterval(state.timerInterval);

    const resultMetrics = computeResult();
    showLoader(true);
    await submitResultToServer(resultMetrics, forced);
    showLoader(false);
    clearSession();
    showResult(resultMetrics);
  }

  function autoSubmit(message) {
    showToast(message, "warning");
    finalizeSubmission(true);
  }

  function requestConfirm(title, text, onAccept) {
    el.confirmTitle.textContent = title;
    el.confirmText.textContent = text;

    if (typeof el.confirmModal.showModal === "function") {
      el.confirmModal.showModal();
    }

    const close = () => {
      if (typeof el.confirmModal.close === "function") el.confirmModal.close();
      el.confirmCancelBtn.removeEventListener("click", onCancel);
      el.confirmAcceptBtn.removeEventListener("click", onOk);
    };

    const onCancel = () => close();
    const onOk = () => {
      close();
      onAccept();
    };

    el.confirmCancelBtn.addEventListener("click", onCancel);
    el.confirmAcceptBtn.addEventListener("click", onOk);
  }

  async function startTestFlow() {
    if (!validateStartForm()) {
      showToast("Corrige los campos marcados", "error");
      return;
    }

    const user = {
      name: el.fullName.value.trim(),
      idNumber: el.idNumber.value.trim(),
      email: el.email.value.trim().toLowerCase(),
    };

    showLoader(true);

    try {
      const regRes = await fetch("/api/users/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: user.name,
          documentNumber: user.idNumber,
          email: user.email,
        }),
      });

      if (!regRes.ok) {
        const data = await regRes.json();
        showToast(data.error || "Error al registrar usuario", "error");
        showLoader(false);
        return;
      }

      const valRes = await fetch("/api/users/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentNumber: user.idNumber }),
      });

      const valData = await valRes.json();

      if (!valData.canStart) {
        showToast(valData.reason || "No puedes iniciar el examen", "error");
        showLoader(false);
        return;
      }

      const examRes = await fetch("/api/exams/questions");
      const examData = await examRes.json();

      if (!examData.questions || examData.questions.length === 0) {
        showToast("No hay preguntas configuradas", "error");
        showLoader(false);
        return;
      }

      const preparedQuestions = prepareQuestions(examData.questions);
      const startedAt = Date.now();

      state.user = user;
      state.preparedQuestions = preparedQuestions;
      state.answers = new Array(preparedQuestions.length).fill(null);
      state.page = 0;
      state.startedAt = startedAt;
      state.submitted = false;
      state.examId = examData.exam.id;
      state.userId = valData.userId;

      if (valData.timerEnabled) {
        const minutes = valData.timerMinutes || 60;
        state.endsAt = startedAt + minutes * 60 * 1000;
      } else {
        state.endsAt = null;
      }

      persistSession();
      renderExam();
      startTimerIfNeeded();
      showSection(el.examSection);
      showToast("Examen iniciado", "success");
    } catch {
      showToast("Error de conexion. Intenta de nuevo.", "error");
    } finally {
      showLoader(false);
    }
  }

  function handleSubmitAttempt() {
    if (state.submitted) return;

    const unanswered = state.answers
      .map((answer, index) => ({ answer, index }))
      .filter((item) => !item.answer);

    if (unanswered.length > 0) {
      const firstPending = unanswered[0].index;
      state.page = Math.floor(firstPending / PER_PAGE);
      renderExam();
      showToast("Debes responder todas las preguntas antes de enviar", "warning");
      return;
    }

    requestConfirm(
      "Enviar examen",
      "Esta accion finaliza tu intento y no podras modificar respuestas. Deseas continuar?",
      () => finalizeSubmission(false)
    );
  }

  function bindEvents() {
    el.startForm.addEventListener("submit", (event) => {
      event.preventDefault();
      startTestFlow();
    });

    el.prevBtn.addEventListener("click", () => {
      if (state.page > 0) {
        state.page -= 1;
        persistSession();
        renderExam();
      }
    });

    el.nextBtn.addEventListener("click", () => {
      const maxPage = Math.floor((state.preparedQuestions.length - 1) / PER_PAGE);
      if (state.page < maxPage) {
        state.page += 1;
        persistSession();
        renderExam();
      }
    });

    el.submitBtn.addEventListener("click", handleSubmitAttempt);

    el.adminAccessBtn.addEventListener("click", () => {
      const isAdminSession = localStorage.getItem(ADMIN_SESSION_KEY) === "1";
      showSection(isAdminSession ? el.adminSection : el.adminLoginSection);
      window.dispatchEvent(new CustomEvent("bootcamp:admin-open"));
    });

    el.adminBackBtn.addEventListener("click", () => {
      showSection(el.welcomeSection);
    });

    el.backHomeBtn.addEventListener("click", () => {
      showSection(el.welcomeSection);
      el.startForm.reset();
      clearFieldErrors(el.startForm);
    });

    el.themeToggleBtn.addEventListener("click", () => {
      const dark = document.body.classList.contains("dark");
      setTheme(dark ? "light" : "dark");
    });
  }

  async function ensureSeeded() {
    try {
      const res = await fetch("/api/seed", { method: "POST" });
      await res.json();
    } catch {
      // seed endpoint may fail if already seeded, that's fine
    }
  }

  async function init() {
    initTheme();
    bindEvents();

    await ensureSeeded();

    if (!restoreSession()) {
      showSection(el.welcomeSection);
    }

    showLoader(false);
  }

  window.bootcampCore = {
    SESSION_KEY,
    ADMIN_SESSION_KEY,
    showToast,
    showLoader,
    formatDuration,
  };

  document.addEventListener("DOMContentLoaded", init);
})();

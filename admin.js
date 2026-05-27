(() => {
  "use strict";

  const ADMIN_USER = "admin";
  const ADMIN_PASS = "admin123";
  const PAGE_SIZE = 10;

  let sortKey = "date";
  let sortDir = "desc";
  let currentPage = 1;
  let totalPages = 1;

  const el = {
    welcomeSection: document.getElementById("welcomeSection"),
    adminLoginSection: document.getElementById("adminLoginSection"),
    adminSection: document.getElementById("adminSection"),
    adminLoginForm: document.getElementById("adminLoginForm"),
    adminUser: document.getElementById("adminUser"),
    adminPass: document.getElementById("adminPass"),
    adminLogoutBtn: document.getElementById("adminLogoutBtn"),

    quickMetrics: document.getElementById("quickMetrics"),
    resultsChart: document.getElementById("resultsChart"),

    cfgTimerEnabled: document.getElementById("cfgTimerEnabled"),
    cfgEnableUserExam: document.getElementById("cfgEnableUserExam"),
    cfgUserId: document.getElementById("cfgUserId"),
    cfgUserMinutes: document.getElementById("cfgUserMinutes"),
    cfgSaveMinutesBtn: document.getElementById("cfgSaveMinutesBtn"),
    cfgToggleExamBtn: document.getElementById("cfgToggleExamBtn"),
    cfgBlockUserBtn: document.getElementById("cfgBlockUserBtn"),
    cfgResetAttemptsBtn: document.getElementById("cfgResetAttemptsBtn"),

    searchInput: document.getElementById("searchInput"),
    dateFrom: document.getElementById("dateFrom"),
    dateTo: document.getElementById("dateTo"),
    applyFiltersBtn: document.getElementById("applyFiltersBtn"),
    exportExcelBtn: document.getElementById("exportExcelBtn"),

    resultsTableBody: document.querySelector("#resultsTable tbody"),
    resultsTableHeaders: Array.from(document.querySelectorAll("#resultsTable th[data-sort]")),
    pagePrevBtn: document.getElementById("pagePrevBtn"),
    pageNextBtn: document.getElementById("pageNextBtn"),
    pageInfo: document.getElementById("pageInfo"),
  };

  function setFieldError(input, message) {
    const field = input.closest(".field");
    if (!field) return;
    field.classList.add("has-error");
    const small = field.querySelector(".error-text");
    if (small) small.textContent = message;
  }

  function clearFieldError(input) {
    const field = input.closest(".field");
    if (!field) return;
    field.classList.remove("has-error");
    const small = field.querySelector(".error-text");
    if (small) small.textContent = "";
  }

  function showAdminPanel() {
    el.adminLoginSection.classList.add("hidden");
    el.adminSection.classList.remove("hidden");
    refreshAll();
  }

  function showWelcome() {
    el.adminSection.classList.add("hidden");
    el.adminLoginSection.classList.add("hidden");
    el.welcomeSection.classList.remove("hidden");
  }

  function isAdminActive() {
    return localStorage.getItem(window.bootcampCore.ADMIN_SESSION_KEY) === "1";
  }

  function formatDate(value) {
    const dt = new Date(value);
    if (Number.isNaN(dt.getTime())) return "-";
    return dt.toLocaleString("es-CO", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  async function fetchResults() {
    const search = el.searchInput.value.trim();
    const dateFrom = el.dateFrom.value;
    const dateTo = el.dateTo.value;

    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    params.set("page", String(currentPage));
    params.set("pageSize", String(PAGE_SIZE));
    params.set("sortBy", sortKey);
    params.set("sortDir", sortDir);

    try {
      const res = await fetch(`/api/results/list?${params}`);
      return await res.json();
    } catch {
      window.bootcampCore.showToast("Error al cargar resultados", "error");
      return { rows: [], total: 0, page: 1, totalPages: 1 };
    }
  }

  async function renderTable() {
    const data = await fetchResults();
    const rows = data.rows || [];
    totalPages = data.totalPages || 1;

    if (currentPage > totalPages) currentPage = totalPages;

    el.resultsTableBody.innerHTML = "";

    if (rows.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 7;
      td.textContent = "Sin resultados para los filtros actuales.";
      tr.appendChild(td);
      el.resultsTableBody.appendChild(tr);
    } else {
      rows.forEach((item) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>${escapeHtml(item.name)}</td>
          <td>${escapeHtml(item.idNumber)}</td>
          <td>${escapeHtml(item.email)}</td>
          <td>${escapeHtml(formatDate(item.date))}</td>
          <td>${escapeHtml(String(item.score))}</td>
          <td>${escapeHtml(String(Math.round(item.percent)))}%</td>
          <td>${escapeHtml(window.bootcampCore.formatDuration(item.timeUsed || 0))}</td>
        `;
        el.resultsTableBody.appendChild(tr);
      });
    }

    el.pageInfo.textContent = `Pagina ${currentPage} de ${totalPages}`;
    el.pagePrevBtn.disabled = currentPage <= 1;
    el.pageNextBtn.disabled = currentPage >= totalPages;
  }

  async function renderMetrics() {
    try {
      const res = await fetch("/api/results/stats");
      const stats = await res.json();

      const cards = [
        { label: "Intentos", value: stats.total },
        { label: "Promedio", value: `${stats.avgScore}/100` },
        { label: "Aprobacion", value: `${stats.passRate}%` },
        { label: "Usuarios bloqueados", value: stats.blockedCount },
      ];

      el.quickMetrics.innerHTML = cards
        .map((card) => `<article class="metric-card"><p>${card.label}</p><h3>${card.value}</h3></article>`)
        .join("");
    } catch {
      window.bootcampCore.showToast("Error al cargar metricas", "error");
    }
  }

  async function renderChart() {
    try {
      const res = await fetch("/api/results/chart");
      const buckets = await res.json();

      const canvas = el.resultsChart;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth || 600;
      const height = canvas.height || 120;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const bucketData = [
        { label: "0-39", count: buckets["0-39"] || 0 },
        { label: "40-59", count: buckets["40-59"] || 0 },
        { label: "60-79", count: buckets["60-79"] || 0 },
        { label: "80-100", count: buckets["80-100"] || 0 },
      ];

      const max = Math.max(1, ...bucketData.map((b) => b.count));
      const chartTop = 8;
      const chartHeight = height - 30;
      const colWidth = width / bucketData.length;

      bucketData.forEach((bucket, index) => {
        const barHeight = (bucket.count / max) * chartHeight;
        const x = index * colWidth + colWidth * 0.2;
        const y = chartTop + (chartHeight - barHeight);
        const w = colWidth * 0.6;

        ctx.fillStyle = "rgba(10, 132, 255, 0.85)";
        ctx.fillRect(x, y, w, barHeight);

        ctx.fillStyle = "rgba(110, 130, 150, 0.95)";
        ctx.font = "12px Manrope";
        ctx.textAlign = "center";
        ctx.fillText(bucket.label, x + w / 2, height - 8);

        ctx.fillStyle = "rgba(31, 42, 55, 0.95)";
        ctx.fillText(String(bucket.count), x + w / 2, y - 4);
      });
    } catch {
      window.bootcampCore.showToast("Error al cargar grafico", "error");
    }
  }

  async function refreshConfigView() {
    try {
      const res = await fetch("/api/settings/global");
      const config = await res.json();
      el.cfgTimerEnabled.checked = Boolean(config.timerEnabled);
    } catch {
      // ignore
    }
  }

  async function refreshAll() {
    await Promise.all([refreshConfigView(), renderMetrics(), renderTable(), renderChart()]);
  }

  function updateSort(header) {
    const nextKey = header.dataset.sort;
    if (!nextKey) return;

    if (sortKey === nextKey) {
      sortDir = sortDir === "asc" ? "desc" : "asc";
    } else {
      sortKey = nextKey;
      sortDir = "asc";
    }

    currentPage = 1;
    renderTable();
  }

  async function upsertUserTime() {
    const userId = el.cfgUserId.value.trim();
    const minutes = Number(el.cfgUserMinutes.value);

    if (!/^\d+$/.test(userId)) {
      window.bootcampCore.showToast("Cedula invalida", "error");
      return;
    }

    if (!Number.isFinite(minutes) || minutes <= 0) {
      window.bootcampCore.showToast("Minutos invalidos", "error");
      return;
    }

    try {
      const res = await fetch("/api/settings/user-time", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentNumber: userId, timerMinutes: minutes }),
      });

      if (res.ok) {
        window.bootcampCore.showToast("Tiempo asignado", "success");
      } else {
        const data = await res.json();
        window.bootcampCore.showToast(data.error || "Error", "error");
      }
    } catch {
      window.bootcampCore.showToast("Error de conexion", "error");
    }
  }

  async function toggleUserExam() {
    const userId = el.cfgUserId.value.trim();
    if (!/^\d+$/.test(userId)) {
      window.bootcampCore.showToast("Ingresa una cedula valida", "error");
      return;
    }

    const enabled = Boolean(el.cfgEnableUserExam.checked);

    try {
      const res = await fetch("/api/settings/toggle-exam", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentNumber: userId, enabled }),
      });

      if (res.ok) {
        window.bootcampCore.showToast(enabled ? "Examen activado para usuario" : "Examen desactivado para usuario", "info");
      }
    } catch {
      window.bootcampCore.showToast("Error de conexion", "error");
    }
  }

  async function toggleUserBlocked() {
    const userId = el.cfgUserId.value.trim();
    if (!/^\d+$/.test(userId)) {
      window.bootcampCore.showToast("Ingresa una cedula valida", "error");
      return;
    }

    try {
      const valRes = await fetch("/api/users/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentNumber: userId }),
      });
      const valData = await valRes.json();

      const currentlyBlocked = valData.reason && valData.reason.includes("bloqueado");

      const res = await fetch("/api/users/block", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentNumber: userId, blocked: !currentlyBlocked }),
      });

      if (res.ok) {
        const data = await res.json();
        window.bootcampCore.showToast(data.blocked ? "Usuario bloqueado" : "Usuario desbloqueado", "warning");
        refreshAll();
      } else {
        const errData = await res.json();
        window.bootcampCore.showToast(errData.error || "Error", "error");
      }
    } catch {
      window.bootcampCore.showToast("Error de conexion", "error");
    }
  }

  async function resetAttemptsForUser() {
    const userId = el.cfgUserId.value.trim();
    if (!/^\d+$/.test(userId)) {
      window.bootcampCore.showToast("Ingresa una cedula valida", "error");
      return;
    }

    try {
      const res = await fetch("/api/users/reset-attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentNumber: userId }),
      });

      if (res.ok) {
        window.bootcampCore.showToast("Intentos reiniciados", "success");
        refreshAll();
      } else {
        const data = await res.json();
        window.bootcampCore.showToast(data.error || "Error", "error");
      }
    } catch {
      window.bootcampCore.showToast("Error de conexion", "error");
    }
  }

  async function saveTimerGlobalSetting() {
    try {
      await fetch("/api/settings/global", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timerEnabled: Boolean(el.cfgTimerEnabled.checked) }),
      });
      window.bootcampCore.showToast("Configuracion guardada", "success");
    } catch {
      window.bootcampCore.showToast("Error de conexion", "error");
    }
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  async function exportExcel() {
    const params = new URLSearchParams();
    const search = el.searchInput.value.trim();
    const dateFrom = el.dateFrom.value;
    const dateTo = el.dateTo.value;

    if (search) params.set("search", search);
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    params.set("page", "1");
    params.set("pageSize", "10000");
    params.set("sortBy", sortKey);
    params.set("sortDir", sortDir);

    try {
      const res = await fetch(`/api/results/list?${params}`);
      const data = await res.json();
      const rows = data.rows || [];

      if (rows.length === 0) {
        window.bootcampCore.showToast("No hay filas para exportar", "warning");
        return;
      }

      const bodyRows = rows
        .map(
          (row) => `
          <tr>
            <td>${escapeHtml(row.name)}</td>
            <td>${escapeHtml(row.idNumber)}</td>
            <td>${escapeHtml(row.email)}</td>
            <td>${escapeHtml(formatDate(row.date))}</td>
            <td>${escapeHtml(String(row.score))}</td>
            <td>${escapeHtml(String(Math.round(row.percent)))}%</td>
            <td>${escapeHtml(window.bootcampCore.formatDuration(row.timeUsed || 0))}</td>
          </tr>
        `
        )
        .join("");

      const html = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office"
              xmlns:x="urn:schemas-microsoft-com:office:excel"
              xmlns="http://www.w3.org/TR/REC-html40">
          <head>
            <meta charset="UTF-8" />
            <style>
              table { border-collapse: collapse; width: 100%; font-family: Arial, sans-serif; }
              th { background: #0a84ff; color: #fff; padding: 8px; border: 1px solid #d6deea; }
              td { padding: 8px; border: 1px solid #d6deea; }
              tr:nth-child(even) td { background: #f5f8fc; }
            </style>
          </head>
          <body>
            <table>
              <thead>
                <tr>
                  <th style="width:200px;">Nombre</th>
                  <th style="width:120px;">Cedula</th>
                  <th style="width:220px;">Correo</th>
                  <th style="width:170px;">Fecha</th>
                  <th style="width:100px;">Puntaje</th>
                  <th style="width:110px;">Porcentaje</th>
                  <th style="width:130px;">Tiempo usado</th>
                </tr>
              </thead>
              <tbody>${bodyRows}</tbody>
            </table>
          </body>
        </html>
      `;

      const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const datePart = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `reporte_test_${datePart}.xls`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      window.bootcampCore.showToast("Archivo Excel exportado", "success");
    } catch {
      window.bootcampCore.showToast("Error al exportar", "error");
    }
  }

  function bindAdminEvents() {
    el.adminLoginForm.addEventListener("submit", (event) => {
      event.preventDefault();
      clearFieldError(el.adminUser);
      clearFieldError(el.adminPass);

      const user = el.adminUser.value.trim();
      const pass = el.adminPass.value;

      let valid = true;
      if (!user) {
        setFieldError(el.adminUser, "Usuario requerido");
        valid = false;
      }
      if (!pass) {
        setFieldError(el.adminPass, "Contrasena requerida");
        valid = false;
      }
      if (!valid) return;

      if (user === ADMIN_USER && pass === ADMIN_PASS) {
        localStorage.setItem(window.bootcampCore.ADMIN_SESSION_KEY, "1");
        el.adminLoginForm.reset();
        showAdminPanel();
        window.bootcampCore.showToast("Sesion admin iniciada", "success");
      } else {
        window.bootcampCore.showToast("Credenciales invalidas", "error");
      }
    });

    el.adminLogoutBtn.addEventListener("click", () => {
      localStorage.removeItem(window.bootcampCore.ADMIN_SESSION_KEY);
      window.bootcampCore.showToast("Sesion cerrada", "info");
      showWelcome();
    });

    window.addEventListener("bootcamp:admin-open", () => {
      if (!isAdminActive()) return;
      showAdminPanel();
    });

    window.addEventListener("resize", () => {
      if (isAdminActive() && !el.adminSection.classList.contains("hidden")) {
        renderChart();
      }
    });

    el.cfgTimerEnabled.addEventListener("change", saveTimerGlobalSetting);
    el.cfgSaveMinutesBtn.addEventListener("click", upsertUserTime);
    el.cfgToggleExamBtn.addEventListener("click", toggleUserExam);
    el.cfgBlockUserBtn.addEventListener("click", toggleUserBlocked);
    el.cfgResetAttemptsBtn.addEventListener("click", resetAttemptsForUser);

    el.resultsTableHeaders.forEach((header) => {
      header.addEventListener("click", () => {
        updateSort(header);
      });
    });

    el.applyFiltersBtn.addEventListener("click", () => {
      currentPage = 1;
      refreshAll();
    });

    el.searchInput.addEventListener("input", () => {
      currentPage = 1;
      renderTable();
      renderMetrics();
      renderChart();
    });

    el.pagePrevBtn.addEventListener("click", () => {
      currentPage -= 1;
      renderTable();
    });

    el.pageNextBtn.addEventListener("click", () => {
      currentPage += 1;
      renderTable();
    });

    el.exportExcelBtn.addEventListener("click", exportExcel);
  }

  function init() {
    bindAdminEvents();
  }

  document.addEventListener("DOMContentLoaded", init);
})();

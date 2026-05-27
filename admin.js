(() => {
  "use strict";

  const ADMIN_USER = "admin";
  const ADMIN_PASS = "admin123";
  const PAGE_SIZE = 10;

  let sortKey = "date";
  let sortDir = "desc";
  let currentPage = 1;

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
    pageInfo: document.getElementById("pageInfo")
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

  function getStore() {
    return window.bootcampCore.getStore();
  }

  function saveStore(store) {
    window.bootcampCore.saveStore(store);
  }

  function formatDate(value) {
    const dt = new Date(value);
    if (Number.isNaN(dt.getTime())) return "-";
    return dt.toLocaleString("es-CO", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function compareValues(a, b, key) {
    const left = a[key];
    const right = b[key];

    if (key === "date") {
      return new Date(left).getTime() - new Date(right).getTime();
    }

    if (typeof left === "number" && typeof right === "number") {
      return left - right;
    }

    return String(left).localeCompare(String(right));
  }

  function getFilteredRows() {
    const store = getStore();
    const search = el.searchInput.value.trim().toLowerCase();
    const fromDate = el.dateFrom.value ? new Date(`${el.dateFrom.value}T00:00:00`).getTime() : null;
    const toDate = el.dateTo.value ? new Date(`${el.dateTo.value}T23:59:59`).getTime() : null;

    const filtered = store.results.filter((item) => {
      const haystack = `${item.name} ${item.idNumber} ${item.email}`.toLowerCase();
      const dt = new Date(item.date).getTime();

      const matchesSearch = !search || haystack.includes(search);
      const matchesFrom = !fromDate || dt >= fromDate;
      const matchesTo = !toDate || dt <= toDate;

      return matchesSearch && matchesFrom && matchesTo;
    });

    filtered.sort((a, b) => {
      const value = compareValues(a, b, sortKey);
      return sortDir === "asc" ? value : -value;
    });

    return filtered;
  }

  function renderTable() {
    const rows = getFilteredRows();
    const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;

    const start = (currentPage - 1) * PAGE_SIZE;
    const pageRows = rows.slice(start, start + PAGE_SIZE);

    el.resultsTableBody.innerHTML = "";

    if (pageRows.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 7;
      td.textContent = "Sin resultados para los filtros actuales.";
      tr.appendChild(td);
      el.resultsTableBody.appendChild(tr);
    } else {
      pageRows.forEach((item) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>${item.name}</td>
          <td>${item.idNumber}</td>
          <td>${item.email}</td>
          <td>${formatDate(item.date)}</td>
          <td>${item.score}</td>
          <td>${item.percent}%</td>
          <td>${window.bootcampCore.formatDuration(item.timeUsed || 0)}</td>
        `;
        el.resultsTableBody.appendChild(tr);
      });
    }

    el.pageInfo.textContent = `Pagina ${currentPage} de ${totalPages}`;
    el.pagePrevBtn.disabled = currentPage <= 1;
    el.pageNextBtn.disabled = currentPage >= totalPages;
  }

  function renderMetrics() {
    const store = getStore();
    const rows = getFilteredRows();

    const total = rows.length;
    const avgScore = total ? Math.round(rows.reduce((acc, row) => acc + Number(row.score || 0), 0) / total) : 0;
    const passCount = rows.filter((row) => Number(row.percent) >= 70).length;
    const passRate = total ? Math.round((passCount / total) * 100) : 0;
    const blockedCount = Object.values(store.config.blockedUsers).filter(Boolean).length;

    const cards = [
      { label: "Intentos", value: total },
      { label: "Promedio", value: `${avgScore}/100` },
      { label: "Aprobacion", value: `${passRate}%` },
      { label: "Usuarios bloqueados", value: blockedCount }
    ];

    el.quickMetrics.innerHTML = cards
      .map((card) => `<article class="metric-card"><p>${card.label}</p><h3>${card.value}</h3></article>`)
      .join("");
  }

  function renderChart() {
    const rows = getFilteredRows();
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

    const buckets = [
      { label: "0-39", count: 0 },
      { label: "40-59", count: 0 },
      { label: "60-79", count: 0 },
      { label: "80-100", count: 0 }
    ];

    rows.forEach((row) => {
      const p = Number(row.percent || 0);
      if (p < 40) buckets[0].count += 1;
      else if (p < 60) buckets[1].count += 1;
      else if (p < 80) buckets[2].count += 1;
      else buckets[3].count += 1;
    });

    const max = Math.max(1, ...buckets.map((b) => b.count));
    const chartTop = 8;
    const chartHeight = height - 30;
    const colWidth = width / buckets.length;

    buckets.forEach((bucket, index) => {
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
  }

  function refreshConfigView() {
    const store = getStore();
    el.cfgTimerEnabled.checked = Boolean(store.config.timerEnabled);
  }

  function refreshAll() {
    refreshConfigView();
    renderMetrics();
    renderTable();
    renderChart();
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

  function upsertUserTime() {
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

    const store = getStore();
    store.config.userTimes[userId] = minutes;
    saveStore(store);
    window.bootcampCore.showToast("Tiempo asignado", "success");
    refreshAll();
  }

  function toggleUserExam() {
    const userId = el.cfgUserId.value.trim();
    if (!/^\d+$/.test(userId)) {
      window.bootcampCore.showToast("Ingresa una cedula valida", "error");
      return;
    }

    const store = getStore();
    const nextValue = Boolean(el.cfgEnableUserExam.checked);
    store.config.userExamEnabled[userId] = nextValue;
    saveStore(store);
    window.bootcampCore.showToast(nextValue ? "Examen activado para usuario" : "Examen desactivado para usuario", "info");
  }

  function toggleUserBlocked() {
    const userId = el.cfgUserId.value.trim();
    if (!/^\d+$/.test(userId)) {
      window.bootcampCore.showToast("Ingresa una cedula valida", "error");
      return;
    }

    const store = getStore();
    const current = Boolean(store.config.blockedUsers[userId]);
    store.config.blockedUsers[userId] = !current;
    saveStore(store);
    window.bootcampCore.showToast(!current ? "Usuario bloqueado" : "Usuario desbloqueado", "warning");
    refreshAll();
  }

  function resetAttemptsForUser() {
    const userId = el.cfgUserId.value.trim();
    if (!/^\d+$/.test(userId)) {
      window.bootcampCore.showToast("Ingresa una cedula valida", "error");
      return;
    }

    const store = getStore();
    delete store.config.attemptsById[userId];
    store.results = store.results.filter((row) => row.idNumber !== userId);
    saveStore(store);

    const rawSession = localStorage.getItem(window.bootcampCore.SESSION_KEY);
    if (rawSession) {
      try {
        const active = JSON.parse(rawSession);
        if (active?.user?.idNumber === userId) {
          localStorage.removeItem(window.bootcampCore.SESSION_KEY);
        }
      } catch (error) {
        localStorage.removeItem(window.bootcampCore.SESSION_KEY);
      }
    }

    window.bootcampCore.showToast("Intentos reiniciados", "success");
    refreshAll();
  }

  function saveTimerGlobalSetting() {
    const store = getStore();
    store.config.timerEnabled = Boolean(el.cfgTimerEnabled.checked);
    saveStore(store);
    window.bootcampCore.showToast("Configuracion guardada", "success");
  }

  function getRowsForExport() {
    return getFilteredRows();
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function exportExcel() {
    const rows = getRowsForExport();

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
            <td>${escapeHtml(row.score)}</td>
            <td>${escapeHtml(row.percent)}%</td>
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

    window.addEventListener("bootcamp:store-updated", () => {
      if (isAdminActive() && !el.adminSection.classList.contains("hidden")) {
        refreshAll();
      }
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

// ======================================
// KONFIGURASI
// ======================================

const PIN_RAHASIA = "123456";

// Ganti jika kamu membuat New Deployment baru di Google Apps Script
const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbx4c6v3zybzW223bOz1mqc8iUr3tkhX_dnSauHWxP333Zg3zsYahB-vbdRUO6sgXhutjw/exec://script.google.com/macros/s/AKfycbzpcemNArazd67nAHjPZc9W0DLRbHAQu6Rn1UOTjHsxxzcjvShlLVUsRZTSa84QdMqW/exec";

// URL Google Spreadsheet
const GOOGLE_SHEET_URL = "https://docs.google.com/spreadsheets/d/1v6IUW5gdSc9HyQzGVHFErDnSWiKXlPO_vvP8sH8NX_c/edit";


// ======================================
// NAVIGASI
// ======================================

function showPage(pageId) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
  });

  const target = document.getElementById(pageId);
  if (!target) return;

  target.classList.add("active");
  window.scrollTo(0, 0);

  if (pageId === "websiteData") {
    loadExpenses();
  }
}

document.getElementById("enterButton")?.addEventListener("click", () => {
  showPage("login");
});

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});


// ======================================
// LOGIN PIN
// ======================================

function login() {
  const pinInput = document.getElementById("pinInput");
  const message = document.getElementById("pinMessage");
  const pin = pinInput ? pinInput.value : "";

  if (pin === PIN_RAHASIA) {
    if (message) message.textContent = "";
    if (pinInput) pinInput.value = "";
    showPage("dashboard");
  } else {
    if (message) message.textContent = "PIN tidak sesuai. Silakan coba lagi.";
    if (pinInput) pinInput.value = "";
  }
}

document.getElementById("loginButton")?.addEventListener("click", login);

document.getElementById("pinInput")?.addEventListener("keydown", event => {
  if (event.key === "Enter") login();
});

document.getElementById("logoutButton")?.addEventListener("click", () => {
  showPage("splash");
});


// ======================================
// TANGGAL & JAM OTOMATIS
// ======================================

function getLocalDate() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0")
  ].join("-");
}

function getLocalTime() {
  const now = new Date();
  return [
    String(now.getHours()).padStart(2, "0"),
    String(now.getMinutes()).padStart(2, "0")
  ].join(":");
}

const dateInput = document.getElementById("date");
const monthFilterInput = document.getElementById("monthFilter");

if (dateInput) dateInput.value = getLocalDate();
if (monthFilterInput) monthFilterInput.value = getLocalDate().substring(0, 7);


// ======================================
// FORMAT RUPIAH
// ======================================

function formatRupiah(value) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(Number(value) || 0);
}


// ======================================
// SIMPAN PENGELUARAN
// ======================================

document.getElementById("expenseForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const button = document.getElementById("saveButton");
  const message = document.getElementById("saveMessage");

  const expense = {
    tanggal: document.getElementById("date")?.value || "",
    jam: getLocalTime(),
    kategori: document.getElementById("category")?.value || "",
    nominal: Number(document.getElementById("amount")?.value),
    keterangan: (document.getElementById("description")?.value || "").trim()
  };

  if (
    !expense.tanggal ||
    !expense.kategori ||
    !Number.isFinite(expense.nominal) ||
    expense.nominal <= 0
  ) {
    if (message) message.textContent = "Mohon lengkapi data dengan benar.";
    return;
  }

  if (button) {
    button.disabled = true;
    button.textContent = "MENGIRIM DATA...";
  }
  if (message) message.textContent = "";

  try {
    const body = new URLSearchParams();
    body.set("payload", JSON.stringify(expense));

    await fetch(GOOGLE_SCRIPT_URL, {
      method: "POST",
      mode: "no-cors",
      body: body
    });

    if (message) {
      message.textContent =
        "Permintaan dikirim. Silakan periksa Spreadsheet untuk memastikan data tersimpan.";
    }

    document.getElementById("expenseForm")?.reset();
    if (dateInput) dateInput.value = getLocalDate();

    const savedMonth = expense.tanggal.slice(0, 7);
    if (monthFilterInput && savedMonth) {
      monthFilterInput.value = savedMonth;
    }

    if (document.getElementById("websiteData")?.classList.contains("active")) {
      loadExpenses();
    }
  } catch (error) {
    if (message) {
      message.textContent =
        "Pengiriman gagal. Periksa koneksi internet dan URL Apps Script.";
    }
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = "SIMPAN PENGELUARAN";
    }
  }
});


// ======================================
// BUKA SPREADSHEET
// ======================================

document.getElementById("spreadsheetButton")?.addEventListener("click", () => {
  if (!GOOGLE_SHEET_URL.startsWith("https://")) {
    alert("URL Spreadsheet belum dimasukkan.");
    return;
  }
  window.open(GOOGLE_SHEET_URL, "_blank", "noopener");
});


// ======================================
// MEMBACA DATA DARI SPREADSHEET (JSONP)
// ======================================

let expenses = [];

function loadExpenses() {
  const list = document.getElementById("expenseList");
  const totalEl = document.getElementById("totalAmount");
  const selectedMonth = document.getElementById("monthFilter")?.value || "";

  if (!list) return;

  list.innerHTML = '<p class="empty-state">Memuat data...</p>';

  if (!GOOGLE_SCRIPT_URL.startsWith("https://")) {
    list.innerHTML = '<p class="empty-state">URL Apps Script belum diatur.</p>';
    return;
  }

  const callbackName = "expenseCallback_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
  const script = document.createElement("script");
  let finished = false;

  const cleanup = () => {
    clearTimeout(timeout);
    delete window[callbackName];
    script.remove();
  };

  const timeout = setTimeout(() => {
    if (finished) return;
    finished = true;
    cleanup();
    if (totalEl) totalEl.textContent = formatRupiah(0);
    list.innerHTML =
      '<p class="empty-state">Koneksi ke Spreadsheet mengalami waktu tunggu. Coba perbarui data.</p>';
  }, 15000);

  window[callbackName] = result => {
    if (finished) return;
    finished = true;
    cleanup();

    if (!result || !result.success) {
      if (totalEl) totalEl.textContent = formatRupiah(0);
      list.innerHTML = '<p class="empty-state">Data tidak dapat dimuat.</p>';
      return;
    }

    expenses = Array.isArray(result.data) ? result.data : [];
    renderExpenses();
  };

  const params = new URLSearchParams({
    action: "list",
    callback: callbackName,
    _: String(Date.now())
  });
  if (selectedMonth) {
    params.set("month", selectedMonth);
  }

  script.src = `${GOOGLE_SCRIPT_URL}?${params.toString()}`;

  script.onerror = () => {
    if (finished) return;
    finished = true;
    cleanup();
    if (totalEl) totalEl.textContent = formatRupiah(0);
    list.innerHTML = '<p class="empty-state">Gagal terhubung ke Google Sheets.</p>';
  };

  document.body.appendChild(script);
}


// ======================================
// MENAMPILKAN DATA
// ======================================

function renderExpenses() {
  const list = document.getElementById("expenseList");
  const totalEl = document.getElementById("totalAmount");
  const selectedMonth = document.getElementById("monthFilter")?.value || "";

  if (!list) return;

  const filtered = selectedMonth
    ? expenses.filter(item => String(item.tanggal || "").startsWith(selectedMonth))
    : expenses;

  const total = filtered.reduce((sum, item) => sum + Number(item.nominal || 0), 0);
  if (totalEl) totalEl.textContent = formatRupiah(total);

  if (filtered.length === 0) {
    list.innerHTML = '<p class="empty-state">Belum ada pengeluaran pada bulan ini.</p>';
    return;
  }

  list.innerHTML = "";

  filtered.slice().reverse().forEach(item => {
    const card = document.createElement("div");
    card.className = "expense-item";

    const title = document.createElement("strong");
    title.textContent = item.kategori || "Tanpa kategori";

    const date = document.createElement("p");
    date.textContent = item.jam
      ? `Tanggal: ${item.tanggal} (${item.jam})`
      : `Tanggal: ${item.tanggal}`;

    const amount = document.createElement("div");
    amount.className = "amount";
    amount.textContent = formatRupiah(item.nominal);

    const note = document.createElement("p");
    note.textContent = `Keterangan: ${item.keterangan || "-"}`;

    card.append(title, date, amount, note);
    list.appendChild(card);
  });
}


// ======================================
// FILTER DAN REFRESH
// ======================================

// Saat bulan diganti, ambil ulang dari sheet bulan tersebut (jika kosong, ambil semua)
document.getElementById("monthFilter")?.addEventListener("change", loadExpenses);
document.getElementById("refreshButton")?.addEventListener("click", loadExpenses);
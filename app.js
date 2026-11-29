
// ==========================================
// TİMSAH OBASI - ÇOKLU OBA SİSTEMİ
// Genel Admin + Oba Başı + İzci
// Mesaj düzenleme ve silme sistemi
// ==========================================

const SUPABASE_URL = "https://vqxhvxwanyfcirvqvixb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_IgGXH67PxWjr4_vP0n8tKQ_EFRGF7L1";

const configured =
  SUPABASE_URL.startsWith("https://") &&
  !SUPABASE_ANON_KEY.includes("_BURAYA");

const db = configured
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

// ==========================================
// DEĞİŞKENLER
// ==========================================

const $ = id => document.getElementById(id);

let currentUser = null;
let currentProfile = null;
let currentOba = null;
let currentObaId = null;

let obasCache = [];
let membersCache = [];
let meetingsCache = [];
let profilesCache = [];

// ==========================================
// YARDIMCI FONKSİYONLAR
// ==========================================

const escapeHtml = value =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));

const dateText = date =>
  new Date(date).toLocaleString("tr-TR", {
    dateStyle: "medium",
    timeStyle: "short"
  });

const isAdmin = () => currentProfile?.role === "admin";

const isHead = () =>
  currentOba?.head_id === currentUser?.id;

const canManage = () => isAdmin() || isHead();

function canManageMessage(message) {
  return canManage() || message.created_by === currentUser?.id;
}

function toast(message) {
  const el = $("toast");
  if (!el) return;

  el.textContent = message;
  el.classList.add("show");

  setTimeout(() => el.classList.remove("show"), 2600);
}

function feedback(message) {
  if ($("adminFeedback")) {
    $("adminFeedback").textContent = message;
  }
  toast(message);
}

function showLogin() {
  $("loginView").classList.remove("hidden");
  $("appView").classList.add("hidden");
  $("logoutBtn").classList.add("hidden");
}

function showApp() {
  $("loginView").classList.add("hidden");
  $("appView").classList.remove("hidden");
  $("logoutBtn").classList.remove("hidden");
}

function showError(message) {
  $("loginError").textContent = message;
}

function showLoading(element, message = "Yükleniyor...") {
  if (element) {
    element.innerHTML = `<p class="muted">${escapeHtml(message)}</p>`;
  }
}

// ==========================================
// PROFİL VE ROLLER
// ==========================================

async function loadProfile() {
  const { data, error } = await db
    .from("profiles")
    .select("id,display_name,role")
    .eq("id", currentUser.id)
    .single();

  if (error) throw error;

  currentProfile = data;

  $("userName").textContent =
    data.display_name || "İzci";

  $("rolePill").textContent =
    isAdmin() ? "GENEL ADMİN" : "İZCİ";
}

// ==========================================
// OBA SİSTEMİ
// ==========================================

async function loadObas() {
  const { data, error } = await db
    .from("obas")
    .select("id,name,description,head_id")
    .order("name");

  if (error) throw error;

  obasCache = data || [];

  if (isAdmin()) {
    const select = $("adminObaSelect");

    select.innerHTML =
      '<option value="">Oba seç...</option>' +
      obasCache.map(oba => `
        <option value="${oba.id}">
          ${escapeHtml(oba.name)}
        </option>
      `).join("");

    if (obasCache.length) {
      await selectOba(obasCache[0].id);
    } else {
      currentOba = null;
      currentObaId = null;
      updateRoleInterface();
    }
  } else {
    if (obasCache.length) {
      await selectOba(obasCache[0].id);
    } else {
      currentOba = null;
      currentObaId = null;
      $("obaName").textContent = "Henüz bir obaya atanmadın.";
      updateRoleInterface();
      toast("Henüz bir obaya bağlı değilsin.");
    }
  }
}

async function selectOba(obaId) {
  if (!obaId) return;

  const { data, error } = await db
    .from("obas")
    .select("*")
    .eq("id", obaId)
    .single();

  if (error) {
    toast("Oba yüklenemedi: " + error.message);
    return;
  }

  currentOba = data;
  currentObaId = data.id;

  $("obaName").textContent = data.name;

  updateRoleInterface();

  await loadAllObaData();
}

function updateRoleInterface() {
  const manager = canManage();

  document.querySelectorAll(".admin-only").forEach(element => {
    element.classList.toggle("hidden", !manager);
  });

  $("generalAdminArea").classList.toggle("hidden", !isAdmin());

  $("memberManagementArea").classList.toggle("hidden", !manager);

  $("meetingManagementArea").classList.toggle("hidden", !manager);

  $("rolePill").textContent =
    isAdmin()
      ? "GENEL ADMİN"
      : isHead()
        ? "OBA BAŞI"
        : "İZCİ";
}

$("adminObaSelect").addEventListener("change", async () => {
  if (!isAdmin()) return;

  const obaId = $("adminObaSelect").value;
  if (!obaId) return;

  await selectOba(obaId);
});

// ==========================================
// TÜM OBA VERİLERİNİ YÜKLE
// ==========================================

async function loadAllObaData() {
  if (!currentObaId) return;

  await Promise.all([
    loadAnnouncements(),
    loadSongs(),
    loadMessages(),
    loadMeetings()
  ]);

  if (canManage()) {
    await loadAdmin();
  }
}

// ==========================================
// SEKME SİSTEMİ
// ==========================================

function switchTab(name) {
  document.querySelectorAll(".tab").forEach(button => {
    button.classList.toggle("active", button.dataset.tab === name);
  });

  document.querySelectorAll(".panel").forEach(panel => {
    panel.classList.toggle("hidden", panel.id !== `panel-${name}`);
  });

  if (name === "yoklama") loadAttendance();
  if (name === "sohbet") loadMessages();
  if (name === "yonetim" && canManage()) loadAdmin();
}

document.querySelectorAll(".tab").forEach(button => {
  button.addEventListener("click", () => {
    switchTab(button.dataset.tab);
  });
});

// ==========================================
// DUYURULAR
// ==========================================

async function loadAnnouncements() {
  if (!currentObaId) return;

  const { data, error } = await db
    .from("announcements")
    .select("*")
    .eq("oba_id", currentObaId)
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) {
    $("announcements").innerHTML =
      `<p class="error">${escapeHtml(error.message)}</p>`;
    return;
  }

  $("announcements").innerHTML = data.length
    ? data.map(item => `
      <article class="item">
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.body)}</p>
        <div class="meta">
          ${dateText(item.created_at)} ·
          ${escapeHtml(item.author_name || "Oba yönetimi")}
        </div>
      </article>
    `).join("")
    : '<p class="muted">Henüz duyuru yok.</p>';
}

// ==========================================
// TOPLANTILAR
// ==========================================

async function loadMeetings() {
  if (!currentObaId) return;

  const { data, error } = await db
    .from("meetings")
    .select("*")
    .eq("oba_id", currentObaId)
    .order("starts_at", { ascending: false })
    .limit(50);

  if (error) throw error;

  meetingsCache = data || [];

  const select = $("meetingSelect");

  if (select) {
    const previous = select.value;

    select.innerHTML =
      '<option value="">Toplantı seç...</option>' +
      meetingsCache.map(meeting => `
        <option value="${meeting.id}">
          ${escapeHtml(meeting.title)} — ${dateText(meeting.starts_at)}
        </option>
      `).join("");

    if (meetingsCache.some(m => m.id === previous)) {
      select.value = previous;
    }
  }
}

// ==========================================
// YOKLAMA
// ==========================================

async function loadAttendance() {
  if (!currentObaId) return;

  try {
    await loadMeetings();

    const { data, error } = await db
      .from("attendance")
      .select("meeting_id,status")
      .eq("member_id", currentUser.id);

    if (error) throw error;

    const byMeeting = new Map(
      data.map(item => [item.meeting_id, item])
    );

    $("attendanceArea").innerHTML = meetingsCache.length
      ? meetingsCache.map(meeting => {
          const attendance = byMeeting.get(meeting.id);

          const status = attendance
            ? attendance.status === "present"
              ? "Katıldı"
              : attendance.status === "absent"
                ? "Katılmadı"
                : "İzinli"
            : "Henüz işlenmedi";

          return `
            <article class="item">
              <h3>${escapeHtml(meeting.title)}</h3>
              <p>${dateText(meeting.starts_at)}</p>
              <div class="meta">Durum: <b>${status}</b></div>
            </article>
          `;
        }).join("")
      : '<p class="muted">Henüz toplantı yok.</p>';

  } catch (error) {
    $("attendanceArea").innerHTML =
      `<p class="error">${escapeHtml(error.message)}</p>`;
  }
}

// ==========================================
// MARŞLAR
// ==========================================

async function loadSongs() {
  if (!currentObaId) return;

  const { data, error } = await db
    .from("songs")
    .select("*")
    .eq("oba_id", currentObaId)
    .order("title");

  if (error) {
    $("songs").innerHTML =
      `<p class="error">${escapeHtml(error.message)}</p>`;
    return;
  }

  $("songs").innerHTML = data.length
    ? data.map(song => `
      <article class="item">
        <h3>${escapeHtml(song.title)}</h3>
        <p>${escapeHtml(song.lyrics)}</p>
      </article>
    `).join("")
    : '<p class="muted">Henüz marş eklenmemiş.</p>';
}

// ==========================================
// OBA PANOSU - MESAJLAR
// ==========================================

async function loadMessages() {
  if (!currentObaId) return;

  const { data, error } = await db
    .from("messages")
    .select("*")
    .eq("oba_id", currentObaId)
    .order("created_at", { ascending: false })
    .limit(60);

  if (error) {
    $("messages").innerHTML =
      `<p class="error">${escapeHtml(error.message)}</p>`;
    return;
  }

  $("messages").innerHTML = data.length
    ? data.map(message => `
      <article class="item">
        <h3>${escapeHtml(message.author_name || "İzci")}</h3>
        <p>${escapeHtml(message.body)}</p>
        <div class="meta">${dateText(message.created_at)}</div>

        ${canManageMessage(message) ? `
          <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
            <button
              class="button ghost edit-message"
              data-id="${message.id}"
              type="button">
              ✏️ Düzenle
            </button>

            <button
              class="button ghost delete-message"
              data-id="${message.id}"
              type="button"
              style="background:#a43e36;color:white">
              🗑️ Sil
            </button>
          </div>
        ` : ""}
      </article>
    `).join("")
    : '<p class="muted">Panoda henüz mesaj yok.</p>';
}

// ==========================================
// MESAJ DÜZENLEME VE SİLME
// ==========================================

$("messages").addEventListener("click", async event => {
  const editButton = event.target.closest(".edit-message");
  const deleteButton = event.target.closest(".delete-message");

  if (!editButton && !deleteButton) return;

  const messageId = (editButton || deleteButton).dataset.id;

  const { data: message, error: readError } = await db
    .from("messages")
    .select("*")
    .eq("id", messageId)
    .eq("oba_id", currentObaId)
    .single();

  if (readError) {
    toast("Mesaj bulunamadı: " + readError.message);
    return;
  }

  if (!canManageMessage(message)) {
    toast("Bu mesajı yönetme yetkin yok.");
    return;
  }

  if (editButton) {
    const newBody = prompt("Yeni mesajı yaz:", message.body);

    if (newBody === null) return;

    if (!newBody.trim()) {
      toast("Mesaj boş olamaz.");
      return;
    }

    const { error } = await db
      .from("messages")
      .update({ body: newBody.trim() })
      .eq("id", messageId)
      .eq("oba_id", currentObaId);

    if (error) {
      toast("Mesaj düzenlenemedi: " + error.message);
      return;
    }

    toast("Mesaj düzenlendi.");
    await loadMessages();
  }

  if (deleteButton) {
    if (!confirm("Bu mesajı silmek istiyor musun?")) return;

    const { error } = await db
      .from("messages")
      .delete()
      .eq("id", messageId)
      .eq("oba_id", currentObaId);

    if (error) {
      toast("Mesaj silinemedi: " + error.message);
      return;
    }

    toast("Mesaj silindi.");
    await loadMessages();
  }
});

// ==========================================
// PROFİLLERİ YÜKLE
// ==========================================

async function loadProfiles() {
  const { data, error } = await db
    .from("profiles")
    .select("id,display_name,role")
    .order("display_name");

  if (error) throw error;

  profilesCache = data || [];
  return profilesCache;
}

// ==========================================
// OBA ÜYELERİ
// ==========================================

async function loadMembers() {
  if (!currentObaId || !canManage()) return;

  showLoading($("memberList"));

  const { data, error } = await db
    .from("oba_members")
    .select("id,member_id")
    .eq("oba_id", currentObaId);

  if (error) throw error;

  const memberIds = (data || []).map(item => item.member_id);

  let profiles = [];

  if (memberIds.length) {
    const result = await db
      .from("profiles")
      .select("id,display_name,role")
      .in("id", memberIds);

    if (result.error) throw result.error;
    profiles = result.data || [];
  }

  membersCache = profiles;

  $("memberList").innerHTML = profiles.length
    ? profiles.map(member => `
      <div class="attendance-row">
        <b>${escapeHtml(member.display_name || "İsimsiz izci")}</b>
        <button
          class="button ghost remove-member"
          type="button"
          data-member="${member.id}"
          style="background:#a43e36;color:white">
          Çıkar
        </button>
      </div>
    `).join("")
    : '<p class="muted">Bu obada henüz izci yok.</p>';

  await loadAvailableMembers();
}

// ==========================================
// OBAYA EKLENEBİLECEK İZCİLER
// ==========================================

async function loadAvailableMembers() {
  if (!currentObaId || !canManage()) return;

  const profiles = await loadProfiles();

  const { data, error } = await db
    .from("oba_members")
    .select("member_id");

  if (error) throw error;

  const assignedIds = new Set(
    (data || []).map(item => item.member_id)
  );

  if (currentOba?.head_id) {
    assignedIds.add(currentOba.head_id);
  }

  const available = profiles.filter(profile =>
    profile.role !== "admin" &&
    !assignedIds.has(profile.id)
  );

  $("memberSelect").innerHTML =
    '<option value="">İzci seç...</option>' +
    available.map(profile => `
      <option value="${profile.id}">
        ${escapeHtml(profile.display_name || "İsimsiz izci")}
      </option>
    `).join("");
}

// ==========================================
// YÖNETİM PANELİ
// ==========================================

async function loadAdmin() {
  if (!canManage() || !currentObaId) return;

  try {
    updateRoleInterface();
    await loadMembers();
    await loadMeetings();

    if (isAdmin()) {
      const profiles = await loadProfiles();

      const heads = profiles.filter(
        profile => profile.role !== "admin"
      );

      $("headSelect").innerHTML =
        '<option value="">Kullanıcı seç...</option>' +
        heads.map(profile => `
          <option value="${profile.id}">
            ${escapeHtml(profile.display_name || "İsimsiz kullanıcı")}
          </option>
        `).join("");
    }

    await loadRoster();

  } catch (error) {
    feedback("Yönetim paneli hatası: " + error.message);
  }
}

// ==========================================
// YOKLAMA LİSTESİ
// ==========================================

async function loadRoster() {
  if (!currentObaId || !canManage()) return;

  const { data, error } = await db
    .from("oba_members")
    .select("member_id")
    .eq("oba_id", currentObaId);

  if (error) throw error;

  const ids = (data || []).map(item => item.member_id);

  if (!ids.length) {
    $("roster").innerHTML =
      '<p class="muted">Yoklama için obaya izci eklemelisin.</p>';
    return;
  }

  const result = await db
    .from("profiles")
    .select("id,display_name")
    .in("id", ids)
    .order("display_name");

  if (result.error) throw result.error;

  const members = result.data || [];
  const meetingId = $("meetingSelect").value;

  let existing = [];

  if (meetingId) {
    const attendanceResult = await db
      .from("attendance")
      .select("member_id,status")
      .eq("meeting_id", meetingId);

    if (attendanceResult.error) throw attendanceResult.error;
    existing = attendanceResult.data || [];
  }

  const statusMap = new Map(
    existing.map(item => [item.member_id, item.status])
  );

  $("roster").innerHTML = members.map(member => `
    <div class="attendance-row">
      <b>${escapeHtml(member.display_name || "İsimsiz izci")}</b>
      <label>
        <input
          type="checkbox"
          data-member="${member.id}"
          ${statusMap.get(member.id) === "present" ? "checked" : ""}>
        Katıldı
      </label>
    </div>
  `).join("");
}

$("meetingSelect").addEventListener("change", loadRoster);

// ==========================================
// GENEL ADMIN: OBA OLUŞTUR
// ==========================================

$("createObaForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!isAdmin()) return;

  const name = $("newObaName").value.trim();
  const description = $("newObaDescription").value.trim();

  if (!name) return;

  const { data, error } = await db
    .from("obas")
    .insert({ name, description })
    .select()
    .single();

  if (error) {
    feedback("Oba oluşturulamadı: " + error.message);
    return;
  }

  event.target.reset();
  toast("Yeni oba oluşturuldu.");

  await loadObas();

  if (data) {
    $("adminObaSelect").value = data.id;
    await selectOba(data.id);
  }
});

// ==========================================
// GENEL ADMIN: OBA BAŞI ATA
// ==========================================

$("assignHeadForm").addEventListener("submit", async event => {
  event.preventDefault();

  if (!isAdmin() || !currentObaId) return;

  const headId = $("headSelect").value;

  if (!headId) {
    toast("Önce kullanıcı seç.");
    return;
  }

  const { error } = await db
    .from("obas")
    .update({ head_id: headId })
    .eq("id", currentObaId);

  if (error) {
    feedback("Oba başı atanamadı: " + error.message);
    return;
  }

  toast("Oba başı atandı.");
  $("assignHeadForm").reset();

  const selectedObaId = currentObaId;
  await loadObas();
  await selectOba(selectedObaId);
});

// ==========================================
// OBA BAŞI / ADMIN: İZCİ EKLE
// ==========================================

$("addMemberForm").addEventListener("submit", async event => {
  event.preventDefault();

  if (!canManage() || !currentObaId) return;

  const memberId = $("memberSelect").value;

  if (!memberId) {
    toast("Önce izci seç.");
    return;
  }

  const { error } = await db
    .from("oba_members")
    .insert({
      oba_id: currentObaId,
      member_id: memberId
    });

  if (error) {
    feedback("İzci eklenemedi: " + error.message);
    return;
  }

  event.target.reset();
  toast("İzci obaya eklendi.");

  await loadMembers();
  await loadRoster();
});

// ==========================================
// OBA BAŞI / ADMIN: İZCİ ÇIKAR
// ==========================================

$("memberList").addEventListener("click", async event => {
  const button = event.target.closest(".remove-member");

  if (!button || !canManage() || !currentObaId) return;

  const memberId = button.dataset.member;

  if (!confirm("Bu izciyi obadan çıkarmak istiyor musun?")) {
    return;
  }

  const { error } = await db
    .from("oba_members")
    .delete()
    .eq("oba_id", currentObaId)
    .eq("member_id", memberId);

  if (error) {
    feedback("İzci çıkarılamadı: " + error.message);
    return;
  }

  toast("İzci obadan çıkarıldı.");

  await loadMembers();
  await loadRoster();
});

// ==========================================
// GİRİŞ SİSTEMİ
// ==========================================

$("loginForm").addEventListener("submit", async event => {
  event.preventDefault();

  if (!db) {
    showError("Supabase bağlantısı yapılandırılmamış.");
    return;
  }

  showError("Giriş kontrol ediliyor...");

  const email = $("email").value.trim();
  const password = $("password").value;

  try {
    const { data, error } = await db.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      showError("Giriş hatası: " + error.message);
      return;
    }

    currentUser = data.user;
    await enterApp();

  } catch (error) {
    showError("Hata: " + error.message);
    console.error(error);
  }
});

// ==========================================
// UYGULAMAYA GİRİŞ
// ==========================================

async function enterApp() {
  try {
    await loadProfile();
    showApp();
    await loadObas();
    switchTab("duyurular");

    if (!currentObaId) {
      $("announcements").innerHTML =
        '<p class="muted">Henüz bir obaya atanmadın.</p>';
    }

  } catch (error) {
    showLogin();

    showError(
      "Giriş başarılı ancak profil veya oba yüklenemedi: " +
      error.message
    );

    console.error(error);
  }
}

// ==========================================
// ÇIKIŞ
// ==========================================

$("logoutBtn").addEventListener("click", async () => {
  if (db) await db.auth.signOut();

  currentUser = null;
  currentProfile = null;
  currentOba = null;
  currentObaId = null;

  obasCache = [];
  membersCache = [];
  meetingsCache = [];
  profilesCache = [];

  showLogin();
});

// ==========================================
// MESAJ GÖNDERME
// ==========================================

$("messageForm").addEventListener("submit", async event => {
  event.preventDefault();

  if (!currentObaId || !currentUser) return;

  const body = $("messageText").value.trim();

  if (!body) return;

  const { error } = await db
    .from("messages")
    .insert({
      body,
      author_name: currentProfile.display_name,
      created_by: currentUser.id,
      oba_id: currentObaId
    });

  if (error) {
    toast("Mesaj gönderilemedi: " + error.message);
    return;
  }

  $("messageText").value = "";

  toast("Mesaj panoya eklendi.");
  await loadMessages();
});

// ==========================================
// TOPLANTI OLUŞTURMA
// ==========================================

$("meetingForm").addEventListener("submit", async event => {
  event.preventDefault();

  if (!canManage() || !currentObaId) return;

  const { error } = await db
    .from("meetings")
    .insert({
      title: $("meetingTitle").value.trim(),
      starts_at: new Date($("meetingDate").value).toISOString(),
      created_by: currentUser.id,
      oba_id: currentObaId
    });

  if (error) {
    feedback("Toplantı eklenemedi: " + error.message);
    return;
  }

  event.target.reset();
  toast("Toplantı oluşturuldu.");

  await loadMeetings();
  await loadRoster();
});

// ==========================================
// DUYURU YAYINLAMA
// ==========================================

$("announcementForm").addEventListener("submit", async event => {
  event.preventDefault();

  if (!canManage() || !currentObaId) return;

  const { error } = await db
    .from("announcements")
    .insert({
      title: $("announcementTitle").value.trim(),
      body: $("announcementBody").value.trim(),
      author_name: currentProfile.display_name,
      created_by: currentUser.id,
      oba_id: currentObaId
    });

  if (error) {
    feedback("Duyuru yayınlanamadı: " + error.message);
    return;
  }

  event.target.reset();
  toast("Duyuru yayınlandı.");

  await loadAnnouncements();
});

// ==========================================
// MARŞ EKLEME
// ==========================================

$("songForm").addEventListener("submit", async event => {
  event.preventDefault();

  if (!canManage() || !currentObaId) return;

  const { error } = await db
    .from("songs")
    .insert({
      title: $("songTitle").value.trim(),
      lyrics: $("songLyrics").value.trim(),
      created_by: currentUser.id,
      oba_id: currentObaId
    });

  if (error) {
    feedback("Marş eklenemedi: " + error.message);
    return;
  }

  event.target.reset();
  toast("Marş eklendi.");

  await loadSongs();
});

// ==========================================
// YOKLAMA KAYDETME
// ==========================================

$("saveAttendance").addEventListener("click", async () => {
  if (!canManage() || !currentObaId) return;

  const meetingId = $("meetingSelect").value;

  if (!meetingId) {
    toast("Önce toplantı seç.");
    return;
  }

  const meeting = meetingsCache.find(
    item => item.id === meetingId
  );

  if (!meeting || meeting.oba_id !== currentObaId) {
    toast("Geçersiz toplantı seçimi.");
    return;
  }

  const rows = [
    ...$("roster").querySelectorAll("[data-member]")
  ];

  if (!rows.length) {
    toast("Yoklama listesinde izci bulunamadı.");
    return;
  }

  try {
    for (const element of rows) {
      const memberId = element.dataset.member;
      const status = element.checked ? "present" : "absent";

      const { data: existing, error: findError } = await db
        .from("attendance")
        .select("meeting_id,member_id")
        .eq("meeting_id", meetingId)
        .eq("member_id", memberId)
        .maybeSingle();

      if (findError) throw findError;

      if (existing) {
        const { error } = await db
          .from("attendance")
          .update({
            status,
            marked_by: currentUser.id
          })
          .eq("meeting_id", meetingId)
          .eq("member_id", memberId);

        if (error) throw error;

      } else {
        const { error } = await db
          .from("attendance")
          .insert({
            meeting_id: meetingId,
            member_id: memberId,
            status,
            marked_by: currentUser.id
          });

        if (error) throw error;
      }
    }

    toast("Yoklama kaydedildi.");

  } catch (error) {
    toast("Yoklama kaydedilemedi: " + error.message);
    console.error(error);
  }
});

// ==========================================
// UYGULAMA BAŞLATMA
// ==========================================

(async function startApp() {
  if (!configured || !db) {
    $("setupNotice").classList.remove("hidden");
    return;
  }

  try {
    const { data, error } = await db.auth.getSession();

    if (error) throw error;

    if (data.session) {
      currentUser = data.session.user;
      await enterApp();
    } else {
      showLogin();
    }

    db.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        currentUser = null;
        currentProfile = null;
        currentOba = null;
        currentObaId = null;
        showLogin();
      }
    });

  } catch (error) {
    showLogin();
    showError("Bağlantı hatası: " + error.message);
    console.error(error);
  }
})();

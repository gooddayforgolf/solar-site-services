/* =========================================================================
   Solar Site Services — Dashboard with User Accounts
   ========================================================================= */

(function () {
  'use strict';

  var authToken = '';
  var currentUser = null;

  // Auth elements
  var authScreen = document.getElementById('authScreen');
  var authSubtitle = document.getElementById('authSubtitle');
  var loginForm = document.getElementById('loginForm');
  var registerForm = document.getElementById('registerForm');
  var loginError = document.getElementById('loginError');
  var regError = document.getElementById('regError');
  var switchText = document.getElementById('switchText');
  var switchLink = document.getElementById('switchLink');

  // App elements
  var appHeader = document.getElementById('appHeader');
  var appMain = document.getElementById('appMain');
  var userName = document.getElementById('userName');
  var btnLogout = document.getElementById('btnLogout');

  var dropzone = document.getElementById('dropzone');
  var fileInput = document.getElementById('fileInput');
  var uploadProgress = document.getElementById('uploadProgress');
  var progressFill = document.getElementById('progressFill');
  var progressLabel = document.getElementById('progressLabel');
  var uploadError = document.getElementById('uploadError');
  var uploadSuccess = document.getElementById('uploadSuccess');
  var packList = document.getElementById('packList');

  var qrModal = document.getElementById('qrModal');
  var qrImg = document.getElementById('qrImg');
  var qrViewUrl = document.getElementById('qrViewUrl');
  var btnSaveQR = document.getElementById('btnSaveQR');
  var btnCopyUrl = document.getElementById('btnCopyUrl');
  var btnCloseModal = document.getElementById('btnCloseModal');

  // ---------------------------------------------------------------------------
  // Auth toggle (Sign In / Create Account)
  // ---------------------------------------------------------------------------
  var isLogin = true;
  switchLink.addEventListener('click', function (e) {
    e.preventDefault();
    isLogin = !isLogin;
    if (isLogin) {
      loginForm.style.display = '';
      registerForm.style.display = 'none';
      authSubtitle.textContent = 'Sign in to your account';
      switchText.textContent = "Don't have an account?";
      switchLink.textContent = ' Create one';
    } else {
      loginForm.style.display = 'none';
      registerForm.style.display = '';
      authSubtitle.textContent = 'Create your account';
      switchText.textContent = 'Already have an account?';
      switchLink.textContent = ' Sign in';
    }
    loginError.classList.remove('active');
    regError.classList.remove('active');
  });

  // ---------------------------------------------------------------------------
  // Login
  // ---------------------------------------------------------------------------
  loginForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    loginError.classList.remove('active');
    var email = document.getElementById('loginEmail').value.trim();
    var password = document.getElementById('loginPassword').value;

    try {
      var res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, password: password }),
      });
      var data = await res.json();
      if (res.ok) {
        authToken = data.token;
        currentUser = data.user;
        sessionStorage.setItem('authToken', authToken);
        sessionStorage.setItem('currentUser', JSON.stringify(currentUser));
        showApp();
        loadPacks();
      } else {
        loginError.textContent = data.error || 'Login failed';
        loginError.classList.add('active');
      }
    } catch (err) {
      loginError.textContent = 'Connection error. Please try again.';
      loginError.classList.add('active');
    }
  });

  // ---------------------------------------------------------------------------
  // Register
  // ---------------------------------------------------------------------------
  registerForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    regError.classList.remove('active');
    var name = document.getElementById('regName').value.trim();
    var email = document.getElementById('regEmail').value.trim();
    var password = document.getElementById('regPassword').value;

    try {
      var res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name, email: email, password: password }),
      });
      var data = await res.json();
      if (res.ok) {
        authToken = data.token;
        currentUser = data.user;
        sessionStorage.setItem('authToken', authToken);
        sessionStorage.setItem('currentUser', JSON.stringify(currentUser));
        showApp();
        loadPacks();
      } else {
        regError.textContent = data.error || 'Registration failed';
        regError.classList.add('active');
      }
    } catch (err) {
      regError.textContent = 'Connection error. Please try again.';
      regError.classList.add('active');
    }
  });

  // ---------------------------------------------------------------------------
  // Logout
  // ---------------------------------------------------------------------------
  btnLogout.addEventListener('click', function () {
    authToken = '';
    currentUser = null;
    sessionStorage.removeItem('authToken');
    sessionStorage.removeItem('currentUser');
    authScreen.style.display = '';
    appHeader.style.display = 'none';
    appMain.style.display = 'none';
  });

  // ---------------------------------------------------------------------------
  // Restore session
  // ---------------------------------------------------------------------------
  var saved = sessionStorage.getItem('authToken');
  var savedUser = sessionStorage.getItem('currentUser');
  if (saved && savedUser) {
    authToken = saved;
    currentUser = JSON.parse(savedUser);
    verifyAndLoad();
  }

  async function verifyAndLoad() {
    try {
      var res = await fetch('/api/list', { headers: authHeaders() });
      if (res.ok) {
        showApp();
        var packs = await res.json();
        renderPacks(packs);
      } else {
        sessionStorage.removeItem('authToken');
        sessionStorage.removeItem('currentUser');
        authToken = '';
        currentUser = null;
      }
    } catch (err) { /* stay on auth */ }
  }

  function showApp() {
    authScreen.style.display = 'none';
    appHeader.style.display = '';
    appMain.style.display = '';
    userName.textContent = currentUser ? currentUser.name : '';
  }

  function authHeaders() {
    var h = {};
    if (currentUser && currentUser.role === 'admin') {
      h['X-Admin-Pin'] = '__admin__'; // Not real, but admin flow uses PIN header
    }
    h['X-Auth-Token'] = authToken;
    return h;
  }

  // ---------------------------------------------------------------------------
  // Drag & Drop
  // ---------------------------------------------------------------------------
  dropzone.addEventListener('click', function () { fileInput.click(); });
  dropzone.addEventListener('dragover', function (e) { e.preventDefault(); dropzone.classList.add('dragover'); });
  dropzone.addEventListener('dragleave', function () { dropzone.classList.remove('dragover'); });
  dropzone.addEventListener('drop', function (e) {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    if (e.dataTransfer.files.length) uploadFile(e.dataTransfer.files[0]);
  });
  fileInput.addEventListener('change', function () {
    if (fileInput.files.length) uploadFile(fileInput.files[0]);
  });

  // ---------------------------------------------------------------------------
  // Upload
  // ---------------------------------------------------------------------------
  function uploadFile(file) {
    hideAlerts();
    uploadProgress.classList.add('active');
    progressFill.style.width = '0%';
    progressLabel.textContent = 'Uploading ' + file.name + '...';

    var formData = new FormData();
    formData.append('file', file);

    var xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload');
    var hdrs = authHeaders();
    for (var k in hdrs) xhr.setRequestHeader(k, hdrs[k]);

    xhr.upload.addEventListener('progress', function (e) {
      if (e.lengthComputable) {
        var pct = Math.round((e.loaded / e.total) * 100);
        progressFill.style.width = pct + '%';
        progressLabel.textContent = 'Uploading ' + file.name + '... ' + pct + '%';
      }
    });

    xhr.addEventListener('load', function () {
      uploadProgress.classList.remove('active');
      fileInput.value = '';
      if (xhr.status === 200) {
        var data = JSON.parse(xhr.responseText);
        uploadSuccess.textContent = '"' + data.originalName + '" uploaded successfully!';
        uploadSuccess.classList.add('active');
        showQRModal(data.qrUrl, data.viewUrl);
        loadPacks();
      } else {
        try {
          var err = JSON.parse(xhr.responseText);
          uploadError.textContent = err.error || 'Upload failed';
        } catch (e) { uploadError.textContent = 'Upload failed'; }
        uploadError.classList.add('active');
      }
    });

    xhr.addEventListener('error', function () {
      uploadProgress.classList.remove('active');
      uploadError.textContent = 'Network error. Please try again.';
      uploadError.classList.add('active');
    });

    xhr.send(formData);
  }

  function hideAlerts() {
    uploadError.classList.remove('active');
    uploadSuccess.classList.remove('active');
  }

  // ---------------------------------------------------------------------------
  // Packs
  // ---------------------------------------------------------------------------
  async function loadPacks() {
    try {
      var res = await fetch('/api/list', { headers: authHeaders() });
      if (res.ok) renderPacks(await res.json());
    } catch (err) { }
  }

  function renderPacks(packs) {
    packList.innerHTML = '';
    if (!packs.length) {
      packList.innerHTML =
        '<li class="empty-state"><div class="icon">&#128193;</div>' +
        '<p>No handover packs yet. Upload your first document above.</p></li>';
      return;
    }

    packs.slice().reverse().forEach(function (pack) {
      var li = document.createElement('li');
      li.className = 'pack-item';
      li.innerHTML =
        '<div class="pack-icon">' + fileIcon(pack.mimetype) + '</div>' +
        '<div class="pack-info">' +
        '<div class="pack-name" title="' + esc(pack.originalName) + '">' + esc(pack.originalName) + '</div>' +
        '<div class="pack-meta">' + formatSize(pack.size) + ' &middot; ' + formatDate(pack.uploadedAt) + '</div>' +
        '</div>' +
        '<div class="pack-actions">' +
        '<button class="btn btn-secondary btn-sm" data-qr="' + pack.token + '" title="Show QR Code">&#9638; QR</button>' +
        '<a class="btn btn-secondary btn-sm" href="' + esc(pack.viewUrl) + '" target="_blank" title="View">&#128065;</a>' +
        '<button class="btn btn-danger btn-sm" data-delete="' + pack.token + '" title="Delete">&#128465;</button>' +
        '</div>';
      packList.appendChild(li);
    });

    packList.querySelectorAll('[data-qr]').forEach(function (btn) {
      btn.addEventListener('click', function () { regenerateQR(btn.dataset.qr); });
    });
    packList.querySelectorAll('[data-delete]').forEach(function (btn) {
      btn.addEventListener('click', function () { deletePack(btn.dataset.delete); });
    });
  }

  async function regenerateQR(token) {
    try {
      var res = await fetch('/api/qr?token=' + encodeURIComponent(token), { headers: authHeaders() });
      if (res.ok) {
        var data = await res.json();
        showQRModal(data.qrUrl, data.viewUrl);
      }
    } catch (err) { alert('Failed to generate QR code'); }
  }

  async function deletePack(token) {
    if (!confirm('Delete this handover pack? This cannot be undone.')) return;
    try {
      var res = await fetch('/api/delete', {
        method: 'POST',
        headers: Object.assign({ 'Content-Type': 'application/json' }, authHeaders()),
        body: JSON.stringify({ token: token }),
      });
      if (res.ok) loadPacks();
    } catch (err) { alert('Failed to delete'); }
  }

  // ---------------------------------------------------------------------------
  // QR Modal
  // ---------------------------------------------------------------------------
  function showQRModal(qrUrl, viewUrl) {
    qrImg.src = qrUrl;
    qrViewUrl.textContent = viewUrl;
    btnSaveQR.href = qrUrl;
    qrModal.classList.add('active');
  }

  btnCloseModal.addEventListener('click', function () { qrModal.classList.remove('active'); });
  qrModal.addEventListener('click', function (e) { if (e.target === qrModal) qrModal.classList.remove('active'); });
  btnCopyUrl.addEventListener('click', function () {
    navigator.clipboard.writeText(qrViewUrl.textContent).then(function () {
      btnCopyUrl.textContent = '✓ Copied!';
      setTimeout(function () { btnCopyUrl.innerHTML = '&#128203; Copy Link'; }, 2000);
    });
  });

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------
  function fileIcon(m) {
    if (m.indexOf('pdf') !== -1) return '&#128196;';
    if (m.indexOf('word') !== -1 || m.indexOf('document') !== -1) return '&#128196;';
    if (m.indexOf('excel') !== -1 || m.indexOf('spreadsheet') !== -1) return '&#128200;';
    if (m.indexOf('image/') === 0) return '&#127748;';
    return '&#128196;';
  }
  function formatSize(b) {
    if (b < 1024) return b + ' B';
    if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
    return (b / 1048576).toFixed(1) + ' MB';
  }
  function formatDate(iso) {
    return new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function esc(s) { var e = document.createElement('span'); e.textContent = s; return e.innerHTML; }
})();

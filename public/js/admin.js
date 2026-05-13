/* =========================================================================
   Solar Site Services — Admin Panel (Netlify version)
   ========================================================================= */

(function () {
  'use strict';

  let adminPin = '';

  const loginOverlay = document.getElementById('loginOverlay');
  const loginForm = document.getElementById('loginForm');
  const pinInput = document.getElementById('pinInput');
  const loginError = document.getElementById('loginError');
  const appHeader = document.getElementById('appHeader');
  const appMain = document.getElementById('appMain');

  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('fileInput');
  const uploadProgress = document.getElementById('uploadProgress');
  const progressFill = document.getElementById('progressFill');
  const progressLabel = document.getElementById('progressLabel');
  const uploadError = document.getElementById('uploadError');
  const uploadSuccess = document.getElementById('uploadSuccess');

  const packList = document.getElementById('packList');

  const qrModal = document.getElementById('qrModal');
  const qrImg = document.getElementById('qrImg');
  const qrViewUrl = document.getElementById('qrViewUrl');
  const btnSaveQR = document.getElementById('btnSaveQR');
  const btnCopyUrl = document.getElementById('btnCopyUrl');
  const btnCloseModal = document.getElementById('btnCloseModal');

  // ---------------------------------------------------------------------------
  // Login
  // ---------------------------------------------------------------------------
  loginForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    var pin = pinInput.value.trim();
    if (!pin) return;

    try {
      var res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Pin': pin },
        body: JSON.stringify({ pin: pin }),
      });
      if (res.ok) {
        adminPin = pin;
        sessionStorage.setItem('adminPin', pin);
        showApp();
        loadPacks();
      } else {
        loginError.classList.add('active');
      }
    } catch (err) {
      loginError.textContent = 'Connection error. Please try again.';
      loginError.classList.add('active');
    }
  });

  // Check for saved session
  var savedPin = sessionStorage.getItem('adminPin');
  if (savedPin) {
    adminPin = savedPin;
    verifyAndLoad();
  }

  async function verifyAndLoad() {
    try {
      var res = await fetch('/api/list', { headers: { 'X-Admin-Pin': adminPin } });
      if (res.ok) {
        showApp();
        var packs = await res.json();
        renderPacks(packs);
      } else {
        sessionStorage.removeItem('adminPin');
        adminPin = '';
      }
    } catch (err) {
      // Stay on login
    }
  }

  function showApp() {
    loginOverlay.style.display = 'none';
    appHeader.style.display = '';
    appMain.style.display = '';
  }

  // ---------------------------------------------------------------------------
  // Drag & Drop + File Select
  // ---------------------------------------------------------------------------
  dropzone.addEventListener('click', function () { fileInput.click(); });

  dropzone.addEventListener('dragover', function (e) {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });

  dropzone.addEventListener('dragleave', function () {
    dropzone.classList.remove('dragover');
  });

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
    xhr.setRequestHeader('X-Admin-Pin', adminPin);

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
        } catch (e) {
          uploadError.textContent = 'Upload failed';
        }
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
  // Pack list
  // ---------------------------------------------------------------------------
  async function loadPacks() {
    try {
      var res = await fetch('/api/list', { headers: { 'X-Admin-Pin': adminPin } });
      if (res.ok) {
        var packs = await res.json();
        renderPacks(packs);
      }
    } catch (err) {
      // Silently fail
    }
  }

  function renderPacks(packs) {
    packList.innerHTML = '';

    if (!packs.length) {
      packList.innerHTML =
        '<li class="empty-state">' +
        '<div class="icon">&#128193;</div>' +
        '<p>No documents uploaded yet</p>' +
        '</li>';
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
      var res = await fetch('/api/qr?token=' + encodeURIComponent(token), {
        headers: { 'X-Admin-Pin': adminPin },
      });
      if (res.ok) {
        var data = await res.json();
        showQRModal(data.qrUrl, data.viewUrl);
      }
    } catch (err) {
      alert('Failed to generate QR code');
    }
  }

  async function deletePack(token) {
    if (!confirm('Delete this document? This cannot be undone.')) return;

    try {
      var res = await fetch('/api/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Pin': adminPin,
        },
        body: JSON.stringify({ token: token }),
      });
      if (res.ok) loadPacks();
    } catch (err) {
      alert('Failed to delete document');
    }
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

  btnCloseModal.addEventListener('click', function () {
    qrModal.classList.remove('active');
  });

  qrModal.addEventListener('click', function (e) {
    if (e.target === qrModal) qrModal.classList.remove('active');
  });

  btnCopyUrl.addEventListener('click', function () {
    navigator.clipboard.writeText(qrViewUrl.textContent).then(function () {
      btnCopyUrl.textContent = '\u2713 Copied!';
      setTimeout(function () { btnCopyUrl.innerHTML = '&#128203; Copy Link'; }, 2000);
    });
  });

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------
  function fileIcon(mime) {
    if (mime.indexOf('pdf') !== -1) return '&#128196;';
    if (mime.indexOf('word') !== -1 || mime.indexOf('document') !== -1) return '&#128196;';
    if (mime.indexOf('excel') !== -1 || mime.indexOf('spreadsheet') !== -1) return '&#128200;';
    if (mime.indexOf('image/') === 0) return '&#127748;';
    return '&#128196;';
  }

  function formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  }

  function formatDate(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString('en-AU', {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }

  function esc(str) {
    var el = document.createElement('span');
    el.textContent = str;
    return el.innerHTML;
  }
})();

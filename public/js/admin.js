/* =========================================================================
   Solar Site Services — Admin Panel Logic
   ========================================================================= */

(function () {
  'use strict';

  let adminPin = '';

  // DOM refs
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
  const emptyState = document.getElementById('emptyState');

  const qrModal = document.getElementById('qrModal');
  const qrImg = document.getElementById('qrImg');
  const qrViewUrl = document.getElementById('qrViewUrl');
  const btnSaveQR = document.getElementById('btnSaveQR');
  const btnCopyUrl = document.getElementById('btnCopyUrl');
  const btnCloseModal = document.getElementById('btnCloseModal');

  // ---------------------------------------------------------------------------
  // Login
  // ---------------------------------------------------------------------------
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pin = pinInput.value.trim();
    if (!pin) return;

    // Verify PIN by attempting to list packs
    try {
      const res = await fetch('/api/packs', {
        headers: { 'X-Admin-Pin': pin },
      });
      if (res.ok) {
        adminPin = pin;
        sessionStorage.setItem('adminPin', pin);
        showApp();
        const packs = await res.json();
        renderPacks(packs);
      } else {
        loginError.classList.add('active');
      }
    } catch {
      loginError.textContent = 'Connection error. Please try again.';
      loginError.classList.add('active');
    }
  });

  // Check for saved session
  const savedPin = sessionStorage.getItem('adminPin');
  if (savedPin) {
    adminPin = savedPin;
    verifyAndLoad();
  }

  async function verifyAndLoad() {
    try {
      const res = await fetch('/api/packs', {
        headers: { 'X-Admin-Pin': adminPin },
      });
      if (res.ok) {
        showApp();
        const packs = await res.json();
        renderPacks(packs);
      } else {
        sessionStorage.removeItem('adminPin');
        adminPin = '';
      }
    } catch {
      // Stay on login
    }
  }

  function showApp() {
    loginOverlay.style.display = 'none';
    appHeader.style.display = '';
    appMain.style.display = '';
    loadTunnelStatus();
  }

  async function loadTunnelStatus() {
    try {
      const res = await fetch('/api/status', {
        headers: { 'X-Admin-Pin': adminPin },
      });
      if (res.ok) {
        const data = await res.json();
        const banner = document.getElementById('tunnelBanner');
        const urlEl = document.getElementById('tunnelUrl');
        if (data.publicUrl && !data.publicUrl.includes('localhost')) {
          urlEl.textContent = data.publicUrl;
          banner.style.display = '';
        }
      }
    } catch {
      // Not critical
    }
  }

  // ---------------------------------------------------------------------------
  // Drag & Drop + File Select
  // ---------------------------------------------------------------------------
  dropzone.addEventListener('click', () => fileInput.click());

  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });

  dropzone.addEventListener('dragleave', () => {
    dropzone.classList.remove('dragover');
  });

  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    if (e.dataTransfer.files.length) {
      uploadFile(e.dataTransfer.files[0]);
    }
  });

  fileInput.addEventListener('change', () => {
    if (fileInput.files.length) {
      uploadFile(fileInput.files[0]);
    }
  });

  // ---------------------------------------------------------------------------
  // Upload
  // ---------------------------------------------------------------------------
  function uploadFile(file) {
    hideAlerts();
    uploadProgress.classList.add('active');
    progressFill.style.width = '0%';
    progressLabel.textContent = `Uploading ${file.name}...`;

    const formData = new FormData();
    formData.append('file', file);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload');
    xhr.setRequestHeader('X-Admin-Pin', adminPin);

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) {
        const pct = Math.round((e.loaded / e.total) * 100);
        progressFill.style.width = pct + '%';
        progressLabel.textContent = `Uploading ${file.name}... ${pct}%`;
      }
    });

    xhr.addEventListener('load', () => {
      uploadProgress.classList.remove('active');
      fileInput.value = '';

      if (xhr.status === 200) {
        const data = JSON.parse(xhr.responseText);
        uploadSuccess.textContent = `"${data.originalName}" uploaded successfully!`;
        uploadSuccess.classList.add('active');
        showQRModal(data.qrDataUrl, data.viewUrl);
        loadPacks();
      } else {
        try {
          const err = JSON.parse(xhr.responseText);
          uploadError.textContent = err.error || 'Upload failed';
        } catch {
          uploadError.textContent = 'Upload failed';
        }
        uploadError.classList.add('active');
      }
    });

    xhr.addEventListener('error', () => {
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
      const res = await fetch('/api/packs', {
        headers: { 'X-Admin-Pin': adminPin },
      });
      if (res.ok) {
        const packs = await res.json();
        renderPacks(packs);
      }
    } catch {
      // Silently fail
    }
  }

  function renderPacks(packs) {
    packList.innerHTML = '';

    if (!packs.length) {
      packList.innerHTML = `
        <li class="empty-state">
          <div class="icon">&#128193;</div>
          <p>No documents uploaded yet</p>
        </li>`;
      return;
    }

    packs.slice().reverse().forEach((pack) => {
      const li = document.createElement('li');
      li.className = 'pack-item';
      li.innerHTML = `
        <div class="pack-icon">${fileIcon(pack.mimetype)}</div>
        <div class="pack-info">
          <div class="pack-name" title="${esc(pack.originalName)}">${esc(pack.originalName)}</div>
          <div class="pack-meta">${formatSize(pack.size)} &middot; ${formatDate(pack.uploadedAt)}</div>
        </div>
        <div class="pack-actions">
          <button class="btn btn-secondary btn-sm" data-qr="${pack.token}" title="Show QR Code">&#9638; QR</button>
          <button class="btn btn-danger btn-sm" data-delete="${pack.token}" title="Delete">&#128465;</button>
        </div>`;
      packList.appendChild(li);
    });

    // Attach listeners
    packList.querySelectorAll('[data-qr]').forEach((btn) => {
      btn.addEventListener('click', () => regenerateQR(btn.dataset.qr));
    });

    packList.querySelectorAll('[data-delete]').forEach((btn) => {
      btn.addEventListener('click', () => deletePack(btn.dataset.delete));
    });
  }

  async function regenerateQR(token) {
    try {
      const res = await fetch(`/api/packs/${token}/qr`, {
        method: 'POST',
        headers: { 'X-Admin-Pin': adminPin },
      });
      if (res.ok) {
        const data = await res.json();
        showQRModal(data.qrDataUrl, data.viewUrl);
      }
    } catch {
      alert('Failed to generate QR code');
    }
  }

  async function deletePack(token) {
    if (!confirm('Delete this document? This cannot be undone.')) return;

    try {
      const res = await fetch(`/api/packs/${token}`, {
        method: 'DELETE',
        headers: { 'X-Admin-Pin': adminPin },
      });
      if (res.ok) {
        loadPacks();
      }
    } catch {
      alert('Failed to delete document');
    }
  }

  // ---------------------------------------------------------------------------
  // QR Modal
  // ---------------------------------------------------------------------------
  function showQRModal(dataUrl, viewUrl) {
    qrImg.src = dataUrl;
    qrViewUrl.textContent = viewUrl;
    qrModal.classList.add('active');
  }

  btnCloseModal.addEventListener('click', () => {
    qrModal.classList.remove('active');
  });

  qrModal.addEventListener('click', (e) => {
    if (e.target === qrModal) qrModal.classList.remove('active');
  });

  btnSaveQR.addEventListener('click', () => {
    const link = document.createElement('a');
    link.download = 'qr-code.png';
    link.href = qrImg.src;
    link.click();
  });

  btnCopyUrl.addEventListener('click', () => {
    navigator.clipboard.writeText(qrViewUrl.textContent).then(() => {
      btnCopyUrl.textContent = '✓ Copied!';
      setTimeout(() => { btnCopyUrl.innerHTML = '&#128203; Copy Link'; }, 2000);
    });
  });

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------
  function fileIcon(mime) {
    if (mime.includes('pdf')) return '&#128196;';
    if (mime.includes('word') || mime.includes('document')) return '&#128196;';
    if (mime.includes('excel') || mime.includes('spreadsheet')) return '&#128200;';
    if (mime.startsWith('image/')) return '&#127748;';
    return '&#128196;';
  }

  function formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  }

  function formatDate(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString('en-AU', {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }

  function esc(str) {
    const el = document.createElement('span');
    el.textContent = str;
    return el.innerHTML;
  }
})();

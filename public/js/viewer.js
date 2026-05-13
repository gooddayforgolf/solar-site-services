/* =========================================================================
   Solar Site Services — Viewer Page Logic
   ========================================================================= */

(function () {
  'use strict';

  const fileCard = document.getElementById('fileCard');
  const loadingState = document.getElementById('loadingState');
  const errorState = document.getElementById('errorState');
  const fileName = document.getElementById('fileName');
  const fileSize = document.getElementById('fileSize');
  const fileDate = document.getElementById('fileDate');
  const fileType = document.getElementById('fileType');
  const btnDownload = document.getElementById('btnDownload');
  const btnPreview = document.getElementById('btnPreview');
  const previewArea = document.getElementById('previewArea');

  // Extract token from URL: /view/{token}
  const parts = window.location.pathname.split('/');
  const token = parts[2];

  if (!token) {
    showError();
    return;
  }

  loadDocument(token);

  async function loadDocument(token) {
    try {
      const res = await fetch(`/api/view/${token}`);
      if (!res.ok) {
        showError();
        return;
      }

      const data = await res.json();
      const fileUrl = `/api/view/${token}/file`;
      const downloadUrl = `/api/view/${token}/file?download=1`;

      fileName.textContent = data.filename;
      fileSize.innerHTML = `&#128190; ${formatSize(data.size)}`;
      fileDate.innerHTML = `&#128197; ${formatDate(data.uploadedAt)}`;
      fileType.innerHTML = `&#128196; ${friendlyType(data.mimetype)}`;

      btnDownload.href = downloadUrl;
      btnPreview.href = fileUrl;

      // Render preview based on file type
      if (data.mimetype === 'application/pdf') {
        previewArea.innerHTML = `<iframe class="file-preview" src="${fileUrl}" title="PDF Preview"></iframe>`;
      } else if (data.mimetype.startsWith('image/')) {
        previewArea.innerHTML = `
          <div style="padding:1.5rem;text-align:center;background:var(--gray-50)">
            <img src="${fileUrl}" alt="${esc(data.filename)}"
                 style="max-width:100%;max-height:700px;border-radius:var(--radius);box-shadow:var(--shadow)">
          </div>`;
      } else {
        previewArea.innerHTML = `
          <div class="file-preview-fallback">
            <div class="icon">&#128196;</div>
            <p>Preview is not available for this file type.</p>
            <p style="margin-top:0.5rem">Please download the file to view it.</p>
          </div>`;
      }

      loadingState.style.display = 'none';
      fileCard.style.display = '';

    } catch {
      showError();
    }
  }

  function showError() {
    loadingState.style.display = 'none';
    errorState.style.display = '';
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

  function friendlyType(mime) {
    const map = {
      'application/pdf': 'PDF Document',
      'application/msword': 'Word Document',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word Document',
      'application/vnd.ms-excel': 'Excel Spreadsheet',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'Excel Spreadsheet',
      'image/jpeg': 'JPEG Image',
      'image/png': 'PNG Image',
      'image/gif': 'GIF Image',
      'image/webp': 'WebP Image',
      'image/svg+xml': 'SVG Image',
    };
    return map[mime] || mime;
  }

  function esc(str) {
    const el = document.createElement('span');
    el.textContent = str;
    return el.innerHTML;
  }
})();

/* =========================================================================
   Solar Site Services — Viewer Page (Netlify version)
   ========================================================================= */

(function () {
  'use strict';

  var fileCard = document.getElementById('fileCard');
  var loadingState = document.getElementById('loadingState');
  var errorState = document.getElementById('errorState');
  var fileName = document.getElementById('fileName');
  var fileSize = document.getElementById('fileSize');
  var fileDate = document.getElementById('fileDate');
  var fileType = document.getElementById('fileType');
  var btnDownload = document.getElementById('btnDownload');
  var btnPreview = document.getElementById('btnPreview');
  var previewArea = document.getElementById('previewArea');

  // Get token from URL query param (?token=xxx) or path (/view/xxx)
  var params = new URLSearchParams(window.location.search);
  var token = params.get('token');

  if (!token) {
    // Try path-based: /view/{token}
    var parts = window.location.pathname.split('/');
    token = parts[2] || null;
  }

  if (!token) {
    showError();
    return;
  }

  loadDocument(token);

  async function loadDocument(token) {
    try {
      var res = await fetch('/api/view-info?token=' + encodeURIComponent(token));
      if (!res.ok) { showError(); return; }

      var data = await res.json();
      var fileUrl = '/api/download?token=' + encodeURIComponent(token) + '&mode=inline';
      var downloadUrl = '/api/download?token=' + encodeURIComponent(token) + '&mode=download';

      fileName.textContent = data.filename;
      fileSize.innerHTML = '&#128190; ' + formatSize(data.size);
      fileDate.innerHTML = '&#128197; ' + formatDate(data.uploadedAt);
      fileType.innerHTML = '&#128196; ' + friendlyType(data.mimetype);

      btnDownload.href = downloadUrl;
      btnPreview.href = fileUrl;

      if (data.mimetype === 'application/pdf') {
        previewArea.innerHTML = '<iframe class="file-preview" src="' + fileUrl + '" title="PDF Preview"></iframe>';
      } else if (data.mimetype.indexOf('image/') === 0) {
        previewArea.innerHTML =
          '<div style="padding:1.5rem;text-align:center;background:var(--gray-50)">' +
          '<img src="' + fileUrl + '" alt="' + esc(data.filename) + '"' +
          ' style="max-width:100%;max-height:700px;border-radius:var(--radius);box-shadow:var(--shadow)">' +
          '</div>';
      } else {
        previewArea.innerHTML =
          '<div class="file-preview-fallback">' +
          '<div class="icon">&#128196;</div>' +
          '<p>Preview is not available for this file type.</p>' +
          '<p style="margin-top:0.5rem">Please download the file to view it.</p>' +
          '</div>';
      }

      loadingState.style.display = 'none';
      fileCard.style.display = '';

    } catch (err) {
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
    var d = new Date(iso);
    return d.toLocaleDateString('en-AU', {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }

  function friendlyType(mime) {
    var map = {
      'application/pdf': 'PDF Document',
      'application/msword': 'Word Document',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word Document',
      'application/vnd.ms-excel': 'Excel Spreadsheet',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'Excel Spreadsheet',
      'image/jpeg': 'JPEG Image',
      'image/png': 'PNG Image',
      'image/gif': 'GIF Image',
      'image/webp': 'WebP Image',
    };
    return map[mime] || mime;
  }

  function esc(str) {
    var el = document.createElement('span');
    el.textContent = str;
    return el.innerHTML;
  }
})();

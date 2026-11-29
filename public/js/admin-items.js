
/**
 * Administrator Item Reports Review & Management
 * Uses event delegation instead of inline onclick handlers.
 */

let activeItemToReview = null;
const adminReportsMap = new Map();

document.addEventListener('DOMContentLoaded', () => {
  const token = getAuthToken();
  const user = getCurrentUser();

  if (!token || !user || user.role !== 'admin') {
    window.location.href = 'admin-login.html';
    return;
  }

  const tbody = document.getElementById('adminReportsTableBody');
  const filterStatus = document.getElementById('filterStatus');
  const filterType = document.getElementById('filterType');
  const approveBtn = document.getElementById('modalApproveBtn');
  const rejectBtn = document.getElementById('modalRejectBtn');

  if (!tbody || !filterStatus || !filterType) {
    console.error('Admin reports page elements are missing.');
    return;
  }

  loadAdminReports();

  filterStatus.addEventListener('change', loadAdminReports);
  filterType.addEventListener('change', loadAdminReports);

  // Review buttons: event delegation, compatible with CSP.
  tbody.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action="review"]');

    if (!button) return;

    const item = adminReportsMap.get(button.dataset.id);

    if (item) {
      openReviewModal(item);
    }
  });

  // Let administrators replace legacy or missing photos with persistent Cloudinary uploads.
  tbody.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action="upload-photo"]');
    if (!button) return;
    chooseAndUploadItemPhoto(button.dataset.id);
  });

  if (approveBtn) {
    approveBtn.addEventListener('click', () => {
      updateReportStatus('approved');
    });
  }

  if (rejectBtn) {
    rejectBtn.addEventListener('click', () => {
      updateReportStatus('rejected');
    });
  }
});

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

async function loadAdminReports() {
  const token = getAuthToken();
  const tbody = document.getElementById('adminReportsTableBody');
  const status = document.getElementById('filterStatus').value;
  const type = document.getElementById('filterType').value;

  adminReportsMap.clear();

  tbody.innerHTML = `
    <tr>
      <td colspan="7" class="empty-state">Loading reports...</td>
    </tr>
  `;

  try {
    const params = new URLSearchParams({ status, type });

    const res = await fetch(`/api/admin/reports?${params}`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const data = await res.json();

    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Unable to load reports.');
    }

    if (!Array.isArray(data.reports) || data.reports.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="empty-state">
            <div class="empty-state-title">No reports matching filters</div>
            <p>Select another status or type.</p>
          </td>
        </tr>
      `;
      return;
    }

    data.reports.forEach((item) => {
      adminReportsMap.set(String(item._id), item);
    });

    tbody.innerHTML = data.reports.map((item) => {
      const id = escapeHTML(item._id);
      const name = escapeHTML(item.itemName);
      const description = escapeHTML(item.description || '');
      const location = escapeHTML(item.location);
      const category = escapeHTML(item.category);
      const contact = escapeHTML(item.contactInfo);
      const reporter = escapeHTML(item.reportedBy?.name || 'Unknown');
      const studentId = escapeHTML(item.reportedBy?.studentId || '');
      const department = escapeHTML(item.reportedBy?.department || '');
      const date = escapeHTML(formatDate(item.dateReported));
      const itemType = item.type === 'lost' ? 'lost' : 'found';
      const itemStatus = escapeHTML(item.status);
      const image = item.image
        ? `<img src="${escapeHTML(item.image)}" alt="${name}"
             style="width:50px;height:50px;object-fit:cover;border-radius:4px;">`
        : `<div class="empty-state">No image</div>`;

      return `
        <tr>
          <td style="width:70px;">${image}</td>

          <td>
            <strong>${name}</strong>
            <div style="font-size:12px;color:var(--text-muted);">
              ${description.substring(0, 50)}
            </div>
            ${contact ? `<div style="font-size:11px;">${contact}</div>` : ''}
          </td>

          <td>
            <span class="badge badge-type-${itemType}">${itemType}</span>
            <div style="font-size:12px;margin-top:4px;">${category}</div>
          </td>

          <td>
            <div>${location}</div>
            <div style="font-size:12px;color:var(--text-muted);">${date}</div>
          </td>

          <td>
            <div>${reporter}</div>
            <div style="font-size:11px;color:var(--text-muted);">
              ${studentId} ${department ? '&bull; ' + department : ''}
            </div>
          </td>

          <td>
            <span class="badge badge-${itemStatus}">${itemStatus}</span>
          </td>

          <td>
            <button
              type="button"
              class="btn btn-outline btn-sm"
              data-action="review"
              data-id="${id}">
              <i class="fa-solid fa-sliders"></i> Review
            </button>
            <button
              type="button"
              class="btn btn-outline btn-sm"
              data-action="upload-photo"
              data-id="${id}"
              style="margin-top:6px;">
              <i class="fa-solid fa-camera"></i> Add / Replace Photo
            </button>
          </td>
        </tr>
      `;
    }).join('');

  } catch (error) {
    console.error('Error fetching admin reports:', error);

    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="empty-state">
          ${escapeHTML(error.message || 'Unable to load reports.')}
        </td>
      </tr>
    `;
  }
}


async function chooseAndUploadItemPhoto(itemId) {
  const item = adminReportsMap.get(itemId);
  if (!item) return;

  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/jpeg,image/png,image/webp';

  input.addEventListener('change', async () => {
    const file = input.files && input.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert('Image size cannot exceed 5 MB.');
      return;
    }

    const formData = new FormData();
    formData.append('image', file);

    try {
      const response = await fetch(
        `/api/items/${encodeURIComponent(itemId)}/image`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${getAuthToken()}`
          },
          body: formData
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Photo upload failed.');
      }

      alert(`Photo saved for "${item.itemName}". The homepage will now use the permanent image.`);
      await loadAdminReports();
    } catch (error) {
      console.error('Item photo upload failed:', error);
      alert(error.message || 'Unable to upload this photo. Please try again.');
    }
  }, { once: true });

  input.click();
}

function openReviewModal(item) {
  activeItemToReview = item;

  const modal = document.getElementById('reviewModal');
  const summary = document.getElementById('modalItemSummary');
  const notes = document.getElementById('adminNotes');
  const alertBox = document.getElementById('modalAlert');

  if (!modal || !summary || !notes || !alertBox) {
    console.error('Review modal elements are missing.');
    return;
  }

  alertBox.innerHTML = '';
  notes.value = item.adminNotes || '';

  summary.innerHTML = `
    <div style="background:var(--bg-surface-alt);padding:12px;border-radius:var(--radius-sm);font-size:13px;">
      <div><strong>Item:</strong>
        ${escapeHTML(item.itemName)}
        (${escapeHTML(item.type).toUpperCase()})
      </div>
      <div><strong>Location:</strong> ${escapeHTML(item.location)}</div>
      <div><strong>Description:</strong> ${escapeHTML(item.description)}</div>
      ${item.contactInfo
        ? `<div><strong>Private Contact:</strong> ${escapeHTML(item.contactInfo)}</div>`
        : ''}
    </div>
  `;

  modal.classList.add('active');
}

function closeReviewModal() {
  const modal = document.getElementById('reviewModal');

  if (modal) {
    modal.classList.remove('active');
  }

  activeItemToReview = null;
}

async function updateReportStatus(newStatus) {
  if (!activeItemToReview) return;

  const token = getAuthToken();
  const adminNotes = document.getElementById('adminNotes').value.trim();

  try {
    const res = await fetch(
      `/api/admin/reports/${encodeURIComponent(activeItemToReview._id)}/status`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          status: newStatus,
          adminNotes
        })
      }
    );

    const data = await res.json();

    if (!res.ok || !data.success) {
      showAlert(
        'modalAlert',
        data.message || 'Status update failed.',
        'danger'
      );
      return;
    }

    closeReviewModal();
    await loadAdminReports();

  } catch (error) {
    console.error('Error updating report status:', error);

    showAlert(
      'modalAlert',
      'Server communication failure.',
      'danger'
    );
  }
}

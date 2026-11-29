/**
 * Administrator Claims & Handover Confirmation
 */

let activeClaimToEvaluate = null;

document.addEventListener('DOMContentLoaded', () => {
  const token = getAuthToken();
  const user = getCurrentUser();

  if (!token || !user || user.role !== 'admin') {
    window.location.href = 'admin-login.html';
    return;
  }

  loadAdminClaims();

  const filter = document.getElementById('claimFilterStatus');
  if (filter) filter.addEventListener('change', loadAdminClaims);

  document.getElementById('modalClaimApproveBtn').addEventListener('click', () => updateClaimStatus('approved'));
  document.getElementById('modalClaimRejectBtn').addEventListener('click', () => updateClaimStatus('rejected'));
});

async function loadAdminClaims() {
  const token = getAuthToken();
  const tbody = document.getElementById('adminClaimsTableBody');
  const status = document.getElementById('claimFilterStatus').value;

  tbody.innerHTML = `<tr><td colspan="6" class="empty-state"><i class="fa-solid fa-spinner fa-spin"></i> Loading claims...</td></tr>`;

  try {
    const res = await fetch(`/api/admin/claims?status=${status}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    const data = await res.json();

    if (!data.success || !data.claims || data.claims.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="empty-state">
            <i class="fa-solid fa-folder-open empty-state-icon"></i>
            <div class="empty-state-title">No claims found</div>
            <p class="empty-state-text">No ownership claims match the selected criteria.</p>
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = data.claims.map(claim => `
      <tr>
        <td>
          <strong>${claim.item ? claim.item.itemName : 'N/A'}</strong>
          <div style="font-size: 12px; color: var(--text-muted);">${claim.item ? `${claim.item.category} &bull; ${claim.item.location}` : ''}</div>
          ${claim.item && claim.item.image ? `<img src="${claim.item.image}" alt="" style="width: 44px; height: 44px; object-fit: cover; margin-top: 6px; border-radius: 4px;">` : ''}
        </td>
        <td>
          <strong>${claim.claimedBy ? claim.claimedBy.name : 'Unknown'}</strong>
          <div style="font-size: 12px; color: var(--text-muted);">${claim.claimedBy ? `${claim.claimedBy.studentId} &bull; ${claim.claimedBy.department}` : ''}</div>
          <div style="font-size: 12px; color: var(--primary-navy);">${claim.claimedBy ? claim.claimedBy.email : ''}</div>
        </td>
        <td style="max-width: 280px; font-size: 13px;">
          <div style="background: var(--bg-surface-alt); padding: 8px 10px; border-radius: 4px; border-left: 3px solid var(--primary-navy-light);">
            ${claim.explanation}
          </div>
          ${claim.adminResponse ? `<div style="font-size: 11px; margin-top: 4px; color: var(--text-muted);"><strong>Admin Response:</strong> ${claim.adminResponse}</div>` : ''}
        </td>
        <td>${formatDate(claim.createdAt)}</td>
        <td>
          <span class="badge badge-${claim.status}">${claim.status}</span>
          ${claim.handoverDate ? `<div style="font-size: 11px; color: var(--status-received); margin-top: 4px;">Handed: ${formatDate(claim.handoverDate)}</div>` : ''}
        </td>
        <td>
          <div style="display: flex; flex-direction: column; gap: 6px;">
            ${claim.status === 'pending' ? `
              <button class="btn btn-primary btn-sm" onclick='openClaimModal(${JSON.stringify(claim)})'>
                <i class="fa-solid fa-gavel"></i> Evaluate
              </button>
            ` : ''}

            ${claim.status === 'approved' ? `
              <button class="btn btn-accent btn-sm" onclick='confirmItemHandover("${claim._id}")'>
                <i class="fa-solid fa-handshake"></i> Confirm Handover
              </button>
              <button class="btn btn-outline btn-sm" onclick='openClaimModal(${JSON.stringify(claim)})'>
                Edit Decision
              </button>
            ` : ''}

            ${claim.status === 'received' ? `
              <span style="font-size: 12px; color: var(--status-received); font-weight: 600;">
                <i class="fa-solid fa-circle-check"></i> Completed
              </span>
            ` : ''}

            ${claim.status === 'rejected' ? `
              <button class="btn btn-outline btn-sm" onclick='openClaimModal(${JSON.stringify(claim)})'>
                Re-evaluate
              </button>
            ` : ''}
          </div>
        </td>
      </tr>
    `).join('');

  } catch (error) {
    console.error('Error fetching admin claims:', error);
    tbody.innerHTML = `<tr><td colspan="6" class="empty-state">Unable to load claims.</td></tr>`;
  }
}

function openClaimModal(claim) {
  activeClaimToEvaluate = claim;
  const modal = document.getElementById('claimModal');
  const details = document.getElementById('claimModalDetails');
  const response = document.getElementById('adminClaimResponse');
  const alertBox = document.getElementById('claimModalAlert');

  alertBox.innerHTML = '';
  response.value = claim.adminResponse || '';

  details.innerHTML = `
    <div style="background: var(--bg-surface-alt); padding: 12px; border-radius: var(--radius-sm); font-size: 13px;">
      <div><strong>Item:</strong> ${claim.item ? claim.item.itemName : 'N/A'}</div>
      <div><strong>Claimant:</strong> ${claim.claimedBy ? `${claim.claimedBy.name} (${claim.claimedBy.studentId})` : 'N/A'}</div>
      <div style="margin-top: 6px;"><strong>Proof Statement:</strong> "${claim.explanation}"</div>
    </div>
  `;

  modal.classList.add('active');
}

function closeClaimModal() {
  const modal = document.getElementById('claimModal');
  modal.classList.remove('active');
  activeClaimToEvaluate = null;
}

// Update Claim Status (Approve or Reject)
async function updateClaimStatus(status) {
  if (!activeClaimToEvaluate) return;

  const token = getAuthToken();
  const adminResponse = document.getElementById('adminClaimResponse').value.trim();

  try {
    const res = await fetch(`/api/admin/claims/${activeClaimToEvaluate._id}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ status, adminResponse })
    });

    const data = await res.json();

    if (!data.success) {
      showAlert('claimModalAlert', data.message || 'Status update failed.', 'danger');
      return;
    }

    closeClaimModal();
    showAlert('adminClaimActionAlert', `Claim request ${status} successfully.`, 'success');
    loadAdminClaims();

  } catch (error) {
    console.error('Update claim error:', error);
    showAlert('claimModalAlert', 'Failed to update claim.', 'danger');
  }
}

// Confirm Physical Handover
async function confirmItemHandover(claimId) {
  if (!confirm('Are you sure you want to confirm that this item was physically returned to the student? This marks the item as Returned.')) {
    return;
  }

  const token = getAuthToken();

  try {
    const res = await fetch(`/api/admin/claims/${claimId}/handover`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` }
    });

    const data = await res.json();

    if (!data.success) {
      showAlert('adminClaimActionAlert', data.message || 'Handover confirmation failed.', 'danger');
      return;
    }

    showAlert('adminClaimActionAlert', 'Handover confirmed! Claim marked as Received and Item marked as Returned.', 'success');
    loadAdminClaims();

  } catch (error) {
    console.error('Handover error:', error);
    showAlert('adminClaimActionAlert', 'Failed to record handover.', 'danger');
  }
}

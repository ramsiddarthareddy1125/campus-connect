/**
 * Administrator Dashboard Overview Logic
 */

document.addEventListener('DOMContentLoaded', () => {
  const token = getAuthToken();
  const user = getCurrentUser();

  // Guard: Must be admin
  if (!token || !user || user.role !== 'admin') {
    window.location.href = 'admin-login.html';
    return;
  }

  const greeting = document.getElementById('adminGreeting');
  if (greeting) {
    greeting.textContent = `Security Operations Center &bull; ${user.name}`;
  }

  loadAdminDashboard();
});

async function loadAdminDashboard() {
  const token = getAuthToken();

  try {
    const res = await fetch('/api/admin/dashboard', {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    const data = await res.json();

    if (!data.success) {
      if (res.status === 403 || res.status === 401) {
        logout();
      }
      return;
    }

    // Populate Metrics
    document.getElementById('statPendingReports').textContent = data.stats.pendingReports;
    document.getElementById('statPendingClaims').textContent = data.stats.pendingClaims;
    document.getElementById('statApprovedClaims').textContent = data.stats.approvedClaims;
    document.getElementById('statReturnedItems').textContent = data.stats.returnedItems;
    document.getElementById('statTotalStudents').textContent = data.stats.totalStudents;

    // Recent Reports Table
    const reportsTbody = document.getElementById('recentAdminReports');
    if (reportsTbody) {
      if (!data.recentReports || data.recentReports.length === 0) {
        reportsTbody.innerHTML = `<tr><td colspan="4" class="empty-state">No submissions yet</td></tr>`;
      } else {
        reportsTbody.innerHTML = data.recentReports.map(item => `
          <tr>
            <td><strong>${item.itemName}</strong></td>
            <td><span class="badge ${item.type === 'lost' ? 'badge-type-lost' : 'badge-type-found'}">${item.type}</span></td>
            <td>${item.reportedBy ? item.reportedBy.name : 'Unknown'}</td>
            <td><span class="badge badge-${item.status}">${item.status}</span></td>
          </tr>
        `).join('');
      }
    }

    // Recent Claims Table
    const claimsTbody = document.getElementById('recentAdminClaims');
    if (claimsTbody) {
      if (!data.recentClaims || data.recentClaims.length === 0) {
        claimsTbody.innerHTML = `<tr><td colspan="3" class="empty-state">No claims lodged yet</td></tr>`;
      } else {
        claimsTbody.innerHTML = data.recentClaims.map(claim => `
          <tr>
            <td>
              <strong>${claim.claimedBy ? claim.claimedBy.name : 'Student'}</strong>
              <div style="font-size: 11px; color: var(--text-muted);">${claim.claimedBy ? claim.claimedBy.studentId : ''}</div>
            </td>
            <td>${claim.item ? claim.item.itemName : 'N/A'}</td>
            <td><span class="badge badge-${claim.status}">${claim.status}</span></td>
          </tr>
        `).join('');
      }
    }

  } catch (error) {
    console.error('Admin dashboard loading error:', error);
  }
}


/**
 * Student Dashboard & My Reports Logic
 * Handles:
 * 1. Student authentication and route protection
 * 2. Dashboard statistics
 * 3. Recent reports
 * 4. Recent claims
 * 5. Complete My Reports table
 */

document.addEventListener('DOMContentLoaded', () => {
  const token = getAuthToken();
  const user = getCurrentUser();

  // Route protection
  if (!token || !user) {
    window.location.href = 'login.html';
    return;
  }

  if (user.role === 'admin') {
    window.location.href = 'admin-dashboard.html';
    return;
  }

  // Personalize dashboard greeting
  const greetingEl = document.getElementById('studentGreeting');

  if (greetingEl) {
    greetingEl.textContent = `Welcome Back, ${user.name || 'Student'}!`;
  }

  const subtextEl = document.getElementById('studentSubtext');

  if (subtextEl) {
    const department = user.department || 'Department not specified';
    const studentId = user.studentId || 'ID not available';

    subtextEl.textContent = `${department} • ID: ${studentId}`;
  }

  // Student Dashboard
  if (document.getElementById('statTotalReports')) {
    loadDashboardData();
  }

  // My Reports Page
  if (document.getElementById('myReportsTableBody')) {
    loadMyReports();
  }
});


/* =========================================
   SHARED SAFE RENDERING HELPERS
========================================= */

// Create an HTML element safely.
function sdCreateElement(tag, className = '', text = '') {
  const element = document.createElement(tag);

  if (className) {
    element.className = className;
  }

  if (text !== undefined && text !== null) {
    element.textContent = String(text);
  }

  return element;
}


// Create a table cell.
function sdCreateCell(content, className = '') {
  const cell = sdCreateElement('td', className);

  if (content instanceof Node) {
    cell.appendChild(content);
  } else {
    cell.textContent = content === undefined || content === null
      ? '—'
      : String(content);
  }

  return cell;
}


// Create a status badge.
function sdCreateBadge(status, extraClass = '') {
  const safeStatus = String(status || 'unknown')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');

  const badge = sdCreateElement(
    'span',
    `badge badge-${safeStatus} ${extraClass}`.trim(),
    status || 'Unknown'
  );

  return badge;
}


// Create an empty or error table row.
function sdCreateMessageRow(colspan, message, iconClass = 'fa-folder-open') {
  const row = document.createElement('tr');
  const cell = sdCreateElement('td', 'empty-state');

  cell.colSpan = colspan;

  if (iconClass) {
    const icon = sdCreateElement(
      'i',
      `fa-solid ${iconClass} empty-state-icon`
    );

    icon.setAttribute('aria-hidden', 'true');
    cell.appendChild(icon);
  }

  const text = sdCreateElement('p', 'empty-state-text', message);
  cell.appendChild(text);

  row.appendChild(cell);

  return row;
}


// Format dates using the existing helper from main.js.
// A fallback is provided in case that helper is unavailable.
function sdFormatDate(dateValue) {
  if (!dateValue) {
    return '—';
  }

  try {
    if (typeof formatDate === 'function') {
      return formatDate(dateValue);
    }

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
      return '—';
    }

    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });

  } catch (error) {
    return '—';
  }
}


// Validate image paths before displaying them.
function sdIsSafeImageUrl(imageUrl) {
  if (typeof imageUrl !== 'string' || !imageUrl.trim()) {
    return false;
  }

  const value = imageUrl.trim();

  return (
    value.startsWith('/') ||
    value.startsWith('./') ||
    value.startsWith('../') ||
    value.startsWith('https://') ||
    value.startsWith('http://') ||
    value.startsWith('data:image/')
  );
}


// Create a safe item image or placeholder.
function sdCreateItemImage(imageUrl, itemName) {
  const wrapper = sdCreateElement('div', 'my-report-image-wrapper');

  if (sdIsSafeImageUrl(imageUrl)) {
    const image = sdCreateElement('img', 'my-report-image');

    image.src = imageUrl;
    image.alt = itemName || 'Reported item';
    image.loading = 'lazy';

    image.addEventListener('error', () => {
      wrapper.replaceChildren(
        sdCreateElement(
          'div',
          'my-report-image-placeholder',
          ''
        )
      );

      const placeholder = wrapper.firstElementChild;
      const icon = sdCreateElement('i', 'fa-solid fa-image');

      icon.setAttribute('aria-hidden', 'true');
      placeholder.appendChild(icon);
    }, { once: true });

    wrapper.appendChild(image);

  } else {
    const placeholder = sdCreateElement(
      'div',
      'my-report-image-placeholder'
    );

    const icon = sdCreateElement('i', 'fa-solid fa-image');

    icon.setAttribute('aria-hidden', 'true');
    placeholder.appendChild(icon);

    wrapper.appendChild(placeholder);
  }

  return wrapper;
}


// Create a location cell with an icon.
function sdCreateLocationCell(location) {
  const wrapper = sdCreateElement('span', 'my-report-location');

  const icon = sdCreateElement('i', 'fa-solid fa-location-dot');

  icon.setAttribute('aria-hidden', 'true');

  wrapper.appendChild(icon);
  wrapper.appendChild(
    document.createTextNode(` ${location || 'Not specified'}`)
  );

  return wrapper;
}


// Display an error message in a table.
function sdShowTableError(tbody, colspan, message) {
  if (!tbody) return;

  tbody.replaceChildren(
    sdCreateMessageRow(colspan, message, 'fa-triangle-exclamation')
  );
}


// Handle unauthorized responses.
function sdHandleUnauthorized(response) {
  if (response.status === 401) {
    if (typeof logout === 'function') {
      logout();
    } else {
      window.location.href = 'login.html';
    }

    return true;
  }

  return false;
}


/* =========================================
   STUDENT DASHBOARD
========================================= */

async function loadDashboardData() {
  const token = getAuthToken();

  const reportsTbody = document.getElementById('recentReportsTableBody');
  const claimsTbody = document.getElementById('recentClaimsTableBody');

  try {
    const response = await fetch('/api/dashboard/student', {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (sdHandleUnauthorized(response)) {
      return;
    }

    if (!response.ok) {
      throw new Error(`Dashboard request failed: ${response.status}`);
    }

    const data = await response.json();

    if (!data || !data.success) {
      throw new Error(data?.message || 'Unable to load dashboard data.');
    }

    // Update dashboard statistics.
    const stats = data.stats || {};

    const statElements = {
      statTotalReports: stats.totalReports,
      statLostReports: stats.lostReports,
      statFoundReports: stats.foundReports,
      statPendingClaims: stats.pendingClaims,
      statApprovedClaims: stats.approvedClaims
    };

    Object.entries(statElements).forEach(([id, value]) => {
      const element = document.getElementById(id);

      if (element) {
        element.textContent = Number(value) || 0;
      }
    });

    // Render recent reports.
    if (reportsTbody) {
      renderRecentReports(reportsTbody, data.recentReports);
    }

    // Render recent claims.
    if (claimsTbody) {
      renderRecentClaims(claimsTbody, data.recentClaims);
    }

  } catch (error) {
    console.error('Error fetching student dashboard:', error);

    sdShowTableError(
      reportsTbody,
      6,
      'Unable to load recent reports. Please refresh the page.'
    );

    sdShowTableError(
      claimsTbody,
      5,
      'Unable to load recent claims. Please refresh the page.'
    );
  }
}


// Render recent reports on the dashboard.
function renderRecentReports(tbody, reports) {
  tbody.replaceChildren();

  if (!Array.isArray(reports) || reports.length === 0) {
    tbody.appendChild(
      sdCreateMessageRow(
        6,
        'No reports submitted yet. Report a lost item or submit something you found on campus.',
        'fa-folder-open'
      )
    );

    return;
  }

  reports.forEach(item => {
    const row = document.createElement('tr');

    const name = sdCreateElement(
      'strong',
      '',
      item.itemName || 'Unnamed item'
    );

    row.appendChild(sdCreateCell(name));

    const typeBadge = sdCreateBadge(
      item.type || 'unknown',
      item.type === 'lost'
        ? 'badge-type-lost'
        : 'badge-type-found'
    );

    row.appendChild(sdCreateCell(typeBadge));
    row.appendChild(sdCreateCell(item.category || '—'));
    row.appendChild(sdCreateCell(sdCreateLocationCell(item.location)));
    row.appendChild(sdCreateCell(sdFormatDate(item.dateReported)));
    row.appendChild(sdCreateCell(sdCreateBadge(item.status)));

    tbody.appendChild(row);
  });
}


// Render recent claims on the dashboard.
function renderRecentClaims(tbody, claims) {
  tbody.replaceChildren();

  if (!Array.isArray(claims) || claims.length === 0) {
    tbody.appendChild(
      sdCreateMessageRow(
        5,
        'No active claims. If you find your lost property in Browse Items, you can submit an ownership claim.',
        'fa-hand-holding-hand'
      )
    );

    return;
  }

  claims.forEach(claim => {
    const row = document.createElement('tr');

    const itemName = claim.item?.itemName || 'Item details unavailable';
    const category = claim.item?.category || 'N/A';

    row.appendChild(
      sdCreateCell(sdCreateElement('strong', '', itemName))
    );

    row.appendChild(sdCreateCell(category));
    row.appendChild(sdCreateCell(sdFormatDate(claim.createdAt)));
    row.appendChild(sdCreateCell(sdCreateBadge(claim.status)));

    const handoverCell = document.createElement('td');

    if (claim.status === 'received') {
      const badge = sdCreateBadge('Handed Over', 'badge-received');
      const icon = sdCreateElement('i', 'fa-solid fa-check-double');

      icon.setAttribute('aria-hidden', 'true');
      badge.prepend(icon, document.createTextNode(' '));

      handoverCell.appendChild(badge);

    } else if (claim.status === 'approved') {
      handoverCell.appendChild(
        sdCreateBadge('Ready for Pickup', 'badge-approved')
      );

    } else {
      handoverCell.appendChild(
        sdCreateElement('span', 'claim-pending-text', 'Pending Review')
      );
    }

    row.appendChild(handoverCell);
    tbody.appendChild(row);
  });
}


/* =========================================
   MY REPORTS PAGE
========================================= */

async function loadMyReports() {
  const token = getAuthToken();
  const tbody = document.getElementById('myReportsTableBody');

  if (!tbody) return;

  try {
    const response = await fetch('/api/items/my-reports', {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (sdHandleUnauthorized(response)) {
      return;
    }

    if (!response.ok) {
      throw new Error(`Reports request failed: ${response.status}`);
    }

    const data = await response.json();

    if (!data || !data.success || !Array.isArray(data.items)) {
      throw new Error(data?.message || 'Invalid reports response.');
    }

    if (data.items.length === 0) {
      renderNoReports(tbody);
      return;
    }

    renderMyReports(tbody, data.items);

  } catch (error) {
    console.error('Error loading my reports:', error);

    sdShowTableError(
      tbody,
      8,
      'Unable to load your reports. Please refresh the page and try again.'
    );
  }
}


// Empty state for My Reports.
function renderNoReports(tbody) {
  tbody.replaceChildren();

  const row = document.createElement('tr');
  const cell = sdCreateElement('td', 'empty-state');

  cell.colSpan = 8;

  const icon = sdCreateElement(
    'i',
    'fa-solid fa-box-archive empty-state-icon'
  );

  icon.setAttribute('aria-hidden', 'true');

  const title = sdCreateElement(
    'div',
    'empty-state-title',
    "You haven't reported any items yet"
  );

  const description = sdCreateElement(
    'p',
    'empty-state-text',
    'Report a lost belonging or submit found items using the Report form.'
  );

  const link = sdCreateElement('a', 'btn btn-primary btn-sm');

  link.href = 'report.html';

  const linkIcon = sdCreateElement('i', 'fa-solid fa-plus');

  linkIcon.setAttribute('aria-hidden', 'true');

  link.appendChild(linkIcon);
  link.appendChild(document.createTextNode(' Submit Report'));

  cell.append(icon, title, description, link);
  row.appendChild(cell);
  tbody.appendChild(row);
}


// Render the complete reports table.
function renderMyReports(tbody, items) {
  tbody.replaceChildren();

  items.forEach(item => {
    const row = document.createElement('tr');

    // Item photograph.
    row.appendChild(
      sdCreateCell(
        sdCreateItemImage(item.image, item.itemName)
      )
    );

    // Item name and description.
    const nameCell = document.createElement('td');

    nameCell.appendChild(
      sdCreateElement(
        'strong',
        '',
        item.itemName || 'Unnamed item'
      )
    );

    const description = String(item.description || '').trim();

    if (description) {
      const shortDescription = description.length > 50
        ? `${description.substring(0, 50)}...`
        : description;

      nameCell.appendChild(
        sdCreateElement(
          'div',
          'my-report-description',
          shortDescription
        )
      );
    }

    row.appendChild(nameCell);

    // Item type.
    const type = String(item.type || 'unknown').toLowerCase();

    const typeBadge = sdCreateBadge(
      type,
      type === 'lost'
        ? 'badge-type-lost'
        : 'badge-type-found'
    );

    row.appendChild(sdCreateCell(typeBadge));

    // Category.
    row.appendChild(
      sdCreateCell(item.category || '—')
    );

    // Campus location.
    row.appendChild(
      sdCreateCell(sdCreateLocationCell(item.location))
    );

    // Date reported.
    row.appendChild(
      sdCreateCell(sdFormatDate(item.dateReported))
    );

    // Review status.
    row.appendChild(
      sdCreateCell(sdCreateBadge(item.status))
    );

    // Administrator notes.
    const notesCell = document.createElement('td');
    notesCell.className = 'my-report-admin-notes';

    if (item.adminNotes) {
      const notes = String(item.adminNotes);

      const notesWrapper = sdCreateElement('span', 'my-report-notes-text');

      notesWrapper.title = notes;
      notesWrapper.textContent = notes;

      const infoIcon = sdCreateElement(
        'i',
        'fa-solid fa-circle-info'
      );

      infoIcon.setAttribute('aria-hidden', 'true');

      notesCell.append(infoIcon, document.createTextNode(' '), notesWrapper);

    } else {
      notesCell.textContent = '—';
    }

    row.appendChild(notesCell);

    tbody.appendChild(row);
  });
}

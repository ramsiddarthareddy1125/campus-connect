
/**
 * Campus Connect - Claims Management & Item Details Logic
 */

// Initialize relevant pages
document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('itemDetailContent')) {
    initItemDetailPage();
  }

  if (document.getElementById('myClaimsTableBody')) {
    loadMyClaims();
  }
});

// =========================================
// SHARED HELPERS
// =========================================

function createElement(tag, className, text) {
  const element = document.createElement(tag);

  if (className) {
    element.className = className;
  }

  if (text !== undefined && text !== null) {
    element.textContent = String(text);
  }

  return element;
}

function showClaimMessage(containerId, message, type = 'danger') {
  const container = document.getElementById(containerId);

  if (!container) return;

  const allowedTypes = ['success', 'danger', 'info'];
  const safeType = allowedTypes.includes(type) ? type : 'danger';

  const icons = {
    success: 'circle-check',
    danger: 'triangle-exclamation',
    info: 'circle-info'
  };

  const alert = createElement('div', `alert alert-${safeType}`);

  const icon = createElement(
    'i',
    `fa-solid fa-${icons[safeType]}`
  );

  icon.setAttribute('aria-hidden', 'true');

  const text = createElement('div', '', message);

  alert.append(icon, text);
  container.replaceChildren(alert);
}

function showItemMessage(container, message, iconClass = 'fa-circle-info') {
  const wrapper = createElement('div', 'empty-state item-detail-loading');

  const icon = createElement(
    'i',
    `fa-solid ${iconClass} empty-state-icon`
  );

  icon.setAttribute('aria-hidden', 'true');

  const text = createElement('p', 'empty-state-text', message);

  wrapper.append(icon, text);
  container.replaceChildren(wrapper);
}

function getReporterId(reportedBy) {
  if (!reportedBy) return null;

  if (typeof reportedBy === 'object') {
    return reportedBy._id ? String(reportedBy._id) : null;
  }

  return String(reportedBy);
}

function getUserId(user) {
  if (!user) return null;

  const id = user.id || user._id;

  return id ? String(id) : null;
}

// =========================================
// ITEM DETAILS PAGE
// =========================================

async function initItemDetailPage() {
  const urlParams = new URLSearchParams(window.location.search);
  const itemId = urlParams.get('id');

  const container = document.getElementById('itemDetailContent');
  const claimSection = document.getElementById('claimSection');

  if (!itemId) {
    window.location.href = 'browse.html';
    return;
  }

  const user = getCurrentUser();
  const token = getAuthToken();

  showItemMessage(
    container,
    'Loading item records...',
    'fa-spinner fa-spin'
  );

  try {
    const response = await fetch(
      `/api/items/${encodeURIComponent(itemId)}`
    );

    if (!response.ok) {
      throw new Error(`Server returned status ${response.status}`);
    }

    const data = await response.json();

    if (!data.success || !data.item) {
      showItemMessage(
        container,
        'Item not found.',
        'fa-magnifying-glass'
      );

      return;
    }

    const item = data.item;

    document.title = `${item.itemName || 'Item Details'} | Campus Connect`;

    renderItemDetails(container, item);

    handleClaimEligibility(item, user, token, claimSection);

  } catch (error) {
    console.error('Error loading item details:', error);

    showItemMessage(
      container,
      'Failed to load item details. Please try again.',
      'fa-triangle-exclamation'
    );
  }
}

// =========================================
// RENDER ITEM DETAILS SAFELY
// =========================================

function renderItemDetails(container, item) {
  const layout = document.createDocumentFragment();

  // Image section
  const imageColumn = createElement('div', 'item-detail-image-column');

  if (item.image) {
    const image = createElement('img');

    image.src = item.image;
    image.alt = item.itemName || 'Found item';
    image.loading = 'lazy';

    image.addEventListener('error', () => {
      const fallback = createElement(
        'div',
        'item-detail-image-placeholder'
      );

      const icon = createElement('i', 'fa-solid fa-box-open');
      icon.setAttribute('aria-hidden', 'true');

      fallback.appendChild(icon);
      image.replaceWith(fallback);
    }, { once: true });

    imageColumn.appendChild(image);

  } else {
    const placeholder = createElement(
      'div',
      'item-detail-image-placeholder'
    );

    const icon = createElement('i', 'fa-solid fa-box-open');
    icon.setAttribute('aria-hidden', 'true');

    placeholder.appendChild(icon);
    imageColumn.appendChild(placeholder);
  }

  // Information section
  const infoColumn = createElement('div', 'item-detail-info');

  const badges = createElement('div', 'item-detail-badges');

  const type = item.type === 'lost' ? 'lost' : 'found';
  const typeBadge = createElement(
    'span',
    `badge badge-type-${type}`,
    item.type || 'Unknown'
  );

  const allowedStatuses = [
    'pending',
    'approved',
    'rejected',
    'returned',
    'received'
  ];

  const status = String(item.status || '').toLowerCase();
  const safeStatus = allowedStatuses.includes(status)
    ? status
    : 'pending';

  const statusBadge = createElement(
    'span',
    `badge badge-${safeStatus}`,
    item.status || 'Unknown'
  );

  badges.append(typeBadge, statusBadge);

  const title = createElement(
    'h2',
    'item-detail-title',
    item.itemName || 'Unnamed Item'
  );

  // Item metadata
  const metadata = createElement('div', 'item-detail-metadata');

  const metadataItems = [
    {
      icon: 'fa-tag',
      label: 'Category',
      value: item.category || 'Not specified'
    },
    {
      icon: 'fa-location-dot',
      label: 'Campus Location',
      value: item.location || 'Not specified'
    },
    {
      icon: 'fa-calendar-day',
      label: 'Date Reported',
      value: formatDate(item.dateReported)
    }
  ];

  metadataItems.forEach(entry => {
    const row = createElement('div', 'item-detail-meta-row');

    const label = createElement('strong');

    const icon = createElement(
      'i',
      `fa-solid ${entry.icon}`
    );

    icon.setAttribute('aria-hidden', 'true');

    label.append(
      icon,
      document.createTextNode(` ${entry.label}:`)
    );

    const value = createElement('span', '', entry.value);

    row.append(label, value);
    metadata.appendChild(row);
  });

  // Description
  const descriptionSection = createElement(
    'div',
    'item-detail-description'
  );

  const descriptionHeading = createElement(
    'h4',
    '',
    'Description'
  );

  const descriptionText = createElement(
    'p',
    '',
    item.description || 'No description provided.'
  );

  descriptionSection.append(
    descriptionHeading,
    descriptionText
  );

  infoColumn.append(
    badges,
    title,
    metadata,
    descriptionSection
  );

  layout.append(imageColumn, infoColumn);

  container.replaceChildren(layout);
}

// =========================================
// CLAIM ELIGIBILITY
// =========================================

function handleClaimEligibility(item, user, token, claimSection) {
  if (!claimSection) return;

  // Only approved found items can be claimed
  if (item.type !== 'found' || item.status !== 'approved') {

    if (item.status === 'returned') {
      renderClaimNotice(
        claimSection,
        'success',
        'This item has already been successfully returned to its verified owner.'
      );
    } else {
      claimSection.style.display = 'none';
    }

    return;
  }

  // User must sign in first
  if (!token || !user) {
    renderSignInNotice(claimSection);
    return;
  }

  // Only students can submit claims
  if (user.role !== 'student') {
    claimSection.style.display = 'none';
    return;
  }

  // Prevent the original reporter from claiming their own report
  const reporterId = getReporterId(item.reportedBy);
  const currentUserId = getUserId(user);

  if (
    reporterId &&
    currentUserId &&
    reporterId === currentUserId
  ) {
    renderClaimNotice(
      claimSection,
      'info',
      'You submitted this report. You cannot submit an ownership claim for an item you turned in.'
    );

    return;
  }

  // Eligible student
  claimSection.style.display = 'block';

  const claimItemId = document.getElementById('claimItemId');

  if (claimItemId) {
    claimItemId.value = item._id;
  }

  setupClaimSubmission(item._id);
}

// =========================================
// CLAIM NOTICES
// =========================================

function renderClaimNotice(section, type, message) {
  section.style.display = 'block';

  const body = createElement('div', 'card-body');
  const alert = createElement('div', `alert alert-${type}`);

  alert.style.marginBottom = '0';

  const iconName = type === 'success'
    ? 'fa-circle-check'
    : 'fa-circle-info';

  const icon = createElement('i', `fa-solid ${iconName}`);
  icon.setAttribute('aria-hidden', 'true');

  const text = createElement('span', '', message);

  alert.append(icon, text);
  body.appendChild(alert);

  section.replaceChildren(body);
}

function renderSignInNotice(section) {
  section.style.display = 'block';

  const body = createElement('div', 'card-body');
  body.style.textAlign = 'center';
  body.style.padding = '32px 20px';

  const message = createElement(
    'p',
    '',
    'Do you believe this item belongs to you? Sign in with your student credentials to submit a verified claim.'
  );

  message.style.marginBottom = '16px';

  const link = createElement('a', 'btn btn-primary');
  link.href = 'login.html';

  const icon = createElement(
    'i',
    'fa-solid fa-arrow-right-to-bracket'
  );

  icon.setAttribute('aria-hidden', 'true');

  link.append(icon, document.createTextNode(' Sign In to Claim Item'));

  body.append(message, link);
  section.replaceChildren(body);
}

// =========================================
// CLAIM SUBMISSION
// =========================================

function setupClaimSubmission(itemId) {
  const form = document.getElementById('claimForm');
  const submitBtn = document.getElementById('claimSubmitBtn');
  const token = getAuthToken();

  if (!form || !submitBtn || !token) return;

  // Avoid duplicate event listeners
  if (form.dataset.listenerAttached === 'true') return;

  form.dataset.listenerAttached = 'true';

  form.addEventListener('submit', async event => {
    event.preventDefault();

    const explanationInput = document.getElementById('explanation');

    if (!explanationInput) return;

    const explanation = explanationInput.value.trim();

    if (explanation.length < 15) {
      showClaimMessage(
        'claimAlert',
        'Please provide a detailed explanation (at least 15 characters).',
        'danger'
      );

      explanationInput.focus();
      return;
    }

    const originalButtonContent = submitBtn.innerHTML;

    submitBtn.disabled = true;
    submitBtn.innerHTML =
      '<i class="fa-solid fa-spinner fa-spin"></i> Submitting Claim...';

    try {
      const response = await fetch('/api/claims', {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },

        body: JSON.stringify({
          itemId,
          explanation
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || 'Failed to submit claim.'
        );
      }

      showClaimMessage(
        'claimAlert',
        'Claim request submitted successfully! An administrator will evaluate your proof.',
        'success'
      );

      form.reset();

      submitBtn.disabled = true;

      window.setTimeout(() => {
        window.location.href = 'my-claims.html';
      }, 1500);

    } catch (error) {
      console.error('Claim submission error:', error);

      showClaimMessage(
        'claimAlert',
        error.message || 'Network error. Please try again.',
        'danger'
      );

      submitBtn.disabled = false;
      submitBtn.innerHTML = originalButtonContent;
    }
  });
}

// =========================================
// MY CLAIMS PAGE
// =========================================

async function loadMyClaims() {
  const token = getAuthToken();
  const user = getCurrentUser();

  const tbody = document.getElementById('myClaimsTableBody');

  if (!tbody) return;

  if (!token || !user) {
    window.location.href = 'login.html';
    return;
  }

  try {
    const response = await fetch('/api/claims/my-claims', {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (!response.ok) {
      throw new Error(`Server returned status ${response.status}`);
    }

    const data = await response.json();

    if (!data.success) {
      renderClaimsTableMessage(
        tbody,
        'Unable to load claims.'
      );

      return;
    }

    if (!Array.isArray(data.claims) || data.claims.length === 0) {
      renderEmptyClaims(tbody);
      return;
    }

    renderMyClaims(tbody, data.claims);

  } catch (error) {
    console.error('Error fetching claims:', error);

    renderClaimsTableMessage(
      tbody,
      'Error loading claims records.'
    );
  }
}

// =========================================
// MY CLAIMS - EMPTY STATE
// =========================================

function renderEmptyClaims(tbody) {
  const row = document.createElement('tr');
  const cell = createElement('td', 'empty-state');

  cell.colSpan = 7;

  const icon = createElement(
    'i',
    'fa-solid fa-hand-holding-hand empty-state-icon'
  );

  icon.setAttribute('aria-hidden', 'true');

  const title = createElement(
    'div',
    'empty-state-title',
    'No claims submitted yet'
  );

  const description = createElement(
    'p',
    'empty-state-text',
    'If you identify any missing property in the Browse section, submit a claim with your proof of ownership.'
  );

  const link = createElement(
    'a',
    'btn btn-primary btn-sm',
    'Browse Found Items'
  );

  link.href = 'browse.html';

  cell.append(icon, title, description, link);
  row.appendChild(cell);

  tbody.replaceChildren(row);
}

// =========================================
// MY CLAIMS - ERROR MESSAGE
// =========================================

function renderClaimsTableMessage(tbody, message) {
  const row = document.createElement('tr');
  const cell = createElement('td', 'empty-state', message);

  cell.colSpan = 7;

  row.appendChild(cell);
  tbody.replaceChildren(row);
}

// =========================================
// MY CLAIMS - SAFE TABLE RENDERING
// =========================================

function renderMyClaims(tbody, claims) {
  const fragment = document.createDocumentFragment();

  claims.forEach(claim => {
    const row = document.createElement('tr');

    // Item name and details link
    const itemCell = document.createElement('td');

    const itemName = createElement(
      'strong',
      '',
      claim.item ? claim.item.itemName : 'N/A'
    );

    itemCell.appendChild(itemName);

    if (claim.item && claim.item._id) {
      const lineBreak = document.createElement('br');

      const link = createElement(
        'a',
        '',
        'View Item →'
      );

      link.href =
        `item-details.html?id=${encodeURIComponent(claim.item._id)}`;

      itemCell.append(lineBreak, link);
    }

    // Category
    const categoryCell = createElement(
      'td',
      '',
      claim.item ? claim.item.category : 'N/A'
    );

    // Claim date
    const dateCell = createElement(
      'td',
      '',
      formatDate(claim.createdAt)
    );

    // Explanation
    const explanationCell = createElement('td');

    const explanation = createElement(
      'span',
      '',
      claim.explanation || 'No explanation provided.'
    );

    explanation.className = 'my-claim-explanation';
    explanationCell.appendChild(explanation);

    // Administrator response
    const responseCell = document.createElement('td');

    if (claim.adminResponse) {
      const response = createElement(
        'span',
        'my-claim-admin-response',
        claim.adminResponse
      );

      responseCell.appendChild(response);
    } else {
      const pendingNote = createElement(
        'span',
        'my-claim-pending-note',
        'Awaiting Admin Note'
      );

      responseCell.appendChild(pendingNote);
    }

    // Claim status
    const statusCell = document.createElement('td');

    const allowedStatuses = [
      'pending',
      'approved',
      'rejected',
      'received'
    ];

    const rawStatus = String(claim.status || 'pending').toLowerCase();

    const safeStatus = allowedStatuses.includes(rawStatus)
      ? rawStatus
      : 'pending';

    const statusBadge = createElement(
      'span',
      `badge badge-${safeStatus}`,
      rawStatus
    );

    statusCell.appendChild(statusBadge);

    // Handover status
    const handoverCell = document.createElement('td');

    if (safeStatus === 'received') {
      const badge = createElement(
        'span',
        'badge badge-received'
      );

      const icon = createElement(
        'i',
        'fa-solid fa-check-double'
      );

      icon.setAttribute('aria-hidden', 'true');

      badge.append(
        icon,
        document.createTextNode(
          ` Received (${formatDate(claim.handoverDate)})`
        )
      );

      handoverCell.appendChild(badge);

    } else if (safeStatus === 'approved') {
      const badge = createElement(
        'span',
        'badge badge-approved'
      );

      const icon = createElement(
        'i',
        'fa-solid fa-person-walking-arrow-right'
      );

      icon.setAttribute('aria-hidden', 'true');

      badge.append(
        icon,
        document.createTextNode(' Approved • Ready for Pickup')
      );

      handoverCell.appendChild(badge);

    } else {
      const pending = createElement(
        'span',
        'my-claim-pending-note',
        'Pending'
      );

      handoverCell.appendChild(pending);
    }

    row.append(
      itemCell,
      categoryCell,
      dateCell,
      explanationCell,
      responseCell,
      statusCell,
      handoverCell
    );

    fragment.appendChild(row);
  });

  tbody.replaceChildren(fragment);
}

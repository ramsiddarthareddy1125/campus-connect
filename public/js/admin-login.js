/**
 * Administrator Login & Setup Handler
 * Campus Connect
 */

document.addEventListener('DOMContentLoaded', () => {

  const tabLoginBtn = document.getElementById('tabLoginBtn');
  const tabSetupBtn = document.getElementById('tabSetupBtn');
  const loginForm = document.getElementById('adminLoginForm');
  const setupForm = document.getElementById('adminSetupForm');

  const loginBtn = document.getElementById('adminLoginSubmitBtn');
  const setupBtn = document.getElementById('adminSetupSubmitBtn');

  let loginSubmitting = false;
  let setupSubmitting = false;

  const originalLoginHTML = loginBtn?.innerHTML || '';
  const originalSetupHTML = setupBtn?.innerHTML || '';

  // 1. Safely display messages

  function displayAlert(message, type = 'danger') {
    if (typeof showAlert === 'function') {
      showAlert('adminAlert', message, type);
      return;
    }

    const container = document.getElementById('adminAlert');

    if (!container) return;

    const alert = document.createElement('div');

    alert.className = `alert alert-${type}`;
    alert.textContent = message;
    alert.setAttribute(
      'role',
      type === 'danger' ? 'alert' : 'status'
    );

    container.replaceChildren(alert);
  }

  // 2. Safely parse server responses

  async function readResponse(response) {
    try {
      return await response.json();
    } catch {
      throw new Error(
        'The server returned an invalid response. Please try again.'
      );
    }
  }

  // 3. Switch between Login and Setup

  function switchTab(mode) {
    if (!loginForm || !setupForm) return;

    const showLogin = mode === 'login';

    loginForm.style.display = showLogin ? 'block' : 'none';
    setupForm.style.display = showLogin ? 'none' : 'block';

    if (tabLoginBtn && tabSetupBtn) {
      tabLoginBtn.style.background = showLogin
        ? '#ffffff'
        : 'var(--bg-surface-alt)';

      tabLoginBtn.style.borderBottom = showLogin
        ? '2px solid var(--primary-navy)'
        : 'none';

      tabLoginBtn.style.color = showLogin
        ? 'var(--text-main)'
        : 'var(--text-muted)';

      tabSetupBtn.style.background = showLogin
        ? 'var(--bg-surface-alt)'
        : '#ffffff';

      tabSetupBtn.style.borderBottom = showLogin
        ? 'none'
        : '2px solid var(--accent-teal)';

      tabSetupBtn.style.color = showLogin
        ? 'var(--text-muted)'
        : 'var(--text-main)';
    }
  }

  if (tabLoginBtn) {
    tabLoginBtn.addEventListener('click', () => {
      if (loginSubmitting || setupSubmitting) return;
      switchTab('login');
    });
  }

  if (tabSetupBtn) {
    tabSetupBtn.addEventListener('click', () => {
      if (loginSubmitting || setupSubmitting) return;
      switchTab('setup');
    });
  }

  // 4. Administrator Login

  if (loginForm && loginBtn) {
    loginForm.addEventListener('submit', async event => {
      event.preventDefault();

      if (loginSubmitting) return;

      const email = document.getElementById('adminEmail')?.value.trim();
      const password = document.getElementById('adminPassword')?.value;

      if (!email || !password) {
        displayAlert('Please enter your administrator email and password.');
        return;
      }

      loginSubmitting = true;
      loginBtn.disabled = true;
      loginBtn.innerHTML =
        '<i class="fa-solid fa-spinner fa-spin"></i> Authenticating...';

      try {
        const response = await fetch('/api/auth/admin-login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ email, password })
        });

        const data = await readResponse(response);

        if (!response.ok || !data.success) {
          displayAlert(
            data.message || 'Administrator authentication failed.'
          );
          return;
        }

        if (
          !data.token ||
          !data.user ||
          data.user.role !== 'admin'
        ) {
          throw new Error(
            'Invalid administrator authentication response.'
          );
        }

        setAuth(data.token, data.user);

        displayAlert(
          'Access verified. Loading administrator dashboard...',
          'success'
        );

        window.location.href = 'admin-dashboard.html';

      } catch (error) {
        console.error('Admin login error:', error);

        displayAlert(
          error.message || 'Server connection error.'
        );

      } finally {
        loginSubmitting = false;
        loginBtn.disabled = false;
        loginBtn.innerHTML = originalLoginHTML;
      }
    });
  }

  // 5. Initial Administrator Setup

  if (setupForm && setupBtn) {
    setupForm.addEventListener('submit', async event => {
      event.preventDefault();

      if (setupSubmitting) return;

      const name = document.getElementById('setupName')?.value.trim();
      const email = document.getElementById('setupEmail')?.value.trim();
      const password = document.getElementById('setupPassword')?.value;
      const setupKey = document.getElementById('setupKey')?.value;

      
const missingFields = [];

if (!name) missingFields.push('Administrator Name');
if (!email) missingFields.push('University Email');
if (!password) missingFields.push('New Password');
if (!setupKey) missingFields.push('Administrative Setup Key');

if (missingFields.length > 0) {
  displayAlert(
    `Missing fields: ${missingFields.join(', ')}`
  );
  return;
}

      setupSubmitting = true;
      setupBtn.disabled = true;
      setupBtn.innerHTML =
        '<i class="fa-solid fa-spinner fa-spin"></i> Configuring...';

      if (tabLoginBtn) tabLoginBtn.disabled = true;
      if (tabSetupBtn) tabSetupBtn.disabled = true;

      try {
        const response = await fetch('/api/admin/setup-admin', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            name,
            email,
            password,
            setupKey
          })
        });

        const data = await readResponse(response);

        if (!response.ok || !data.success) {
          displayAlert(
            data.message || 'Administrator setup failed.'
          );
          return;
        }

        displayAlert(
          `${data.message || 'Administrator account created.'} You can now log in.`,
          'success'
        );

        setupForm.reset();

        switchTab('login');

      } catch (error) {
        console.error('Admin setup error:', error);

        displayAlert(
          error.message || 'Server communication failure.'
        );

      } finally {
        setupSubmitting = false;
        setupBtn.disabled = false;
        setupBtn.innerHTML = originalSetupHTML;

        if (tabLoginBtn) tabLoginBtn.disabled = false;
        if (tabSetupBtn) tabSetupBtn.disabled = false;
      }
    });
  }

  // Start with Login tab

  switchTab('login');

});
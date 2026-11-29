
/**
 * Student Login Handler
 * Campus Connect
 */

document.addEventListener('DOMContentLoaded', () => {

  // -----------------------------------------
  // 1. Check existing login session
  // -----------------------------------------

  const user = getCurrentUser();
  const token = getAuthToken();

  if (token && user) {
    if (user.role === 'student') {
      window.location.href = 'student-dashboard.html';
      return;
    }

    if (user.role === 'admin') {
      window.location.href = 'admin-dashboard.html';
      return;
    }
  }

  const form = document.getElementById('loginForm');
  const submitBtn = document.getElementById('submitBtn');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');

  if (!form || !submitBtn || !emailInput || !passwordInput) {
    console.error('Login form elements could not be found.');
    return;
  }

  let isSubmitting = false;

  const originalButtonHTML = submitBtn.innerHTML;

  // -----------------------------------------
  // 2. Display login messages safely
  // -----------------------------------------

  function displayLoginMessage(message, type = 'danger') {
    const alertContainer = document.getElementById('loginAlert');

    if (!alertContainer) return;

    const allowedTypes = ['success', 'danger'];

    const safeType = allowedTypes.includes(type)
      ? type
      : 'danger';

    const alert = document.createElement('div');

    alert.className = `alert alert-${safeType}`;
    alert.setAttribute(
      'role',
      safeType === 'danger' ? 'alert' : 'status'
    );

    alert.textContent = message;

    alertContainer.replaceChildren(alert);
  }

  function clearLoginMessage() {
    const alertContainer = document.getElementById('loginAlert');

    if (alertContainer) {
      alertContainer.replaceChildren();
    }
  }

  // -----------------------------------------
  // 3. Submit login form
  // -----------------------------------------

  form.addEventListener('submit', async event => {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    clearLoginMessage();

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
      displayLoginMessage(
        'Please enter your university email and password.',
        'danger'
      );

      return;
    }

    // Prevent repeated submissions.
    isSubmitting = true;
    submitBtn.disabled = true;

    submitBtn.replaceChildren();

    const spinner = document.createElement('i');
    spinner.className = 'fa-solid fa-spinner fa-spin';

    submitBtn.append(
      spinner,
      document.createTextNode(' Signing in...')
    );

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json'
        },

        body: JSON.stringify({
          email,
          password
        })
      });

      let data;

      try {
        data = await response.json();
      } catch {
        throw new Error(
          'The server returned an invalid response. Please try again.'
        );
      }

      // -----------------------------------------
      // 4. Handle unsuccessful login
      // -----------------------------------------

      if (!response.ok || !data.success) {
        displayLoginMessage(
          data.message || 'Login failed. Please check your credentials.',
          'danger'
        );

        return;
      }

      // -----------------------------------------
      // 5. Validate authentication response
      // -----------------------------------------

      if (!data.token || !data.user) {
        throw new Error(
          'The server response is missing authentication details.'
        );
      }

      if (
        data.user.role !== 'student' &&
        data.user.role !== 'admin'
      ) {
        throw new Error(
          'Your account role is not recognized. Please contact the administrator.'
        );
      }

      // -----------------------------------------
      // 6. Save authentication data
      // -----------------------------------------

      setAuth(data.token, data.user);

      displayLoginMessage(
        'Login successful! Redirecting...',
        'success'
      );

      // -----------------------------------------
      // 7. Redirect according to account role
      // -----------------------------------------

      const destination = data.user.role === 'admin'
        ? 'admin-dashboard.html'
        : 'student-dashboard.html';

      setTimeout(() => {
        window.location.href = destination;
      }, 800);

    } catch (error) {
      console.error('Login error:', error);

      displayLoginMessage(
        error.message ||
        'Network or server error occurred. Please try again.',
        'danger'
      );

    } finally {
      isSubmitting = false;
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalButtonHTML;
    }
  });

});

const storeRequestForm = document.getElementById('store-request-form');
const storeRequestStatus = document.getElementById('store-request-status');
const storeRequestButton = storeRequestForm.querySelector('button');
const storeRequestApiBase = location.hostname === 'localhost' || location.hostname === '127.0.0.1'
  ? 'http://127.0.0.1:8787' : '';

storeRequestButton.disabled = false;
storeRequestStatus.textContent = '';
storeRequestForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (storeRequestButton.disabled) return;
  storeRequestButton.disabled = true;
  storeRequestStatus.textContent = 'Sending request...';
  const value = (id) => document.getElementById(id).value.trim();
  try {
    const response = await fetch(`${storeRequestApiBase}/api/mynutrition/store-requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeName: value('store-request-name'),
        contactName: value('store-request-contact'),
        email: value('store-request-email'),
        phone: value('store-request-phone'),
        note: value('store-request-note'),
        company_fax: value('store-request-company-fax'),
      }),
    });
    if (!(response.headers.get('Content-Type') || '').toLowerCase().includes('application/json')) {
      throw new Error('The request service returned an unexpected response.');
    }
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
    if (result.success !== true) throw new Error('The request service did not confirm your request.');
    storeRequestForm.reset();
    storeRequestStatus.textContent = 'Your store request was received. We will contact you by email.';
  } catch (error) {
    console.error('Could not send store request:', error);
    storeRequestStatus.textContent = `Could not send your request: ${error.message}`;
  } finally {
    storeRequestButton.disabled = false;
  }
});

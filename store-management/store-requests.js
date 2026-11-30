const storeRequestsList = document.getElementById('store-requests');
const storeRequestsStatus = document.getElementById('store-requests-status');
const refreshStoreRequestsButton = document.getElementById('refresh-store-requests');
let storeRequestsBusy = false;

function storeRequestDetail(label, value) {
  const line = document.createElement('p');
  const name = document.createElement('strong');
  name.textContent = `${label}: `;
  line.append(name, document.createTextNode(value));
  return line;
}

async function loadStoreRequests() {
  if (storeRequestsBusy) return;
  storeRequestsBusy = true;
  refreshStoreRequestsButton.disabled = true;
  try {
    const result = await request('store-requests');
    if (!Array.isArray(result.requests)) throw new Error('The store request list is invalid.');
    const items = result.requests.map((storeRequest) => {
      const item = document.createElement('li');
      const type = document.createElement('strong');
      type.textContent = 'Store request';
      const title = document.createElement('h3');
      title.textContent = storeRequest.storeName;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Remove request';
      remove.addEventListener('click', async () => {
        if (storeRequestsBusy || !confirm(`Remove the store request for ${storeRequest.storeName}?`)) return;
        storeRequestsBusy = true;
        remove.disabled = true;
        refreshStoreRequestsButton.disabled = true;
        try {
          await request('store-requests/remove', { id: storeRequest.id });
          item.remove();
          storeRequestsStatus.textContent = 'Store request removed. No store was created.';
        } catch (error) {
          storeRequestsStatus.textContent = `Could not remove store request: ${error.message}`;
        } finally {
          storeRequestsBusy = false;
          remove.disabled = false;
          refreshStoreRequestsButton.disabled = false;
        }
      });
      const details = [
        storeRequestDetail('Requested', new Date(storeRequest.requestedAt).toLocaleString()),
        storeRequestDetail('Contact name', storeRequest.contactName || 'Not given'),
        storeRequestDetail('Email', storeRequest.email),
        storeRequestDetail('Phone', storeRequest.phone || 'Not given'),
      ];
      if (storeRequest.note) details.push(storeRequestDetail('Note', storeRequest.note));
      item.append(type, title, ...details, remove);
      return item;
    });
    storeRequestsList.replaceChildren(...items);
    storeRequestsStatus.textContent = items.length ? 'Contact requesters, then remove each request when finished.' : 'No store requests.';
  } catch (error) {
    storeRequestsStatus.textContent = `Could not load store requests: ${error.message}`;
  } finally {
    storeRequestsBusy = false;
    refreshStoreRequestsButton.disabled = false;
  }
}

refreshStoreRequestsButton.addEventListener('click', loadStoreRequests);
loadStoreRequests();

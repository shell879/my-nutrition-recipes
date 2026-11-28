const joinRequestsList = document.getElementById('join-requests');
const joinRequestsStatus = document.getElementById('join-requests-status');
const refreshJoinRequestsButton = document.getElementById('refresh-join-requests');
const membershipForm = document.getElementById('membership-form');
const membershipEmail = document.getElementById('membership-email');
const membershipStore = document.getElementById('membership-store');
const membershipRole = document.getElementById('membership-role');
const membershipSubmit = membershipForm.querySelector('button[type="submit"]');
const membershipStatus = document.getElementById('membership-status');
let joinRequestsBusy = false;
let membershipBusy = false;

const roleLabels = { editor: 'Editor', 'inquiry-user': 'Viewer' };

function fillStoreSelect(select, stores) {
  select.replaceChildren(...stores.map((store) => {
    const option = document.createElement('option');
    option.value = String(store.id);
    option.textContent = `${store.name} (${store.id})`;
    return option;
  }));
}

async function loadStores() {
  const result = await request('stores');
  if (!Array.isArray(result.stores) || result.stores.some((store) => !Number.isSafeInteger(store.id))) {
    throw new Error('The store list is invalid.');
  }
  return result.stores;
}

async function loadJoinRequests() {
  if (joinRequestsBusy) return;
  joinRequestsBusy = true;
  refreshJoinRequestsButton.disabled = true;
  try {
    const [{ requests }, stores] = await Promise.all([request('join-requests'), loadStores()]);
    if (!Array.isArray(requests)) throw new Error('The join request list is invalid.');
    const items = requests.map((joinRequest) => {
      const item = document.createElement('li');
      const summary = document.createElement('span');
      summary.textContent = `${joinRequest.email} asked to join "${joinRequest.storeName}"`;
      const details = document.createElement('span');
      const parts = [];
      if (joinRequest.ownerEmail) parts.push(`Owner given: ${joinRequest.ownerEmail}`);
      if (joinRequest.note) parts.push(`Note: ${joinRequest.note}`);
      if (joinRequest.requestedAt) parts.push(`Requested: ${new Date(joinRequest.requestedAt).toLocaleString()}`);
      details.textContent = parts.join(' | ');

      const storeSelect = document.createElement('select');
      storeSelect.setAttribute('aria-label', 'Store to grant');
      fillStoreSelect(storeSelect, stores);
      const roleSelect = document.createElement('select');
      roleSelect.setAttribute('aria-label', 'Role to grant');
      roleSelect.innerHTML = '<option value="inquiry-user">Viewer</option><option value="editor">Editor</option>';
      const approve = document.createElement('button');
      approve.type = 'button';
      approve.textContent = 'Approve';
      const deny = document.createElement('button');
      deny.type = 'button';
      deny.textContent = 'Deny';

      const setControlsDisabled = (disabled) => {
        for (const control of [storeSelect, roleSelect, approve, deny]) control.disabled = disabled;
      };
      approve.addEventListener('click', async () => {
        if (joinRequestsBusy || !storeSelect.value) return;
        joinRequestsBusy = true;
        setControlsDisabled(true);
        refreshJoinRequestsButton.disabled = true;
        try {
          await request('join-requests/decide', {
            id: joinRequest.id,
            decision: 'approve',
            storeId: Number(storeSelect.value),
            role: roleSelect.value,
          });
          item.remove();
          joinRequestsStatus.textContent = `Approved ${joinRequest.email} as ${roleLabels[roleSelect.value]}.`;
        } catch (error) {
          joinRequestsStatus.textContent = `Could not approve request: ${error.message}`;
          setControlsDisabled(false);
        } finally {
          joinRequestsBusy = false;
          refreshJoinRequestsButton.disabled = false;
        }
      });
      deny.addEventListener('click', async () => {
        if (joinRequestsBusy || !confirm(`Deny the request from ${joinRequest.email}?`)) return;
        joinRequestsBusy = true;
        setControlsDisabled(true);
        refreshJoinRequestsButton.disabled = true;
        try {
          await request('join-requests/decide', { id: joinRequest.id, decision: 'deny' });
          item.remove();
          joinRequestsStatus.textContent = `Denied the request from ${joinRequest.email}.`;
        } catch (error) {
          joinRequestsStatus.textContent = `Could not deny request: ${error.message}`;
          setControlsDisabled(false);
        } finally {
          joinRequestsBusy = false;
          refreshJoinRequestsButton.disabled = false;
        }
      });
      item.append(summary, details, storeSelect, roleSelect, approve, deny);
      return item;
    });
    joinRequestsList.replaceChildren(...items);
    joinRequestsStatus.textContent = items.length ? 'Choose a store and role, then approve or deny each request.' : 'No pending join requests.';
    fillStoreSelect(membershipStore, stores);
    membershipSubmit.disabled = !stores.length;
  } catch (error) {
    joinRequestsStatus.textContent = `Could not load join requests: ${error.message}`;
  } finally {
    joinRequestsBusy = false;
    refreshJoinRequestsButton.disabled = false;
  }
}

membershipForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (membershipBusy) return;
  membershipBusy = true;
  membershipSubmit.disabled = true;
  try {
    const email = membershipEmail.value.trim();
    const storeId = Number(membershipStore.value);
    const role = membershipRole.value;
    await request('update-user', { email, storeId, role });
    membershipStatus.textContent = role === 'none'
      ? `Removed ${email} from store ${storeId}.`
      : `Saved ${roleLabels[role]} access for ${email} on store ${storeId}.`;
  } catch (error) {
    membershipStatus.textContent = `Could not save membership: ${error.message}`;
  } finally {
    membershipBusy = false;
    membershipSubmit.disabled = false;
  }
});

refreshJoinRequestsButton.addEventListener('click', loadJoinRequests);
loadJoinRequests();

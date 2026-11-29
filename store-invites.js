const inviteStatusLabels = {
  pending: 'Waiting',
  accepted: 'Accepted',
  declined: 'Declined',
  cancelled: 'Cancelled',
  expired: 'Expired',
};

function initStoreInvites({ storeApi, setStatus, onAccepted }) {
  const section = document.getElementById('inviteSection');
  const form = document.getElementById('inviteForm');
  const emailInput = document.getElementById('inviteEmail');
  const ownerList = document.getElementById('ownerInviteList');
  const sendTitle = document.getElementById('sendInviteTitle');
  const sentTitle = document.getElementById('sentInvitesTitle');
  const ownerNote = document.getElementById('inviteOwnerNote');
  const myBox = document.getElementById('myInvitesBox');
  const myList = document.getElementById('myInviteList');
  let ownedStoreId = null;
  let generation = 0;

  function hide() {
    generation += 1;
    ownedStoreId = null;
    section.hidden = true;
    section.classList.remove('has-pending');
    sendTitle.hidden = true;
    sentTitle.hidden = true;
    ownerNote.hidden = true;
    form.hidden = true;
    emailInput.value = '';
    ownerList.replaceChildren();
    myBox.hidden = true;
    myList.replaceChildren();
  }

  async function getJson(url) {
    const response = await fetch(url, { cache: 'no-store' });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
    return data;
  }

  async function postJson(url, body) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
    return data;
  }

  function row(text, actions, id) {
    const item = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = text;
    item.append(label);
    for (const [buttonText, action] of actions) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = buttonText;
      button.dataset.action = action;
      button.dataset.id = id;
      item.append(button);
    }
    return item;
  }

  function setHighlight(waitingForMe, waitingFromMe) {
    section.classList.toggle('has-pending', waitingForMe + waitingFromMe > 0);
  }

  function renderPendingForMe(invites) {
    myBox.hidden = invites.length === 0;
    myList.replaceChildren(...invites.map((invite) => row(
      `${invite.storeName} (#${invite.storeId}, viewer) — invited by ${invite.invitedBy}, expires ${new Date(invite.expiresAt).toLocaleDateString()}`,
      [['Accept', 'accept'], ['Decline', 'decline']],
      invite.id,
    )));
  }

  function renderOwnerInvites(invites) {
    if (invites.length === 0) {
      const empty = document.createElement('li');
      empty.textContent = 'No invites yet.';
      ownerList.replaceChildren(empty);
      return;
    }
    ownerList.replaceChildren(...invites.map((invite) => row(
      `${invite.email}: ${inviteStatusLabels[invite.status] ?? invite.status}`,
      invite.status === 'pending' ? [['Cancel', 'cancel']] : [],
      invite.id,
    )));
  }

  async function refresh() {
    const requestGeneration = generation;
    const mine = await getJson(`${storeApi}/invites`);
    if (requestGeneration !== generation) return;
    const pendingForMe = mine.invites.filter((invite) => invite.status === 'pending');
    renderPendingForMe(pendingForMe);

    if (ownedStoreId === null) {
      setHighlight(pendingForMe.length, 0);
      return;
    }
    const ownerData = await getJson(`${storeApi}/invites?storeId=${ownedStoreId}`);
    if (requestGeneration !== generation) return;
    renderOwnerInvites(ownerData.invites);
    const pendingFromMe = ownerData.invites.filter((invite) => invite.status === 'pending');
    setHighlight(pendingForMe.length, pendingFromMe.length);
  }

  function reportError(prefix, error) {
    console.error(prefix, error);
    setStatus(`${prefix} ${error.message}`, true);
  }

  // stores comes from the my-stores response. Owners of the active store see the invite form.
  function update(stores) {
    generation += 1;
    const activeStore = stores.find((store) => store.active === true);
    ownedStoreId = activeStore?.owned === true ? activeStore.storeId : null;
    section.hidden = false;
    sendTitle.hidden = ownedStoreId === null;
    sentTitle.hidden = ownedStoreId === null;
    ownerNote.hidden = ownedStoreId !== null;
    form.hidden = ownedStoreId === null;
    ownerList.replaceChildren();
    refresh().catch((error) => reportError('Could not load invites:', error));
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (ownedStoreId === null) return;
    const email = emailInput.value.trim();
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      await postJson(`${storeApi}/invites`, { storeId: ownedStoreId, email });
      emailInput.value = '';
      setStatus(`Invite sent to ${email}.`);
      await refresh();
    } catch (error) {
      reportError('Invite failed:', error);
    } finally {
      submit.disabled = false;
    }
  });

  section.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const { action, id } = button.dataset;
    button.disabled = true;
    try {
      if (action === 'cancel') {
        await postJson(`${storeApi}/invites/${encodeURIComponent(id)}/cancel`, { storeId: ownedStoreId });
        setStatus('Invite cancelled.');
        await refresh();
      } else {
        await postJson(`${storeApi}/invites/${encodeURIComponent(id)}/${action}`, {});
        if (action === 'accept') {
          setStatus('Invite accepted. The album is now in your store list.');
          if (onAccepted) await onAccepted();
        } else {
          setStatus('Invite declined.');
        }
        await refresh();
      }
    } catch (error) {
      reportError('Invite action failed:', error);
      button.disabled = false;
    }
  });

  return { hide, update };
}

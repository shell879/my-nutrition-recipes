const apiBase = location.hostname === 'localhost' || location.hostname === '127.0.0.1'
  ? 'http://127.0.0.1:8787'
  : '';
const storeListEl = document.getElementById('storeList');
const addFormEl = document.getElementById('addForm');
const statusEl = document.getElementById('status');
let signedInAs = '';

function setStatus(message, error = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle('error', error);
}

async function api(path, options = {}) {
  let response;
  try {
    response = await fetch(`${apiBase}/api/recipe-builder-store-management/${path}`, {
      cache: 'no-store',
      ...options,
    });
  } catch (error) {
    console.error('Recipe Builder store management request failed:', error);
    throw new Error('Could not reach the store API. Check your connection and Cloudflare Access sign-in.');
  }
  const contentType = (response.headers.get('Content-Type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    throw new Error('The store API returned a page instead of data. Confirm you are signed in through Cloudflare Access.');
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
  return result;
}

function badge(text, muted = false) {
  const element = document.createElement('span');
  element.className = muted ? 'rb-badge muted' : 'rb-badge';
  element.textContent = text;
  return element;
}

function renderMember(store, member) {
  const row = document.createElement('li');
  const email = document.createElement('span');
  email.textContent = member.email;
  row.append(email);
  if (member.email === signedInAs) row.append(badge('You', true));

  if (member.role === 'owner') {
    row.append(badge('Owner'));
    const ownerCount = store.members.filter((entry) => entry.role === 'owner').length;
    if (ownerCount > 1) {
      const actions = document.createElement('div');
      actions.className = 'rb-member-actions';
      actions.append(removeMemberButton(store, member));
      row.append(actions);
    }
    return row;
  }

  const actions = document.createElement('div');
  actions.className = 'rb-member-actions';
  const select = document.createElement('select');
  select.setAttribute('aria-label', `Role for ${member.email} in ${store.name}`);
  const roleNames = { viewer: 'Viewer', editor: 'Editor', owner: 'Owner' };
  for (const role of ['viewer', 'editor', 'owner']) {
    const option = document.createElement('option');
    option.value = role;
    option.textContent = roleNames[role];
    option.selected = member.role === role;
    select.append(option);
  }

  const save = document.createElement('button');
  save.type = 'button';
  save.textContent = 'Save role';
  save.addEventListener('click', async () => {
    save.disabled = true;
    try {
      await api('memberships', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: member.email, storeId: store.storeId, role: select.value }),
      });
      member.role = select.value;
      setStatus(`Saved ${member.email} as ${select.value} in ${store.name}.`);
    } catch (error) {
      setStatus(error.message, true);
      select.value = member.role;
    } finally {
      save.disabled = false;
    }
  });

  actions.append(select, save, removeMemberButton(store, member));
  row.append(actions);
  return row;
}

function removeMemberButton(store, member) {
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = 'Remove';
  remove.className = 'rb-danger';
  remove.addEventListener('click', async () => {
    if (!confirm(`Remove ${member.email} from ${store.name}?`)) return;
    remove.disabled = true;
    try {
      await api('remove-member', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: member.email, storeId: store.storeId }),
      });
      setStatus(`Removed ${member.email} from ${store.name}.`);
      await loadStores();
    } catch (error) {
      setStatus(error.message, true);
      remove.disabled = false;
    }
  });
  return remove;
}

function renderPendingInvites(store) {
  if (!store.pendingInvites?.length) return null;
  const wrapper = document.createElement('section');
  wrapper.className = 'store-card-section';
  const heading = document.createElement('h4');
  heading.textContent = 'Pending invites (viewers, expire after 7 days)';
  const list = document.createElement('ul');
  list.className = 'member-list';
  for (const invite of store.pendingInvites) {
    const item = document.createElement('li');
    const who = document.createElement('span');
    who.textContent = `${invite.email}, expires ${new Date(invite.expiresAt).toLocaleDateString()}`;
    item.append(who);
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'Cancel invite';
    cancel.className = 'rb-danger';
    cancel.addEventListener('click', async () => {
      if (!confirm(`Cancel the invite for ${invite.email} to ${store.name}?`)) return;
      cancel.disabled = true;
      try {
        await api('cancel-invite', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ storeId: store.storeId, inviteId: invite.id }),
        });
        setStatus(`Cancelled the invite for ${invite.email} in ${store.name}.`);
        await loadStores();
      } catch (error) {
        setStatus(error.message, true);
        cancel.disabled = false;
      }
    });
    item.append(cancel);
    list.append(item);
  }
  wrapper.append(heading, list);
  return wrapper;
}

function cardSection(title, children) {
  const section = document.createElement('section');
  section.className = 'store-card-section';
  const heading = document.createElement('h4');
  heading.textContent = title;
  section.append(heading, ...children);
  return section;
}

function lastUpdated(store) {
  const updated = document.createElement('p');
  updated.className = 'store-updated';
  updated.textContent = store.updatedAt
    ? `Last updated ${new Date(store.updatedAt).toLocaleString()}${store.updatedBy ? ` by ${store.updatedBy}` : ''}`
    : 'Last updated: not recorded yet';
  return updated;
}

function memberList(store, members, emptyText) {
  const list = document.createElement('ul');
  list.className = 'member-list';
  if (!members.length) {
    const empty = document.createElement('li');
    empty.textContent = emptyText;
    list.append(empty);
    return list;
  }
  for (const member of members) list.append(renderMember(store, member));
  return list;
}

function renderDeleteStore(store) {
  const danger = document.createElement('div');
  danger.className = 'store-card-danger';
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = 'Delete store';
  remove.addEventListener('click', async () => {
    const people = store.members.length;
    if (!confirm(`Permanently delete "${store.name}" (#${store.storeId})?\n\n${people} ${people === 1 ? 'person' : 'people'} will lose access to it. Pending invites are cancelled. There is no automatic backup. This cannot be undone.`)) return;
    remove.disabled = true;
    try {
      await api('delete-store', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId: store.storeId }),
      });
      setStatus(`Deleted "${store.name}" (#${store.storeId}).`);
      await loadStores();
    } catch (error) {
      setStatus(error.message, true);
      remove.disabled = false;
    }
  });
  danger.append(remove);
  return danger;
}

function renderStore(store) {
  const card = document.createElement('article');
  card.className = 'store-card rb-store-card';
  const title = document.createElement('h3');
  title.textContent = `${store.name} (#${store.storeId})`;
  const byRole = (role) => store.members.filter((member) => member.role === role);
  card.append(
    title,
    lastUpdated(store),
    cardSection('Owner', [memberList(store, byRole('owner'), 'No owner assigned. Add one with the form above.')]),
    cardSection('Editors', [memberList(store, byRole('editor'), 'No editors.')]),
    cardSection('Viewers', [memberList(store, byRole('viewer'), 'No viewers.')]),
  );
  const invites = renderPendingInvites(store);
  if (invites) card.append(invites);
  card.append(renderDeleteStore(store));
  return card;
}

async function loadStores() {
  setStatus('Loading stores…');
  try {
    const { stores, signedInAs: who } = await api('stores');
    signedInAs = who || '';
    addFormEl.replaceChildren(renderAddForm(stores));
    if (stores.length) {
      storeListEl.replaceChildren(...stores.map(renderStore));
    } else {
      const empty = document.createElement('p');
      empty.className = 'rb-empty';
      empty.textContent = 'No Recipe Builder stores found.';
      storeListEl.replaceChildren(empty);
    }
    setStatus(stores.length ? `Loaded ${stores.length} Recipe Builder store(s).` : 'No Recipe Builder stores found.');
  } catch (error) {
    setStatus(error.message, true);
  }
}


function renderAddForm(stores) {
  const form = document.createElement('form');
  form.className = 'rb-admin-form';
  const emailLabel = document.createElement('label');
  emailLabel.textContent = 'Email ';
  const email = document.createElement('input');
  email.type = 'email';
  email.required = true;
  email.autocomplete = 'off';
  emailLabel.append(email);

  const storeLabel = document.createElement('label');
  storeLabel.textContent = 'Store ';
  const storeSelect = document.createElement('select');
  storeSelect.required = true;
  for (const store of stores) {
    const option = document.createElement('option');
    option.value = String(store.storeId);
    option.textContent = `${store.name} (#${store.storeId})`;
    storeSelect.append(option);
  }
  storeLabel.append(storeSelect);

  const roleLabel = document.createElement('label');
  roleLabel.textContent = 'Role ';
  const roleSelect = document.createElement('select');
  for (const [value, text] of [['viewer', 'Viewer'], ['editor', 'Editor'], ['owner', 'Owner']]) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = text;
    roleSelect.append(option);
  }
  roleLabel.append(roleSelect);

  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.textContent = 'Add';
  submit.disabled = !stores.length;

  form.append(emailLabel, storeLabel, roleLabel, submit);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    submit.disabled = true;
    try {
      const result = await api('memberships', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.value.trim(), storeId: Number(storeSelect.value), role: roleSelect.value }),
      });
      setStatus(`Added ${result.email} as ${result.role} in store #${result.storeId}.`);
      form.reset();
      await loadStores();
    } catch (error) {
      setStatus(error.message, true);
    } finally {
      submit.disabled = false;
    }
  });
  return form;
}

loadStores();

const createStoreForm = document.getElementById('createStoreForm');
if (createStoreForm) {
  createStoreForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = createStoreForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      const result = await api('stores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: document.getElementById('newStoreName').value.trim(),
          ownerEmail: document.getElementById('newStoreOwner').value.trim(),
        }),
      });
      setStatus(`Created "${result.name}" (#${result.storeId}) with ${result.ownerEmail} as owner.`);
      createStoreForm.reset();
      await loadStores();
    } catch (error) {
      setStatus(error.message, true);
    } finally {
      submit.disabled = false;
    }
  });
}

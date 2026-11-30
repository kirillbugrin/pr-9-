const API_BASE = 'https://dummyjson.com/users';
const LIMIT = 6;

const searchInput = document.getElementById('search');
const list = document.getElementById('list');
const message = document.getElementById('message');
const loadMoreBtn = document.getElementById('load-more');

let skip = 0;
let total = 0;
let loaded = 0;
let currentMode = 'default';
let searchTimer = null;
let requestSeq = 0;

// --- Вспомогательные функции ---
function showError(text) { message.textContent = text; }
function clearMessage() { message.textContent = ''; }
function setLoading(isLoading) {
  loadMoreBtn.disabled = isLoading;
  loadMoreBtn.textContent = isLoading ? 'Загрузка...' : 'Загрузить ещё';
}

function createUserCard(user) {
  const div = document.createElement('div');
  div.dataset.id = user.id;

  const img = document.createElement('img');
  img.src = user.image;
  img.alt = `${user.firstName} ${user.lastName}`;

  const info = document.createElement('div');
  info.innerHTML = `
    <div><strong>${user.firstName} ${user.lastName}</strong></div>
    <div>${user.email}</div>
    <div>${user.address?.city ?? ''}</div>
  `;

  div.append(img, info);
  return div;
}

// --- Загрузка списка ---
async function loadUsers(reset = false) {
  const seq = ++requestSeq;

  if (reset) {
    skip = 0;
    loaded = 0;
    list.innerHTML = '';
  }

  setLoading(true);
  clearMessage();

  try {
    const res = await fetch(`${API_BASE}?limit=${LIMIT}&skip=${skip}`);
    if (seq !== requestSeq) return;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();
    if (seq !== requestSeq) return;

    total = data.total;
    loaded += data.users.length;
    skip += LIMIT;

    data.users.forEach(u => list.append(createUserCard(u)));

    loadMoreBtn.classList.toggle('hidden', loaded >= total);
  } catch (err) {
    if (seq !== requestSeq) return;
    // Выводим более понятную ошибку
    if (err.message === 'Failed to fetch') {
      showError('Ошибка сети. Проверьте интернет или отключите блокировщик рекламы.');
    } else {
      showError(`Ошибка загрузки: ${err.message}`);
    }
  } finally {
    if (seq === requestSeq) setLoading(false);
  }
}

// --- Поиск ---
async function searchUsers(q) {
  const seq = ++requestSeq;
  currentMode = 'search';

  list.innerHTML = '';
  loadMoreBtn.classList.add('hidden');
  clearMessage();
  setLoading(true);

  try {
    const res = await fetch(`${API_BASE}/search?q=${encodeURIComponent(q)}`);
    if (seq !== requestSeq) return;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();
    if (seq !== requestSeq) return;

    if (!data.users || data.users.length === 0) {
      showError('Пользователи не найдены');
      return;
    }

    data.users.forEach(u => list.append(createUserCard(u)));
  } catch (err) {
    if (seq !== requestSeq) return;
    if (err.message === 'Failed to fetch') {
      showError('Ошибка сети. Проверьте интернет или отключите блокировщик рекламы.');
    } else {
      showError(`Ошибка поиска: ${err.message}`);
    }
  } finally {
    if (seq === requestSeq) setLoading(false);
  }
}

function resetToDefault() {
  currentMode = 'default';
  loadUsers(true);
}

// --- Debounce ---
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    const q = searchInput.value.trim();
    if (q === '') {
      resetToDefault();
    } else {
      searchUsers(q);
    }
  }, 400);
});

// --- «Загрузить ещё» ---
loadMoreBtn.addEventListener('click', () => {
  if (currentMode === 'default') {
    loadUsers();
  }
});

// --- Модальное окно ---
function openModal() {
  const overlay = document.createElement('div');
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    background: 'rgba(0, 0, 0, 0.5)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: '1000'
  });

  const box = document.createElement('div');
  Object.assign(box.style, {
    background: '#fff',
    padding: '20px',
    borderRadius: '6px',
    maxWidth: '420px',
    width: '90%',
    position: 'relative'
  });

  const closeBtn = document.createElement('button');
  closeBtn.textContent = '×';
  Object.assign(closeBtn.style, {
    position: 'absolute',
    top: '10px',
    right: '10px',
    cursor: 'pointer',
    fontSize: '18px',
    border: 'none',
    background: 'transparent'
  });

  const content = document.createElement('div');
  content.textContent = 'Загрузка...';

  function onKeydown(e) {
    if (e.key === 'Escape') close();
  }

  function close() {
    overlay.remove();
    document.removeEventListener('keydown', onKeydown);
  }

  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  document.addEventListener('keydown', onKeydown);

  box.append(closeBtn, content);
  overlay.append(box);
  document.body.append(overlay);

  return { content, close };
}

// --- Делегирование клика по списку ---
list.addEventListener('click', async (e) => {
  const card = e.target.closest('[data-id]');
  if (!card) return;

  const id = card.dataset.id;
  const modal = openModal();

  try {
    const res = await fetch(`${API_BASE}/${id}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const u = await res.json();

    modal.content.textContent = '';

    const title = document.createElement('h3');
    title.textContent = `${u.firstName} ${u.lastName}`;
    title.style.marginTop = '0';

    const img = document.createElement('img');
    img.src = u.image;
    img.alt = u.firstName;
    img.style.width = '80px';
    img.style.borderRadius = '50%';

    const details = document.createElement('div');
    details.style.marginTop = '10px';
    details.innerHTML = `
      <div><strong>Телефон:</strong> ${u.phone ?? '—'}</div>
      <div><strong>Возраст:</strong> ${u.age ?? '—'}</div>
      <div><strong>Компания:</strong> ${u.company?.name ?? '—'} — ${u.company?.title ?? '—'}</div>
      <div><strong>Страна:</strong> ${u.address?.country ?? '—'}</div>
      <div><strong>Город:</strong> ${u.address?.city ?? '—'}</div>
      <div><strong>Адрес:</strong> ${u.address?.address ?? '—'}</div>
    `;

    modal.content.append(title, img, details);
  } catch (err) {
    if (err.message === 'Failed to fetch') {
      modal.content.textContent = 'Ошибка сети. Не удалось загрузить данные.';
    } else {
      modal.content.textContent = `Ошибка загрузки данных: ${err.message}`;
    }
  }
});

// --- Старт ---
loadUsers(true);
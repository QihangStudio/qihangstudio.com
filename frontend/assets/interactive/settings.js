import {api, lang, renderAvatars, saveProfile, t} from './identity.js';

const byId = id => document.getElementById(id);
const identity = window.StudioIdentity;
const language = byId('language-choice');
const choices = document.querySelectorAll('.previews input');
const section = byId('profile-section');
const form = byId('profile-form');
const fields = form.querySelector('fieldset');
const nickname = byId('display-name');
const birthday = byId('birthday');
const photo = byId('photo');
const image = photo.querySelector('img');
const grid = byId('photos');
const save = byId('save-profile');
const retry = byId('retry-profile');
const status = byId('save-status');
let original, avatar, statusKey = '', generation = 0;

function message(key) {
  statusKey = key;
  status.textContent = key ? t(key) : '';
}

function translate() {
  document.title = t('settings') + ' — Qihang Studio';
  for (const el of document.querySelectorAll('[data-setting]')) el.textContent = t(el.dataset.setting);
  photo.setAttribute('aria-label', t('editPhoto'));
  grid.setAttribute('aria-label', t('avatar'));
  [...grid.children].forEach((button, i) => button.setAttribute('aria-label', t('avatar') + ' ' + (i+1)));
  language.value = lang();
  message(statusKey);
}
function syncTheme() {
  for (const choice of choices) choice.checked = choice.value === document.documentElement.dataset.themePreference;
}
for (const choice of choices) choice.onchange = () => window.StudioPreferences.applyTheme(choice.value);
language.onchange = () => window.StudioPreferences.applyLanguage(language.value);
document.addEventListener('studio:theme-change', syncTheme);
document.addEventListener('studio:language-change', translate);
syncTheme();
translate();

function togglePhotos(open) {
  grid.hidden = !open;
  photo.setAttribute('aria-expanded', String(open));
}
photo.onclick = () => togglePhotos(grid.hidden);
grid.onkeydown = event => {
  if (event.key === 'Escape') { togglePhotos(false); photo.focus(); }
};
image.onerror = () => { image.hidden = true; };
function drawPhoto() {
  image.hidden = !avatar;
  if (avatar) image.src = '/assets/avatars/' + avatar + '.webp';
}
function showUser(user) {
  byId('profile-name').textContent = user.nickname;
  byId('initials').textContent = user.nickname.trim().split(/\s+/u).slice(0,2)
    .map(part => Array.from(part)[0]).join('').toLocaleUpperCase();
  nickname.value = user.nickname;
  avatar = user.avatar;
  drawPhoto();
}
function dirty() {
  return original && (nickname.value.trim() !== original.nickname || avatar !== original.avatar ||
    birthday.value !== original.birthday || birthday.validity.badInput);
}
function edited() {
  save.disabled = !dirty();
  message(save.disabled ? '' : 'unsaved');
}
form.oninput = edited;
window.addEventListener('beforeunload', event => {
  if (dirty()) { event.preventDefault(); event.returnValue = ''; }
});

async function loadProfile() {
  const user = identity.user;
  if (user && original?.uid === user.uid && (dirty() || fields.disabled)) return;
  const ticket = ++generation;
  section.hidden = !user;
  original = null;
  form.reset();
  grid.replaceChildren();
  togglePhotos(false);
  fields.disabled = save.disabled = retry.hidden = true;
  message('');
  if (!user) {
    byId('profile-name').textContent = byId('initials').textContent = '';
    image.removeAttribute('src');
    return;
  }
  showUser(user);
  birthday.max = new Date().toISOString().slice(0,10);
  try {
    const [privateData, config] = await Promise.all([api('profile'), api('config')]);
    if (generation !== ticket) return;
    if (privateData.uid !== user.uid) throw new Error('Session changed');
    birthday.value = privateData.birthday || '';
    original = {uid:user.uid, nickname:user.nickname, birthday:birthday.value, avatar};
    renderAvatars(grid, config.avatars, avatar, id => {
      avatar = id;
      drawPhoto();
      edited();
      togglePhotos(false);
      photo.focus();
    });
    fields.disabled = false;
  } catch {
    if (ticket !== generation) return;
    retry.hidden = false;
    message('loadFailed');
  }
}
retry.onclick = loadProfile;
byId('activity').onclick = () => identity.open('myProfile');
form.noValidate = true;
form.onsubmit = async event => {
  event.preventDefault();
  if (fields.disabled || !dirty()) return;
  const name = nickname.value.trim();
  const count = [...new Intl.Segmenter(lang(), {granularity:'grapheme'}).segment(name)].length;
  if (count < 2 || count > 24 || /[<>\p{Cc}]/u.test(name)) {
    message('invalidName'); nickname.focus(); return;
  }
  if (!birthday.validity.valid) { message('invalidBirthday'); birthday.focus(); return; }
  const ticket = generation;
  const values = {expectedUid:original.uid, nickname:name, avatar, birthday:birthday.value || null};
  fields.disabled = save.disabled = true;
  message('saving');
  try {
    const saved = await saveProfile(values);
    if (ticket !== generation) return;
    showUser(saved);
    original = {uid:saved.uid, avatar:saved.avatar, nickname:saved.nickname, birthday:birthday.value};
    togglePhotos(false);
    message('changesSaved');
  } catch (error) {
    if (ticket !== generation) return;
    message(error.code === 'blocked' ? 'warningBlocked' : 'saveFailed');
    save.disabled = false;
  } finally {
    if (ticket === generation) fields.disabled = false;
  }
};
document.addEventListener('studio:identity-change', loadProfile);
if (identity.user) loadProfile();

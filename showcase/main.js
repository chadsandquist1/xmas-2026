import { photoVersion, styles } from './styles.js';

const $ = (s) => document.querySelector(s);
const stage = $('.stage'), range = $('.stage input'), after = $('.after'), nav = $('header nav'), links = $('.switch'), dialog = $('dialog');
const words = ['Two', 'Two', 'Two', 'Three', 'Four', 'Five'];

document.title = $('h1').textContent = `One Room, ${words[styles.length] ?? styles.length} Ways`;
$('main').hidden = !styles.length;
$('.soon').hidden = styles.length > 0;

const setCut = (v) => stage.style.setProperty('--cut', `${v}%`);
range.addEventListener('input', () => setCut(range.value));

function setView(view) {
  stage.dataset.view = view;
  for (const b of document.querySelectorAll('.views button')) b.setAttribute('aria-pressed', b.dataset.view === view);
}
$('.views').addEventListener('click', (e) => e.target.dataset.view && setView(e.target.dataset.view));

const url = (name, width) => `images/${name}-${width}.jpg?v=${photoVersion}`;

function photo(img, name) {
  img.sizes = '100vw';
  img.srcset = `${url(name, 1200)} 1200w, ${url(name, 2048)} 2048w`;
  img.src = url(name, 2048);
}

function show(id) {
  const s = styles.find((x) => x.id === id) ?? styles[0];
  const accent = s.palette[2][1];
  document.documentElement.style.setProperty('--accent', accent);
  $('.missing').hidden = true;
  photo($('.before'), 'original');
  photo(after, s.id);
  after.alt = `The living room redesigned: ${s.name}`;
  $('h2').textContent = s.name;
  $('.text').textContent = s.text;
  $('.shop').hidden = !s.shop?.length;
  $('.shop ul').replaceChildren(...(s.shop ?? []).map(([name, href]) => {
    const li = document.createElement('li'), a = document.createElement('a');
    Object.assign(a, { href, textContent: name, target: '_blank', rel: 'noopener noreferrer' });
    li.append(a);
    return li;
  }));
  for (const el of [...nav.children, ...links.children]) {
    if (el.dataset.id === s.id) el.setAttribute('aria-current', 'true');
    else el.removeAttribute('aria-current');
  }
  $('.full-before').src = url('original', 2048);
  $('.full-after').src = after.src;
  $('.full-after').alt = after.alt;
  $('.full-after + figcaption').textContent = s.name;
  $('.second').hidden = !s.secondView;
  if (s.secondView) {
    $('.full-second').src = url(s.secondView, 2048);
    $('.full-second').alt = `${after.alt}, seen from another angle`;
  }
}

for (const s of styles) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'chip';
  b.dataset.id = s.id;
  const strip = document.createElement('span');
  for (const [name, colour] of s.palette) {
    const i = document.createElement('i');
    i.style.background = colour;
    i.title = name;
    strip.append(i);
  }
  const label = document.createElement('b');
  label.textContent = s.name;
  b.append(strip, label);
  b.addEventListener('click', () => { location.hash = s.id; });
  nav.append(b);
  const a = document.createElement('a');
  a.href = `#${s.id}`;
  a.dataset.id = s.id;
  a.textContent = s.name;
  links.append(a);
}
for (const img of stage.querySelectorAll('img')) img.addEventListener('error', () => { $('.missing').hidden = false; });
$('.open').addEventListener('click', () => dialog.showModal());
$('.close').addEventListener('click', () => dialog.close());
addEventListener('hashchange', () => styles.length && show(location.hash.slice(1)));
if (styles.length) show(location.hash.slice(1));
setCut(50);

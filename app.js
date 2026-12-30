const $ = (s) => document.querySelector(s);
const KEY = 'campusPassBookings';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const save = (list) => localStorage.setItem(KEY, JSON.stringify(list));
const seatsLeft = (e) => e.seats - load().filter(b => b.eventId === e.id).reduce((n, b) => n + b.seats, 0);

// Creates elements with textContent, so user input is never parsed as HTML
function el(tag, className = '', text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

async function getEvents() {
  const res = await fetch('events.json');
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

function card(e) {
  const date = new Date(e.date + 'T00:00');
  const col = el('div', 'col-md-6 col-xl-4'), ticket = el('article', 'ticket');
  const stub = el('div', 'stub', date.toLocaleString('en-IN', { month: 'short' }));
  stub.append(el('strong', '', date.getDate()));
  const info = el('div', 'info'), left = seatsLeft(e);
  info.append(el('h2', 'h5', e.name), el('p', 'mb-1', `${e.category} at ${e.venue}`),
    el('p', '', left > 0 ? `${left} seats left` : 'Fully booked'));
  if (left > 0) {
    const link = el('a', 'btn btn-pass btn-sm', 'Book seat');
    link.href = `register.html?event=${e.id}`;
    info.append(link);
  }
  ticket.append(stub, info);
  col.append(ticket);
  return col;
}

async function initIndex() {
  const events = await getEvents();
  const render = () => {
    const q = $('#search').value.trim().toLowerCase(), cat = $('#category').value;
    const found = events.filter(e => (!cat || e.category === cat) && `${e.name} ${e.venue}`.toLowerCase().includes(q));
    const by = $('#sort').value;
    found.sort((a, b) => a[by].localeCompare(b[by]));
    $('#events').replaceChildren(...found.map(card));
    $('#status').textContent = found.length ? `${found.length} events` : 'No events match. Try another search or category.';
  };
  $('#search').addEventListener('input', render);
  $('#category').addEventListener('change', render);
  $('#sort').addEventListener('change', render);
  render();
}

async function initRegister() {
  const form = $('#booking'), button = form.querySelector('button');
  button.disabled = true;
  const events = await getEvents();
  events.forEach(e => form.event.add(new Option(e.name, e.id)));
  form.event.value = new URLSearchParams(location.search).get('event') || '';
  button.disabled = false;

  function validate(field) {
    field.setCustomValidity('');
    const chosen = events.find(e => e.id === Number(form.event.value));
    if (field.name === 'name' && field.value.trim().length < 3) field.setCustomValidity('Enter at least 3 characters.');
    if (field.name === 'seats' && chosen && Number(field.value) > seatsLeft(chosen)) field.setCustomValidity(`Only ${seatsLeft(chosen)} seats are left.`);
    if (field.name === 'email' && load().some(b => b.eventId === chosen?.id && b.email === field.value.trim().toLowerCase())) field.setCustomValidity('This email has already booked this event.');
    field.classList.toggle('is-invalid', !field.validity.valid);
    field.classList.toggle('is-valid', field.validity.valid);
    field.nextElementSibling.textContent = field.validationMessage;
    return field.validity.valid;
  }
  const fields = [...form.querySelectorAll('input, select')];
  fields.forEach(f => f.addEventListener('blur', () => validate(f)));
  form.addEventListener('input', ev => ev.target.classList.contains('is-invalid') && validate(ev.target));

  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const invalid = fields.filter(f => !validate(f));
    if (invalid.length) return invalid[0].focus();
    const chosen = events.find(e => e.id === Number(form.event.value));
    const booking = { id: Date.now(), eventId: chosen.id, eventName: chosen.name, date: chosen.date,
      name: form.elements.name.value.trim(), email: form.email.value.trim().toLowerCase(), seats: Number(form.seats.value) };
    button.disabled = true;
    $('#status').textContent = 'Booking your seat…';
    try {
      // Demo API: accepts the request but stores nothing. Send only non-personal data.
      const res = await fetch('https://jsonplaceholder.typicode.com/posts', { method: 'POST',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ eventId: booking.eventId, seats: booking.seats }) });
      if (!res.ok) throw new Error(res.status);
      save([...load(), booking]);
      form.reset();
      fields.forEach(f => f.classList.remove('is-valid', 'is-invalid'));
      $('#status').textContent = `Seat booked for ${booking.eventName}. See it under My bookings.`;
    } catch {
      $('#status').textContent = 'Booking failed. Check your connection and try again.';
    } finally {
      button.disabled = false;
    }
  });
}

function initBookings() {
  const list = load();
  $('#status').textContent = list.length ? '' : 'No bookings yet. Choose an event from the Events page.';
  $('#list').replaceChildren(...list.map(b => {
    const item = el('li', 'list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2');
    const cancel = el('button', 'btn btn-outline-danger btn-sm', 'Cancel booking');
    cancel.addEventListener('click', () => { save(load().filter(x => x.id !== b.id)); initBookings(); });
    item.append(el('span', '', `${b.eventName}, ${b.date}: ${b.seats} seat(s) for ${b.name}`), cancel);
    return item;
  }));
}

function initContact() {
  const form = $('#contact'), message = $('#message'), button = form.querySelector('button');
  message.addEventListener('input', () => $('#count').textContent = `${message.value.length} / 300`);
  // The browser's built-in validation runs before this submit event
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (message.value.trim().length < 10) {
      $('#status').textContent = 'Write at least 10 characters.';
      return;
    }
    button.disabled = true;
    $('#status').textContent = 'Sending…';
    try {
      const res = await fetch('https://jsonplaceholder.typicode.com/posts', { method: 'POST' });
      if (!res.ok) throw new Error(res.status);
      form.reset();
      $('#count').textContent = '0 / 300';
      $('#status').textContent = 'Demo message sent.';
    } catch {
      $('#status').textContent = 'Message not sent. Check your connection and try again.';
    } finally {
      button.disabled = false;
    }
  });
}

const pages = { contact: initContact, index: initIndex, register: initRegister, bookings: initBookings };
Promise.resolve(pages[document.body.dataset.page]()).catch(() => {
  $('#status').textContent = 'Events could not load. Run the site through a local server (see README), then refresh.';
});
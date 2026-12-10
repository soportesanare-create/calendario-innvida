(function () {
  'use strict';

  const adminEmail = 'bi.mx@innvida.es';
  const branches = {
    toluca: 'Toluca', morelia: 'Morelia', narvarte: 'Narvarte',
    tijuana: 'Tijuana', santafe: 'Santa Fe'
  };
  const editableFields = [
    'patientName', 'notes', 'category', 'time', 'duration', 'date',
    'paymentType', 'insuranceName', 'subtotal', 'paid'
  ];

  function isAdmin() {
    try {
      const session = JSON.parse(localStorage.getItem('sanare-session'));
      return session?.username === 'admin' && session.role === 'admin' && !session.readOnly;
    } catch (_) {
      return false;
    }
  }

  async function signIn(apiKey, password) {
    const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password, returnSecureToken: true })
    });
    if (!response.ok) throw new Error('No se pudo validar la contraseña del administrador.');
    return (await response.json()).idToken;
  }

  function verifyAppointment(appointment, document) {
    const fields = document.fields || {};
    for (const key of ['patientName', 'time', 'date']) {
      if (fields[key]?.stringValue !== appointment[key]) {
        throw new Error('La cita cambió desde que la abriste. Cierra este cuadro y vuelve a abrir la cita.');
      }
    }
  }

  async function commitChange(config, headers, appointment, destination, changes) {
    const database = `projects/${config.projectId}/databases/(default)`;
    const baseUrl = `https://firestore.googleapis.com/v1/${database}/documents`;
    const query = `?key=${encodeURIComponent(config.apiKey)}`;
    const path = `sedes/${appointment.branch}/appointments/${appointment.id}`;
    const response = await fetch(`${baseUrl}/sedes/${appointment.branch}/appointments/${encodeURIComponent(appointment.id)}${query}`, { headers });
    if (response.status === 404) throw new Error('Esta cita ya no está en la agenda. Cierra este cuadro y vuelve al calendario.');
    if (!response.ok) throw new Error('No se pudo comprobar la cita en Firestore.');

    const document = await response.json();
    verifyAppointment(appointment, document);
    const writes = [{
      delete: `${database}/documents/${path}`,
      currentDocument: { updateTime: document.updateTime }
    }];

    if (destination) {
      const fields = { ...document.fields };
      for (const key of editableFields) {
        const value = changes[key];
        if (typeof value === 'string') fields[key] = { stringValue: value };
        if (typeof value === 'boolean') fields[key] = { booleanValue: value };
        if (typeof value === 'number') fields[key] = { doubleValue: value };
      }
      writes.push({
        update: { name: `${database}/documents/sedes/${destination.branch}/appointments/${destination.id}`, fields },
        currentDocument: { exists: false }
      });
    }

    const commit = await fetch(`${baseUrl}:commit${query}`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ writes })
    });
    if (commit.status === 401 || commit.status === 403) {
      throw new Error(destination
        ? 'Firebase no autorizó el cambio de sede para esta cuenta.'
        : 'Las reglas de Firestore bloquearon el borrado.');
    }
    if (commit.status === 400 || commit.status === 409 || commit.status === 412) {
      throw new Error('No se pudo aplicar el cambio. Cierra este cuadro y revisa la cita en el calendario.');
    }
    if (!commit.ok) throw new Error('Firestore no confirmó el cambio. Revisa la agenda antes de reintentar.');
  }

  function isSavedAppointment(appointment) {
    return Object.hasOwn(branches, appointment.branch) && typeof appointment.id === 'string' &&
      appointment.id !== '' && !appointment.id.includes('/');
  }

  async function deleteAppointment(config, appointment) {
    if (!isAdmin()) throw new Error('Abre el calendario con el perfil admin para borrar esta cita.');
    if (!isSavedAppointment(appointment)) throw new Error('No se pudo identificar la cita.');
    await commitChange(config, {}, appointment);
  }

  function confirmChange(config, appointment, destination, changes) {
    if (!isAdmin() || document.getElementById('admin-appointment-confirm')) return Promise.resolve(false);
    if (!isSavedAppointment(appointment) || !destination || !Object.hasOwn(branches, destination.branch)) {
      window.alert('No se pudo identificar la cita.');
      return Promise.resolve(false);
    }

    const dialog = document.createElement('dialog');
    dialog.id = 'admin-appointment-confirm';
    dialog.className = 'glass-panel admin-appointment-confirm';
    dialog.setAttribute('aria-labelledby', 'admin-appointment-title');
    dialog.innerHTML = `
      <form>
        <h2 id="admin-appointment-title"></h2>
        <p class="admin-appointment-summary"></p>
        <p class="admin-appointment-instruction"></p>
        <label class="form-group">Contraseña del perfil admin
          <input name="password" type="password" required autocomplete="current-password">
        </label>
        <p class="admin-appointment-error" role="alert" hidden></p>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" autofocus>Volver</button>
          <button type="submit" class="btn"></button>
        </div>
      </form>`;

    const date = new Date(appointment.date);
    const formattedDate = Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('es-MX');
    dialog.querySelector('h2').textContent = 'Cambiar sede de la cita';
    dialog.querySelector('.admin-appointment-summary').textContent =
      [appointment.patientName, branches[appointment.branch], formattedDate, appointment.time].filter(Boolean).join(' · ');
    dialog.querySelector('.admin-appointment-instruction').textContent = `La cita se moverá a ${branches[destination.branch]}.`;

    const form = dialog.querySelector('form');
    const password = form.elements.namedItem('password');
    const back = form.querySelector('button[type=button]');
    const submit = form.querySelector('button[type=submit]');
    const feedback = form.querySelector('[role=alert]');
    const action = 'Mover cita';
    submit.textContent = action;

    return new Promise((resolve) => {
      dialog.addEventListener('close', () => {
        password.value = '';
        dialog.remove();
        resolve(dialog.returnValue === 'done');
      }, { once: true });
      dialog.addEventListener('cancel', (event) => {
        if (submit.disabled) event.preventDefault();
      });
      back.addEventListener('click', () => dialog.close());
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (submit.disabled) return;
        if (!isAdmin()) { dialog.close(); return; }
        submit.disabled = back.disabled = true;
        submit.textContent = 'Verificando…';
        feedback.hidden = true;
        try {
          const token = await signIn(config.apiKey, password.value);
          password.value = '';
          if (!token || !isAdmin()) throw new Error('No se pudo validar la sesión de administrador.');
          submit.textContent = 'Moviendo…';
          await commitChange(config, { Authorization: `Bearer ${token}` }, appointment, destination, changes);
          dialog.close('done');
        } catch (error) {
          password.value = '';
          feedback.textContent = error instanceof TypeError
            ? 'La conexión se interrumpió. Revisa la agenda antes de reintentar.' : error.message;
          feedback.hidden = false;
          submit.disabled = back.disabled = false;
          submit.textContent = action;
          password.focus();
        }
      });
      document.body.appendChild(dialog);
      dialog.showModal();
    });
  }

  window.adminAppointmentActions = { confirmChange, deleteAppointment };
}());

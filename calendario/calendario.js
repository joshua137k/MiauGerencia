let currentDate = new Date();
let allEvents = [];
let idParaEliminar = null;
const monthNames = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

document.addEventListener('DOMContentLoaded', () => {
    renderCalendar();
    fetchEventsAndPopulate();
});


async function abrirModalEvento(dados = null) {
    const res = await fetch('../config/api.php?action=get_options&grupo=tipo_evento');
    const funcoesDinamicas = await res.json(); 
    Modals.open({
        title: dados?.id ? "Editar Evento" : "Novo Evento",
        theme: "teal",
        columns: 2,
        fields: [
            { type: 'hidden', name: 'id', value: dados?.id || '' },
            { type: 'text', name: 'titulo', label: 'Título do Evento', value: dados?.titulo || '', required: true, fullWidth: true },
            { type: 'date', name: 'data_evento', label: 'Data', value: dados?.data_evento || '', required: true },
            { type: 'time', name: 'hora_evento', label: 'Hora', value: dados?.hora_evento || '', required: true },
            {
                type: 'select', name: 'campanha', label: 'Tipo', value: dados?.campanha || 'Saúde',
                options: funcoesDinamicas
            },
            { type: 'section', label: 'Associações (Opcional)', icon: 'fa-link' },
            {
                name: "pessoa_nome", id: "search-pessoa", label: "Relacionado a Pessoa",
                type: "text", placeholder: "Pesquisar pessoa...", value: dados?.pessoa_nome || ""
            },
            { name: "pessoa_id", id: "val-pessoa-id", type: "hidden", value: dados?.pessoa_id || "" },

            {
                name: "animal_nome", id: "search-animal", label: "Relacionado a Animal",
                type: "text", placeholder: "Pesquisar animal...", value: dados?.animal_nome || ""
            },
            { name: "animal_id", id: "val-animal-id", type: "hidden", value: dados?.animal_id || "" },

            { type: 'text', name: 'observacoes', label: 'Notas Adicionais', value: dados?.observacoes || '', fullWidth: true }
        ],
        onRender: () => {
            setupAutocomplete('search-pessoa', 'val-pessoa-id', 'search_entities');
            setupAutocomplete('search-animal', 'val-animal-id', 'search_animals');
        },
        onSave: async (formData) => {
            try {
                const res = await fetch('api.php?action=save', { method: 'POST', body: formData });
                const result = await res.json();
                if (result.status === 'success') {
                    Modals.close();
                    fetchEventsAndPopulate();
                    Modals.showToast("Calendário atualizado com sucesso!", "success");
                } else {
                    Modals.showToast("Erro: " + result.message, "error");
                }
            } catch (e) { Modals.showToast("Erro ao processar pedido.", "error"); }
        }
    });
}

function editarEvento(id) {
    const ev = allEvents.find(x => x.id == id);
    if (ev) abrirModalEvento(ev);
}

function verDetalhes(id) {
    const ev = allEvents.find(x => x.id == id);
    if (!ev) return;
    Modals.open({
        title: "Detalhes do Evento",
        size: "small",
        theme: "teal",
        submitText: "Editar Evento",
        onRender: () => {
            const grid = document.querySelector('.form-grid');
            grid.style.textAlign = "left"; 
            grid.innerHTML = `
                <div style="grid-column: 1/-1;">
                    <h3 style="color:#82B3A4; margin-bottom:15px; text-align:left;">${ev.titulo}</h3>
                    <p><strong><i class="fa fa-calendar"></i> Data:</strong> ${formatarData(ev.data_evento)}</p>
                    <p><strong><i class="fa fa-clock-o"></i> Hora:</strong> ${ev.hora_evento.substring(0, 5)}</p>
                    <p><strong><i class="fa fa-tag"></i> Tipo:</strong> ${ev.campanha}</p>
                    <div style="margin-top:15px; padding:10px; background:#f9f9f9; border-radius:8px; border-left:4px solid #82B3A4; text-align:left;">
                        <p style="color:#555;">${ev.observacoes || "Sem observações."}</p>
                    </div>
                </div>`;
            const footer = document.querySelector('.modal-footer');
            const btnDel = document.createElement('button');
            btnDel.className = "btn-cancel"; btnDel.style.background = "#c62828"; btnDel.style.color = "#fff";
            btnDel.innerText = "Eliminar";
            btnDel.onclick = () => { Modals.close(); eliminarEvento(id); };
            footer.prepend(btnDel);
        },
        onSave: () => { Modals.close(); editarEvento(id); }
    });
}

function eliminarEvento(id) {
    idParaEliminar = id;
    Modals.open({
        title: "Eliminar Evento?",
        theme: "red",
        size: "small",
        submitText: "Sim, Eliminar",
        columns: 1,
        fields: [
            { name: "id", type: "hidden", value: id },
            { type: "info", label: "Tens a certeza que desejas apagar este evento? Esta ação não pode ser revertida." }
        ],
        submitText: "Sim, Eliminar",
        onSave: executarEliminar
    });
}

async function executarEliminar() {
    const res = await fetch(`api.php?action=delete&id=${idParaEliminar}`);
    const data = await res.json();
    if (data.status === 'success') {
        Modals.showToast("Evento removido.");
        Modals.close();
        fetchEventsAndPopulate();
    }
}


function renderAgendaForCurrentMonth() {
    const list = document.getElementById('agenda-list');
    if (!list) return;
    list.innerHTML = '';

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const hojeStr = hoje.toISOString().split('T')[0];

    const proximos = allEvents
        .filter(e => e.data_evento >= hojeStr)
        .sort((a, b) => a.data_evento.localeCompare(b.data_evento) || a.hora_evento.localeCompare(b.hora_evento));

    const titleFuturo = document.createElement('div');
    titleFuturo.className = 'agenda-section-title';
    titleFuturo.innerHTML = `O que vem a seguir ${proximos.length > 5 ? `<span onclick="verTodosAgenda('futuros')">Ver tudo (${proximos.length})</span>` : ''}`;
    list.appendChild(titleFuturo);

    if (proximos.length === 0) {
        list.innerHTML += '<p class="no-events-small">Sem tarefas ou eventos pendentes.</p>';
    } else {
        proximos.slice(0, 5).forEach(e => list.appendChild(gerarCardEvento(e, false)));
    }

    const mesVisto = currentDate.getMonth();
    const anoVisto = currentDate.getFullYear();
    const passados = allEvents.filter(e => {
        const d = new Date(e.data_evento + 'T00:00:00');
        return e.data_evento < hojeStr && d.getMonth() === mesVisto && d.getFullYear() === anoVisto;
    }).sort((a, b) => b.data_evento.localeCompare(a.data_evento));

    const titlePassado = document.createElement('div');
    titlePassado.className = 'agenda-section-title';
    titlePassado.style.marginTop = "40px";
    titlePassado.innerHTML = `Histórico de ${monthNames[mesVisto]} ${passados.length > 3 ? `<span onclick="verTodosAgenda('passados')">Ver tudo</span>` : ''}`;
    list.appendChild(titlePassado);

    if (passados.length === 0) {
        list.innerHTML += '<p class="no-events-small">Sem histórico para este mês.</p>';
    } else {
        passados.slice(0, 3).forEach(e => list.appendChild(gerarCardEvento(e, true)));
    }
}


function gerarCardEvento(e, isPast) {
    const d = new Date(e.data_evento + 'T00:00:00');
    const card = document.createElement('div');
    card.className = `event-card ${isPast ? 'past' : ''}`;
    card.style.textAlign = "left";
    let associacoes = "";
    if (e.pessoa_nome) associacoes += `<small><i class="fa fa-user"></i> ${e.pessoa_nome}</small> `;
    if (e.animal_nome) associacoes += `<small><i class="fa fa-paw"></i> ${e.animal_nome}</small>`;
    card.innerHTML = `
        <div class="event-date">
            <span class="day-num">${String(d.getDate()).padStart(2, '0')}</span>
            <span class="month-str">${monthNames[d.getMonth()].substring(0, 3).toUpperCase()}</span>
        </div>
        <div class="event-info">
            <h4>${e.titulo}</h4>
            <p><i class="fa fa-clock-o"></i> ${e.hora_evento.substring(0, 5)}</p>
            ${associacoes ? `<div class="event-links">${associacoes}</div>` : ''}
            <span class="badge-event ${getBadgeColor(e.campanha)}">${e.campanha}</span>
        </div>
        <div class="event-actions">
            <button class="btn-action-icon view" onclick="verDetalhes(${e.id})"><i class="fa fa-eye"></i></button>
            <button class="btn-action-icon edit" onclick="editarEvento(${e.id})"><i class="fa fa-pencil"></i></button>
            <button class="btn-action-icon delete" onclick="eliminarEvento(${e.id})"><i class="fa fa-trash"></i></button>
        </div>`;
    return card;
}

function verTodosAgenda(tipo) {
    const hojeStr = new Date().toISOString().split('T')[0];
    let lista = (tipo === 'futuros')
        ? allEvents.filter(e => e.data_evento >= hojeStr)
        : allEvents.filter(e => e.data_evento < hojeStr && new Date(e.data_evento + 'T00:00:00').getMonth() === currentDate.getMonth());

    Modals.open({
        title: (tipo === 'futuros') ? "Toda a Agenda Futura" : "Histórico Completo",
        theme: (tipo === 'futuros') ? "teal" : "red",
        size: "large",
        onRender: () => {
            const grid = document.querySelector('.form-grid');
            grid.style.display = "block";
            grid.style.textAlign = "left";

            grid.innerHTML = `<div style="max-height: 500px; overflow-y: auto; width: 100%;" id="full-list-container"></div>`;
            const container = document.getElementById('full-list-container');

            lista.forEach(e => {
                const card = gerarCardEvento(e, tipo === 'passados');

                const btnEdit = card.querySelector('.btn-action-icon.edit');
                btnEdit.onclick = (event) => {
                    event.stopPropagation();
                    Modals.close();
                    setTimeout(() => editarEvento(e.id), 150);
                };

                container.appendChild(card);
            });
        },
        onSave: () => Modals.close()
    });
}


async function fetchEventsAndPopulate() {
    try {
        const response = await fetch('api.php?action=list&limit=999');
        const data = await response.json();
        allEvents = data.items || [];
        renderCalendar();
        populateCalendarWithEvents();
        renderAgendaForCurrentMonth();
    } catch (error) { console.error(error); }
}

function renderCalendar() {
    const grid = document.getElementById('calendar-grid');
    const monthDisplay = document.getElementById('current-month-display');
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    monthDisplay.innerText = `${monthNames[month]} ${year}`;
    grid.innerHTML = `<div class="weekday">Seg</div><div class="weekday">Ter</div><div class="weekday">Qua</div><div class="weekday">Qui</div><div class="weekday">Sex</div><div class="weekday">Sáb</div><div class="weekday">Dom</div>`;

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    let startOffset = firstDay === 0 ? 6 : firstDay - 1;

    for (let i = 0; i < startOffset; i++) grid.innerHTML += '<div class="day empty"></div>';

    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const isToday = new Date().toDateString() === new Date(year, month, day).toDateString();
        grid.innerHTML += `
            <div class="day ${isToday ? 'current-day' : ''}" onclick="aoClicarNoDia('${dateStr}')">
                <span class="day-number">${day}</span>
                <div class="dot-container" id="dots-${day}"></div>
            </div>`;
    }
}

function populateCalendarWithEvents() {
    document.querySelectorAll('.dot-container').forEach(c => c.innerHTML = '');
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const eventosPorDia = {};

    allEvents.forEach(e => {
        const d = new Date(e.data_evento + 'T00:00:00');
        if (d.getFullYear() === year && d.getMonth() === month) {
            const dia = d.getDate();
            if (!eventosPorDia[dia]) eventosPorDia[dia] = [];
            eventosPorDia[dia].push(e);
        }
    });

    for (let dia in eventosPorDia) {
        const container = document.getElementById(`dots-${dia}`);
        if (!container) continue;
        const eventos = eventosPorDia[dia];
        const limite = 3;

        eventos.slice(0, limite).forEach(e => {
            const bar = document.createElement('div');
            bar.className = `event-bar-item ${getBadgeColor(e.campanha)}`;
            bar.innerHTML = `<span>${e.hora_evento.substring(0, 5)}</span> ${e.titulo}`;
            bar.onclick = (ev) => { ev.stopPropagation(); verDetalhes(e.id); };
            container.appendChild(bar);
        });

        if (eventos.length > limite) {
            const link = document.createElement('div');
            link.className = 'more-events-link';
            link.innerText = `Mais ${eventos.length - limite}...`;
            link.onclick = (ev) => { ev.stopPropagation(); abrirSidePanelDia(eventos[0].data_evento); };
            container.appendChild(link);
        }
    }
}


function abrirSidePanelDia(dataStr) {
    const eventos = allEvents.filter(e => e.data_evento === dataStr);
    const d = new Date(dataStr + 'T00:00:00');
    document.getElementById('panel-data-titulo').innerText = `${d.getDate()} de ${monthNames[d.getMonth()]}`;
    const lista = document.getElementById('panel-eventos-list');
    lista.innerHTML = '';
    eventos.forEach(e => {
        const item = gerarCardEvento(e, false);
        item.onclick = () => { fecharSidePanel(); verDetalhes(e.id); };
        lista.appendChild(item);
    });
    document.getElementById('sidePanelDia').classList.add('open');
    document.getElementById('panelOverlay').style.display = 'block';
}

function fecharSidePanel() {
    document.getElementById('sidePanelDia').classList.remove('open');
    document.getElementById('panelOverlay').style.display = 'none';
}

function aoClicarNoDia(dataStr) {
    if (window.innerWidth <= 768) abrirSidePanelDia(dataStr);
    else abrirModalEvento({ data_evento: dataStr });
}


function getBadgeColor(type) {
    const colors = { 'Campanha': 'orange', 'Saúde': 'green', 'Interno': 'blue' };
    return colors[type] || 'blue';
}

function changeMonth(step) {
    currentDate.setMonth(currentDate.getMonth() + step);
    fetchEventsAndPopulate();
}

const scrollBtn = document.getElementById("scrollUp");
window.onscroll = () => { if (scrollBtn) scrollBtn.classList.toggle("show", window.scrollY > 300); };
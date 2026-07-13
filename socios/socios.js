let socioTable;

document.addEventListener('DOMContentLoaded', () => {
    carregarEstatisticasQuotas(); 

    socioTable = new TableManager({
        containerId: 'socios-table-container',
        apiEndpoint: 'api.php',
        themeColor: 'teal',
        defaultSort: 'id',
        filters: [
            {
                key: 'estado_quotas',
                label: 'Situação das Quotas',
                options: [
                    { label: 'Regularizadas', value: 'Regularizadas' },
                    { label: 'Em atraso', value: 'Em atraso' }
                ]
            }
        ],
        columns: [
            { label: 'Nº Sócio', key: 'id', render: (s) => `<strong>#${s.id}</strong>` },
            {
                label: 'Nome Completo',
                key: 'nome_completo',
                render: (s) => `<a href="../perfilPessoa/index.html?id=${s.id}" style="text-decoration:none; color:inherit;">
                                    <strong style="color:#82B3A4">${s.nome_completo}</strong>
                                </a>`
            },
            { label: 'Telemóvel', key: 'telemovel', render: (s) => s.telemovel || '---' },
            {
                label: 'Estado Sócio',
                key: 'estado_socio',
                render: (s) => {
                    const statusClass = s.estado_socio === 'Inativo' ? 'late' : 'paid';
                    return `<span class="status-badge ${statusClass}">${s.estado_socio || 'Ativo'}</span>`;
                }
            },
            {
                label: 'Estado Quotas',
                key: 'estado_quotas',
                render: (s) => {
                    const statusClass = s.estado_quotas === 'Regularizadas' ? 'paid' : 'late';
                    return `<span class="status-badge ${statusClass}">${s.estado_quotas}</span>`;
                }
            }
        ],
        actions: [
            { icon: 'fa-money', class: 'view', onClick: (id) => registarQuota(id) },
            { icon: 'fa-history', class: 'edit', onClick: (id) => verHistoricoQuotas(id) },
            { icon: 'fa-pencil', class: 'edit', onClick: (id) => editarSocio(id) },
            { icon: 'fa-trash', class: 'delete', onClick: (id) => confirmarEliminar(id) }
        ],
        addButton: {
            label: "Novo Sócio",
            icon: "fa-plus",
            onClick: () => abrirModal()
        }
    });
});


function carregarEstatisticasQuotas() {
    fetch('api.php?action=stats')
        .then(res => res.json())
        .then(data => {
            const alerta = document.getElementById('alerta-atrasos');
            if (data.em_atraso > 0) {
                document.getElementById('texto-alerta-atrasos').innerText = `Existem ${data.em_atraso} sócio(s) com pagamentos pendentes.`;
                alerta.style.display = 'flex';
            } else {
                alerta.style.display = 'none';
            }
        });
}

function filtrarAtrasados() {
    socioTable.state.extraFilters['estado_quotas'] = 'Em atraso';
    socioTable.state.page = 1;
    socioTable.loadData();
    Modals.showToast("Sócios em atraso filtrados.", "info");
}


function abrirModal(dados = null) {
    Modals.open({
        title: dados ? "Editar Sócio" : "Novo Sócio",
        columns: 2,
        theme: "teal",
        fields: [
            { name: "id", id: "val-pessoa-id", type: "hidden", value: dados?.id || "" },

            { type: 'section', label: 'Identificação e Contactos', icon: 'fa-user' },
            {
                name: "nome_completo", id: "search-pessoa", label: "Nome Completo",
                type: "text", required: true, fullWidth: true,
                value: dados?.nome_completo || "", placeholder: "Pesquise ou crie um novo..."
            },
            { name: "email", id: "val-email", label: "E-mail", type: "email", value: dados?.email || "" },
            { name: "telemovel", id: "val-telemovel", label: "Telemóvel", type: "text", value: dados?.telemovel || "" },

            { type: 'section', label: 'Dados de Sócio', icon: 'fa-id-card' },
            {
                name: "estado_socio", label: "Situação do Sócio", type: "select",
                value: dados?.estado_socio || "Ativo",
                options: [{ value: "Ativo", label: "Ativo" }, { value: "Inativo", label: "Inativo" }]
            },
            {
                name: "data_admissao", label: "Data Admissão", type: "date",
                value: dados?.data_admissao || new Date().toISOString().split('T')[0]
            },
            {
                name: "estado_quotas", label: "Estado Quotas", type: "select",
                value: dados?.estado_quotas || "Regularizadas",
                options: [{ value: "Regularizadas", label: "Regularizadas" }, { value: "Em atraso", label: "Em atraso" }]
            }
        ],
        onRender: () => {
            if (!dados) {
                setupAutocomplete('search-pessoa', 'val-pessoa-id', 'api.php', 'search_pessoas', 'nome_completo', (pessoa) => {
                    document.getElementById('val-email').value = pessoa.email || "";
                    document.getElementById('val-telemovel').value = pessoa.telemovel || "";
                    Modals.showToast("Pessoa selecionada!");
                });
            }
        },
        onSave: async (formData) => {
            try {
                const res = await fetch('api.php?action=save', { method: 'POST', body: formData });
                const result = await res.json();
                if (result.status === 'success') {
                    Modals.close();
                    socioTable.refresh();
                    carregarEstatisticasQuotas();
                    Modals.showToast("Sócio guardado com sucesso!", "success");
                } else { Modals.showToast("Erro: " + result.message, "error"); }
            } catch (e) { Modals.showToast("Erro ao processar pedido.", "error"); }
        }
    });
}

function registarQuota(id) {
    Modals.open({
        title: "Registar Pagamento de Quota",
        size: "small",
        theme: "teal",
        fields: [
            { type: 'hidden', name: 'id', value: id },
            { label: "Valor Pago (€)", name: "valor", type: "number", min: "0.01", step: "0.01", required: true },
            { label: "Data do Pagamento", name: "data", type: "date", required: true, value: new Date().toISOString().split('T')[0] }
        ],
        submitText: "Registar e Enviar para Balancete",
        onSave: async (formData) => {
            try {
                const res = await fetch(`api.php?action=pay_quota`, { method: 'POST', body: formData });
                const result = await res.json();
                if (result.status === 'success') {
                    Modals.close();
                    socioTable.refresh();
                    carregarEstatisticasQuotas();
                    Modals.showToast("Quota registada e enviada para o Balancete!", "success");
                } else { Modals.showToast("Erro: " + result.message, "error"); }
            } catch (e) { Modals.showToast("Erro de comunicação.", "error"); }
        }
    });
}

async function verHistoricoQuotas(id) {
    try {
        const resSocio = await fetch(`api.php?action=get&id=${id}`);
        const socio = await resSocio.json();

        const resHist = await fetch(`api.php?action=history_quotas&id=${id}`);
        const pagamentos = await resHist.json();

        Modals.open({
            title: `Histórico: ${socio.nome_completo}`,
            size: "large",
            theme: "teal",
            fields: [
                { type: 'info', label: `<strong>Data de Admissão:</strong> ${formatarData(socio.data_admissao)}` },
                { type: 'info', label: `<strong>Estado Atual:</strong> <span class="status-badge ${socio.estado_socio === 'Inativo' ? 'late' : 'paid'}">${socio.estado_socio || 'Ativo'}</span>` },
            ],
            onRender: () => {
                const grid = document.querySelector('.form-grid');
                grid.style.display = "block";

                if (pagamentos.length === 0) {
                    grid.innerHTML += `<p style="padding:20px; text-align:center; color:#999; font-style:italic;">Sem pagamentos registados no balancete.</p>`;
                    return;
                }

                let html = `<table class="data-table" style="width:100%; margin-top:15px; font-size:0.85rem; text-align:left;">
                    <thead>
                        <tr>
                            <th style="padding:10px; border-bottom:2px solid #82b3a4;">Data do Pagamento</th>
                            <th style="padding:10px; border-bottom:2px solid #82b3a4;">Valor</th>
                            <th style="padding:10px; border-bottom:2px solid #82b3a4;">Descrição</th>
                        </tr>
                    </thead>
                    <tbody>`;

                pagamentos.forEach(p => {
                    html += `<tr>
                        <td style="padding:10px; border-bottom:1px solid #f0f0f0;">${formatarData(p.data_movimento)}</td>
                        <td style="padding:10px; border-bottom:1px solid #f0f0f0;"><strong style="color:#2e7d32;">+ ${p.valor} €</strong></td>
                        <td style="padding:10px; border-bottom:1px solid #f0f0f0; color:#666;">${p.descricao}</td>
                    </tr>`;
                });

                html += `</tbody></table>`;
                grid.innerHTML += html;
            },
            submitText: "Fechar",
            onSave: () => Modals.close()
        });
    } catch (e) { Modals.showToast("Erro ao carregar histórico.", "error"); }
}



async function editarSocio(id) {
    const res = await fetch(`api.php?action=get&id=${id}`);
    const s = await res.json();
    abrirModal(s);
}

function confirmarEliminar(id) {
    Modals.open({
        title: "Remover Sócio?",
        size: "small",
        theme: "red",
        fields: [{ type: "info", label: "Isto removerá o estatuto de sócio, mas manterá a pessoa no sistema." }],
        submitText: "Sim, Remover",
        onSave: async () => {
            await fetch(`api.php?action=delete&id=${id}`);
            Modals.close();
            socioTable.refresh();
            carregarEstatisticasQuotas();
            Modals.showToast("Sócio removido.");
        }
    });
}
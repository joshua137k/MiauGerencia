let paginaAtual = 1;
const apiURL = 'api.php';
let timeoutPesquisa;
let inventarioTable;

document.addEventListener('DOMContentLoaded', async () => {
    const resCategoria = await fetch('../config/api.php?action=get_options&grupo=categoria_inventario');
    const categoriaOptions = await resCategoria.json();
    inventarioTable = new TableManager({
        containerId: 'tabela-inventario-container',
        apiEndpoint: 'api.php',
        themeColor: 'orange',
        defaultSort: 'item',
        filters: [
            {
                key: 'categoria',
                label: 'Categorias',
                options: categoriaOptions 
            },
            {
                key: 'status',
                label: 'Estado do Stock',
                options: [
                    { label: 'Em Stock', value: 'ok' },
                    { label: 'Stock Baixo', value: 'low' },
                    { label: 'Esgotado', value: 'critical' }
                ]
            }
        ],
        searchFields: [
            { key: 'item', label: 'Nome do Item' },
            { key: 'categoria', label: 'Categoria' }
        ],
        addButton: {
            label: "Novo Item",
            icon: "fa-plus",
            onClick: () => abrirModalInventario()
        },
        columns: [
            { label: 'Item', key: 'item', sortable: true, render: (i) => `<strong>${i.item}</strong>` },
            {
                label: 'Categoria',
                key: 'categoria',
                sortable: true,
                render: (i) => {
                    if (!i.categoria) {
                        return `<span class="cat-badge" style="background: #eee; color: #666; border: 1px dashed #ccc;">⚠️ Pendente</span>`;
                    }
                    return `<span class="cat-badge">${i.categoria}</span>`;
                }
            },
            {
                label: 'Quantidade',
                key: 'quantidade',
                render: (i) => `<strong>${i.quantidade}</strong> <small>${i.unidade}</small>`
            },
            { 
                label: 'Entrada', 
                key: 'data_entrada', 
                sortable: true, 
                render: (i) => {
                    if (!i.data_entrada || i.data_entrada === "0000-00-00") return '---';
                    const [ano, mes, dia] = i.data_entrada.split('-');
                    return `${dia}/${mes}/${ano}`;
                }
            },
            {
                label: 'Estado do Stock',
                key: 'status_texto',
                render: (i) => `<span class="stock-status ${i.status_classe}">${i.status_texto}</span>`
            }
        ],
        actions: [
            { icon: 'fa-exchange', class: 'view', onClick: (id) => prepararMovimento(id) }, 
            { icon: 'fa-history', class: 'edit', onClick: (id) => verHistorico(id) },       
            { icon: 'fa-pencil', class: 'edit', onClick: (id) => editarItem(id) },
            { icon: 'fa-trash', class: 'delete', onClick: (id) => prepararEliminar(id) }
        ]
    });

    
    setTimeout(() => {
        const container = document.getElementById('tabela-inventario-container');
        const btnNovo = container.querySelector('.btn-add-table') || container.querySelector('button i.fa-plus')?.parentElement;

        if (btnNovo) {
            const btnConfig = document.createElement('button');
            btnConfig.className = btnNovo.className;
            btnConfig.innerHTML = '<i class="fa fa-cog"></i> Configurar Reservas';
            btnConfig.style.marginLeft = '10px'; 
            btnConfig.onclick = abrirModalConfiguracoes;

            btnNovo.parentNode.insertBefore(btnConfig, btnNovo.nextSibling);
        }
    }, 100);
});


async function prepararMovimento(id) {
    try {
        const res = await fetch(`${apiURL}?action=get&id=${id}`);
        const item = await res.json();

        Modals.open({
            title: `Movimentar Stock: ${item.item}`,
            size: "small",
            theme: "teal",
            fields: [
                { type: 'hidden', name: 'inventario_id', value: id },
                { type: 'info', label: `Quantidade Atual em Stock: <strong>${item.quantidade} ${item.unidade}</strong>` },
                {
                    label: "O que pretende fazer?", name: "tipo_movimento", type: "select", required: true,
                    options: [
                        { label: 'Entrada (+) - Adicionar', value: 'Entrada' },
                        { label: 'Saída (-) - Retirar', value: 'Saida' }
                    ]
                },
                { label: `Quantidade`, name: "quantidade", type: "number", required: true, min: "0.01", step: "0.01" },
                { 
                    label: "Data do Movimento", 
                    name: "data_entrada", 
                    type: "date", 
                    required: true, 
                    value: new Date().toISOString().split('T')[0] 
                },
                { label: "Motivo / Observação", name: "motivo", type: "text", placeholder: "Ex: Uso na ala B, Compra direta..." }
            ],
            submitText: "Registar Movimento",
            onSave: async (formData) => {
                try {
                    const res = await fetch(`${apiURL}?action=save_movement`, { method: 'POST', body: formData });
                    const result = await res.json();
                    if (result.status === 'success') {
                        Modals.close();
                        inventarioTable.refresh();
                        Modals.showToast("Movimento registado com sucesso!", "success");
                    } else {
                        Modals.showToast("Erro: " + result.message, "error");
                    }
                } catch (e) { Modals.showToast("Erro de comunicação.", "error"); }
            }
        });
    } catch (e) { Modals.showToast("Erro ao carregar item.", "error"); }
}

async function verHistorico(id) {
    try {
        const resItem = await fetch(`${apiURL}?action=get&id=${id}`);
        const item = await resItem.json();

        const resMov = await fetch(`${apiURL}?action=list_movements&id=${id}`);
        const movs = await resMov.json();

        Modals.open({
            title: `Histórico de Movimentos: ${item.item}`,
            size: "large",
            theme: "teal",
            fields: [
                { type: 'info', label: "Últimas 50 entradas e saídas registadas no sistema." }
            ],
            onRender: () => {
                const grid = document.querySelector('.form-grid');
                grid.style.display = "block"; 

                if (movs.length === 0) {
                    grid.innerHTML += `<p style="padding:20px; text-align:center; color:#999; font-style:italic;">Sem movimentos manuais registados.</p>`;
                    return;
                }

                let html = `<table class="data-table" style="width:100%; margin-top:15px; font-size:0.85rem; text-align:left;">
                    <thead>
                        <tr>
                            <th style="padding:10px; border-bottom:2px solid #82b3a4;">Data e Hora</th>
                            <th style="padding:10px; border-bottom:2px solid #82b3a4;">Responsável</th>
                            <th style="padding:10px; border-bottom:2px solid #82b3a4;">Operação</th>
                            <th style="padding:10px; border-bottom:2px solid #82b3a4;">Motivo</th>
                        </tr>
                    </thead>
                    <tbody>`;

                movs.forEach(m => {
                    const dateObj = new Date(m.data_movimento);
                    const dateStr = dateObj.toLocaleDateString('pt-PT') + ' ' + dateObj.toLocaleTimeString('pt-PT').substring(0, 5);

                    const isEntrada = m.tipo_movimento === 'Entrada';
                    const cor = isEntrada ? '#2e7d32' : '#c62828';
                    const sinal = isEntrada ? '+' : '-';
                    const badgeBg = isEntrada ? '#e8f5e9' : '#ffebee';

                    html += `<tr>
                        <td style="padding:10px; border-bottom:1px solid #f0f0f0;">${dateStr}</td>
                        <td style="padding:10px; border-bottom:1px solid #f0f0f0;"><strong>${m.usuario_nome}</strong></td>
                        <td style="padding:10px; border-bottom:1px solid #f0f0f0;">
                            <span style="background:${badgeBg}; color:${cor}; padding:4px 8px; border-radius:10px; font-weight:bold;">
                                ${sinal} ${m.quantidade} ${item.unidade}
                            </span>
                        </td>
                        <td style="padding:10px; border-bottom:1px solid #f0f0f0; color:#666;">${m.motivo || '---'}</td>
                    </tr>`;
                });

                html += `</tbody></table>`;
                grid.innerHTML += html;
            },
            submitText: "Fechar Janela",
            onSave: () => Modals.close()
        });
    } catch (e) { Modals.showToast("Erro ao carregar histórico.", "error"); }
}

async function abrirModalConfiguracoes() {
    try {
        const response = await fetch(`${apiURL}?action=get_configs`);
        const configs = await response.json();

        const categorias = ['Alimentação', 'Limpeza', 'Farmácia', 'Escritório'];

        const fields = categorias.map(cat => {
            const valorAtual = configs.find(c => c.categoria === cat)?.minimo || 5;
            return {
                type: 'number',
                name: cat, 
                label: `Mínimo: ${cat}`,
                value: valorAtual,
                step: '0.1',
                min: '0'
            };
        });

        Modals.open({
            title: "Configurar Reservas Mínimas",
            columns: 2,
            fields: fields,
            submitText: "Guardar Definições",
            onSave: async (formData) => {
                const body = new FormData();
                categorias.forEach(cat => {
                    body.append(`configs[${cat}]`, formData.get(cat));
                });

                const res = await fetch(`${apiURL}?action=save_configs`, {
                    method: 'POST',
                    body: body
                });

                const result = await res.json();
                if (result.status === 'success') {
                    Modals.close();
                    inventarioTable.refresh();
                    Modals.showToast("Limites atualizados com sucesso!", "success");
                }
            }
        });
    } catch (e) {
        Modals.showToast("Erro ao carregar configurações.", "error");
    }
}

async function abrirModalInventario(dados = {}) {
    const res1 = await fetch('../config/api.php?action=get_options&grupo=categoria_inventario');
    const categoria = await res1.json();
    const res2 = await fetch('../config/api.php?action=get_options&grupo=unidade_inventario');
    const unidade = await res2.json();

    Modals.open({
        title: dados.id ? "Editar Item" : "Novo Item de Consumo",
        columns: 2,
        theme: "orange",
        fields: [
            { type: 'hidden', name: 'id', value: dados.id || '' },
            { label: "Nome do Item", name: "item", value: dados.item || '', required: true, fullWidth: true },
            {
                label: "Categoria", name: "categoria", type: "select", value: dados.categoria || 'Alimentação',
                options: categoria , fullWidth: true
            },
            {
                label: "Unidade", name: "unidade", type: "select", value: dados.unidade || 'Unidades',
                options: unidade
            },
            { label: "Quantidade em Stock", name: "quantidade", type: "number", value: dados.quantidade || 0, required: true },
            
            { 
                label: "Data de Entrada", 
                name: "data_entrada", 
                type: "date", 
                required: true, 
                value: dados.data_entrada || new Date().toISOString().split('T')[0] 
            },

            {
                label: "Mínimo Individual", name: "stock_minimo", type: "number",
                value: dados.stock_minimo || '',
                placeholder: "Opcional",
                info: "Se preenchido, ignora a regra da categoria."
            }
        ],
        onSave: async (formData) => {
            const res = await fetch('api.php?action=save', { method: 'POST', body: formData });
            const result = await res.json();
            if (result.status === 'success') {
                Modals.close();
                inventarioTable.refresh();
                Modals.showToast("Stock atualizado!");
            }
        }
    });
}

async function executarSalvarInventario(formData) {
    try {
        const response = await fetch(`${apiURL}?action=save`, { method: 'POST', body: formData });
        const result = await response.json();

        if (result.status === 'success') {
            Modals.close();
            inventarioTable.refresh();
            Modals.showToast("Inventário atualizado!", "success");
        } else {
            Modals.showToast("Erro: " + result.message, "error");
        }
    } catch (e) { Modals.showToast("Erro de comunicação.", "error"); }
}


async function editarItem(id) {
    const response = await fetch(`${apiURL}?action=get&id=${id}`);
    const item = await response.json();
    abrirModalInventario(item);
}

function prepararEliminar(id) {
    Modals.open({
        title: "Eliminar Item",
        size: "small",
        columns: 1,
        theme: "red",
        fields: [
            { type: 'hidden', name: 'id', value: id },
            { type: "info", label: "Tens a certeza que desejas apagar este item? Esta ação não pode ser revertida." }

        ],
        submitText: "Sim, Eliminar",
        onSave: async (formData) => {
            const res = await fetch(`${apiURL}?action=delete&id=${id}`);
            const result = await res.json();
            if (result.status === 'success') {
                Modals.close();
                inventarioTable.refresh();
                Modals.showToast("Item removido.", "success");
            }
        }
    });
}


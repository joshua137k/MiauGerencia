let logsTable;

document.addEventListener('DOMContentLoaded', () => {
    logsTable = new TableManager({
        containerId: 'tabela-logs-container',
        apiEndpoint: 'api.php',
        themeColor: 'teal',
        defaultSort: 'data_fim',
        
        columns: [
            { label: 'Data/Hora', key: 'data_hora_display', render: (l) => `<span style="white-space:nowrap; display:inline-block;">${l.data_hora_display}</span>` },
            { label: 'Utilizador', key: 'usuario_nome', render: (l) => `<strong>${l.usuario_nome}</strong>` },
            { 
                label: 'Ações Englobadas', 
                key: 'acoes_feitas', 
                render: (l) => {
                    let badges = '';
                    if(l.acoes_feitas.includes('UPDATE')) badges += '<span class="log-action action-update" style="margin-right:4px;">UPDATE</span>';
                    if(l.acoes_feitas.includes('INSERT')) badges += '<span class="log-action action-insert" style="margin-right:4px;">INSERT</span>';
                    if(l.acoes_feitas.includes('DELETE')) badges += '<span class="log-action action-delete" style="margin-right:4px;">DELETE</span>';
                    return badges;
                }
            },
            { label: 'Módulos Afetados', key: 'modulos_afetados', render: (l) => `<span style="color:#64748b; font-weight:bold;">${l.modulos_afetados}</span>` },
            { 
                label: 'Resumo do Bloco', 
                key: 'qtd_alteracoes', 
                render: (l) => `<span class="badge-qtd">${l.qtd_alteracoes} operações</span> em sessão`
            },
            {
                label: 'Detalhes',
                key: 'acoes',
                sortable: false,
                render: (l) => `<div class="actions-cell"><button class="btn-mini view" onclick="abrirModalDetalhes('${l.ids_grupo}')" title="Ver Detalhes desta Sessão"><i class="fa fa-eye"></i></button></div>`
            }
        ]
    });
});

async function abrirModalDetalhes(idsGrupo) {
    try {
        const res = await fetch(`api.php?action=get_group&ids=${idsGrupo}`);
        const data = await res.json();

        if (data.status === 'error') {
            Modals.showToast(data.message, "error");
            return;
        }

        const info = data.info_geral;
        const alteracoes = data.alteracoes;

        let linhasTabela = '';
        alteracoes.forEach(alt => {
            let timeStr = new Date(alt.data_hora).toLocaleTimeString('pt-PT').substring(0, 5);
            let actCls = alt.acao === 'UPDATE' ? 'action-update' : (alt.acao === 'INSERT' ? 'action-insert' : 'action-delete');
            let actBadge = `<span class="log-action ${actCls}" style="padding: 2px 6px; font-size:0.6rem;">${alt.acao}</span>`;

            linhasTabela += `
                <tr>
                    <td style="color:#888; font-size:0.8rem; white-space:nowrap;">${timeStr}</td>
                    <td><strong>${alt.entidade_nome || 'Sistema'}</strong><br><small style="color:#94a3b8;">${alt.modulo}</small></td>
                    <td>${actBadge}</td>
                    <td class="td-campo">${alt.campo || '-'}</td>
                    <td class="td-antigo">${alt.valor_antigo || '<em style="color:#bbb">-</em>'}</td>
                    <td class="td-novo">${alt.valor_novo || '<em style="color:#bbb">-</em>'}</td>
                </tr>
            `;
        });

        Modals.open({
            title: "Sessão de Atividade",
            size: "large",
            theme: "teal",
            columns: 1,
            fields: [
                { type: 'section', label: 'Rastreio Detalhado por Minuto', icon: 'fa-history' }
            ],
            onRender: () => {
                const grid = document.querySelector('.form-grid');
                
                const htmlConteudo = `
                    <div class="audit-detail-wrapper">
                        <div class="audit-header-info" style="grid-template-columns: 1fr 1fr;">
                            <div class="info-group">
                                <label><i class="fa fa-user"></i> Responsável pela Sessão</label>
                                <p>${info.usuario_nome}</p>
                            </div>
                            <div class="info-group">
                                <label><i class="fa fa-clock-o"></i> Duração do Bloco</label>
                                <p>${info.data_inicio} ${info.data_inicio !== info.data_fim ? `até ${info.data_fim}` : ''}</p>
                            </div>
                        </div>

                        <div class="audit-comparison-title">
                            Timeline das ${alteracoes.length} operações efetuadas
                        </div>

                        <div class="audit-table-container">
                            <div style="overflow-x: auto;">
                                <table class="audit-diff-table" style="min-width: 800px;">
                                    <thead>
                                        <tr>
                                            <th style="width: 8%;">Hora</th>
                                            <th style="width: 22%;">Alvo (Módulo)</th>
                                            <th style="width: 10%;">Tipo</th>
                                            <th style="width: 20%;">Campo Afetado</th>
                                            <th style="width: 20%; color: #c53030; background: #fff5f5;">Valor Anterior</th>
                                            <th style="width: 20%; color: #276749; background: #f0fff4;">Valor Novo</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${linhasTabela}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                `;
                grid.innerHTML += htmlConteudo;
            },
            submitText: "Fechar Janela",
            onSave: () => Modals.close()
        });
    } catch (e) {
        Modals.showToast("Erro ao carregar detalhes.", "error");
    }
}
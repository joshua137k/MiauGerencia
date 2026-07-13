const MODULOS_SISTEMA = [
    { id: 'animais', label: 'Animais' },
    { id: 'doacoes', label: 'Doações' },
    { id: 'calendario', label: 'Calendário' },
    { id: 'inventario', label: 'Inventário' },
    { id: 'socios', label: 'Sócios' },
    { id: 'voluntarios', label: 'Voluntários' },
    { id: 'medicina', label: 'Medicina' },
    { id: 'balancete', label: 'Balancete' },
    { id: 'padrinhos', label: 'Padrinhos' },
    { id: 'comunidade', label: 'Comunidade' },
    { id: 'auditoria', label: 'Auditoria' },
    { id: 'config', label: 'Configurações' }
];

document.addEventListener('DOMContentLoaded', () => {
    renderizarMosaicoPermissoes();
    carregarOpcoesSistema();
});

function switchTab(tabId) {
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    
    document.getElementById('tab-' + tabId).classList.add('active');
    event.currentTarget.classList.add('active');

    if(tabId === 'permissoes') renderizarMosaicoPermissoes();
}


async function renderizarMosaicoPermissoes() {
    const container = document.getElementById('permissions-mosaic');
    if (!container) return;

    container.innerHTML = '<p style="padding:20px; color:#666;">A carregar utilizadores...</p>';

    try {
        const res = await fetch('api.php?action=list_users');
        const utilizadores = await res.json();

        if (utilizadores.length === 0) {
            container.innerHTML = '<p style="padding:20px;">Nenhum utilizador encontrado.</p>';
            return;
        }

        container.innerHTML = utilizadores.map(u => {
            const p = u.permissoes || {};

            return `
                <div class="user-permission-card" id="user-card-${u.id}">
                    <div class="user-card-header">
                        <img src="${u.foto ? '../pdf/' + u.foto : 'https://placehold.co/80/eef2f6/94a3b8?text=?'}" alt="${u.nome}">
                        <h3>${u.nome}</h3>
                        <p>ID: #${u.id}</p>
                    </div>

                    <div class="permissions-list" style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; background: #f8fafc; padding: 12px; border-radius: 12px;">
                        ${MODULOS_SISTEMA.map(m => {
                            const checked = p[m.id] == 1 ? 'checked' : '';
                            return `
                                <div class="perm-item" style="display: flex; justify-content: space-between; align-items: center;">
                                    <span style="font-size: 0.7rem; font-weight: 700; color: #64748b; text-transform: uppercase;">${m.label}</span>
                                    <label class="switch">
                                        <input type="checkbox" class="user-${u.id}-perm" data-modulo="${m.id}" ${checked}>
                                        <span class="slider"></span>
                                    </label>
                                </div>
                            `;
                        }).join('')}
                    </div>

                    <div class="user-card-footer" style="margin-top: 15px;">
                        <button class="btn-card save" onclick="salvarPermissoes(${u.id})" style="width: 100%;">
                            <i class="fa fa-save"></i> Guardar Acessos
                        </button>
                    </div>
                </div>
            `;
        }).join('');

    } catch (e) {
        console.error("Erro ao carregar mosaico:", e);
        container.innerHTML = '<p style="padding:20px; color:red;">Erro ao ligar ao servidor.</p>';
    }
}

async function salvarPermissoes(userId) {
    const toggles = document.querySelectorAll(`.user-${userId}-perm`);
    const data = new FormData();
    data.append('id', userId);
    
    toggles.forEach(t => {
        const moduloId = t.getAttribute('data-modulo');
        data.append(moduloId, t.checked ? 1 : 0);
    });

    try {
        const res = await fetch('api.php?action=update_perms', {
            method: 'POST',
            body: data
        });
        const result = await res.json();
        
        if(result.status === 'success') {
            Modals.showToast("Configurações guardadas com sucesso!", "success");
        } else {
            Modals.showToast("Erro ao guardar alterações.", "error");
        }
    } catch (e) {
        Modals.showToast("Falha na comunicação com o servidor.", "error");
    }
}

function abrirModalNovoGestor() {
    Modals.open({
        title: "Adicionar Novo Gestor",
        size: "large",
        theme: "teal",
        columns: 2,
        fields: [
            { type: 'section', label: 'Identificação', icon: 'fa-user-shield' },
            { 
                label: "Pesquisar Pessoa", 
                name: "pessoa_nome", 
                id: "pessoa-search-input", 
                type: "text", 
                required: true, 
                placeholder: "Digite o nome da pessoa...", 
                fullWidth: true 
            },
            { name: "pessoa_id", id: "select-pessoa-id", type: "hidden" },
            
            { type: 'section', label: 'Credenciais de Acesso', icon: 'fa-key' },
            { 
                label: "Password", 
                name: "password", 
                type: "password", 
                required: true, 
                fullWidth: true, 
                placeholder: "Defina uma password inicial..." 
            },
        ],
        submitText: "Confirmar Novo Gestor",
        onRender: () => {
            setupAutocomplete('pessoa-search-input', 'select-pessoa-id', 'api.php', 'search_pessoas', 'nome'); 
        },
        onSave: async (formData) => {
            if(!formData.get('pessoa_id')) {
                Modals.showToast("Deves selecionar uma pessoa da lista de sugestões!", "error");
                return;
            }
            if(!formData.get('password')) {
                Modals.showToast("Deves definir uma password!", "error");
                return;
            }
            
            try {
                const res = await fetch('api.php?action=add_gestor', {
                    method: 'POST',
                    body: formData
                });
                const result = await res.json();
                
                if (result.status === 'success') {
                    Modals.showToast("Novo gestor adicionado! Configure agora os seus acessos.", "success");
                    Modals.close();
                    renderizarMosaicoPermissoes();
                } else {
                    Modals.showToast("Erro: " + result.message, "error");
                }
            } catch (e) {
                Modals.showToast("Falha na comunicação com o servidor.", "error");
            }
        }
    });
}

async function carregarOpcoesSistema() {
    
    try {
        const res = await fetch('api.php?action=list_options');
        const listas = await res.json();

        renderizarTags('list-especie-animal', listas['especie_animal']);
        renderizarTags('list-porte-animal', listas['porte_animal']);
        
        renderizarTags('list-tipo-evento', listas['tipo_evento']);
        
        renderizarTags('list-funcoes-voluntarios', listas['funcao_voluntario']);
        renderizarTags('list-estado-voluntario', listas['estado_voluntario']);
        
        renderizarTags('list-categorias-inventario', listas['categoria_inventario']);
        renderizarTags('list-unidade-inventario', listas['unidade_inventario']);
        
        renderizarTags('list-procedimentos-medicos', listas['procedimento_medico']);
        
        renderizarTags('list-categoria-balancete', listas['categoria_balancete']);
        
    } catch (e) {
        console.error("Erro ao carregar opções:", e);
    }
}

function renderizarTags(containerId, opcoes) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (!opcoes || opcoes.length === 0) {
        container.innerHTML = '<span style="color:#999; font-size:0.85rem; font-style:italic;">Sem opções configuradas.</span>';
        return;
    }

    container.innerHTML = opcoes.map(op => `
        <span class="tag">
            ${op.valor} 
            <i class="fa fa-times" onclick="eliminarOpcao(${op.id}, '${op.valor}')"></i>
        </span>
    `).join('');
}

function abrirModalAddOpcao(nomeLista, grupoDb) {
    Modals.open({
        title: "Nova Opção: " + nomeLista,
        size: "small",
        theme: "teal",
        fields:[
            { type: 'hidden', name: 'grupo', value: grupoDb },
            { label: "Nome da Opção", name: "valor", required: true, placeholder: "Ex: Urgência, Limpeza, etc." }
        ],
        submitText: "Adicionar",
        onSave: async (formData) => {
            try {
                const res = await fetch('api.php?action=add_option', { method: 'POST', body: formData });
                const result = await res.json();
                
                if(result.status === 'success') {
                    Modals.showToast("Opção adicionada com sucesso!", "success");
                    Modals.close();
                    carregarOpcoesSistema(); 
                } else {
                    Modals.showToast(result.message || "Erro ao guardar.", "error");
                }
            } catch(e) {
                Modals.showToast("Erro ao comunicar com a API.", "error");
            }
        }
    });
}

function eliminarOpcao(id, nome) {
    Modals.open({
        title: "Eliminar Opção?",
        size: "small",
        theme: "red",
        fields:[
            { type: "info", label: `Tens a certeza que queres eliminar a opção <strong>"${nome}"</strong>?` }
        ],
        submitText: "Sim, Eliminar",
        onSave: async () => {
            try {
                const res = await fetch(`api.php?action=delete_option&id=${id}`);
                const result = await res.json();
                
                if(result.status === 'success') {
                    Modals.showToast("Opção eliminada.", "success");
                    Modals.close();
                    carregarOpcoesSistema();
                }
            } catch(e) {
                Modals.showToast("Erro ao eliminar.", "error");
            }
        }
    });
}
let pessoasTable;

document.addEventListener('DOMContentLoaded', () => {
    pessoasTable = new TableManager({
        containerId: 'tabela-pessoas-container',
        apiEndpoint: 'api.php',
        themeColor: 'teal',
        defaultSort: 'nome_completo',
        allowMosaic: true,
        defaultView: 'table', 

        columns: [
            { label: 'Nome', key: 'nome_completo', sortable: true, render: (p) => `<strong>${p.nome_completo}</strong>` },
            { label: 'E-mail', key: 'email' },
            { label: 'Telemóvel', key: 'telemovel' },
            {
                label: 'Papéis',
                key: 'id',
                render: (p) => {
                    let badges = '';
                    if (parseInt(p.e_socio)) badges += '<span class="badge-role teal" style="margin-right:5px">Sócio</span>';
                    if (parseInt(p.e_voluntario)) badges += '<span class="badge-role orange" style="margin-right:5px">Voluntário</span>';
                    if (parseInt(p.e_padrinho)) badges += '<span class="badge-role blue" style="margin-right:5px">Padrinho</span>';
                    if (parseInt(p.e_adotante)) badges += '<span class="badge-role purple">Adotante</span>';
                    return badges || '<span class="badge-role gray">Sem Papel</span>';
                }
            }
        ],

        actions: [
            { icon: 'fa-eye', class: 'view', onClick: (id) => location.href = `../perfilPessoa/index.html?id=${id}` },
            { icon: 'fa-pencil', class: 'edit', onClick: (id) => editarPessoa(id) },
            { icon: 'fa-trash', class: 'delete', onClick: (id) => prepararEliminar(id) }
        ],

        mosaicRender: (p) => {
            let badges = '';
            if (parseInt(p.e_socio)) badges += '<span class="badge-role teal">Sócio</span>';
            if (parseInt(p.e_voluntario)) badges += '<span class="badge-role orange">Voluntário</span>';
            if (parseInt(p.e_padrinho)) badges += '<span class="badge-role blue">Padrinho</span>';
            if (parseInt(p.e_adotante)) badges += '<span class="badge-role purple">Adotante</span>';
            if (badges === '') badges = '<span class="badge-role gray">Sem Papel</span>';

            // VERIFICA SE A PESSOA TEM FOTO NA BASE DE DADOS
            let avatarHtml = p.foto 
                ? `<img src="../pdf/${p.foto}" alt="${p.nome_completo}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%;">`
                : `<i class="fa fa-user"></i>`;

            return `
                <div class="tm-mosaic-card">
                    <div class="person-avatar" style="padding: 0; overflow: hidden;">
                        ${avatarHtml}
                    </div>
                    <h3>${p.nome_completo}</h3>
                    <p>${p.email || 'Sem e-mail registado'}</p>
                    
                    <div class="card-badges">
                        ${badges}
                    </div>
                    
                    <div class="card-actions">
                        <button class="btn-mini view" title="Ver Perfil" onclick="location.href='../perfilPessoa/index.html?id=${p.id}'"><i class="fa fa-eye"></i></button>
                        <button class="btn-mini edit" title="Editar" onclick="editarPessoa(${p.id})"><i class="fa fa-pencil"></i></button>
                        <button class="btn-mini delete" title="Eliminar" onclick="prepararEliminar(${p.id})"><i class="fa fa-trash"></i></button>
                    </div>
                </div>
            `;
        },

        addButton: {
            label: "Nova Pessoa",
            icon: "fa-plus",
            onClick: () => abrirModalPessoa()
        }
    });
});

async function editarPessoa(id) {
    const res = await fetch(`api.php?action=get&id=${id}`);
    const dados = await res.json();
    abrirModalPessoa(dados);
}

function abrirModalPessoa(dados = null) {
    Modals.open({
        title: dados ? "Editar Cadastro Base" : "Registar Nova Pessoa",
        size: "large",
        theme: "teal",
        columns: 2, 
        fields: [
            { type: 'hidden', name: 'id', value: dados?.id || '' },
            
            { type: 'section', label: 'Dados de Identificação e Contacto', icon: 'fa-user' },
            { label: "Nome Completo", name: "nome", value: dados?.nome_completo || '', required: true, fullWidth: true },
            { label: "E-mail", name: "email", type: "email", value: dados?.email || '' },
            { label: "Telemóvel", name: "telemovel", value: dados?.telemovel || '' },
            { label: "NIF", name: "nif", value: dados?.nif || '', placeholder: "Opcional" },
            { label: "Morada Completa", name: "morada", value: dados?.morada || '', fullWidth: true },

            { type: 'section', label: 'Papéis na Associação', icon: 'fa-tags' },
            { 
                type: 'info', 
                label: `<div style="grid-column: 1/-1; background: #f8fafc; padding: 15px; border-radius: 12px; border: 1px solid #eef2f6; width: 100%;">
                            ${dados ? 
                            `<div style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom: 8px;">
                                <span class="badge-role ${parseInt(dados.e_socio) ? 'teal' : 'gray'}">Sócio: ${parseInt(dados.e_socio) ? 'Sim' : 'Não'}</span>
                                <span class="badge-role ${parseInt(dados.e_voluntario) ? 'orange' : 'gray'}">Voluntário: ${parseInt(dados.e_voluntario) ? 'Sim' : 'Não'}</span>
                                <span class="badge-role ${parseInt(dados.e_padrinho) ? 'blue' : 'gray'}">Padrinho: ${parseInt(dados.e_padrinho) ? 'Sim' : 'Não'}</span>
                                <span class="badge-role ${parseInt(dados.e_adotante) ? 'purple' : 'gray'}">Adotante: ${parseInt(dados.e_adotante) ? 'Sim' : 'Não'}</span>
                            </div>
                            <small style="color:#64748b; font-weight:600;">* Para atribuir ou gerir estes papéis, aceda à página de Perfil e clique em "Adicionar Papel".</small>` 
                            : 
                            `<span style="color:#64748b; font-style:italic;">A atribuição de papéis (Sócio, Voluntário, etc.) ficará disponível na página de Perfil após guardar o registo desta ficha.</span>`}
                        </div>`
            }
        ],
        submitText: "Guardar Cadastro",
        onSave: async (formData) => {
            try {
                const res = await fetch('api.php?action=save', { method: 'POST', body: formData });
                const result = await res.json();
                if (result.status === 'success') {
                    Modals.close();
                    pessoasTable.refresh();
                    Modals.showToast("Cadastro guardado com sucesso!", "success");
                } else {
                    Modals.showToast("Erro: " + result.message, "error");
                }
            } catch (e) { Modals.showToast("Erro ao processar pedido.", "error"); }
        }
    });
}

function prepararEliminar(id) {
    Modals.open({
        title: "Eliminar Pessoa",
        size: "small",
        theme: "red",
        fields: [{ type: 'info', label: "Tem a certeza? Isto apagará permanentemente os dados desta pessoa e de todos os vínculos." }],
        submitText: "Sim, Eliminar",
        onSave: async () => {
            await fetch(`api.php?action=delete&id=${id}`);
            Modals.close();
            pessoasTable.refresh();
            Modals.showToast("Pessoa removida.");
        }
    });
}
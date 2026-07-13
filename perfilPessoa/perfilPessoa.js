const urlParams = new URLSearchParams(window.location.search);
const pessoaId = urlParams.get('id') || ''; 
const apiPessoas = '../comunidade/api.php'; 
let dadosPessoa = {}; 

document.addEventListener('DOMContentLoaded', () => {
    carregarPerfil();
});



function switchHistory(type) {
    document.querySelectorAll('.tab-h').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.history-pane').forEach(p => p.classList.remove('active'));

    event.currentTarget.classList.add('active');
    document.getElementById('pane-' + type).classList.add('active');
}

function renderizarTimeline(lista, containerId) {
    const cont = document.getElementById(containerId);
    if (!lista || lista.length === 0) return;

    cont.innerHTML = lista.map(item => `
        <div class="timeline-item">
            <small>${item.data}</small>
            <p><strong>${item.tipo}:</strong> ${item.descricao}</p>
        </div>
    `).join('');
}

function renderizarAudit(lista, containerId) {
    const cont = document.getElementById(containerId);
    if (!lista || lista.length === 0) {
        cont.innerHTML = '<p class="empty-msg">Nenhum log técnico registado.</p>';
        return;
    }
    cont.innerHTML = lista.map(log => `
        <div style="padding: 10px; border-bottom: 1px solid #f8fafc; font-size: 0.85rem;">
            <span style="color:#94a3b8;">${log.data_hora}</span> — 
            <span style="color:#334155;">${log.descricao}</span>
        </div>
    `).join('');
}

function renderizarListaAnimais(lista, containerId, tipo) {
    const container = document.getElementById(containerId);
    if (!container) return;
    if (!lista || lista.length === 0) {
        container.innerHTML = '<p style="color:#999; padding:10px; font-style:italic;">Nenhum registo ativo.</p>';
        return;
    }
    container.innerHTML = lista.map(item => `
        <div class="mini-item" onclick="location.href='../perfilAnimal/index.html?id=${item.animal_id}'" 
             style="display:flex; align-items:center; gap:12px; padding:12px; border:1px solid #eee; border-radius:8px; margin-bottom:8px; cursor:pointer; background:white;">
            <i class="fa fa-paw" style="color:#14b8a6; font-size: 1.2rem;"></i>
            <div>
                <strong style="display:block; color:#333;">${item.animal_nome}</strong>
                <small style="color:#888;">${tipo === 'adotante' ? 'Adotado' : 'Apoio: ' + item.tipo_apoio}</small>
            </div>
            <i class="fa fa-chevron-right" style="margin-left:auto; opacity:0.3; font-size:0.8rem;"></i>
        </div>
    `).join('');
}

function renderizarListaDoacoes(lista, containerId) {
    const container = document.getElementById(containerId);
    if (!container) {
        const section = document.createElement('div');
        section.className = 'card-info-v2';
        section.innerHTML = `
            <h3><i class="fa fa-gift"></i> Histórico de Donativos</h3>
            <div id="${containerId}" class="mini-list"></div>
        `;
        const mainContent = document.querySelector('.main-content-v2');
        const historyCard = document.querySelector('.history-card');
        if (mainContent && historyCard) {
            mainContent.insertBefore(section, historyCard);
        }
    }
    
    const listDiv = document.getElementById(containerId);
    if (!listDiv) return;

    if (!lista || lista.length === 0) {
        listDiv.innerHTML = '<p style="color:#999; padding:10px; font-style:italic;">Nenhum donativo registado.</p>';
        return;
    }

    listDiv.innerHTML = lista.map(item => {
        const [ano, mes, dia] = item.data_doacao.split('-');
        const dataFormatada = `${dia}/${mes}/${ano}`;
        const isMonetaria = item.tipo === 'Monetária';
        const badgeColor = isMonetaria ? '#14b8a6' : '#5d9cec';

        return `
            <div style="display:flex; align-items:center; gap:12px; padding:12px; border:1px solid #eee; border-radius:8px; margin-bottom:8px; background:white;">
                <i class="fa ${isMonetaria ? 'fa-money' : 'fa-gift'}" style="color:${badgeColor}; font-size: 1.2rem;"></i>
                <div>
                    <strong style="display:block; color:#333;">${item.descricao_valor} ${isMonetaria ? '€' : ''}</strong>
                    <small style="color:#888;">Donativo em ${dataFormatada} (${item.estado})</small>
                </div>
            </div>
        `;
    }).join('');
}

async function carregarPerfil() {
    try {
        const url = pessoaId ? `${apiPessoas}?action=get_full_profile&id=${pessoaId}` : `${apiPessoas}?action=get_full_profile`;
        const response = await fetch(url);
        const data = await response.json();

        if (data.status === 'error') throw new Error(data.message);
        dadosPessoa = data;

        const nomeParaExibir = data.nome_completo || "Sem Nome";
        document.getElementById('view-nome_completo_title').innerText = nomeParaExibir;
        document.getElementById('breadcrumb-nome').innerText = nomeParaExibir;

        if (data.foto) {
            document.getElementById('view-foto').src = `../pdf/${data.foto}`;
        } else {
            document.getElementById('view-foto').src = `placehold_dog.png`;
        }

        for (let key in data) {
            const el = document.getElementById(`view-${key}`);
            if (el) el.innerText = data[key] || '---';
        }

        const containerBadges = document.getElementById('container-badges');
        containerBadges.innerHTML = '';

        const papeis = [
            { key: 'e_socio', label: 'Sócio', color: '#14b8a6', cardId: 'card-socio' },
            { key: 'e_voluntario', label: 'Voluntário', color: '#f59e0b', cardId: 'card-voluntario' },
            { key: 'e_padrinho', label: 'Padrinho', color: '#3b82f6', cardId: 'card-padrinho' },
            { key: 'e_adotante', label: 'Adotante', color: '#a855f7', cardId: 'card-adotante' }
        ];

        papeis.forEach(p => {
            if (parseInt(data[p.key]) === 1) {
                const span = document.createElement('span');
                span.innerText = p.label;
                span.className = 'badge-role';
                span.style.background = p.color;
                span.style.color = 'white';
                containerBadges.appendChild(span);

                const card = document.getElementById(p.cardId);
                if (card) card.style.display = 'block';
            }
        });

        renderizarListaAnimais(data.apadrinhamentos, 'list-apadrinhamentos', 'padrinho');
        renderizarListaAnimais(data.adocoes, 'list-adocoes', 'adotante');
        renderizarListaDoacoes(data.doacoes, 'list-doacoes');

        if (data.user_is_admin) {
            const btnAudit = document.getElementById('btn-tab-audit');
            if (btnAudit) btnAudit.style.display = 'block';
        }

        renderizarTimeline(data.atividades_operacionais, 'list-activity');
        renderizarAudit(data.logs_sistema, 'list-audit');

        carregarGaleria(data.id, 'pessoa');

    } catch (error) {
        console.error(error);
        Modals.showToast("Erro ao carregar dados do perfil.", "error");
    }
}

async function carregarGaleria(id, tipo) {
    try {
        const response = await fetch(`../static/api/galeria.php?action=list&id=${id}&tipo=${tipo}`);
        const arquivos = await response.json();

        let container = document.getElementById('galeria-section');
        if (!container) {
            const section = document.createElement('div');
            section.className = 'card-info-v2';
            section.id = 'galeria-section';
            section.innerHTML = `
                <h3><i class="fa fa-folder-open"></i> Documentos e Fotos</h3>
                <div id="galeria-list" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 15px;"></div>
                <button class="btn-p btn-add" style="margin-top:20px; width: auto;" onclick="abrirModalUpload(${id}, '${tipo}')">
                    <i class="fa fa-upload"></i> Novo Arquivo / Foto
                </button>
            `;
            const historyCard = document.querySelector('.history-card');
            if (historyCard) historyCard.parentNode.insertBefore(section, historyCard);
            container = document.getElementById('galeria-list');
        } else {
            container = document.getElementById('galeria-list');
        }

        container.innerHTML = arquivos.map(arq => {
            const isImg = arq.tipo === 'imagem';
            const isPrincipal = dadosPessoa.foto === arq.arquivo_nome;

            const thumb = isImg
                ? `<div style="width:100%; height:100px; background:url('../pdf/${arq.arquivo_nome}') center/cover; border-radius:8px; border: ${isPrincipal ? '3px solid #14b8a6' : '1px solid #eee'};"></div>`
                : `<div style="width:100%; height:100px; display:flex; align-items:center; justify-content:center; background:#f8fafc; border-radius:8px;"><i class="fa fa-file-pdf-o" style="font-size:40px; color:#c86f45;"></i></div>`;

            const btnMain = isImg ? `
                <button onclick="definirFotoPrincipal('${arq.arquivo_nome}')" 
                        style="position:absolute; top:-5px; left:-5px; background:${isPrincipal ? '#ffc107' : '#fff'}; color:${isPrincipal ? '#fff' : '#ccc'}; border:1px solid #eee; border-radius:50%; width:22px; height:22px; cursor:pointer; display:flex; align-items:center; justify-content:center; z-index:10;"
                        title="${isPrincipal ? 'Foto Principal' : 'Tornar foto principal'}">
                    <i class="fa fa-star"></i>
                </button>` : '';

            return `
                <div class="arquivo-item" style="position:relative; border:1px solid #eee; padding:8px; border-radius:10px; background:#fff;">
                    ${btnMain}
                    <a href="../pdf/${arq.arquivo_nome}" target="_blank" style="text-decoration:none; color:inherit;">
                        ${thumb}
                        <small style="display:block; margin-top:8px; font-size:11px; font-weight:bold; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${arq.arquivo_label}</small>
                    </a>
                    <button onclick="eliminarArquivo(${arq.id}, ${id}, '${tipo}')" style="position:absolute; top:-5px; right:-5px; background:#f5365c; color:white; border:none; border-radius:50%; width:22px; height:22px; cursor:pointer; display:flex; align-items:center; justify-content:center; z-index:10;">
                        <i class="fa fa-times"></i>
                    </button>
                </div>
            `;
        }).join('');
    } catch (e) { console.error("Erro galeria:", e); }
}

async function definirFotoPrincipal(nomeArquivo) {
    const res = await fetch(`../static/api/galeria.php?action=set_main&id=${pessoaId}&tipo=pessoa&arquivo=${nomeArquivo}`);
    const result = await res.json();
    if (result.status === 'success') {
        Modals.showToast("Foto de perfil atualizada!");
        document.getElementById('view-foto').src = `../pdf/${nomeArquivo}`;
        dadosPessoa.foto = nomeArquivo;
        carregarGaleria(pessoaId, 'pessoa');
    }
}

function abrirModalUpload(id, tipo) {
    Modals.open({
        title: "Anexar Documento ou Foto",
        theme: "teal",
        fields: [
            { name: "entidade_id", type: "hidden", value: id },
            { name: "entidade_tipo", type: "hidden", value: tipo },
            { label: "Descrição", name: "label", required: true, placeholder: "Ex: Cópia de documento..." },
            { label: "Arquivo", name: "arquivo", type: "file", accept: ".pdf,image/*", required: true }
        ],
        onSave: async (formData) => {
            const res = await fetch('../static/api/galeria.php?action=upload', { method: 'POST', body: formData });
            const result = await res.json();
            if (result.status === 'success') {
                Modals.close();
                Modals.showToast("Arquivo salvo!");
                carregarGaleria(id, tipo);
            }
        }
    });
}

async function eliminarArquivo(arqId, entidadeId, tipo) {
    if (!confirm("Apagar este documento?")) return;
    
    const res = await fetch(`../static/api/galeria.php?action=delete&id=${arqId}`);
    const result = await res.json();
    
    if (result.status === 'success') {
        Modals.showToast("Removido.");
        
        if (dadosPessoa.foto === result.deleted_filename) {
            dadosPessoa.foto = null;
            document.getElementById('view-foto').src = 'placehold_dog.png';
        }

        carregarGaleria(entidadeId, tipo);
    }
}

function abrirModalPessoa() {
    Modals.open({
        title: "Editar Perfil: " + dadosPessoa.nome_completo,
        columns: 2,
        theme: "teal",
        fields: [
            { type: 'section', label: 'Contactos Principais', icon: 'fa-id-card' },
            { label: "Nome Completo", name: "nome_completo", value: dadosPessoa.nome_completo, required: true, fullWidth: true },
            { label: "E-mail", name: "email", type: "email", value: dadosPessoa.email, fullWidth: true },
            { label: "Telemóvel", name: "telemovel", value: dadosPessoa.telemovel },
            { label: "NIF", name: "nif", value: dadosPessoa.nif },
            { label: "Morada", name: "morada", value: dadosPessoa.morada, fullWidth: true }
        ],
        onSave: async (formData) => {
            formData.append('id', dadosPessoa.id);
            const res = await fetch(`../comunidade/api.php?action=save_base`, { method: 'POST', body: formData });
            const result = await res.json();
            if (result.status === 'success') {
                Modals.close();
                carregarPerfil();
                Modals.showToast("Dados atualizados com sucesso!");
            }
        }
    });
}



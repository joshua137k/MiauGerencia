function abrirModalTrocarFotoDireta() {
    const tipo = typeof animalId !== 'undefined' ? 'animal' : 'pessoa';
    const id = tipo === 'animal' ? animalId : pessoaId;

    Modals.open({
        title: "Alterar Foto de Perfil",
        theme: "teal",
        size: "small",
        fields: [
            { type: 'info', label: 'Selecione uma nova imagem para o perfil.' },
            { name: "arquivo", type: "file", accept: "image/*", required: true },
            { name: "entidade_id", type: "hidden", value: id },
            { name: "entidade_tipo", type: "hidden", value: tipo },
            { name: "label", type: "hidden", value: "Foto de Perfil" }
        ],
        submitText: "Fazer Upload e Definir",
        onSave: async (formData) => {
            try {
                const resUpload = await fetch('../static/api/galeria.php?action=upload', { 
                    method: 'POST', 
                    body: formData 
                });
                const resultUpload = await resUpload.json();

                if (resultUpload.status === 'success') {
                    const nomeArquivo = resultUpload.filename;
                    
                    const resMain = await fetch(`../static/api/galeria.php?action=set_main&id=${id}&tipo=${tipo}&arquivo=${nomeArquivo}`);
                    const resultMain = await resMain.json();

                    if (resultMain.status === 'success') {
                        Modals.showToast("Foto de perfil atualizada!");
                        Modals.close();
                        
                        document.getElementById('view-foto').src = `../pdf/${nomeArquivo}`;
                        
                        if (tipo === 'animal' && typeof dadosAtuais !== 'undefined') {
                            dadosAtuais.foto = nomeArquivo;
                        } else if (tipo === 'pessoa' && typeof dadosPessoa !== 'undefined') {
                            dadosPessoa.foto = nomeArquivo;
                        }
                        if (typeof carregarGaleria === 'function') carregarGaleria(id, tipo);
                    }
                } else {
                    Modals.showToast("Erro no upload: " + resultUpload.message, "error");
                }
            } catch (e) {
                Modals.showToast("Erro ao processar imagem.", "error");
            }
        }
    });
}
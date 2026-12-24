let estoque = [];
let statusFiltroAtual = 'todos';
let produtoAjusteId = null;
let acaoConfirmacaoPendente = null;

const S = window.Sistema || {};
const toNumero = S.toNumero || (v => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : 0));
const formatarMoeda = S.formatarMoeda || (v => toNumero(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
const escaparHTML = S.escaparHTML || (t => String(t ?? ''));
const lerStorage = S.lerStorage || ((chave, fallback = null) => {
    try {
        const raw = localStorage.getItem(chave);
        return raw ? (JSON.parse(raw) ?? fallback) : fallback;
    } catch (e) {
        console.error(`Erro ao ler ${chave}:`, e);
        return fallback;
    }
});
const salvarStorage = S.salvarStorage || ((chave, valor) => {
    try {
        localStorage.setItem(chave, JSON.stringify(valor));
        return true;
    } catch (e) {
        console.error(`Erro ao salvar ${chave}:`, e);
        return false;
    }
});
const abrirModalElemento = S.abrirModal || (id => {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.style.display = 'flex';
    modal.classList.add('ativo');
});
const fecharModalElemento = S.fecharModal || (id => {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.remove('ativo');
    modal.style.display = 'none';
});

function toInteiro(valor) {
    const n = parseInt(valor, 10);
    return Number.isFinite(n) ? n : 0;
}

window.abrirAlerta = function (titulo, mensagem, tipo = 'sucesso') {
    const elTitulo = document.getElementById('modal-alerta-titulo');
    const elMsg = document.getElementById('modal-alerta-mensagem');
    const containerIcone = document.getElementById('icon-alerta-container');
    const icone = document.getElementById('icon-alerta');

    if (elTitulo) elTitulo.textContent = titulo || 'Aviso';
    if (elMsg) elMsg.textContent = mensagem || '';

    if (containerIcone) {
        containerIcone.className = tipo === 'erro'
            ? 'icon-alerta-erro'
            : tipo === 'atencao'
                ? 'icon-alerta-atencao'
                : 'icon-alerta-sucesso';
    }

    if (icone) {
        icone.className = tipo === 'erro'
            ? 'fa-solid fa-circle-xmark'
            : tipo === 'atencao'
                ? 'fa-solid fa-triangle-exclamation'
                : 'fa-solid fa-circle-check';
    }

    abrirModalElemento('modal-alerta');
};

window.fecharModalAlerta = function () {
    fecharModalElemento('modal-alerta');
};

window.abrirConfirmacao = function (titulo, mensagem, aoConfirmar) {
    const elTitulo = document.getElementById('modal-confirmacao-titulo');
    const elMsg = document.getElementById('modal-confirmacao-mensagem');
    const btnExecutar = document.getElementById('btn-executar-confirmacao');

    if (elTitulo) elTitulo.textContent = titulo || 'Confirmar Ação';
    if (elMsg) elMsg.textContent = mensagem || 'Tem certeza que deseja realizar esta operação?';
    acaoConfirmacaoPendente = typeof aoConfirmar === 'function' ? aoConfirmar : null;

    if (btnExecutar) {
        btnExecutar.onclick = () => {
            const fn = acaoConfirmacaoPendente;
            window.fecharModalConfirmacao();
            if (fn) fn();
        };
    }

    abrirModalElemento('modal-confirmacao');
};

window.fecharModalConfirmacao = function () {
    acaoConfirmacaoPendente = null;
    fecharModalElemento('modal-confirmacao');
};

document.addEventListener('DOMContentLoaded', () => {
    carregarEstoque();
    configurarEventosFiltro();
});

function carregarEstoque() {
    const dados = lerStorage('bd_estoque', lerStorage('estoque', []));
    estoque = Array.isArray(dados) ? dados : [];

    atualizarCardsMetricas();
    window.aplicarFiltrosEstoque();
}

function salvarEstoqueNoStorage() {
    salvarStorage('bd_estoque', estoque);
    salvarStorage('estoque', estoque);
}

function calcularTotalPecasProduto(prod) {
    if (!prod || typeof prod !== 'object') return 0;

    if (prod.grade && typeof prod.grade === 'object') {
        return Object.values(prod.grade).reduce((acc, v) => acc + toInteiro(v), 0);
    }
    if (prod.tamanhos && typeof prod.tamanhos === 'object') {
        return Object.values(prod.tamanhos).reduce((acc, v) => acc + toInteiro(v), 0);
    }
    if (typeof prod.quantidade === 'number') return toInteiro(prod.quantidade);
    if (typeof prod.totalPecas === 'number') return toInteiro(prod.totalPecas);

    return toInteiro(prod.quantidade ?? prod.totalPecas ?? 0);
}

function obterPrecoProduto(prod) {
    return toNumero(prod?.preco ?? prod?.precoVenda ?? 0);
}

function atualizarCardsMetricas() {
    const totalProdutos = estoque.length;
    let totalPecas = 0;
    let valorTotal = 0;
    let itensEstoqueBaixo = 0;

    estoque.forEach(prod => {
        const qtd = calcularTotalPecasProduto(prod);
        const preco = obterPrecoProduto(prod);

        totalPecas += qtd;
        valorTotal += qtd * preco;

        if (qtd > 0 && qtd <= 3) {
            itensEstoqueBaixo++;
        }
    });

    setElementoTexto(['kpi-total-produtos', 'metrica-total-produtos', 'total-produtos'], `${totalProdutos} produtos`);
    setElementoTexto(['kpi-total-pecas', 'metrica-total-pecas', 'total-pecas'], `${totalPecas} peças`);
    setElementoTexto(['kpi-valor-estoque', 'metrica-valor-estoque', 'valor-estoque'], formatarMoeda(valorTotal));
    setElementoTexto(['kpi-estoque-baixo', 'metrica-estoque-baixo', 'estoque-baixo'], `${itensEstoqueBaixo} itens`);
}

function setElementoTexto(ids, texto) {
    for (const id of ids) {
        const el = document.getElementById(id);
        if (el) {
            el.textContent = texto;
            return;
        }
    }
}

function formatarGradeExibicao(prod) {
    const grade = prod?.grade || prod?.tamanhos;
    if (!grade || typeof grade !== 'object') return '—';

    const partes = [];
    for (const [tam, qtd] of Object.entries(grade)) {
        const n = toInteiro(qtd);
        if (n > 0) {
            partes.push(`<span class="badge-tamanho">${escaparHTML(tam)}: ${n}</span>`);
        }
    }
    return partes.length > 0
        ? `<div class="grade-badges">${partes.join('')}</div>`
        : '<span class="badge-tamanho sem-estoque">Sem estoque</span>';
}

window.aplicarFiltrosEstoque = function () {
    const corpoTabela = document.getElementById('tbody-estoque') || document.querySelector('table tbody');
    if (!corpoTabela) return;

    const buscaInput = document.getElementById('input-busca-estoque');
    const termoBusca = (buscaInput ? buscaInput.value : '').toLowerCase().trim();

    const selectCat = document.getElementById('select-filtro-categoria');
    const categoriaFiltro = selectCat ? selectCat.value : 'todas';

    const produtosFiltrados = estoque.filter(prod => {
        const totalPecas = calcularTotalPecasProduto(prod);

        let bateStatus = true;
        if (statusFiltroAtual === 'disponivel') bateStatus = totalPecas > 3;
        else if (statusFiltroAtual === 'baixo') bateStatus = totalPecas > 0 && totalPecas <= 3;
        else if (statusFiltroAtual === 'esgotado') bateStatus = totalPecas === 0;

        const catProd = prod.categoria || 'Outros';
        const bateCategoria = !categoriaFiltro || categoriaFiltro === 'todas' || catProd === categoriaFiltro;

        const nome = String(prod.nome || prod.descricao || '').toLowerCase();
        const codigo = String(prod.codigo || prod.referencia || '').toLowerCase();
        const bateBusca = !termoBusca || nome.includes(termoBusca) || codigo.includes(termoBusca);

        return bateStatus && bateCategoria && bateBusca;
    });

    if (produtosFiltrados.length === 0) {
        corpoTabela.innerHTML = `
            <tr>
                <td colspan="8" style="text-align: center; color: #4f6356; padding: 32px;">
                    Nenhum produto cadastrado ou encontrado nos filtros.
                </td>
            </tr>`;
        return;
    }

    corpoTabela.innerHTML = produtosFiltrados.map(p => {
        const totalPecas = calcularTotalPecasProduto(p);
        const preco = obterPrecoProduto(p);
        const idEscapado = escaparHTML(p.id);

        let statusClass = 'disponivel';
        let statusTexto = 'Em Estoque';

        if (totalPecas === 0) {
            statusClass = 'esgotado';
            statusTexto = 'Esgotado';
        } else if (totalPecas <= 3) {
            statusClass = 'baixo';
            statusTexto = 'Estoque Baixo';
        }

        return `
            <tr>
                <td><span class="badge-tamanho">${escaparHTML(p.codigo || p.referencia || '—')}</span></td>
                <td style="font-weight: 700;">${escaparHTML(p.nome || p.descricao || 'Produto sem nome')}</td>
                <td style="color: #4f6356;">${escaparHTML(p.categoria || 'Outros')}</td>
                <td>${formatarGradeExibicao(p)}</td>
                <td style="font-weight: 700;">${formatarMoeda(preco)}</td>
                <td class="col-centro" style="font-weight: 700;">${totalPecas}</td>
                <td class="col-centro">
                    <span class="status-badge ${statusClass}">${statusTexto}</span>
                </td>
                <td class="col-centro">
                    <button type="button" class="btn-acao-tabela ajuste" title="Ajuste Rápido" onclick="window.abrirModalAjuste('${idEscapado}')">
                        <i class="fa-solid fa-arrows-rotate" aria-hidden="true"></i>
                    </button>
                    <button type="button" class="btn-acao-tabela" title="Editar" onclick="window.editarProduto('${idEscapado}')">
                        <i class="fa-solid fa-pen" aria-hidden="true"></i>
                    </button>
                    <button type="button" class="btn-acao-tabela" title="Excluir" onclick="window.excluirProduto('${idEscapado}')">
                        <i class="fa-solid fa-trash" aria-hidden="true"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join('');
};

window.renderizarTabelaEstoque = window.aplicarFiltrosEstoque;

window.filtrarStatus = function (status, elemento) {
    statusFiltroAtual = status;
    document.querySelectorAll('.btn-filtro-aba').forEach(btn => btn.classList.remove('ativo'));
    if (elemento) elemento.classList.add('ativo');
    window.aplicarFiltrosEstoque();
};

function configurarEventosFiltro() {
    const buscaInput = document.getElementById('input-busca-estoque');
    if (buscaInput) {
        buscaInput.addEventListener('input', window.aplicarFiltrosEstoque);
    }

    const selectCat = document.getElementById('select-filtro-categoria');
    if (selectCat) {
        selectCat.addEventListener('change', window.aplicarFiltrosEstoque);
    }
}

/* GRADE DINÂMICA DE TAMANHOS */
window.adicionarLinhaTamanho = function (tamanhoInicial = '', qtdInicial = 0) {
    const lista = document.getElementById('lista-tamanhos-dinamicos');
    if (!lista) return;

    const linha = document.createElement('div');
    linha.className = 'linha-tamanho-item';
    linha.innerHTML = `
        <div class="input-rotulo-tamanho">
            <label>Tamanho</label>
            <input type="text" class="campo-tam-nome" placeholder="Ex: M ou 38" value="${escaparHTML(tamanhoInicial)}">
        </div>
        <div class="input-rotulo-tamanho">
            <label>Quantidade</label>
            <input type="number" min="0" class="campo-tam-qtd" value="${toInteiro(qtdInicial)}">
        </div>
        <button type="button" class="btn-remover-tamanho" title="Remover tamanho" onclick="this.parentElement.remove()">
            <i class="fa-solid fa-trash" aria-hidden="true"></i>
        </button>
    `;
    lista.appendChild(linha);
};

function renderizarLinhasGradeEdicao(gradeObj) {
    const lista = document.getElementById('lista-tamanhos-dinamicos');
    if (!lista) return;
    lista.innerHTML = '';

    const entradas = gradeObj && typeof gradeObj === 'object' ? Object.entries(gradeObj) : [];
    if (entradas.length === 0) {
        window.adicionarLinhaTamanho('M', 0);
        return;
    }

    entradas.forEach(([tam, qtd]) => {
        window.adicionarLinhaTamanho(tam, toInteiro(qtd));
    });
}

function coletarGradeDinamica() {
    const grade = {};
    const linhas = document.querySelectorAll('#lista-tamanhos-dinamicos .linha-tamanho-item');
    linhas.forEach(linha => {
        const tam = (linha.querySelector('.campo-tam-nome')?.value || '').trim();
        const qtd = Math.max(0, toInteiro(linha.querySelector('.campo-tam-qtd')?.value));
        if (tam) {
            grade[tam] = (grade[tam] || 0) + qtd;
        }
    });
    return grade;
}

/* CADASTRO E EDIÇÃO */
window.abrirModalProduto = function (id = null) {
    const form = document.querySelector('#modal-produto form');
    if (form) form.reset();

    const inputId = document.getElementById('prod-id');
    const titulo = document.getElementById('modal-produto-titulo');
    if (inputId) inputId.value = id ? String(id) : '';

    if (id) {
        const p = estoque.find(prod => String(prod.id) === String(id));
        if (p) {
            if (titulo) titulo.innerHTML = `<i class="fa-solid fa-pen" aria-hidden="true"></i> Editar Produto`;
            const elCod = document.getElementById('prod-codigo');
            const elCat = document.getElementById('prod-categoria');
            const elNome = document.getElementById('prod-nome');
            const elVenda = document.getElementById('prod-venda');

            if (elCod) elCod.value = p.codigo || p.referencia || '';
            if (elCat) elCat.value = p.categoria || 'Outros';
            if (elNome) elNome.value = p.nome || p.descricao || '';
            if (elVenda) elVenda.value = obterPrecoProduto(p);

            renderizarLinhasGradeEdicao(p.grade || p.tamanhos || {});
        }
    } else {
        if (titulo) titulo.innerHTML = `<i class="fa-solid fa-box" aria-hidden="true"></i> Novo Produto`;
        renderizarLinhasGradeEdicao({});
    }

    abrirModalElemento('modal-produto');
};

window.fecharModalProduto = function () {
    fecharModalElemento('modal-produto');
};

window.salvarProduto = function (e) {
    if (e) e.preventDefault();

    const idVal = (document.getElementById('prod-id')?.value || '').trim();
    const codigo = (document.getElementById('prod-codigo')?.value || '').trim();
    const categoria = document.getElementById('prod-categoria')?.value || 'Outros';
    const nome = (document.getElementById('prod-nome')?.value || '').trim();
    const preco = Math.max(0, toNumero(document.getElementById('prod-venda')?.value));

    if (!nome || !codigo) {
        window.abrirAlerta('Campos obrigatórios', 'Por favor, preencha o Código e o Nome do produto.', 'atencao');
        return;
    }

    const grade = coletarGradeDinamica();
    const totalPecas = Object.values(grade).reduce((acc, v) => acc + toInteiro(v), 0);

    const produtoAtualizado = {
        id: idVal || `prod_${Date.now()}`,
        codigo,
        nome,
        categoria,
        preco,
        precoVenda: preco,
        grade,
        quantidade: totalPecas,
        dataAtualizacao: new Date().toLocaleDateString('pt-BR')
    };

    if (idVal) {
        const index = estoque.findIndex(p => String(p.id) === String(idVal));
        if (index !== -1) estoque[index] = produtoAtualizado;
        else estoque.push(produtoAtualizado);
    } else {
        estoque.push(produtoAtualizado);
    }

    salvarEstoqueNoStorage();
    atualizarCardsMetricas();
    window.aplicarFiltrosEstoque();
    window.fecharModalProduto();
    window.abrirAlerta('Sucesso', 'Produto salvo no estoque!', 'sucesso');
};

window.editarProduto = function (id) {
    window.abrirModalProduto(id);
};

window.excluirProduto = function (id) {
    window.abrirConfirmacao(
        'Excluir Produto',
        'Deseja realmente remover este produto do estoque?',
        () => {
            estoque = estoque.filter(p => String(p.id) !== String(id));
            salvarEstoqueNoStorage();
            atualizarCardsMetricas();
            window.aplicarFiltrosEstoque();
        }
    );
};

window.confirmarLimparEstoque = function () {
    window.abrirConfirmacao(
        'Limpar Todo o Estoque',
        'ATENÇÃO: Deseja apagar TODOS os produtos do estoque? Esta ação não pode ser desfeita.',
        () => {
            estoque = [];
            salvarEstoqueNoStorage();
            atualizarCardsMetricas();
            window.aplicarFiltrosEstoque();
        }
    );
};

/* AJUSTE RÁPIDO */
window.abrirModalAjuste = function (id) {
    const prod = estoque.find(p => String(p.id) === String(id));
    if (!prod) return;

    produtoAjusteId = id;
    const elNome = document.getElementById('ajuste-nome-produto');
    const elCod = document.getElementById('ajuste-codigo-produto');
    const elQtd = document.getElementById('ajuste-quantidade');
    const selectTam = document.getElementById('ajuste-tamanho-select');

    if (elNome) elNome.textContent = prod.nome || 'Produto';
    if (elCod) elCod.textContent = `Código: ${prod.codigo || '—'}`;
    if (elQtd) elQtd.value = '1';

    const grade = prod.grade || prod.tamanhos || {};
    const chaves = Object.keys(grade);
    if (selectTam && chaves.length > 0) {
        selectTam.innerHTML = chaves.map(k => `<option value="${escaparHTML(k)}">${escaparHTML(k)} (atual: ${toInteiro(grade[k])})</option>`).join('');
    }

    abrirModalElemento('modal-ajuste-rapido');
};

window.fecharModalAjuste = function () {
    produtoAjusteId = null;
    fecharModalElemento('modal-ajuste-rapido');
};

window.confirmarAjusteRapido = function () {
    if (!produtoAjusteId) return;
    const idx = estoque.findIndex(p => String(p.id) === String(produtoAjusteId));
    if (idx === -1) return;

    const tamKey = document.getElementById('ajuste-tamanho-select')?.value || 'M';
    const operacao = document.getElementById('ajuste-tipo-operacao')?.value || 'adicionar';
    const qtdAjuste = Math.max(1, toInteiro(document.getElementById('ajuste-quantidade')?.value));

    const prod = estoque[idx];
    const grade = { ...(prod.grade || prod.tamanhos || {}) };
    const atual = toInteiro(grade[tamKey]);
    grade[tamKey] = operacao === 'remover' ? Math.max(0, atual - qtdAjuste) : atual + qtdAjuste;

    prod.grade = grade;
    prod.quantidade = Object.values(grade).reduce((acc, v) => acc + toInteiro(v), 0);
    prod.dataAtualizacao = new Date().toLocaleDateString('pt-BR');

    salvarEstoqueNoStorage();
    atualizarCardsMetricas();
    window.aplicarFiltrosEstoque();
    window.fecharModalAjuste();
};

/* IMPORTAÇÃO E EXPORTAÇÃO */
window.abrirModalImportar = function () {
    const inputFile = document.getElementById('arquivo-importacao');
    const textoArquivo = document.getElementById('texto-nome-arquivo');
    if (inputFile) inputFile.value = '';
    if (textoArquivo) textoArquivo.textContent = 'Clique aqui para escolher a planilha (.xlsx ou .csv)';
    abrirModalElemento('modal-importar');
};

window.fecharModalImportar = function () {
    fecharModalElemento('modal-importar');
};

window.atualizarNomeArquivoSelecionado = function (input) {
    const textoArquivo = document.getElementById('texto-nome-arquivo');
    if (!textoArquivo) return;
    const arquivo = input?.files?.[0];
    textoArquivo.textContent = arquivo ? arquivo.name : 'Clique aqui para escolher a planilha (.xlsx ou .csv)';
};

window.baixarModeloPlanilha = function () {
    const csv = 'Codigo,Produto,Categoria,PrecoVenda,36,38,40,42,44\n7895,Saia Jeans Midi,Saia,129.90,1,2,2,1,0\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modelo_estoque.csv';
    a.click();
    URL.revokeObjectURL(url);
};

window.processarArquivoImportacao = function () {
    const input = document.getElementById('arquivo-importacao');
    const file = input?.files?.[0];
    if (!file) {
        window.abrirAlerta('Arquivo não selecionado', 'Escolha uma planilha .xlsx, .xls ou .csv antes de processar.', 'atencao');
        return;
    }

    if (typeof XLSX === 'undefined') {
        window.abrirAlerta('Biblioteca indisponível', 'O leitor de planilhas não foi carregado.', 'erro');
        return;
    }

    const reader = new FileReader();
    reader.onload = (evt) => {
        try {
            const data = new Uint8Array(evt.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            const primeiraAba = workbook.SheetNames[0];
            const rows = XLSX.utils.sheet_to_json(workbook.Sheets[primeiraAba], { defval: '' });

            let importados = 0;
            rows.forEach((row, i) => {
                const codigo = String(row.Codigo ?? row.codigo ?? row.Referencia ?? '').trim();
                const nome = String(row.Produto ?? row.produto ?? row.Nome ?? row.nome ?? '').trim();
                if (!nome && !codigo) return;

                const categoria = String(row.Categoria ?? row.categoria ?? 'Outros').trim() || 'Outros';
                const preco = Math.max(0, toNumero(row.PrecoVenda ?? row.preco ?? row.Valor ?? 0));

                const grade = {};
                ['36', '38', '40', '42', '44', 'P', 'M', 'G', 'GG'].forEach(tam => {
                    if (row[tam] !== undefined && row[tam] !== '') {
                        const q = Math.max(0, toInteiro(row[tam]));
                        if (q > 0) grade[tam] = q;
                    }
                });

                const totalPecas = Object.values(grade).reduce((acc, v) => acc + toInteiro(v), 0);

                estoque.push({
                    id: `imp_${Date.now()}_${i}`,
                    codigo: codigo || `REF-${i + 1}`,
                    nome: nome || `Produto ${i + 1}`,
                    categoria,
                    preco,
                    precoVenda: preco,
                    grade,
                    quantidade: totalPecas,
                    dataAtualizacao: new Date().toLocaleDateString('pt-BR')
                });
                importados++;
            });

            salvarEstoqueNoStorage();
            atualizarCardsMetricas();
            window.aplicarFiltrosEstoque();
            window.fecharModalImportar();
            window.abrirAlerta('Importação concluída', `${importados} produto(s) importado(s) com sucesso.`, 'sucesso');
        } catch (err) {
            console.error(err);
            window.abrirAlerta('Erro na leitura', 'Não foi possível processar a planilha selecionada.', 'erro');
        }
    };
    reader.readAsArrayBuffer(file);
};

window.exportarRelatorioCSV = function () {
    if (estoque.length === 0) {
        window.abrirAlerta('Estoque vazio', 'Não há produtos cadastrados para exportar.', 'atencao');
        return;
    }

    const linhas = ['Codigo,Produto,Categoria,Preco,TotalPecas'];
    estoque.forEach(p => {
        const total = calcularTotalPecasProduto(p);
        const cod = String(p.codigo || '').replace(/"/g, '""');
        const nome = String(p.nome || '').replace(/"/g, '""');
        const cat = String(p.categoria || '').replace(/"/g, '""');
        linhas.push(`"${cod}","${nome}","${cat}","${formatarMoeda(obterPrecoProduto(p))}","${total}"`);
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + encodeURIComponent(linhas.join('\n'));
    const link = document.createElement('a');
    link.href = csvContent;
    link.download = 'estoque_produtos.csv';
    link.click();
};

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        window.fecharModalAlerta();
        window.fecharModalConfirmacao();
        window.fecharModalImportar();
        window.fecharModalAjuste();
        window.fecharModalProduto();
    }
});
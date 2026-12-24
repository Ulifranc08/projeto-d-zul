let clientes = [];
let pagamentos = [];
let statusFiltroAtual = 'todos';
let modoEdicaoColecao = false;

const S = window.Sistema || {};
const escaparHTML = S.escaparHTML || (t => String(t ?? ''));
const toNumero = S.toNumero || (v => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : 0));
const formatarMoeda = S.formatarMoeda || (v => toNumero(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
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
    const m = document.getElementById(id);
    if (m) { m.style.display = 'flex'; m.classList.add('ativo'); }
});
const fecharModalElemento = S.fecharModal || (id => {
    const m = document.getElementById(id);
    if (m) { m.classList.remove('ativo'); m.style.display = 'none'; }
});
const resumoFinanceiroCliente = S.resumoFinanceiroCliente || ((cliente, listaPag = []) => {
    const pecas = Array.isArray(cliente?.pecas) ? cliente.pecas : [];
    const totalPedidos = pecas.length > 0
        ? pecas.reduce((acc, p) => acc + toNumero(p?.valor), 0)
        : toNumero(cliente?.valorTotal ?? cliente?.totalVendido ?? cliente?.totalPedidos ?? 0);
    const totalPago = listaPag
        .filter(p => String(p?.clienteId) === String(cliente?.id))
        .reduce((acc, p) => acc + toNumero(p?.valor), 0);
    const saldoDevedor = Math.max(0, totalPedidos - totalPago);
    return { totalPedidos, totalPago, saldoDevedor };
});

function sincronizarColecaoNoPainel(colecaoAtiva) {
    if (!colecaoAtiva) {
        salvarStorage('colecoes', []);
        return;
    }
    const itemPainel = {
        id: colecaoAtiva.id,
        nome: colecaoAtiva.nome,
        ativa: colecaoAtiva.status === 'EM ABERTO',
        status: colecaoAtiva.status === 'EM ABERTO' ? 'ativa' : 'encerrada',
        dataLimite: colecaoAtiva.dataLimite || ''
    };
    salvarStorage('colecoes', [itemPainel]);
}

document.addEventListener('DOMContentLoaded', () => {
    carregarDados();
    carregarColecaoAtivaInfo();
    renderizarDashboardColecao();
});

function carregarDados() {
    const dadosCli = lerStorage('bd_clientes', []);
    clientes = Array.isArray(dadosCli) ? dadosCli : [];

    const dadosPag = lerStorage('bd_pagamentos', []);
    pagamentos = Array.isArray(dadosPag) ? dadosPag : [];
}

function carregarColecaoAtivaInfo() {
    const colecaoAtiva = lerStorage('colecao_ativa', null);
    const cardAtivo = document.getElementById('card-colecao-ativa');
    const cardSemColecao = document.getElementById('card-sem-colecao');

    if (colecaoAtiva && colecaoAtiva.status === 'EM ABERTO') {
        if (cardAtivo) cardAtivo.style.display = 'flex';
        if (cardSemColecao) cardSemColecao.style.display = 'none';

        const elNome = document.getElementById('nome-colecao-ativa');
        if (elNome) elNome.textContent = colecaoAtiva.nome || 'Coleção sem nome';

        const dataLimite = colecaoAtiva.dataLimite || '';
        const elData = document.getElementById('data-limite-texto');

        if (elData) {
            if (dataLimite.includes('-')) {
                const partes = dataLimite.split('-');
                elData.textContent = partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : dataLimite;
            } else {
                elData.textContent = dataLimite || 'Não informada';
            }
        }
    } else {
        if (cardAtivo) cardAtivo.style.display = 'none';
        if (cardSemColecao) cardSemColecao.style.display = 'flex';
    }
}

window.abrirModalColecao = function (isEdicao = false) {
    modoEdicaoColecao = Boolean(isEdicao);
    const titulo = document.getElementById('modal-colecao-titulo');
    const inputNome = document.getElementById('input-nome-colecao');
    const inputData = document.getElementById('input-data-limite');

    if (modoEdicaoColecao) {
        if (titulo) titulo.innerHTML = `<i class="fa-solid fa-pen-to-square" aria-hidden="true"></i> Editar Coleção Ativa`;
        const colAtiva = lerStorage('colecao_ativa', {}) || {};
        if (inputNome) inputNome.value = colAtiva.nome || '';
        if (inputData) inputData.value = colAtiva.dataLimite || '';
    } else {
        if (titulo) titulo.innerHTML = `<i class="fa-solid fa-plus" aria-hidden="true"></i> Abrir Nova Coleção`;
        if (inputNome) inputNome.value = '';
        if (inputData) inputData.value = '';
    }

    abrirModalElemento('modal-colecao');
};

window.fecharModalColecao = function () {
    fecharModalElemento('modal-colecao');
};

window.mudarAba = function (aba) {
    const visaoAtual = document.getElementById('visao-colecao-atual');
    const visaoPedidos = document.getElementById('visao-pedidos-cliente');
    const visaoHistorico = document.getElementById('visao-historico');

    const btnAtual = document.getElementById('aba-atual');
    const btnPedidos = document.getElementById('aba-pedidos');
    const btnHistorico = document.getElementById('aba-historico');

    if (visaoAtual) visaoAtual.style.display = 'none';
    if (visaoPedidos) visaoPedidos.style.display = 'none';
    if (visaoHistorico) visaoHistorico.style.display = 'none';

    if (btnAtual) btnAtual.classList.remove('ativa');
    if (btnPedidos) btnPedidos.classList.remove('ativa');
    if (btnHistorico) btnHistorico.classList.remove('ativa');

    if (aba === 'atual') {
        if (visaoAtual) visaoAtual.style.display = 'block';
        if (btnAtual) btnAtual.classList.add('ativa');
        carregarColecaoAtivaInfo();
        renderizarDashboardColecao();
    } else if (aba === 'pedidos') {
        if (visaoPedidos) visaoPedidos.style.display = 'block';
        if (btnPedidos) btnPedidos.classList.add('ativa');
        window.carregarETratarPedidosClientes();
    } else {
        if (visaoHistorico) visaoHistorico.style.display = 'block';
        if (btnHistorico) btnHistorico.classList.add('ativa');
        window.renderizarHistorico();
    }
};

window.renderizarDashboardColecao = function () {
    carregarDados();
    let totalEncomendado = 0;
    let totalFaltaPagar = 0;
    let totalPago = 0;
    const listaPedidos = [];

    const colecaoAtiva = lerStorage('colecao_ativa', null);

    if (colecaoAtiva && colecaoAtiva.status === 'EM ABERTO') {
        clientes.forEach(cliente => {
            const pecas = Array.isArray(cliente.pecas) ? cliente.pecas : [];
            if (pecas.length > 0) {
                const resumo = resumoFinanceiroCliente(cliente, pagamentos);
                const subtotalCliente = resumo.totalPedidos;
                const faltaPagar = resumo.saldoDevedor;
                const valorPago = Math.min(subtotalCliente, resumo.totalPago);

                totalEncomendado += subtotalCliente;
                totalFaltaPagar += faltaPagar;
                totalPago += valorPago;

                let status = 'pendente';
                if (faltaPagar <= 0) {
                    status = 'quitado';
                } else if (valorPago > 0) {
                    status = 'parcial';
                }

                listaPedidos.push({
                    clienteNome: cliente.nome || cliente.nomeCliente || 'Sem Nome',
                    clienteId: cliente.id,
                    pecasResumo: pecas.map(p => `${p.codigo ? '[' + p.codigo + '] ' : ''}${p.nome || 'Peça'}`).join(', '),
                    pecasQtd: pecas.length,
                    total: subtotalCliente,
                    pago: valorPago,
                    falta: faltaPagar,
                    status
                });
            }
        });
    }

    const elEnc = document.getElementById('metrica-total-encomendado');
    const elPago = document.getElementById('metrica-total-pago');
    const elFalta = document.getElementById('metrica-falta-receber');

    if (elEnc) elEnc.textContent = formatarMoeda(totalEncomendado);
    if (elPago) elPago.textContent = formatarMoeda(totalPago);
    if (elFalta) elFalta.textContent = formatarMoeda(totalFaltaPagar);

    window.pedidosProcessados = listaPedidos;
    window.aplicarFiltros();
};

/* LÓGICA DA ABA PEDIDOS DO CLIENTE */
window.carregarETratarPedidosClientes = function () {
    carregarDados();
    const selectFiltro = document.getElementById('select-filtro-cliente-pedidos');
    const selectModal = document.getElementById('input-pedido-cliente-id');

    const opcoesClientes = clientes
        .map(c => `<option value="${escaparHTML(c.id)}">${escaparHTML(c.nome || c.nomeCliente || 'Sem Nome')}</option>`)
        .join('');

    if (selectFiltro) {
        selectFiltro.innerHTML = '<option value="">-- Todos os Clientes --</option>' + opcoesClientes;
    }

    if (selectModal) {
        selectModal.innerHTML = '<option value="">-- Selecione o Cliente --</option>' + opcoesClientes;
    }

    window.filtrarPedidosPorCliente();
};

window.filtrarPedidosPorCliente = function () {
    const clienteIdFiltro = document.getElementById('select-filtro-cliente-pedidos')?.value || '';
    const busca = (document.getElementById('input-busca-pedidos-cliente')?.value || '').toLowerCase().trim();
    const corpo = document.getElementById('corpo-tabela-pedidos-cliente');

    if (!corpo) return;

    const todosPedidos = [];

    clientes.forEach(cliente => {
        if (clienteIdFiltro && String(cliente.id) !== String(clienteIdFiltro)) return;

        const pecas = Array.isArray(cliente.pecas) ? cliente.pecas : [];
        pecas.forEach((peca, idx) => {
            todosPedidos.push({
                clienteId: cliente.id,
                clienteNome: cliente.nome || cliente.nomeCliente || 'Sem Nome',
                nomePeca: peca.nome || 'Sem descrição',
                codigoPeca: peca.codigo || '—',
                valor: toNumero(peca.valor),
                data: peca.data || '—',
                indicePeca: idx
            });
        });
    });

    const filtrados = todosPedidos.filter(p => (
        p.clienteNome.toLowerCase().includes(busca) ||
        p.nomePeca.toLowerCase().includes(busca) ||
        p.codigoPeca.toLowerCase().includes(busca)
    ));

    if (filtrados.length === 0) {
        corpo.innerHTML = `<tr><td colspan="6" style="text-align: center; color: #4f6356; padding: 32px;">Nenhum pedido de cliente localizado.</td></tr>`;
        return;
    }

    corpo.innerHTML = filtrados.map(p => `
        <tr>
            <td style="font-weight: 700;">${escaparHTML(p.clienteNome)}</td>
            <td><strong>${escaparHTML(p.nomePeca)}</strong></td>
            <td><span class="peca-tag">${escaparHTML(p.codigoPeca)}</span></td>
            <td class="col-numero" style="font-weight: 700;">${formatarMoeda(p.valor)}</td>
            <td class="col-centro" style="color: #4f6356; font-size: 0.85rem;">${escaparHTML(p.data)}</td>
            <td class="col-centro">
                <button type="button" class="btn-excluir-hist" onclick="window.removerPedidoCliente('${escaparHTML(p.clienteId)}', ${p.indicePeca})">
                    <i class="fa-solid fa-trash" aria-hidden="true"></i> Rem.
                </button>
            </td>
        </tr>
    `).join('');
};

window.abrirModalNovoPedidoCliente = function () {
    window.carregarETratarPedidosClientes();
    window.carregarProdutosDoEstoque();
    abrirModalElemento('modal-novo-pedido-cliente');
};

window.fecharModalNovoPedidoCliente = function () {
    fecharModalElemento('modal-novo-pedido-cliente');
};

window.carregarProdutosDoEstoque = function () {
    const select = document.getElementById('selectProdutoEstoque');
    if (!select) return;

    const produtosEstoque = lerStorage('bd_estoque', lerStorage('estoque', []));
    const lista = Array.isArray(produtosEstoque) ? produtosEstoque : [];

    select.innerHTML = '<option value="">-- Selecione um produto cadastrado --</option>';

    if (lista.length === 0) {
        const opt = document.createElement('option');
        opt.textContent = 'Nenhum produto cadastrado no estoque';
        opt.disabled = true;
        select.appendChild(opt);
        return;
    }

    lista.forEach((prod, index) => {
        const opt = document.createElement('option');
        opt.value = String(index);

        const nome = prod.nome || prod.descricao || 'Produto sem nome';
        const cod = prod.codigo || prod.referencia || '';
        const preco = toNumero(prod.preco ?? prod.valor ?? 0);

        opt.textContent = `${cod ? '[' + cod + '] ' : ''}${nome} - ${formatarMoeda(preco)}`;
        select.appendChild(opt);
    });
};

window.preencherCamposComEstoque = function (indexSelected) {
    if (indexSelected === '') return;

    const produtosEstoque = lerStorage('bd_estoque', lerStorage('estoque', []));
    const produto = Array.isArray(produtosEstoque) ? produtosEstoque[indexSelected] : null;

    if (produto) {
        const inputNome = document.getElementById('input-pedido-peca-nome');
        const inputCodigo = document.getElementById('input-pedido-peca-codigo');
        const inputValor = document.getElementById('input-pedido-peca-valor');

        if (inputNome) inputNome.value = produto.nome || produto.descricao || '';
        if (inputCodigo) inputCodigo.value = produto.codigo || produto.referencia || '';
        if (inputValor) {
            const rawVal = produto.preco ?? produto.valor ?? 0;
            const num = typeof rawVal === 'number'
                ? rawVal
                : parseFloat(String(rawVal).replace(',', '.'));
            inputValor.value = Number.isFinite(num) ? num : 0;
        }
    }
};

window.salvarNovoPedidoCliente = function (e) {
    if (e) e.preventDefault();
    const clienteId = document.getElementById('input-pedido-cliente-id')?.value || '';
    const nomePeca = (document.getElementById('input-pedido-peca-nome')?.value || '').trim();
    const codigoPeca = (document.getElementById('input-pedido-peca-codigo')?.value || '').trim();
    const valorPeca = toNumero(document.getElementById('input-pedido-peca-valor')?.value);

    if (!clienteId || !nomePeca || !codigoPeca || valorPeca <= 0) {
        window.mostrarToast('Preencha todos os campos obrigatórios corretamente.', 'exclusao');
        return;
    }

    const clienteIdx = clientes.findIndex(c => String(c.id) === String(clienteId));
    if (clienteIdx !== -1) {
        if (!Array.isArray(clientes[clienteIdx].pecas)) {
            clientes[clienteIdx].pecas = [];
        }

        clientes[clienteIdx].pecas.push({
            nome: nomePeca,
            codigo: codigoPeca,
            valor: valorPeca,
            data: new Date().toLocaleDateString('pt-BR')
        });

        clientes[clienteIdx].saldoDevedor = resumoFinanceiroCliente(clientes[clienteIdx], pagamentos).saldoDevedor;
        salvarStorage('bd_clientes', clientes);

        let colAtiva = lerStorage('colecao_ativa', null);
        if (!colAtiva) {
            colAtiva = {
                id: Date.now(),
                nome: 'Coleção Atual 2026',
                dataLimite: new Date().toISOString().split('T')[0],
                status: 'EM ABERTO'
            };
            salvarStorage('colecao_ativa', colAtiva);
            sincronizarColecaoNoPainel(colAtiva);
        }

        window.fecharModalNovoPedidoCliente();
        window.carregarColecaoAtivaInfo();
        window.renderizarDashboardColecao();
        window.carregarETratarPedidosClientes();
        window.mostrarToast('Pedido registrado com sucesso!', 'sucesso');

        const elNome = document.getElementById('input-pedido-peca-nome');
        const elCod = document.getElementById('input-pedido-peca-codigo');
        const elVal = document.getElementById('input-pedido-peca-valor');
        if (elNome) elNome.value = '';
        if (elCod) elCod.value = '';
        if (elVal) elVal.value = '';
    }
};

window.removerPedidoCliente = function (clienteId, idxPeca) {
    const clienteIdx = clientes.findIndex(c => String(c.id) === String(clienteId));
    if (clienteIdx === -1) return;

    window.abrirModalConfirmacao({
        titulo: 'Excluir Pedido?',
        mensagem: 'Deseja remover este item do cliente?',
        icone: 'fa-trash-can',
        tipo: 'perigo',
        textoBotao: 'Sim, Remover',
        aoConfirmar: () => {
            if (!Array.isArray(clientes[clienteIdx].pecas)) return;
            clientes[clienteIdx].pecas.splice(idxPeca, 1);

            clientes[clienteIdx].saldoDevedor = resumoFinanceiroCliente(clientes[clienteIdx], pagamentos).saldoDevedor;
            salvarStorage('bd_clientes', clientes);

            window.carregarColecaoAtivaInfo();
            window.renderizarDashboardColecao();
            window.carregarETratarPedidosClientes();
            window.mostrarToast('Pedido removido com sucesso!', 'exclusao');
        }
    });
};

window.filtrarPorAba = function (status, elemento) {
    statusFiltroAtual = status;
    document.querySelectorAll('.btn-filtro-aba').forEach(btn => btn.classList.remove('ativo'));
    if (elemento) elemento.classList.add('ativo');
    window.aplicarFiltros();
};

window.filtrarStatus = window.filtrarPorAba;

window.aplicarFiltros = function () {
    const termo = (document.getElementById('input-busca-tabela')?.value || '').toLowerCase().trim();
    const corpo = document.getElementById('corpo-tabela-pedidos');
    if (!corpo) return;

    const pedidos = Array.isArray(window.pedidosProcessados) ? window.pedidosProcessados : [];

    if (pedidos.length === 0) {
        corpo.innerHTML = `<tr><td colspan="7" style="text-align: center; color: #4f6356; padding: 32px;">Nenhuma encomenda registrada para esta coleção.</td></tr>`;
        return;
    }

    const filtrados = pedidos.filter(item => {
        const bateStatus = (statusFiltroAtual === 'todos') || (item.status === statusFiltroAtual);
        const bateBusca = !termo ||
            String(item.clienteNome || '').toLowerCase().includes(termo) ||
            String(item.pecasResumo || '').toLowerCase().includes(termo);
        return bateStatus && bateBusca;
    });

    if (filtrados.length === 0) {
        corpo.innerHTML = `<tr><td colspan="7" style="text-align: center; color: #4f6356; padding: 32px;">Nenhum pedido encontrado.</td></tr>`;
        return;
    }

    corpo.innerHTML = filtrados.map(p => `
        <tr>
            <td style="font-weight: 700;">${escaparHTML(p.clienteNome)}</td>
            <td style="max-width: 280px; font-size: 0.85rem; color: #4f6356;">
                <strong>(${Number(p.pecasQtd || 0)} peças)</strong> ${escaparHTML(p.pecasResumo)}
            </td>
            <td class="col-numero" style="font-weight: 700;">${formatarMoeda(p.total)}</td>
            <td class="col-numero" style="color: #0284c7; font-weight: 600;">${formatarMoeda(p.pago)}</td>
            <td class="col-numero" style="color: #dc2626; font-weight: 700;">${formatarMoeda(p.falta)}</td>
            <td class="col-centro">
                <span class="badge-st ${escaparHTML(p.status)}">
                    ${p.status === 'quitado' ? 'Quitado' : p.status === 'parcial' ? 'Parcial' : 'Pendente'}
                </span>
            </td>
            <td class="col-centro">
                <a href="clientes.html?id=${encodeURIComponent(p.clienteId)}" class="btn-acao-tb">
                    <i class="fa-solid fa-eye" aria-hidden="true"></i> Ver Ficha
                </a>
            </td>
        </tr>
    `).join('');
};

window.aplicarFiltrosTabela = window.aplicarFiltros;

window.encerrarColecao = function () {
    const colAtiva = lerStorage('colecao_ativa', null);
    if (!colAtiva) return;

    window.abrirModalConfirmacao({
        titulo: 'Encerrar Coleção?',
        mensagem: `Deseja encerrar a "${colAtiva.nome || 'Coleção'}"? Ela será arquivada no histórico com todos os seus pedidos.`,
        icone: 'fa-box-archive',
        tipo: 'alerta',
        textoBotao: 'Sim, Encerrar',
        aoConfirmar: () => {
            const historico = lerStorage('bd_colecoes_encerradas', []);
            const listaHistorico = Array.isArray(historico) ? historico : [];
            const totalAtual = (window.pedidosProcessados || []).reduce((acc, p) => acc + toNumero(p.total), 0);

            listaHistorico.unshift({
                id: colAtiva.id || Date.now(),
                nome: colAtiva.nome || 'Coleção Encerrada',
                dataEncerramento: new Date().toLocaleDateString('pt-BR'),
                total: totalAtual,
                pedidos: window.pedidosProcessados || []
            });
            salvarStorage('bd_colecoes_encerradas', listaHistorico);
            localStorage.removeItem('colecao_ativa');
            sincronizarColecaoNoPainel(null);

            clientes.forEach(cliente => {
                cliente.pecas = [];
                cliente.saldoDevedor = 0;
            });
            salvarStorage('bd_clientes', clientes);
            salvarStorage('bd_pagamentos', []);

            carregarColecaoAtivaInfo();
            renderizarDashboardColecao();
            window.mudarAba('historico');
            window.mostrarToast('Coleção arquivada com sucesso!', 'sucesso');
        }
    });
};

window.renderizarHistorico = function () {
    const box = document.getElementById('lista-historico-colecoes');
    if (!box) return;

    const historico = lerStorage('bd_colecoes_encerradas', []);
    if (!Array.isArray(historico) || historico.length === 0) {
        box.innerHTML = `<p style="color: #4f6356; text-align: center; padding: 20px;">Nenhuma coleção encerrada no histórico.</p>`;
        return;
    }

    box.innerHTML = historico.map((h, idx) => `
        <div style="background: #ffffff; border: 1px solid #e8dfd0; padding: 18px; border-radius: 12px; display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;">
            <div>
                <strong style="font-size: 1.05rem;">${escaparHTML(h.nome)}</strong>
                <p style="font-size: 0.85rem; color: #4f6356; margin-top: 4px;">
                    Encerrada em: ${escaparHTML(h.dataEncerramento)} | Total: <strong>${formatarMoeda(h.total)}</strong>
                </p>
            </div>
            <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
                <button type="button" class="btn-acao-tb" onclick="window.verDetalhesHistorico(${idx})">
                    <i class="fa-solid fa-list" aria-hidden="true"></i> Ver Pedidos
                </button>
                <button type="button" class="btn-excluir-hist" onclick="window.excluirColecaoHistorico(${idx})">
                    <i class="fa-solid fa-trash" aria-hidden="true"></i> Excluir
                </button>
                <span class="badge-st quitado">Concluída</span>
            </div>
        </div>
    `).join('');
};

window.excluirColecaoHistorico = function (index) {
    const historico = lerStorage('bd_colecoes_encerradas', []);
    if (!Array.isArray(historico)) return;
    const item = historico[index];
    if (!item) return;

    window.abrirModalConfirmacao({
        titulo: 'Excluir do Histórico?',
        mensagem: `Tem certeza que deseja apagar permanentemente a coleção "${item.nome || 'Coleção'}"?`,
        icone: 'fa-trash-can',
        tipo: 'perigo',
        textoBotao: 'Sim, Excluir',
        aoConfirmar: () => {
            historico.splice(index, 1);
            salvarStorage('bd_colecoes_encerradas', historico);
            window.renderizarHistorico();
            window.mostrarToast('Coleção removida do histórico!', 'exclusao');
        }
    });
};

window.fecharModalDetalhesHistorico = function () {
    fecharModalElemento('modal-detalhes-historico');
};

window.verDetalhesHistorico = function (index) {
    const historico = lerStorage('bd_colecoes_encerradas', []);
    const col = Array.isArray(historico) ? historico[index] : null;
    if (!col) return;

    const titulo = document.getElementById('titulo-modal-historico');
    if (titulo) titulo.textContent = `Pedidos - ${col.nome || 'Coleção'}`;

    const corpo = document.getElementById('corpo-historico-detalhes');
    if (!corpo) return;

    if (!Array.isArray(col.pedidos) || col.pedidos.length === 0) {
        corpo.innerHTML = `<tr><td colspan="5" style="text-align: center; color: #4f6356;">Nenhum pedido arquivado nesta coleção.</td></tr>`;
    } else {
        corpo.innerHTML = col.pedidos.map(p => `
            <tr>
                <td><strong>${escaparHTML(p.clienteNome)}</strong></td>
                <td>${escaparHTML(p.pecasResumo)}</td>
                <td class="col-numero">${formatarMoeda(p.total)}</td>
                <td class="col-numero" style="color: #0284c7;">${formatarMoeda(p.pago)}</td>
                <td class="col-centro"><span class="badge-st ${escaparHTML(p.status)}">${escaparHTML(p.status)}</span></td>
            </tr>
        `).join('');
    }

    abrirModalElemento('modal-detalhes-historico');
};

window.exportarExcel = function () {
    const pedidos = Array.isArray(window.pedidosProcessados) ? window.pedidosProcessados : [];
    if (pedidos.length === 0) {
        window.mostrarToast('Não há pedidos ativos para exportar.', 'exclusao');
        return;
    }

    const linhas = ['Cliente,Peças,Total,Pago,Falta,Status'];
    pedidos.forEach(p => {
        const cli = String(p.clienteNome || '').replace(/"/g, '""');
        const pecas = String(p.pecasResumo || '').replace(/"/g, '""');
        linhas.push(`"${cli}","${pecas}","${formatarMoeda(p.total)}","${formatarMoeda(p.pago)}","${formatarMoeda(p.falta)}","${String(p.status || '').replace(/"/g, '""')}"`);
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + encodeURIComponent(linhas.join('\n'));
    const link = document.createElement('a');
    link.href = csvContent;
    link.download = 'pedidos_colecao_atual.csv';
    link.click();
};

window.mostrarToast = function (mensagem, tipo = 'sucesso') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    const tipoLimpo = tipo === 'exclusao' ? 'exclusao' : 'sucesso';
    toast.className = `toast toast-${tipoLimpo}`;

    const icone = tipoLimpo === 'sucesso' ? 'fa-circle-check' : 'fa-trash-can';
    toast.innerHTML = `<i class="fa-solid ${icone}" aria-hidden="true"></i> <span>${escaparHTML(mensagem)}</span>`;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.25s ease';
        setTimeout(() => toast.remove(), 250);
    }, 3000);
};

window.abrirModalConfirmacao = function ({ titulo, mensagem, icone, tipo, textoBotao, aoConfirmar }) {
    const elTitulo = document.getElementById('confirm-titulo');
    const elMensagem = document.getElementById('confirm-mensagem');
    const elIcone = document.getElementById('confirm-icone');
    const elWrapper = document.getElementById('confirm-icone-wrapper');
    const btnExecutar = document.getElementById('btn-confirm-executar');
    const btnCancelar = document.getElementById('btn-confirm-cancelar');

    if (elTitulo) elTitulo.textContent = titulo || 'Tem certeza?';
    if (elMensagem) elMensagem.textContent = mensagem || 'Esta ação não poderá ser desfeita.';
    if (elIcone) elIcone.className = `fa-solid ${icone || 'fa-triangle-exclamation'}`;
    if (elWrapper) elWrapper.className = `icone-alerta-wrapper ${tipo || 'perigo'}`;

    if (btnExecutar) {
        btnExecutar.className = tipo === 'alerta' ? 'btn-alerta' : 'btn-perigo';
        btnExecutar.textContent = textoBotao || 'Confirmar';
    }

    abrirModalElemento('modal-confirmacao');

    if (btnCancelar) {
        btnCancelar.onclick = () => { fecharModalElemento('modal-confirmacao'); };
    }

    if (btnExecutar) {
        btnExecutar.onclick = () => {
            fecharModalElemento('modal-confirmacao');
            if (typeof aoConfirmar === 'function') aoConfirmar();
        };
    }
};

window.salvarConfigColecao = function (e) {
    if (e) e.preventDefault();
    const nome = (document.getElementById('input-nome-colecao')?.value || '').trim();
    const data = document.getElementById('input-data-limite')?.value || '';

    if (!nome || !data) return;

    const atual = lerStorage('colecao_ativa', null);
    const novaColecao = {
        id: modoEdicaoColecao && atual?.id ? atual.id : Date.now(),
        nome,
        dataLimite: data,
        status: 'EM ABERTO',
        dataCriacao: atual?.dataCriacao || new Date().toLocaleDateString('pt-BR')
    };

    salvarStorage('colecao_ativa', novaColecao);
    sincronizarColecaoNoPainel(novaColecao);
    carregarColecaoAtivaInfo();
    renderizarDashboardColecao();
    window.fecharModalColecao();

    const msg = modoEdicaoColecao ? 'Coleção atualizada com sucesso!' : 'Nova coleção criada e ativada!';
    window.mostrarToast(msg, 'sucesso');
};

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        fecharModalElemento('modal-confirmacao');
        fecharModalElemento('modal-detalhes-historico');
        window.fecharModalNovoPedidoCliente();
        window.fecharModalColecao();
    }
});
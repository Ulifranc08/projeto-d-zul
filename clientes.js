// clientes.js - Gerenciamento de clientes e peças vinculadas

const CHAVE_CLIENTES = 'bd_clientes';
const CHAVE_PAGAMENTOS = 'bd_pagamentos';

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
const resumoFinanceiroCliente = S.resumoFinanceiroCliente || ((cliente, listaPag = []) => {
    const pecas = Array.isArray(cliente?.pecas) ? cliente.pecas : [];
    const totalPedidos = pecas.length > 0
        ? pecas.reduce((acc, p) => acc + toNumero(p?.valor), 0)
        : toNumero(cliente?.valorTotal ?? cliente?.totalVendido ?? cliente?.totalPedidos ?? cliente?.saldoDevedor ?? 0);
    const totalPago = listaPag
        .filter(p => String(p?.clienteId) === String(cliente?.id))
        .reduce((acc, p) => acc + toNumero(p?.valor), 0);
    const saldoDevedor = Math.max(0, totalPedidos - totalPago);
    return { totalPedidos, totalPago, saldoDevedor };
});

let clientes = [];
let pagamentos = [];
let filtroStatusAtual = 'todos';
let clienteAtualId = null;
let idClienteParaExcluir = null;

function mostrarNotificacao(mensagem) {
    alert(mensagem);
}

function carregarDadosClientes() {
    const dadosCli = lerStorage(CHAVE_CLIENTES, []);
    clientes = Array.isArray(dadosCli) ? dadosCli : [];

    const dadosPag = lerStorage(CHAVE_PAGAMENTOS, []);
    pagamentos = Array.isArray(dadosPag) ? dadosPag : [];
}

function salvarNoStorage() {
    salvarStorage(CHAVE_CLIENTES, clientes);
}

function obterSaldoCliente(cliente) {
    return resumoFinanceiroCliente(cliente, pagamentos).saldoDevedor;
}

function atualizarInterface() {
    carregarDadosClientes();
    renderizarMetricas();
    renderizarContadoresFiltro();
    renderizarClientes();
}

function renderizarMetricas() {
    const total = clientes.length;
    const saldos = clientes.map(c => obterSaldoCliente(c));
    const devedores = saldos.filter(s => s > 0);
    const totalReceber = saldos.reduce((acc, s) => acc + s, 0);

    const elTotal = document.getElementById('metric-total-clientes');
    const elDev = document.getElementById('metric-devedores');
    const elRec = document.getElementById('metric-total-receber');

    if (elTotal) elTotal.textContent = String(total);
    if (elDev) elDev.textContent = String(devedores.length);
    if (elRec) elRec.textContent = formatarMoeda(totalReceber);
}

function renderizarContadoresFiltro() {
    const total = clientes.length;
    const devendo = clientes.filter(c => obterSaldoCliente(c) > 0).length;
    const quitados = total - devendo;

    const elTodos = document.getElementById('count-todos');
    const elDev = document.getElementById('count-devendo');
    const elQuit = document.getElementById('count-quitados');

    if (elTodos) elTodos.textContent = `(${total})`;
    if (elDev) elDev.textContent = `(${devendo})`;
    if (elQuit) elQuit.textContent = `(${quitados})`;
}

function renderizarClientes() {
    const container = document.getElementById('container-clientes');
    if (!container) return;

    const inputBusca = document.getElementById('input-busca');
    const termoBusca = inputBusca ? inputBusca.value.toLowerCase().trim() : '';

    const listaFiltrada = clientes.filter(c => {
        const nomeMatch = (c.nome || '').toLowerCase().includes(termoBusca);
        const foneMatch = Boolean(c.telefone) && String(c.telefone).toLowerCase().includes(termoBusca);
        const atendeBusca = nomeMatch || foneMatch;

        const saldo = obterSaldoCliente(c);

        if (filtroStatusAtual === 'devendo') return atendeBusca && saldo > 0;
        if (filtroStatusAtual === 'quitados') return atendeBusca && saldo === 0;
        return atendeBusca;
    });

    if (listaFiltrada.length === 0) {
        container.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: #4f6356; padding: 40px;">Nenhum cliente encontrado.</p>`;
        return;
    }

    container.innerHTML = listaFiltrada.map(c => {
        const saldo = obterSaldoCliente(c);
        const nomeLimpo = c.nome || 'Sem Nome';
        const inicial = escaparHTML(nomeLimpo.charAt(0).toUpperCase());
        const badgeClass = saldo > 0 ? 'badge-devendo' : 'badge-quitado';
        const badgeText = saldo > 0 ? 'DEVENDO' : 'QUITADO';
        const idEscapado = escaparHTML(c.id);

        return `
            <div class="card-cliente-item" onclick="window.abrirFicha360('${idEscapado}')">
                <div class="topo-card-cliente">
                    <div class="avatar-inicial">${inicial}</div>
                    <div class="info-cliente">
                        <h3>${escaparHTML(nomeLimpo)}</h3>
                        <p><i class="fa-solid fa-phone" aria-hidden="true"></i> ${escaparHTML(c.telefone || 'Sem telefone')}</p>
                    </div>
                    <div class="acoes-hover-card" onclick="event.stopPropagation()">
                        <button type="button" class="btn-card-acao whats" title="WhatsApp" onclick="window.enviarWhatsDireto('${idEscapado}')"><i class="fa-brands fa-whatsapp" aria-hidden="true"></i></button>
                        <button type="button" class="btn-card-acao edit" title="Editar" onclick="window.editarCliente('${idEscapado}')"><i class="fa-solid fa-pen" aria-hidden="true"></i></button>
                        <button type="button" class="btn-card-acao del" title="Excluir" onclick="window.excluirCliente('${idEscapado}')"><i class="fa-solid fa-trash" aria-hidden="true"></i></button>
                    </div>
                </div>
                <div class="rodape-card-cliente">
                    <span class="badge-status ${badgeClass}">${badgeText}</span>
                    <div class="valor-saldo">
                        <span>SALDO A PAGAR</span>
                        <strong>${formatarMoeda(saldo)}</strong>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// -----------------------------------------------------------------
// GERENCIAMENTO DE CADASTRO E MODAL DE CLIENTES
// -----------------------------------------------------------------

window.fecharModalCadastro = function () {
    fecharModalElemento('modal-cadastro');
};

window.abrirModalCadastro = function () {
    const form = document.getElementById('form-cliente');
    if (form) form.reset();

    const elId = document.getElementById('cli-id');
    if (elId) elId.value = '';

    const elTitulo = document.getElementById('titulo-modal-cadastro');
    if (elTitulo) elTitulo.textContent = 'Cadastrar Novo Cliente';

    abrirModalElemento('modal-cadastro');
};

window.salvarCliente = function (e) {
    if (e) e.preventDefault();

    const elId = document.getElementById('cli-id');
    const elNome = document.getElementById('cli-nome');
    const elTel = document.getElementById('cli-telefone');
    const elObs = document.getElementById('cli-obs');

    const nomeVal = elNome ? elNome.value.trim() : '';

    if (!nomeVal) {
        mostrarNotificacao('Por favor, preencha o nome do cliente.');
        return;
    }

    const id = elId ? elId.value : '';
    const telefone = elTel ? elTel.value.trim() : '';
    const obs = elObs ? elObs.value.trim() : '';

    if (id) {
        const idx = clientes.findIndex(c => String(c.id) === String(id));
        if (idx !== -1) {
            clientes[idx].nome = nomeVal;
            clientes[idx].telefone = telefone;
            clientes[idx].obs = obs;
        }
    } else {
        clientes.push({
            id: 'cli_' + Date.now(),
            nome: nomeVal,
            telefone: telefone,
            obs: obs,
            saldoDevedor: 0,
            pecas: []
        });
    }

    salvarNoStorage();
    window.fecharModalCadastro();
    atualizarInterface();
};

window.editarCliente = function (id) {
    const c = clientes.find(item => String(item.id) === String(id));
    if (!c) return;

    const elId = document.getElementById('cli-id');
    const elNome = document.getElementById('cli-nome');
    const elTel = document.getElementById('cli-telefone');
    const elObs = document.getElementById('cli-obs');
    const elTitulo = document.getElementById('titulo-modal-cadastro');

    if (elId) elId.value = c.id;
    if (elNome) elNome.value = c.nome || '';
    if (elTel) elTel.value = c.telefone || '';
    if (elObs) elObs.value = c.obs || '';
    if (elTitulo) elTitulo.textContent = 'Editar Cliente';

    abrirModalElemento('modal-cadastro');
};

// -----------------------------------------------------------------
// GERENCIAMENTO DA FICHA 360° E PEÇAS
// -----------------------------------------------------------------

window.abrirFicha360 = function (id) {
    carregarDadosClientes();
    clienteAtualId = id;
    const cliente = clientes.find(c => String(c.id) === String(id));
    if (!cliente) return;

    const modal = document.getElementById('modal-ficha');
    if (!modal) return;

    const nomeFormatado = (cliente.nome || 'Cliente')
        .toLowerCase()
        .replace(/(?:^|\s)\S/g, a => a.toUpperCase());
    const inicial = nomeFormatado.charAt(0) || 'C';

    const elAvatar = document.getElementById('ficha-avatar');
    const elNome = document.getElementById('ficha-nome');
    const elTel = document.getElementById('ficha-tel');
    const elObs = document.getElementById('ficha-obs');

    if (elAvatar) elAvatar.textContent = inicial;
    if (elNome) elNome.textContent = nomeFormatado;
    if (elTel) {
        elTel.innerHTML = `<i class="fa-solid fa-phone" aria-hidden="true"></i> ${escaparHTML(cliente.telefone || 'Sem telefone')}`;
    }
    if (elObs) elObs.textContent = cliente.obs || 'Nenhuma observação cadastrada.';

    const resumo = resumoFinanceiroCliente(cliente, pagamentos);
    const saldo = resumo.saldoDevedor;

    const elTotalPecas = document.getElementById('ficha-total-pecas');
    if (elTotalPecas) elTotalPecas.textContent = formatarMoeda(resumo.totalPedidos);

    const elSaldo = document.getElementById('ficha-saldo');
    if (elSaldo) {
        elSaldo.textContent = formatarMoeda(saldo);
        const containerSaldo = elSaldo.parentElement;
        if (containerSaldo) {
            containerSaldo.className = saldo > 0
                ? 'card-resumo-item destaque-saldo'
                : 'card-resumo-item';
        }
        elSaldo.style.color = saldo > 0 ? '#dc2626' : '#21432e';
    }

    const btnWhats = document.getElementById('btn-whats-ficha');
    if (btnWhats) btnWhats.onclick = () => window.enviarWhatsDireto(id);

    window.renderizarTabelaPecas(cliente);
    abrirModalElemento('modal-ficha');
};

window.fecharFicha360 = function () {
    fecharModalElemento('modal-ficha');
    clienteAtualId = null;
};

window.renderizarTabelaPecas = function (cliente) {
    const corpo = document.getElementById('ficha-pecas-corpo');
    if (!corpo) return;

    const pecas = Array.isArray(cliente.pecas) ? cliente.pecas : [];

    if (pecas.length === 0) {
        corpo.innerHTML = `
            <tr>
                <td colspan="4" style="text-align: center; color: #4f6356; padding: 24px;">
                    Nenhuma peça vinculada a este cliente.
                </td>
            </tr>`;
        return;
    }

    corpo.innerHTML = pecas.map((p, index) => `
        <tr>
            <td class="col-codigo">
                <span class="tag-codigo">${escaparHTML(p.codigo || '—')}</span>
            </td>
            <td class="col-descricao" style="font-weight: 600;">${escaparHTML(p.nome || 'Peça sem descrição')}</td>
            <td class="col-valor" style="font-weight: 700;">
                ${formatarMoeda(p.valor)}
            </td>
            <td class="col-acao">
                <button type="button" class="btn-acao-trash" onclick="window.removerPeca(${index})" title="Remover Peça">
                    <i class="fa-solid fa-trash" aria-hidden="true"></i>
                </button>
            </td>
        </tr>
    `).join('');
};

window.removerPeca = function (index) {
    carregarDadosClientes();
    const cliente = clientes.find(c => String(c.id) === String(clienteAtualId));
    if (!cliente || !Array.isArray(cliente.pecas) || !cliente.pecas[index]) return;

    cliente.pecas.splice(index, 1);
    cliente.saldoDevedor = resumoFinanceiroCliente(cliente, pagamentos).saldoDevedor;

    salvarNoStorage();
    window.abrirFicha360(cliente.id);
    atualizarInterface();
};

// -----------------------------------------------------------------
// WHATSAPP, FILTROS E EXCLUSÃO
// -----------------------------------------------------------------

window.enviarWhatsDireto = function (id) {
    const c = clientes.find(item => String(item.id) === String(id));
    if (!c || !c.telefone) {
        mostrarNotificacao('Cliente sem telefone cadastrado.');
        return;
    }

    const num = String(c.telefone).replace(/\D/g, '');
    if (!num) {
        mostrarNotificacao('Telefone inválido para WhatsApp.');
        return;
    }

    const numFinal = num.startsWith('55') ? num : `55${num}`;
    const saldo = obterSaldoCliente(c);
    const saldoFormatado = saldo.toFixed(2).replace('.', ',');

    const msg = saldo > 0
        ? `Olá, ${c.nome}! Tudo bem?\n\nPassando da *D'Azul Edineia* para avisar que seu saldo atual é de *R$ ${saldoFormatado}*.\n\nComo gostaria de agendar a quitação desse valor?`
        : `Olá, ${c.nome}! Tudo bem?\n\nPassando para te convidar a conferir as novidades da nova coleção na *D'Azul Edineia*! ✨\n\nFicaremos muito felizes em te receber!`;

    window.open(`https://wa.me/${numFinal}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
};

window.filtrarStatus = function (status, el) {
    filtroStatusAtual = status;
    document.querySelectorAll('.btn-filtro').forEach(b => b.classList.remove('ativo'));
    if (el) el.classList.add('ativo');
    renderizarClientes();
};

window.excluirCliente = function (id) {
    idClienteParaExcluir = id;

    const cliente = clientes.find(c => String(c.id) === String(id));
    const nomeCliente = cliente ? cliente.nome : 'este cliente';

    const elMsg = document.getElementById('msg-confirmacao');
    if (elMsg) {
        elMsg.textContent = `Deseja realmente excluir "${nomeCliente}"? Esta ação não poderá ser desfeita.`;
    }

    abrirModalElemento('modal-confirmacao');
};

window.fecharModalConfirmacao = function () {
    fecharModalElemento('modal-confirmacao');
    idClienteParaExcluir = null;
};

document.addEventListener('DOMContentLoaded', () => {
    atualizarInterface();

    const btnConfirmar = document.getElementById('btn-confirmar-del');
    const btnCancelar = document.getElementById('btn-cancelar-del');

    if (btnCancelar) {
        btnCancelar.onclick = function (e) {
            e.stopPropagation();
            window.fecharModalConfirmacao();
        };
    }

    if (btnConfirmar) {
        btnConfirmar.onclick = function (e) {
            e.stopPropagation();
            if (!idClienteParaExcluir) return;

            const excluidoId = idClienteParaExcluir;
            clientes = clientes.filter(c => String(c.id) !== String(excluidoId));
            salvarNoStorage();

            if (clienteAtualId != null && String(clienteAtualId) === String(excluidoId)) {
                window.fecharFicha360();
            }

            window.fecharModalConfirmacao();
            mostrarNotificacao('Cliente removido com sucesso!');
            atualizarInterface();
        };
    }
});

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        window.fecharModalConfirmacao();
        window.fecharModalCadastro();
        window.fecharFicha360();
    }
});
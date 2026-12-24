let clientes = [];
let pagamentos = [];
let filtroAtual = 'todos';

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
    if (!m) return;
    m.style.display = 'flex';
    m.classList.add('ativo');
});
const fecharModalElemento = S.fecharModal || (id => {
    const m = document.getElementById(id);
    if (!m) return;
    m.classList.remove('ativo');
    m.style.display = 'none';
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

/* SVGs reutilizáveis */
const svgPlus = `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>`;
const svgWhats = `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm.01 16.67c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.32a8.197 8.197 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24 2.2 0 4.27.86 5.82 2.42a8.188 8.188 0 0 1 2.41 5.83c0 4.54-3.7 8.24-8.22 8.24z"/></svg>`;
const svgFile = `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/></svg>`;
const svgTrash = `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>`;
const svgInbox = `<svg viewBox="0 0 24 24" width="38" height="38" fill="#cbd5e1" aria-hidden="true"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5v-3h3.56c.69 1.19 1.97 2 3.44 2s2.75-.81 3.44-2H19v3zm0-5h-4.18c-.49 1.18-1.68 2-3.02 2s-2.53-.82-3.02-2H5V5h14v9z"/></svg>`;

document.addEventListener('DOMContentLoaded', () => {
    window.renderizarPainel();
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        window.fecharModal('modal-pagamento');
        window.fecharModal('modal-extrato');
    }
});

function carregarDados() {
    const rawClientes = lerStorage('bd_clientes', []);
    const rawPagamentos = lerStorage('bd_pagamentos', []);
    clientes = Array.isArray(rawClientes) ? rawClientes : [];
    pagamentos = Array.isArray(rawPagamentos) ? rawPagamentos : [];
}

window.renderizarPainel = function () {
    carregarDados();

    let totalVendidoGeral = 0;
    let totalRecebidoGeral = 0;

    clientes.forEach(c => {
        totalVendidoGeral += resumoFinanceiroCliente(c, []).totalPedidos;
    });

    pagamentos.forEach(p => {
        totalRecebidoGeral += toNumero(p?.valor);
    });

    const saldoPendenteGeral = Math.max(0, totalVendidoGeral - totalRecebidoGeral);

    const elVendido = document.getElementById('kpi-total-vendido');
    const elRecebido = document.getElementById('kpi-total-recebido');
    const elPendente = document.getElementById('kpi-saldo-pendente');

    if (elVendido) elVendido.textContent = formatarMoeda(totalVendidoGeral);
    if (elRecebido) elRecebido.textContent = formatarMoeda(totalRecebidoGeral);
    if (elPendente) elPendente.textContent = formatarMoeda(saldoPendenteGeral);

    renderTabelaClientes();
    renderTabelaHistorico();
    atualizarSelectClientes();
};

function renderTabelaClientes() {
    const tbody = document.getElementById('tbody-clientes');
    if (!tbody) return;

    const termo = (document.getElementById('campo-busca')?.value || '').toLowerCase().trim();

    const dadosProcessados = clientes.map(c => {
        const resumo = resumoFinanceiroCliente(c, pagamentos);

        return {
            id: c.id,
            nome: c.nome || c.nomeCliente || 'Sem nome',
            telefone: c.telefone || c.whatsapp || '',
            totalPedidos: resumo.totalPedidos,
            totalPago: resumo.totalPago,
            saldoDevedor: resumo.saldoDevedor,
            statusTexto: resumo.saldoDevedor > 0 ? 'Pendente' : 'Quitado',
            statusClasse: resumo.saldoDevedor > 0 ? 'pendente' : 'quitado'
        };
    });

    const filtrados = dadosProcessados.filter(c => {
        const bateTexto = !termo ||
            String(c.nome).toLowerCase().includes(termo) ||
            String(c.telefone).toLowerCase().includes(termo);
        let bateStatus = true;
        if (filtroAtual === 'devedores') bateStatus = c.saldoDevedor > 0;
        if (filtroAtual === 'quitados') bateStatus = c.saldoDevedor === 0;

        return bateTexto && bateStatus;
    });

    if (filtrados.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="col-centro" style="padding: 28px; color: var(--cor-texto-suave);">Nenhum cliente localizado.</td></tr>';
        return;
    }

    tbody.innerHTML = filtrados.map(c => {
        const idEscapado = escaparHTML(c.id);
        const nomeEscapado = escaparHTML(c.nome);
        const telEscapado = escaparHTML(c.telefone || '-');
        const corSaldo = c.saldoDevedor > 0 ? 'var(--status-alerta)' : 'var(--status-sucesso)';

        return `
            <tr>
                <td><strong>${nomeEscapado}</strong></td>
                <td>${telEscapado}</td>
                <td class="col-numero">${formatarMoeda(c.totalPedidos)}</td>
                <td class="col-numero valor-sucesso" style="font-weight: 600;">${formatarMoeda(c.totalPago)}</td>
                <td class="col-numero"><strong style="color: ${corSaldo};">${formatarMoeda(c.saldoDevedor)}</strong></td>
                <td class="col-centro"><span class="tag-status ${c.statusClasse}">${c.statusTexto}</span></td>
                <td>
                    <div class="acoes-grid">
                        <button type="button" onclick="window.lancarPagamentoRapido('${idEscapado}')" class="btn btn-sm btn-receber" title="Lançar Recebimento">
                            ${svgPlus} Receber
                        </button>
                        <button type="button" onclick="window.verExtrato('${idEscapado}')" class="btn btn-sm btn-outline" title="Ver Extrato Detalhado" aria-label="Ver Extrato Detalhado">
                            ${svgFile}
                        </button>
                        ${c.telefone && c.saldoDevedor > 0 ? `
                            <button type="button" onclick="window.enviarCobrancaWhats('${escaparHTML(c.telefone)}', '${nomeEscapado}', ${c.saldoDevedor})" class="btn btn-sm btn-whats" title="Enviar Cobrança pelo WhatsApp" aria-label="Enviar Cobrança pelo WhatsApp">
                                ${svgWhats}
                            </button>
                        ` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function renderTabelaHistorico() {
    const tbody = document.getElementById('tbody-historico');
    if (!tbody) return;

    if (pagamentos.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5">
                    <div class="estado-vazio">
                        ${svgInbox}
                        <p>Nenhum pagamento registrado no histórico.</p>
                    </div>
                </td>
            </tr>`;
        return;
    }

    tbody.innerHTML = pagamentos.slice(0, 15).map(p => {
        const cli = clientes.find(c => String(c.id) === String(p.clienteId));
        const nomeCli = cli ? (cli.nome || cli.nomeCliente || 'Cliente') : 'Cliente Removido';
        const obsTexto = p.obs ? ` - ${escaparHTML(p.obs)}` : '';
        const idEscapado = escaparHTML(p.id);

        return `
            <tr>
                <td>${escaparHTML(p.data || '')}</td>
                <td><strong>${escaparHTML(nomeCli)}</strong></td>
                <td>${escaparHTML(p.forma || '')}${obsTexto}</td>
                <td class="col-numero valor-sucesso" style="font-weight:700;">+ ${formatarMoeda(p.valor)}</td>
                <td class="col-centro">
                    <button type="button" class="btn btn-outline btn-sm" aria-label="Excluir pagamento" onclick="window.excluirPagamento('${idEscapado}')">${svgTrash}</button>
                </td>
            </tr>
        `;
    }).join('');
}

/* Filtros */
window.filtrarDados = function () {
    renderTabelaClientes();
};

window.definirFiltro = function (tipo, btn) {
    filtroAtual = tipo;
    document.querySelectorAll('.btn-filtro').forEach(b => b.classList.remove('ativo'));
    if (btn) btn.classList.add('ativo');
    renderTabelaClientes();
};

/* Extrato do Cliente */
window.verExtrato = function (clienteId) {
    const cli = clientes.find(c => String(c.id) === String(clienteId));
    if (!cli) return;

    const resumo = resumoFinanceiroCliente(cli, pagamentos);
    const pagamentosCli = pagamentos.filter(p => String(p.clienteId) === String(clienteId));

    const tituloEl = document.getElementById('extrato-titulo-nome');
    const conteudoEl = document.getElementById('extrato-conteudo');
    if (!conteudoEl) return;

    if (tituloEl) {
        tituloEl.textContent = `Extrato: ${cli.nome || cli.nomeCliente || 'Cliente'}`;
    }

    let html = `
        <div style="margin-bottom:12px; font-size:0.9rem;">
            <p><strong>Total em Encomendas:</strong> ${formatarMoeda(resumo.totalPedidos)}</p>
            <p><strong>Total Pago:</strong> <span class="valor-sucesso" style="font-weight:600;">${formatarMoeda(resumo.totalPago)}</span></p>
            <p><strong>Saldo Pendente:</strong> <span class="valor-alerta" style="font-weight:700;">${formatarMoeda(resumo.saldoDevedor)}</span></p>
        </div>
        <hr style="margin:10px 0; border:0; border-top:1px solid var(--cor-bege-medio);">
        <h4 style="font-size:0.85rem; margin-bottom:8px; color:var(--cor-texto-suave);">HISTÓRICO DE PAGAMENTOS:</h4>
    `;

    if (pagamentosCli.length === 0) {
        html += `<p style="color:var(--cor-texto-suave); font-size:0.85rem;">Nenhum pagamento realizado até o momento.</p>`;
    } else {
        html += `<ul style="list-style:none; padding:0;">`;
        pagamentosCli.forEach(p => {
            const obsStr = p.obs ? ` - ${escaparHTML(p.obs)}` : '';
            html += `<li style="display:flex; justify-content:space-between; gap:8px; padding:6px 0; border-bottom:1px dashed var(--cor-bege-medio); font-size:0.85rem;">
                <span>${escaparHTML(p.data || '')} (${escaparHTML(p.forma || '')})${obsStr}</span>
                <strong class="valor-sucesso">${formatarMoeda(p.valor)}</strong>
            </li>`;
        });
        html += `</ul>`;
    }

    conteudoEl.innerHTML = html;
    window.abrirModal('modal-extrato');
};

/* WhatsApp Cobrança */
window.enviarCobrancaWhats = function (telefone, nome, valorDev) {
    let numLimpo = String(telefone || '').replace(/\D/g, '');
    if (numLimpo.length === 10 || numLimpo.length === 11) {
        numLimpo = `55${numLimpo}`;
    }
    const mensagem = encodeURIComponent(`Olá ${nome}, tudo bem? Passando para lembrar sobre o seu saldo pendente de ${formatarMoeda(valorDev)} na D'Azul Edineia. Se precisar da chave PIX para o acerto, avise-me por aqui!`);
    window.open(`https://wa.me/${numLimpo}?text=${mensagem}`, '_blank', 'noopener,noreferrer');
};

/* Operações de Pagamento */
window.salvarPagamento = function (e) {
    if (e) e.preventDefault();
    const clienteId = document.getElementById('pag-cliente')?.value;
    const valor = toNumero(document.getElementById('pag-valor')?.value);
    const forma = document.getElementById('pag-forma')?.value || 'PIX';
    const obs = (document.getElementById('pag-obs')?.value || '').trim();
    const data = new Date().toLocaleDateString('pt-BR');

    if (!clienteId || valor <= 0) return;

    pagamentos.unshift({
        id: `pag_${Date.now()}`,
        clienteId,
        valor,
        forma,
        obs,
        data
    });

    const form = e?.target;
    if (form && typeof form.reset === 'function') form.reset();

    persistirEAtualizar('modal-pagamento');
};

window.lancarPagamentoRapido = function (id) {
    window.abrirModal('modal-pagamento');
    const select = document.getElementById('pag-cliente');
    if (select) select.value = String(id);
};

window.excluirPagamento = function (id) {
    if (confirm('Deseja remover este registro de pagamento?')) {
        pagamentos = pagamentos.filter(p => String(p.id) !== String(id));
        persistirEAtualizar();
    }
};

function atualizarSelectClientes() {
    const select = document.getElementById('pag-cliente');
    if (!select) return;
    const valorAtual = select.value;
    select.innerHTML = '<option value="">-- Selecione o Cliente --</option>' +
        clientes.map(c => `<option value="${escaparHTML(c.id)}">${escaparHTML(c.nome || c.nomeCliente || 'Cliente')}</option>`).join('');
    if (valorAtual) select.value = valorAtual;
}

function persistirEAtualizar(modalId = null) {
    salvarStorage('bd_clientes', clientes);
    salvarStorage('bd_pagamentos', pagamentos);
    if (modalId) window.fecharModal(modalId);
    window.renderizarPainel();
}

window.abrirModal = function (id) {
    abrirModalElemento(id);
};

window.fecharModal = function (id) {
    fecharModalElemento(id);
};
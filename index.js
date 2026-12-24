// ===== CONFIGURAÇÃO DAS CHAVES DO LOCALSTORAGE =====
const CHAVE_COLECOES = 'colecoes';
const CHAVE_COLECAO_ATIVA = 'colecao_ativa';
const CHAVE_PEDIDOS = 'pedidos';
const CHAVE_CLIENTES = 'bd_clientes';
const CHAVE_PAGAMENTOS = 'bd_pagamentos';
const CHAVE_ULTIMO_BACKUP = 'dazul_ultimo_backup';

const S = window.Sistema || {};
const toNumero = S.toNumero || (v => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : 0));
const formatarMoeda = S.formatarMoeda || (v => toNumero(v).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
}));
const escaparHTML = S.escaparHTML || (t => String(t ?? ''));
const lerStorage = S.lerStorage || ((chave, fallback = null) => {
    try {
        const raw = localStorage.getItem(chave);
        return raw ? (JSON.parse(raw) ?? fallback) : fallback;
    } catch (erro) {
        console.error(`Erro ao ler ${chave}:`, erro);
        return fallback;
    }
});
const salvarStorage = S.salvarStorage || ((chave, valor) => {
    try {
        localStorage.setItem(chave, JSON.stringify(valor));
        return true;
    } catch (erro) {
        console.error(`Erro ao salvar ${chave}:`, erro);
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

// ===== BUSCAR DADOS DO LOCALSTORAGE =====
function carregarListaStorage(chave) {
    const dados = lerStorage(chave, []);
    return Array.isArray(dados) ? dados : [];
}

function obterColecaoAtiva() {
    const colecaoDireta = lerStorage(CHAVE_COLECAO_ATIVA, null);
    if (colecaoDireta && typeof colecaoDireta === 'object') {
        const ativa = colecaoDireta.status === 'EM ABERTO' || colecaoDireta.ativa === true || colecaoDireta.status === 'ativa';
        if (ativa) return colecaoDireta;
    }

    const colecoes = carregarListaStorage(CHAVE_COLECOES);
    if (colecoes.length === 0) return null;

    return colecoes.find(c => c.ativa === true || c.status === 'ativa' || c.status === 'EM ABERTO') || colecoes[colecoes.length - 1];
}

function obterResumoPedidosColecao(colecaoAtiva) {
    if (!colecaoAtiva) {
        return { quantidade: 0, valorTotal: 0 };
    }

    const clientes = carregarListaStorage(CHAVE_CLIENTES);
    const pagamentos = carregarListaStorage(CHAVE_PAGAMENTOS);
    const clientesComPecas = clientes.filter(c => Array.isArray(c?.pecas) && c.pecas.length > 0);

    if (clientesComPecas.length > 0) {
        const quantidade = clientesComPecas.reduce((acc, c) => acc + c.pecas.length, 0);
        const valorTotal = clientesComPecas.reduce((acc, c) => acc + resumoFinanceiroCliente(c, pagamentos).totalPedidos, 0);
        return { quantidade, valorTotal };
    }

    const pedidos = carregarListaStorage(CHAVE_PEDIDOS);
    const pedidosFiltrados = pedidos.filter(p => {
        const mesmoId = colecaoAtiva.id != null && String(p?.colecaoId) === String(colecaoAtiva.id);
        const mesmoNome = Boolean(colecaoAtiva.nome) && p?.colecao === colecaoAtiva.nome;
        return mesmoId || mesmoNome;
    });

    const valorTotal = pedidosFiltrados.reduce((soma, p) => {
        return soma + toNumero(p?.valorTotal ?? p?.total ?? p?.valor ?? 0);
    }, 0);

    return {
        quantidade: pedidosFiltrados.length,
        valorTotal
    };
}

// ===== ATUALIZAR OS 3 KPIs DO TOPO =====
function atualizarKPIs() {
    const colecaoAtiva = obterColecaoAtiva();

    const elNome = document.getElementById('metric-nome-colecao');
    const elQtd = document.getElementById('metric-qtd-pedidos');
    const elTotal = document.getElementById('metric-total-encomendado');

    if (!elNome || !elQtd || !elTotal) return;

    if (!colecaoAtiva) {
        elNome.textContent = 'Nenhuma ativa';
        elQtd.textContent = '0 pedidos';
        elTotal.textContent = formatarMoeda(0);
        return;
    }

    const resumo = obterResumoPedidosColecao(colecaoAtiva);
    elNome.textContent = colecaoAtiva.nome || 'Coleção sem nome';
    elQtd.textContent = `${resumo.quantidade} ${resumo.quantidade === 1 ? 'pedido' : 'pedidos'}`;
    elTotal.textContent = formatarMoeda(resumo.valorTotal);
}

// ===== MODAL: RESUMO DA COLEÇÃO ATIVA =====
function abrirResumoColecaoAtiva() {
    const corpo = document.getElementById('modal-colecao-corpo');
    if (!corpo) return;

    const colecaoAtiva = obterColecaoAtiva();

    if (!colecaoAtiva) {
        corpo.innerHTML = `
            <p style="color: #4f6356; text-align: center; padding: 16px 0;">
                Nenhuma coleção ativa encontrada no momento.<br>
                Cadastre uma em <strong>Coleções & Pedidos</strong>.
            </p>
        `;
    } else {
        const resumo = obterResumoPedidosColecao(colecaoAtiva);
        const status = colecaoAtiva.status || (colecaoAtiva.ativa ? 'Ativa' : 'Em andamento');

        corpo.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 12px;">
                <p><strong>Coleção:</strong> ${escaparHTML(colecaoAtiva.nome || '-')}</p>
                <p><strong>Status:</strong> ${escaparHTML(status)}</p>
                <p><strong>Total de Pedidos:</strong> ${resumo.quantidade}</p>
                <p><strong>Valor Total:</strong> ${formatarMoeda(resumo.valorTotal)}</p>
                <button type="button" onclick="irParaPedidosColecao()" class="btn-backup" style="justify-content: center; margin-top: 8px;">
                    Ver Pedidos da Coleção
                </button>
            </div>
        `;
    }

    abrirModalElemento('modal-resumo-colecao');
}

function fecharModalResumo(event) {
    if (!event || event.target?.id === 'modal-resumo-colecao') {
        fecharModalElemento('modal-resumo-colecao');
    }
}

// ===== NAVEGAÇÃO =====
function irParaPedidosColecao() {
    window.location.href = 'colecoes.html';
}

// ===== BACKUP E RESTAURAÇÃO DO LOCALSTORAGE =====
function atualizarTextoUltimoBackup() {
    const el = document.getElementById('info-ultimo-backup');
    if (!el) return;
    const data = localStorage.getItem(CHAVE_ULTIMO_BACKUP);
    el.textContent = data ? `Último backup: ${data}` : 'Último backup: nunca realizado';
}

function exportarBackup() {
    const dados = {};
    for (let i = 0; i < localStorage.length; i++) {
        const chave = localStorage.key(i);
        if (chave) {
            dados[chave] = localStorage.getItem(chave);
        }
    }

    const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const hoje = new Date().toISOString().slice(0, 10);

    a.href = url;
    a.download = `backup-dazul-${hoje}.json`;
    a.click();
    URL.revokeObjectURL(url);

    const agora = new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    localStorage.setItem(CHAVE_ULTIMO_BACKUP, agora);
    atualizarTextoUltimoBackup();
}

function importarBackup(event) {
    const arquivo = event?.target?.files?.[0];
    if (!arquivo) return;

    const leitor = new FileReader();
    leitor.onload = function (e) {
        try {
            const dados = JSON.parse(e.target.result);
            if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
                throw new Error('Formato inválido');
            }
            Object.keys(dados).forEach(chave => {
                const valor = dados[chave];
                if (typeof valor === 'string') {
                    localStorage.setItem(chave, valor);
                } else if (valor !== undefined) {
                    salvarStorage(chave, valor);
                }
            });
            alert('Backup restaurado com sucesso!');
            atualizarKPIs();
            atualizarTextoUltimoBackup();
        } catch (erro) {
            console.error('Erro ao importar backup:', erro);
            alert('Arquivo de backup inválido.');
        }
    };
    leitor.readAsText(arquivo);
    event.target.value = '';
}

// ===== INICIALIZAÇÃO =====
document.addEventListener('DOMContentLoaded', () => {
    atualizarKPIs();
    atualizarTextoUltimoBackup();
});

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        fecharModalResumo();
    }
});

// ===== REGISTRO DO SERVICE WORKER (PWA) =====
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
            .then(() => console.log('PWA pronto para instalação!'))
            .catch(err => console.log('Erro ao registrar Service Worker:', err));
    });
}
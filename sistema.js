window.Sistema = window.Sistema || {};

window.Sistema.escaparHTML = function (texto) {
    return String(texto ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
};

window.Sistema.toNumero = function (valor) {
    const n = parseFloat(valor);
    return Number.isFinite(n) ? n : 0;
};

window.Sistema.formatarMoeda = function (valor) {
    return window.Sistema.toNumero(valor).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });
};

window.Sistema.lerStorage = function (chave, fallback = null) {
    try {
        const bruto = localStorage.getItem(chave);
        if (!bruto) return fallback;
        const parsed = JSON.parse(bruto);
        return parsed ?? fallback;
    } catch (erro) {
        console.error(`Erro ao ler "${chave}" do localStorage:`, erro);
        return fallback;
    }
};

window.Sistema.salvarStorage = function (chave, valor) {
    try {
        localStorage.setItem(chave, JSON.stringify(valor));
        return true;
    } catch (erro) {
        console.error(`Erro ao salvar "${chave}" no localStorage:`, erro);
        return false;
    }
};

window.Sistema.abrirModal = function (id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.style.display = 'flex';
    modal.classList.add('ativo');
};

window.Sistema.fecharModal = function (id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.remove('ativo');
    modal.style.display = 'none';
};

window.Sistema.resumoFinanceiroCliente = function (cliente, pagamentos = []) {
    const pecas = Array.isArray(cliente?.pecas) ? cliente.pecas : [];
    const totalPedidos = pecas.length > 0
        ? pecas.reduce((acc, p) => acc + window.Sistema.toNumero(p?.valor), 0)
        : window.Sistema.toNumero(cliente?.valorTotal ?? cliente?.totalVendido ?? cliente?.totalPedidos ?? 0);

    const totalPago = pagamentos
        .filter(p => String(p?.clienteId) === String(cliente?.id))
        .reduce((acc, p) => acc + window.Sistema.toNumero(p?.valor), 0);

    const saldoDevedor = Math.max(0, totalPedidos - totalPago);

    return { totalPedidos, totalPago, saldoDevedor };
};
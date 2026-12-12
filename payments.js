window.DePlayPayments = (function () {
    // URL do Worker de pagamentos (vamos configurar depois com Mercado Pago / PayPal)
    const PAYMENT_WORKER_URL = '';
    const MONTHLY_PRICE = 'R$ 19,90';

    function isSubscribed(profile) {
        if (!profile || !profile.subscription_until) return false;
        return new Date(profile.subscription_until).getTime() > Date.now();
    }

    function canSendMessage(me) {
        if (!me) return false;
        if (me.gender === 'F' || me.role === 'admin') return true;
        return isSubscribed(me);
    }

    function shouldFilterContacts(me, partner) {
        const unpaidMan =
            (me?.gender === 'M' && !isSubscribed(me)) ||
            (partner?.gender === 'M' && !isSubscribed(partner));
        return unpaidMan;
    }

    function containsExternalContact(text) {
        if (!text) return false;
        const lower = text.toLowerCase();
        const digitsOnly = lower.replace(/\D/g, '');

        if (/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(lower)) return true;
        if (/@[a-z0-9._]{3,}/i.test(lower)) return true;
        if (/(whats|wpp|zap|insta|instagram|telegram|t\.me|wa\.me|http:\/\/|https:\/\/|www\.)/i.test(lower)) return true;
        if (digitsOnly.length >= 8) return true;
        return false;
    }

    function ensureModalExists() {
        if (document.getElementById('deplay-pay-modal')) return;
        const div = document.createElement('div');
        div.id = 'deplay-pay-modal';
        div.className = 'fixed inset-0 z-50 hidden items-center justify-center bg-black/80 backdrop-blur-sm p-4';
        div.innerHTML = `
            <div class="bg-brand-surface border border-brand-border rounded-2xl max-w-md w-full shadow-2xl fade-in p-6 relative space-y-5">
                <button type="button" onclick="DePlayPayments.closeModal()" class="absolute top-4 right-4 w-8 h-8 rounded-full bg-brand-card hover:bg-brand-orange text-white flex items-center justify-center transition-colors">
                    <i data-lucide="x" class="w-4 h-4"></i>
                </button>

                <div>
                    <span class="inline-block text-[11px] uppercase tracking-[0.2em] font-bold text-brand-orange mb-1">Acesso Completo</span>
                    <h3 class="text-xl font-extrabold text-white">Dê Play nas Conversas</h3>
                    <p class="text-xs text-zinc-400 mt-1">Assine para enviar mensagens e fotos ilimitadas e trocar contatos livremente.</p>
                </div>

                <div class="bg-brand-black border border-brand-orange/40 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p class="text-sm font-bold text-white">Plano Mensal</p>
                        <p class="text-xs text-zinc-400">Acesso livre por 30 dias</p>
                    </div>
                    <div class="text-right">
                        <span class="text-2xl font-extrabold text-brand-orange">${MONTHLY_PRICE}</span>
                        <span class="block text-[10px] text-zinc-500">/mês</span>
                    </div>
                </div>

                <div class="space-y-2.5">
                    <button type="button" onclick="DePlayPayments.startCheckout('pix')"
                        class="w-full py-3 px-4 rounded-xl bg-brand-orange hover:bg-brand-orangeHover text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all">
                        <i data-lucide="qr-code" class="w-4 h-4"></i> Pagar com Pix (liberação imediata)
                    </button>
                    <button type="button" onclick="DePlayPayments.startCheckout('card')"
                        class="w-full py-3 px-4 rounded-xl bg-brand-card hover:bg-zinc-800 border border-brand-border text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all">
                        <i data-lucide="credit-card" class="w-4 h-4 text-brand-orange"></i> Cartão de Crédito
                    </button>
                    <button type="button" onclick="DePlayPayments.startCheckout('paypal')"
                        class="w-full py-3 px-4 rounded-xl bg-brand-card hover:bg-zinc-800 border border-brand-border text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all">
                        <i data-lucide="wallet" class="w-4 h-4 text-brand-orange"></i> PayPal
                    </button>
                </div>

                <p class="text-[11px] text-zinc-500 text-center">Pagamento processado com segurança e total discrição na fatura.</p>
            </div>
        `;
        document.body.appendChild(div);
    }

    function openModal() {
        ensureModalExists();
        const modal = document.getElementById('deplay-pay-modal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        if (window.lucide) lucide.createIcons();
    }

    function closeModal() {
        const modal = document.getElementById('deplay-pay-modal');
        if (!modal) return;
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }

    async function startCheckout(method) {
        if (!PAYMENT_WORKER_URL) {
            if (window.showToast) {
                showToast(`Checkout (${method.toUpperCase()}) pronto para conectar ao Worker de pagamentos.`, 'info');
            }
            return;
        }
        try {
            const res = await fetch(PAYMENT_WORKER_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    method,
                    userId: window.state?.myProfile?.id,
                    email: window.state?.session?.user?.email
                })
            });
            const data = await res.json();
            if (data.checkout_url) {
                window.location.href = data.checkout_url;
            } else {
                showToast(data.error || 'Erro ao iniciar pagamento.', 'danger');
            }
        } catch (err) {
            showToast('Erro ao conectar ao servidor de pagamento.', 'danger');
        }
    }

    // Validação chamada pelo index.html antes de enviar texto ou foto
    function validateBeforeSend(me, partner, content) {
        if (!canSendMessage(me)) {
            openModal();
            return false;
        }
        if (content && shouldFilterContacts(me, partner) && containsExternalContact(content)) {
            if (window.showToast) {
                showToast('Não é permitido enviar telefone, e-mail ou redes sociais antes da assinatura.', 'warning');
            }
            return false;
        }
        return true;
    }

    return {
        isSubscribed,
        canSendMessage,
        validateBeforeSend,
        openModal,
        closeModal,
        startCheckout
    };
})();

const USDT_CONTRACT = "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t";

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const { txHash, expectedAmount } = await request.json();
    const walletAddress = env.USDT_WALLET_ADDRESS; // Votre variable Cloudflare

    if (!txHash || !walletAddress) {
      return new Response(JSON.stringify({ ok: false, error: "Paramètres manquants" }), { status: 400 });
    }

    // Appel à l'API TronGrid pour récupérer les détails de la transaction
    const res = await fetch(`https://api.trongrid.io/v1/transactions/${txHash}/events`);
    if (!res.ok) {
      return new Response(JSON.stringify({ ok: false, error: "Erreur API TronGrid" }), { status: 502 });
    }

    const data = await res.json();
    const transfer = data?.data?.find(
      (ev) =>
        ev.contract_address === USDT_CONTRACT &&
        ev.event_name === "Transfer" &&
        ev.result?.to?.toLowerCase() === walletAddress.toLowerCase()
    );

    if (!transfer) {
      return new Response(JSON.stringify({ ok: false, error: "Transfert USDT vers votre adresse introuvable" }), { status: 404 });
    }

    // L'USDT TRC-20 utilise 6 décimales
    const receivedAmount = Number(transfer.result.value) / 1e6;
    if (expectedAmount && receivedAmount < Number(expectedAmount)) {
      return new Response(JSON.stringify({ ok: false, error: "Montant insuffisant", receivedAmount }), { status: 400 });
    }

    return new Response(JSON.stringify({ ok: true, receivedAmount, txHash }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: err.message }), { status: 500 });
  }
}

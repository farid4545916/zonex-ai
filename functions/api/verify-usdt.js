export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const { txid } = await request.json();
    const myWallet = env.USDT_WALLET_ADDRESS; // Ta variable d'environnement Cloudflare

    if (!txid || !myWallet) {
      return new Response(JSON.stringify({ error: "Transaction ID ou adresse manquante" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    // Interrogation de l'API publique TronGrid pour vérifier la transaction TRC20
    const res = await fetch(`https://trongrid.io{txid}/events`);
    const data = await res.json();

    if (!data.data || data.data.length === 0) {
      return new Response(JSON.stringify({ error: "Transaction introuvable ou non confirmée" }), {
        status: 404,
        headers: { "Content-Type": "application/json" }
      });
    }

    // Contrat officiel USDT TRC20 : TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t
    const transferEvent = data.data.find(
      (e) =>
        e.contract_address === "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t" &&
        e.event_name === "Transfer"
    );

    if (!transferEvent) {
      return new Response(JSON.stringify({ error: "Aucun transfert USDT détecté sur cette transaction" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    // Conversion du montant (USDT TRC20 utilise 6 décimales)
    const amountUSDT = Number(transferEvent.result.value) / 1_000_000;

    if (amountUSDT <= 0) {
      return new Response(JSON.stringify({ error: "Montant invalide" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    // Calcul des crédits (ex: 1 USDT = 10 crédits)
    const creditsAdded = amountUSDT * 10;

    return new Response(
      JSON.stringify({
        success: true,
        amountUSDT,
        creditsAdded
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: "Erreur serveur lors de la vérification" }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}

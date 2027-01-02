export async function onRequestGet(context) {
  const { env } = context;
  const walletAddress = env.USDT_WALLET_ADDRESS;

  if (!walletAddress) {
    return new Response(
      JSON.stringify({ ok: false, error: "Adresse USDT non configurée" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  return new Response(
    JSON.stringify({
      ok: true,
      network: "TRC-20",
      currency: "USDT",
      walletAddress,
    }),
    { headers: { "Content-Type": "application/json" } }
  );
}

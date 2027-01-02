// Paiement désactivé tant que la vérification côté serveur n'est pas sûre.
export function onRequestPost() {
  return new Response(JSON.stringify({ error: 'Paiements momentanément indisponibles.' }), {
    status: 503,
    headers: { 'Content-Type': 'application/json' },
  })
}

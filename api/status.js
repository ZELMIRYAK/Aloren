export const config = {
  runtime: 'edge'
};

function getGoogleApiKey() {
  return (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_AI_STUDIO_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    ''
  ).trim();
}

export default async function handler() {
  const configured = Boolean((process.env.NVIDIA_API_KEY || '').trim());
  const googleConfigured = Boolean(getGoogleApiKey());
  const imageConfigured = Boolean((process.env.AGNES_API_KEY || '').trim());
  const searchConfigured = Boolean((process.env.TINYFISH_API_KEY || '').trim());

  return new Response(
    JSON.stringify({
      configured,
      googleConfigured,
      imageConfigured,
      searchConfigured,
      mediaConfigured: imageConfigured,
      provider: 'aloren-cloud',
      auth: process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY
        ? { url: process.env.SUPABASE_URL.trim(), key: process.env.SUPABASE_ANON_KEY.trim() }
        : null
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      }
    }
  );
}

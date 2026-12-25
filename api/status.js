export const config = {
  runtime: 'edge'
};

export default async function handler() {
  const configured = Boolean((process.env.NVIDIA_API_KEY || '').trim());
  const imageConfigured = Boolean((process.env.AGNES_API_KEY || '').trim());
  return new Response(
    JSON.stringify({
      configured,
      imageConfigured,
      mediaConfigured: imageConfigured,
      provider: 'aloren-cloud'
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

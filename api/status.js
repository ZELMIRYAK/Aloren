export const config = {
  runtime: 'edge'
};

export default async function handler() {
  const configured = Boolean((process.env.NVIDIA_API_KEY || '').trim());
  const agnesConfigured = Boolean((process.env.AGNES_API_KEY || '').trim());
  return new Response(
    JSON.stringify({
      configured,
      agnesConfigured,
      provider: 'nvidia-nim',
      mediaProvider: 'agnes-ai'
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

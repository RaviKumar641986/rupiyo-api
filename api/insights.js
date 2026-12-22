export default async function handler(req, res) {
  // CORS — allow requests from anywhere (mobile app doesn't send Origin)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { totalSpent, income, categories, budgets, subTotal, emiTotal } = req.body;

  if (totalSpent === undefined) {
    return res.status(400).json({ error: 'Missing spending data' });
  }

  const prompt = `You are a smart personal finance assistant for an Indian user. Analyze this spending data and generate exactly 4 short, punchy, actionable insights.

Monthly spending data:
- Total spent this month: ₹${Number(totalSpent).toLocaleString('en-IN')}
- Monthly budget: ${income > 0 ? `₹${Number(income).toLocaleString('en-IN')}` : 'not set'}
- Category breakdown: ${(categories || []).map(c => `${c.category}: ₹${c.total}`).join(', ')}
- Monthly budgets: ${(budgets || []).map(b => `${b.category}: ₹${b.amount}`).join(', ') || 'none set'}
- Active subscriptions total: ₹${subTotal || 0}/month
- Active EMIs total: ₹${emiTotal || 0}/month

Return a JSON array of exactly 4 insights. Each insight must have:
- "icon": one of: sparkles, trending-up, trending-down, alert, ribbon, bulb, card, wallet, calendar, checkmark
- "color": hex color (#FF6B9D, #00B4FF, #FFB84C, #00D4AA, #7C6FFF, #FF4D6A)
- "tag": 1-2 word label (e.g. "Prediction", "Tip", "Alert", "Win", "Pattern")
- "text": the insight in max 15 words, specific to the data, with ₹ amounts where relevant

Be specific to the actual numbers. Use Indian context (mention Swiggy/Zomato, UPI, etc where relevant). Be direct and punchy. Return only valid JSON, no markdown.`;

  const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY;
  if (!ANTHROPIC_KEY) {
    return res.status(500).json({ error: 'API key not configured' });
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': ANTHROPIC_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-haiku-5-5',
      max_tokens: 600,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    return res.status(502).json({ error: 'Claude API error', detail: err });
  }

  const data = await response.json();
  const text = data.content?.[0]?.text || '';

  try {
    const insights = JSON.parse(text);
    return res.status(200).json({ insights });
  } catch {
    return res.status(502).json({ error: 'Invalid response from Claude', raw: text });
  }
}

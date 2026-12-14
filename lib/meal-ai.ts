type MealMessage = { role: string; content: string }

export type Nutrition = {
  reply: string
  foods: Array<{ name: string; amount: string; calories: number; protein: number; carbs: number; fat: number }>
  totals: { calories: number; protein: number; carbs: number; fat: number }
  confidence: string
}

const schema = {
  type: 'object', additionalProperties: false,
  properties: {
    reply: { type: 'string' },
    foods: { type: 'array', items: { type: 'object', additionalProperties: false, properties: {
      name: { type: 'string' }, amount: { type: 'string' }, calories: { type: 'number' },
      protein: { type: 'number' }, carbs: { type: 'number' }, fat: { type: 'number' },
    }, required: ['name', 'amount', 'calories', 'protein', 'carbs', 'fat'] } },
    totals: { type: 'object', additionalProperties: false, properties: {
      calories: { type: 'number' }, protein: { type: 'number' }, carbs: { type: 'number' }, fat: { type: 'number' },
    }, required: ['calories', 'protein', 'carbs', 'fat'] },
    confidence: { type: 'string' },
  }, required: ['reply', 'foods', 'totals', 'confidence'],
}

export async function analyzeMeal(imageData: string, messages: MealMessage[], current: string | null) {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) throw new Error('尚未配置 OPENAI_API_KEY')
  const history = messages.map((m) => `${m.role === 'user' ? '用户' : 'AI'}：${m.content}`).join('\n')
  const prompt = `你是饮食记录助手。根据照片、对话修正食物和份量，估算千卡及蛋白质/碳水/脂肪（克）。不要假装精确；看不清的地方要在reply中说明并询问。用户补充的信息优先于视觉判断。每次都返回完整的最新估算。\n历史对话：\n${history || '首次分析'}\n当前估算：${current || '无'}`
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.OPENAI_MEAL_MODEL || 'gpt-5.6-luna',
      input: [{ role: 'user', content: [
        { type: 'input_text', text: prompt },
        { type: 'input_image', image_url: imageData, detail: 'low' },
      ] }],
      text: { format: { type: 'json_schema', name: 'meal_analysis', strict: true, schema } },
    }),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data?.error?.message || 'AI 分析失败')
  const text = data.output_text || data.output?.flatMap((item: any) => item.content || []).find((c: any) => c.type === 'output_text')?.text
  if (!text) throw new Error('AI 没有返回可读取的结果')
  return JSON.parse(text) as Nutrition
}

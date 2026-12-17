// Серверная функция SkillGap: принимает вопрос с сайта и спрашивает ИИ (Google Gemini).
// Ключ хранится в настройках Netlify (переменная GEMINI_API_KEY), в код сайта он не попадает.

const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';

const SYSTEM = `Ты — карьерный помощник сайта SkillGap для студентов из Кыргызстана,
которые ищут первую работу Junior Frontend Developer.
Отвечай по-русски, коротко (до 120 слов), дружелюбно и по делу.
Опирайся на результат анализа пользователя, если он передан.
Не выдумывай вакансии, зарплаты и компании. Если не знаешь — так и скажи.
Если вопрос не про учёбу, навыки, карьеру или IT — вежливо верни разговор к теме.`;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' }
  });

const clip = (s, n) => String(s || '').slice(0, n);

export default async req => {
  if (req.method !== 'POST') return json({ error: 'Используйте POST' }, 405);

  const key = process.env.GEMINI_API_KEY;
  if (!key) return json({ error: 'На сервере не задан ключ GEMINI_API_KEY' }, 500);

  let body;
  try { body = await req.json(); } catch { return json({ error: 'Неверный запрос' }, 400); }

  // Режим 1: совет по результату анализа. Режим 2: чат.
  const ctx = body.context || {};
  const context = `Результат анализа пользователя:
- совпадение с вакансиями: ${Number(ctx.match) || 0}%
- есть навыки: ${clip((ctx.have || []).join(', '), 500) || 'не указаны'}
- не хватает: ${clip((ctx.missing || []).join(', '), 500) || 'ничего'}`;

  let contents;
  if (body.mode === 'advice') {
    contents = [{ role: 'user', parts: [{ text: `${context}

Дай персональный совет из 3–4 предложений: что у человека уже сильное,
с какого навыка начать и почему, и одна конкретная мотивирующая мысль.` }] }];
  } else {
    const history = (Array.isArray(body.history) ? body.history : []).slice(-8).map(m => ({
      role: m.role === 'ai' ? 'model' : 'user',
      parts: [{ text: clip(m.text, 1000) }]
    }));
    const question = clip(body.question, 1000).trim();
    if (!question) return json({ error: 'Пустой вопрос' }, 400);
    contents = [
      { role: 'user', parts: [{ text: context }] },
      { role: 'model', parts: [{ text: 'Понял, учту результат анализа.' }] },
      ...history,
      { role: 'user', parts: [{ text: question }] }
    ];
  }

  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents,
          generationConfig: { maxOutputTokens: 600, temperature: 0.6 }
        })
      }
    );
    const data = await r.json();
    if (!r.ok) {
      console.error('Gemini error', r.status, JSON.stringify(data).slice(0, 500));
      return json({ error: 'ИИ сейчас недоступен, попробуйте позже' }, 502);
    }
    const answer = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
    return json({ answer: answer || 'Не получилось ответить, попробуйте переформулировать вопрос.' });
  } catch (e) {
    console.error(e);
    return json({ error: 'ИИ сейчас недоступен, попробуйте позже' }, 502);
  }
};

export const config = { path: '/api/ask' };

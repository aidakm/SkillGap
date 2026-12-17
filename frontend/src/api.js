export const SKILLS = ['HTML','CSS','JavaScript','Git','React','TypeScript','REST API','Адаптивность','Тесты','Figma']
const URL = import.meta.env.VITE_API_URL
export const DEMO = !URL

export async function analyze({ skills, file }) {
  if (DEMO) return mock(skills)
  const body = new FormData()
  body.append('profession', 'junior-frontend')
  if (file) body.append('cv', file)
  else body.append('skills', JSON.stringify(skills))
  const res = await fetch(`${URL}/api/analyze`, { method: 'POST', body })
  if (!res.ok) throw new Error(res.status)
  return res.json()
}

// Демо-данные из макета
const share = { React: 27, 'REST API': 21, TypeScript: 18, 'Тесты': 12, Figma: 8 }
async function mock(skills) {
  await new Promise(r => setTimeout(r, 1500))
  const missing = SKILLS.filter(s => !skills.includes(s))
    .map(name => ({ name, percent: share[name] }))
    .sort((a, b) => (b.percent || 0) - (a.percent || 0))
  return {
    match_percent: Math.round(skills.length / SKILLS.length * 100),
    skills_have: skills,
    skills_missing: missing,
    priority: missing.slice(0, 3).map(m => ({ name: m.name, reason: m.percent ? `Встречается в ${m.percent}% вакансий.` : 'Базовый навык.' })),
    plan_30_days: [0, 1, 2].map(i => ({
      title: `Неделя ${i + 1}`,
      tasks: missing.filter((_, n) => n % 3 === i).flatMap(m => [`${m.name}: изучите основы`, `${m.name}: сделайте мини-проект`]),
    })).concat({ title: 'Неделя 4: портфолио', tasks: ['Соберите проект с новыми навыками', 'Оформите README и выложите онлайн', 'Откликнитесь на 5 вакансий'] }),
  }
}

import { useState } from 'react'
import { SKILLS, DEMO, analyze } from './api.js'

export default function App() {
  const [step, setStep] = useState(0)
  const [skills, setSkills] = useState([])
  const [tab, setTab] = useState('skills')
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [done, setDone] = useState({})
  const go = n => { setStep(n); window.scrollTo(0, 0) }
  const cv = tab === 'cv'
  const ready = cv ? file && !DEMO : skills.length > 0

  const toggle = s => setSkills(v => v.includes(s) ? v.filter(x => x !== s) : [...v, s])
  const pick = f => {
    if (!f) return
    const bad = !/\.(pdf|docx)$/i.test(f.name) ? 'Этот формат не подходит. Загрузите PDF или DOCX.'
      : f.size > 5 * 1024 * 1024 ? 'Файл больше 5 МБ.' : ''
    setError(bad); setFile(bad ? null : f)
  }
  const run = async () => {
    setError(''); go(3)
    try { setResult(await analyze({ skills, file: cv ? file : null })); setDone({}); go(4) }
    catch { setError('Не удалось получить анализ. Попробуйте ещё раз.'); go(2) }
  }
  const restart = () => { setSkills([]); setFile(null); setResult(null); setTab('skills'); go(0) }

  const Grid = ({ have }) => <div className="grid">{SKILLS.map(s => <span key={s} className={have.includes(s) ? 'seg have' : 'seg miss'}>{s}</span>)}</div>
  const total = result?.plan_30_days.reduce((n, w) => n + w.tasks.length, 0)
  const count = Object.values(done).filter(Boolean).length
  const p = result?.match_percent

  return <main>
    <header>
      <b className="logo">SkillGap</b>
      <div className="steps">{[1,2,3,4,5].map(i => <i key={i} className={i <= step ? 'on' : ''} />)}</div>
    </header>

    {step === 0 && <>
      <section className="hero">
        <div>
          <h1>Узнайте, чего не хватает до первой работы</h1>
          <p>Сравним ваши навыки с требованиями из 30 вакансий Junior Frontend Developer и составим план на 30 дней.</p>
          <button onClick={() => go(1)}>Начать анализ</button>
        </div>
        <div className="card"><p>Пример: 5 из 10 ключевых навыков есть</p><Grid have={['HTML','CSS','JavaScript','Git','Адаптивность']} /></div>
      </section>
      <h2>Как это работает</h2>
      <div className="cols three">{[['Выберите профессию','Пока доступен Junior Frontend Developer.'],['Добавьте навыки','Загрузите CV или отметьте навыки вручную.'],['Получите план','Процент соответствия, пробелы и задачи на 4 недели.']].map(([t, d], i) =>
        <div className="card" key={t}><em>{i + 1}</em><h3>{t}</h3><p>{d}</p></div>)}</div>
    </>}

    {step === 1 && <>
      <h2>Кем вы хотите стать?</h2>
      <div className="cols four">
        <div className="card active"><h3>Junior Frontend Developer</h3><p>На основе 30 вакансий</p></div>
        {['Junior Backend Developer','UX/UI-дизайнер','Аналитик данных'].map(t => <div className="card soon" key={t}><h3>{t}</h3><p>Скоро</p></div>)}
      </div>
      <nav><button className="ghost" onClick={() => go(0)}>Назад</button><button onClick={() => go(2)}>Продолжить</button></nav>
    </>}

    {step === 2 && <>
      <h2>Что вы уже умеете?</h2>
      <div className="tabs">{[['skills','Ввести навыки'],['cv','Загрузить CV']].map(([k, t]) => <button key={k} className={tab === k ? 'sel' : ''} onClick={() => { setTab(k); setError('') }}>{t}</button>)}</div>
      {cv ? <div className="card drop" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); pick(e.dataTransfer.files[0]) }}>
          <h3>{file ? file.name : 'Перетащите CV сюда'}</h3><p>PDF или DOCX, до 5 МБ</p>
          <input type="file" accept=".pdf,.docx" onChange={e => pick(e.target.files[0])} />
          {DEMO && <p>В демо-режиме CV не читается: подключите бэкенд.</p>}
        </div>
        : <><div className="chips">{SKILLS.map(s => <button key={s} aria-pressed={skills.includes(s)} onClick={() => toggle(s)}>{s}</button>)}</div><p>Выбрано навыков: {skills.length}</p></>}
      {error && <p className="error" role="alert">{error}</p>}
      <nav><button className="ghost" onClick={() => go(1)}>Назад</button><button disabled={!ready} onClick={run}>Анализировать</button></nav>
    </>}

    {step === 3 && <div className="loading"><h2>Сравниваем с 30 вакансиями</h2><p>Это займёт несколько секунд</p></div>}

    {step === 4 && <>
      <h2>Ваш Skill Gap</h2>
      <div className="cols score">
        <div className="card"><strong className={p >= 70 ? 'g' : p >= 40 ? 'a' : 'r'}>{p}%</strong><p>соответствия вакансиям Junior Frontend</p></div>
        <div className="card"><p>Ключевые навыки из вакансий</p><Grid have={result.skills_have} /></div>
      </div>
      <div className="cols two">
        <div className="card"><h3>Есть ({result.skills_have.length})</h3>{result.skills_have.map(s => <div className="row have" key={s}>{s}</div>)}</div>
        <div className="card"><h3>Не хватает ({result.skills_missing.length})</h3>{result.skills_missing.map(s => <div className="row miss" key={s.name}>{s.name}{s.percent != null && <span>{s.percent}% вакансий</span>}</div>)}</div>
      </div>
      <div className="card"><h3>Что учить в первую очередь</h3><ol>{result.priority.map(x => <li key={x.name}><b>{x.name}</b><p>{x.reason}</p></li>)}</ol></div>
      <nav><button className="ghost" onClick={() => go(2)}>Изменить навыки</button><button onClick={() => go(5)}>Открыть план на 30 дней</button></nav>
    </>}

    {step === 5 && <>
      <h2>План на 30 дней</h2>
      <div className="card">Выполнено {count} из {total} задач<progress value={count} max={total} /></div>
      <div className="cols two">{result.plan_30_days.map(w => <div className="card" key={w.title}><h3>{w.title}</h3>{w.tasks.map(t => {
        const k = w.title + t
        return <label key={k} className={done[k] ? 'checked' : ''}><input type="checkbox" checked={!!done[k]} onChange={() => setDone({ ...done, [k]: !done[k] })} />{t}</label>
      })}</div>)}</div>
      <nav><button className="ghost" onClick={() => go(4)}>К результатам</button><button onClick={restart}>Начать заново</button></nav>
    </>}
  </main>
}

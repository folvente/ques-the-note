(function () {
  'use strict'

  const game = window.GameLayer
  const state = game.state
  const audio = window.AudioLayer

  const EXTRA_KEYS = { KeyQ: 10, KeyW: 11, KeyE: 12 }

  function el(id) { return document.getElementById(id) }

  const dom = {
    tabs: document.querySelectorAll('.tab'),
    panels: {
      play:   el('tab-play'),
      stats:  el('tab-stats'),
      theory: el('tab-theory')
    },
    screens: {
      start:   el('screen-start'),
      game:    el('screen-game'),
      results: el('screen-results')
    },
    btnStart:  el('btn-start'),
    btnAction: el('btn-action'),
    iconPlay:  el('icon-play'),
    iconNext:  el('icon-next'),
    btnAgain:  el('btn-again'),
    feedback:  el('feedback'),
    answers:   el('answers'),
    hudScore:  el('hud-score'),
    hudStreak: el('hud-streak'),
    progress:  el('progress'),
    progressBar: el('progress-bar'),

    // Убрали resScore
    resAccuracy: el('res-accuracy'),
    resBest:   el('res-best'),
    resRounds: el('res-rounds'),

    stBest:    el('st-best'),
    stTotal:   el('st-total'),
    stCorrect: el('st-correct'),
    stAccuracy: el('st-accuracy'),
    statsNotes: el('stats-notes'),
    btnResetStats: el('btn-reset-stats'),
    theoryGrid: el('theory-grid'),
    btnPlayAll: el('btn-play-all'),
    theoryNow: el('theory-now'),

    // Настройки
    btnSettings: el('btn-settings'),
    settingsModal: el('settings-modal'),
    btnCloseSettings: el('btn-close-settings'),
    btnThemeToggle: el('btn-theme-toggle'),
    selectRounds: el('select-rounds'),
    selectNotes: el('select-notes')
  }

  const ICONS = {
    check: '<svg class="answer__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>',
    cross: '<svg class="answer__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>'
  }

  // --- Настройки ---
  function initSettings() {
    // Тема
    const isDark = localStorage.getItem('guess-note-theme') === 'dark'
    if (isDark) {
      document.body.classList.add('dark-theme')
      dom.btnThemeToggle.setAttribute('aria-checked', 'true')
    }

    // Раунды и ноты
    if (dom.selectRounds) dom.selectRounds.value = state.totalRounds
    if (dom.selectNotes) dom.selectNotes.value = state.notePoolSize
  }

  dom.btnThemeToggle.addEventListener('click', function () {
    const isDark = document.body.classList.toggle('dark-theme')
    dom.btnThemeToggle.setAttribute('aria-checked', isDark ? 'true' : 'false')
    localStorage.setItem('guess-note-theme', isDark ? 'dark' : 'light')
  })

  dom.selectRounds.addEventListener('change', function (e) {
    state.totalRounds = parseInt(e.target.value, 10)
    game.persist()
    // Сбрасываем игру на старт, чтобы применилось
    showScreen('start')
  })

  dom.selectNotes.addEventListener('change', function (e) {
    state.notePoolSize = parseInt(e.target.value, 10)
    game.persist()
    // Сбрасываем игру на старт
    showScreen('start')
  })

  // --- Модальное окно ---
  dom.btnSettings.addEventListener('click', function () {
    dom.settingsModal.classList.remove('hidden')
  })

  dom.btnCloseSettings.addEventListener('click', function () {
    dom.settingsModal.classList.add('hidden')
  })

  dom.settingsModal.addEventListener('click', function (e) {
    if (e.target === dom.settingsModal) {
      dom.settingsModal.classList.add('hidden')
    }
  })

  // --- Игра ---
  function showScreen(name) {
    Object.entries(dom.screens).forEach(function (entry) {
      const key = entry[0]
      const node = entry[1]
      node.classList.toggle('screen--active', key === name)
    })
  }

  function switchTab(name) {
    dom.tabs.forEach(function (tab) {
      if (!tab.dataset.tab) return
      const active = tab.dataset.tab === name
      tab.classList.toggle('tab--active', active)
      tab.setAttribute('aria-selected', active ? 'true' : 'false')
    })
    Object.entries(dom.panels).forEach(function (entry) {
      const key = entry[0]
      const node = entry[1]
      node.classList.toggle('tab-panel--active', key === name)
    })
    if (name === 'stats') renderStats()
    if (name === 'theory') renderTheory()
  }

  function renderHud() {
    dom.hudScore.textContent = state.score
    dom.hudStreak.textContent = state.streak

    dom.progress.setAttribute('aria-valuemax', String(state.totalRounds))
    dom.progress.setAttribute('aria-valuenow', String(state.round))
    dom.progressBar.style.width = (state.round / state.totalRounds * 100) + '%'
  }

  function buildAnswers() {
    dom.answers.innerHTML = ''
    state.currentOptions.forEach(function (note, i) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'answer'
      btn.dataset.note = note
      btn.dataset.index = String(i + 1)

      const label = document.createElement('span')
      label.className = 'answer__text'
      label.textContent = audio.NOTE_LABELS[note]
      btn.appendChild(label)

      btn.title = audio.NOTE_FULL[note]
      btn.setAttribute('aria-label', audio.NOTE_FULL[note])

      btn.addEventListener('click', function () { handleAnswer(note, btn) })
      dom.answers.appendChild(btn)
    })
  }

  function setAnswersDisabled(disabled) {
    dom.answers.querySelectorAll('.answer').forEach(function (b) {
      b.disabled = disabled
    })
  }

  function clearAnswerStates() {
    dom.answers.querySelectorAll('.answer').forEach(function (b) {
      b.classList.remove('answer--correct', 'answer--wrong')
      const icon = b.querySelector('.answer__icon')
      if (icon) icon.remove()
    })
  }

  function markAnswer(btn, kind) {
    btn.classList.add(kind === 'correct' ? 'answer--correct' : 'answer--wrong')
    btn.insertAdjacentHTML('beforeend', kind === 'correct' ? ICONS.check : ICONS.cross)
  }

  function setActionToPlay() {
    dom.iconPlay.classList.remove('hidden')
    dom.iconNext.classList.add('hidden')
    dom.btnAction.setAttribute('aria-label', 'Воспроизвести ноту')
    dom.btnAction.disabled = false
  }

  function setActionToNext() {
    dom.iconPlay.classList.add('hidden')
    dom.iconNext.classList.remove('hidden')
    dom.btnAction.setAttribute('aria-label', 'Следующий раунд')
    dom.btnAction.disabled = false
  }

  async function startGame() {
    dom.btnStart.disabled = true
    dom.btnAgain.disabled = true

    await audio.initAudio()
    audio.setSoundEnabled(state.soundEnabled)
    game.resetState()
    showScreen('game')
    nextRound()

    dom.btnStart.disabled = false
    dom.btnAgain.disabled = false
  }

  function nextRound() {
    if (game.isGameFinished()) {
      showResults()
      return
    }
    clearAnswerStates()
    game.startRound()
    buildAnswers()
    setAnswersDisabled(false)
    dom.feedback.textContent = ''
    dom.feedback.className = 'feedback'
    setActionToPlay()
    renderHud()
    audio.playNote(state.currentNote)
  }

  function handleAnswer(note, btn) {
    const result = game.submitAnswer(note)
    if (!result) return

    setAnswersDisabled(true)
    setActionToNext()

    if (result.isCorrect) {
      markAnswer(btn, 'correct')
      dom.feedback.textContent = 'Верно: ' + audio.NOTE_FULL[result.correctNote]
      dom.feedback.className = 'feedback feedback--correct'
    } else {
      markAnswer(btn, 'wrong')
      dom.answers.querySelectorAll('.answer').forEach(function (b) {
        if (b.dataset.note === result.correctNote) markAnswer(b, 'correct')
      })
      dom.feedback.textContent = 'Мимо. Правильно: ' + audio.NOTE_FULL[result.correctNote]
      dom.feedback.className = 'feedback feedback--wrong'
    }
    renderHud()
  }

  function showResults() {
    // Убрали строку dom.resScore.textContent = state.score
    dom.resAccuracy.textContent = game.getAccuracy() + '%'
    dom.resBest.textContent = state.bestStreak
    dom.resRounds.textContent = state.totalRounds
    game.persist()
    showScreen('results')
  }

  function renderStats() {
    dom.stBest.textContent = state.bestStreak
    dom.stTotal.textContent = state.totalAnswers
    dom.stCorrect.textContent = state.correctAnswers
    dom.stAccuracy.textContent = game.getAccuracy() + '%'

    dom.statsNotes.innerHTML = ''
    const stats = state.noteStats || {}
    audio.NOTES.forEach(function (note) {
      const s = stats[note] || { correct: 0, wrong: 0 }
      const total = s.correct + s.wrong
      const pct = total ? Math.round(s.correct / total * 100) : 0

      const row = document.createElement('div')
      row.className = 'stats-note'

      const name = document.createElement('span')
      name.className = 'stats-note__name'
      name.textContent = audio.NOTE_LABELS[note]
      name.title = audio.NOTE_FULL[note]

      const bar = document.createElement('div')
      bar.className = 'stats-note__bar'
      const fill = document.createElement('div')
      fill.className = 'stats-note__fill'
      fill.style.width = pct + '%'
      bar.appendChild(fill)

      const meta = document.createElement('span')
      meta.className = 'stats-note__meta'
      meta.textContent = s.correct + '/' + total

      row.appendChild(name)
      row.appendChild(bar)
      row.appendChild(meta)
      dom.statsNotes.appendChild(row)
    })
  }

  function renderTheory() {
    if (dom.theoryGrid.children.length) return
    audio.NOTES.forEach(function (note) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'theory-note'
      btn.dataset.note = note

      const label = document.createElement('span')
      label.className = 'theory-note__label'
      label.textContent = audio.NOTE_LABELS[note]
      btn.appendChild(label)

      btn.setAttribute('aria-label', 'Прослушать ' + audio.NOTE_FULL[note])

      btn.addEventListener('click', function () {
        audio.playNote(note, '4n')
        dom.theoryNow.textContent = 'Сейчас играет: ' + audio.NOTE_FULL[note]
        btn.classList.add('theory-note--playing')
        setTimeout(function () { btn.classList.remove('theory-note--playing') }, 400)
      })

      dom.theoryGrid.appendChild(btn)
    })
  }

  function playAllTheory() {
    const notes = audio.getAllNotes()
    let i = 0
    function step() {
      if (i >= notes.length) {
        dom.theoryNow.textContent = 'Прослушали все 12 нот'
        return
      }
      const note = notes[i]
      audio.playNote(note, '4n')
      dom.theoryNow.textContent = 'Сейчас играет: ' + audio.NOTE_FULL[note]
      i += 1
      setTimeout(step, 700)
    }
    step()
  }

  dom.tabs.forEach(function (tab) {
    if (!tab.dataset.tab) return
    tab.addEventListener('click', function () { switchTab(tab.dataset.tab) })
  })

  dom.btnStart.addEventListener('click', startGame)
  dom.btnAgain.addEventListener('click', startGame)

  dom.btnResetStats.addEventListener('click', function () {
    if (confirm('Сбросить статистику за всё время?')) {
      game.resetAllStats()
      renderStats()
    }
  })

  dom.btnPlayAll.addEventListener('click', async function () {
    await audio.initAudio()
    playAllTheory()
  })

  dom.btnAction.addEventListener('click', function () {
    const isPlayMode = !dom.iconPlay.classList.contains('hidden')
    if (isPlayMode) {
      if (state.currentNote) audio.playNote(state.currentNote)
    } else if (game.isGameFinished()) {
      showResults()
    } else {
      nextRound()
    }
  })

  document.addEventListener('keydown', function (e) {
    if (!dom.panels.play.classList.contains('tab-panel--active')) return
    if (!dom.screens.game.classList.contains('screen--active')) return

    const active = document.activeElement
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return
    if (e.code === 'Enter' && active === dom.btnAction) return

    if (e.code === 'Space') {
      e.preventDefault()
      if (!dom.btnAction.disabled && !dom.iconPlay.classList.contains('hidden')) {
        dom.btnAction.click()
      }
      return
    }

    if (e.code === 'Enter') {
      e.preventDefault()
      if (!dom.btnAction.disabled && dom.iconPlay.classList.contains('hidden')) {
        dom.btnAction.click()
      }
      return
    }

    let index = 0
    if (/^Digit[1-9]$/.test(e.code)) index = Number(e.code.slice(5))
    else if (EXTRA_KEYS[e.code]) index = EXTRA_KEYS[e.code]
    if (!index) return

    const btn = dom.answers.querySelectorAll('.answer')[index - 1]
    if (btn && !btn.disabled) btn.click()
  })

  // --- Инициализация ---
  initSettings()
  game.loadPersisted()
  audio.setSoundEnabled(state.soundEnabled)
  renderHud()
})()

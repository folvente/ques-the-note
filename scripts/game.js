(function () {
  'use strict'

  const ROUNDS_PER_GAME = 10
  const STORAGE_KEY = 'guess-note-state-v1'
  const SCORE_BASE = 10
  const SCORE_STREAK_BONUS = 2

  const state = {
    score: 0,
    streak: 0,
    bestStreak: 0,
    round: 0,
    totalRounds: ROUNDS_PER_GAME,
    totalAnswers: 0,
    correctAnswers: 0,
    currentNote: null,
    currentOptions: [],
    isAnswered: false,
    soundEnabled: true,
    hintsEnabled: true,
    noteStats: {}
  }

  function emptyNoteStats() {
    const out = {}
    window.AudioLayer.NOTES.forEach(function (n) {
      out[n] = { correct: 0, wrong: 0 }
    })
    return out
  }

  function getNotePool() {
    return window.AudioLayer.NOTES.slice()
  }

  function loadPersisted() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const saved = JSON.parse(raw)
      if (typeof saved.bestStreak === 'number') state.bestStreak = saved.bestStreak
      if (typeof saved.soundEnabled === 'boolean') state.soundEnabled = saved.soundEnabled
      if (typeof saved.hintsEnabled === 'boolean') state.hintsEnabled = saved.hintsEnabled
      if (typeof saved.totalAnswers === 'number') state.totalAnswers = saved.totalAnswers
      if (typeof saved.correctAnswers === 'number') state.correctAnswers = saved.correctAnswers
      if (saved.noteStats && typeof saved.noteStats === 'object') {
        const base = emptyNoteStats()
        Object.keys(base).forEach(function (n) {
          if (saved.noteStats[n]) {
            base[n].correct = saved.noteStats[n].correct || 0
            base[n].wrong = saved.noteStats[n].wrong || 0
          }
        })
        state.noteStats = base
      }
    } catch (err) {
      console.warn('[game] Не удалось прочитать сохранение:', err)
    }
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        bestStreak: state.bestStreak,
        soundEnabled: state.soundEnabled,
        hintsEnabled: state.hintsEnabled,
        totalAnswers: state.totalAnswers,
        correctAnswers: state.correctAnswers,
        noteStats: state.noteStats
      }))
    } catch (err) {
      console.warn('[game] Не удалось сохранить:', err)
    }
  }

  function resetState() {
    state.score = 0
    state.streak = 0
    state.round = 0
    state.currentNote = null
    state.currentOptions = []
    state.isAnswered = false
    if (!state.noteStats || !Object.keys(state.noteStats).length) {
      state.noteStats = emptyNoteStats()
    }
  }

  function resetAllStats() {
    state.bestStreak = 0
    state.totalAnswers = 0
    state.correctAnswers = 0
    state.noteStats = emptyNoteStats()
    persist()
  }

  function startRound() {
    if (isGameFinished()) return state
    state.isAnswered = false
    state.round += 1
    state.currentOptions = getNotePool()
    const idx = Math.floor(Math.random() * state.currentOptions.length)
    state.currentNote = state.currentOptions[idx]
    return state
  }

  function submitAnswer(choice) {
    if (state.isAnswered) return null
    if (!state.currentOptions.includes(choice)) return null

    state.isAnswered = true
    state.totalAnswers += 1
    const isCorrect = choice === state.currentNote

    if (!state.noteStats) state.noteStats = emptyNoteStats()
    if (!state.noteStats[state.currentNote]) state.noteStats[state.currentNote] = { correct: 0, wrong: 0 }

    if (isCorrect) {
      state.correctAnswers += 1
      state.streak += 1
      if (state.streak > state.bestStreak) state.bestStreak = state.streak
      state.score += SCORE_BASE + state.streak * SCORE_STREAK_BONUS
      state.noteStats[state.currentNote].correct += 1
    } else {
      state.streak = 0
      state.noteStats[state.currentNote].wrong += 1
    }

    persist()

    return { isCorrect, correctNote: state.currentNote }
  }

  function getAccuracy() {
    return state.totalAnswers
      ? Math.round(state.correctAnswers / state.totalAnswers * 100)
      : 0
  }

  function isGameFinished() {
    return state.round >= state.totalRounds
  }

  window.GameLayer = {
    ROUNDS_PER_GAME,
    STORAGE_KEY,
    state,
    getNotePool,
    loadPersisted,
    persist,
    resetState,
    resetAllStats,
    startRound,
    submitAnswer,
    getAccuracy,
    isGameFinished
  }
})()

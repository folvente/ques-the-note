(function () {
  'use strict'

  const NOTES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']

  const NOTE_LABELS = {
    'C':  'До',
    'C#': 'До♯',
    'D':  'Ре',
    'D#': 'Ре♯',
    'E':  'Ми',
    'F':  'Фа',
    'F#': 'Фа♯',
    'G':  'Соль',
    'G#': 'Соль♯',
    'A':  'Ля',
    'A#': 'Ля♯',
    'B':  'Си'
  }

  const NOTE_FULL = {
    'C':  'До',
    'C#': 'До-диез / Ре-бемоль',
    'D':  'Ре',
    'D#': 'Ре-диез / Ми-бемоль',
    'E':  'Ми',
    'F':  'Фа',
    'F#': 'Фа-диез / Соль-бемоль',
    'G':  'Соль',
    'G#': 'Соль-диез / Ля-бемоль',
    'A':  'Ля',
    'A#': 'Ля-диез / Си-бемоль',
    'B':  'Си'
  }

  const NOTE_NAMES = {
    'C':'C4','C#':'C#4','D':'D4','D#':'D#4',
    'E':'E4','F':'F4','F#':'F#4','G':'G4',
    'G#':'G#4','A':'A4','A#':'A#4','B':'B4'
  }

  let sampler = null
  let synth = null
  let audioReady = false
  let soundEnabled = true
  let samplerBroken = false

  function buildSampler() {
    if (typeof Tone === 'undefined') return null
    try {
      return new Tone.Sampler({
        urls: {
          C4: 'C4.mp3',
          'D#4': 'Ds4.mp3',
          'F#4': 'Fs4.mp3',
          A4: 'A4.mp3'
        },
        release: 0.4,
        baseUrl: 'https://tonejs.github.io/audio/salamander/'
      }).toDestination()
    } catch (err) {
      console.warn('[audio] Sampler не создался:', err)
      return null
    }
  }

  function buildSynth() {
    if (typeof Tone === 'undefined') return null
    return new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: { attack: 0.01, decay: 0.2, sustain: 0.3, release: 0.4 }
    }).toDestination()
  }

  async function initAudio() {
    if (audioReady) return
    if (typeof Tone === 'undefined') {
      console.warn('[audio] Tone.js не загрузился')
      return
    }

    await Tone.start()
    sampler = buildSampler()
    synth = buildSynth()

    if (sampler) {
      const timeout = new Promise(resolve => setTimeout(() => resolve('timeout'), 4000))
      const loaded = Tone.loaded()
      const result = await Promise.race([loaded, timeout])

      if (result === 'timeout') {
        samplerBroken = true
        console.warn('[audio] Сэмплы не загрузились — fallback на Synth')
      }
    }

    audioReady = true
  }

  function setSoundEnabled(value) {
    soundEnabled = value
    if (sampler && !value) {
      try { sampler.releaseAll() } catch (_) {}
    }
  }

  function playNote(noteKey, duration) {
    if (!audioReady || !soundEnabled) return
    const name = NOTE_NAMES[noteKey]
    if (!name) return

    const dur = duration || '8n'
    if (sampler && !samplerBroken && sampler.loaded) {
      sampler.triggerAttackRelease(name, dur, undefined, 0.8)
    } else if (synth) {
      synth.triggerAttackRelease(name, dur)
    }
  }

  function getAllNotes() {
    return NOTES.slice()
  }

  window.AudioLayer = {
    NOTES,
    NOTE_LABELS,
    NOTE_FULL,
    NOTE_NAMES,
    initAudio,
    setSoundEnabled,
    playNote,
    getAllNotes
  }
})()

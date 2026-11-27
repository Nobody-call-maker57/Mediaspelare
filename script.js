// Hämta DOM-element
const video = document.getElementById('video-element');
const audio = document.getElementById('audio-element');
const canvas = document.getElementById('media-canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });

// Kontroller
const btnPlay = document.getElementById('btn-play');
const btnPause = document.getElementById('btn-pause');
const btnRewind = document.getElementById('btn-rewind');
const btnForward = document.getElementById('btn-forward');
const btnMute = document.getElementById('btn-mute');
const volumeSlider = document.getElementById('volume-slider');
const volumeLabel = document.getElementById('volume-label');
const progressContainer = document.getElementById('progress-container');
const progressBar = document.getElementById('progress-bar');
const currentTimeEl = document.getElementById('current-time');
const durationEl = document.getElementById('duration');

// Lägesväxlare & Inställningar
const btnModeVideo = document.getElementById('btn-mode-video');
const btnModeAudio = document.getElementById('btn-mode-audio');
const filterSelect = document.getElementById('filter-select');
const visualizerSelect = document.getElementById('visualizer-select');
const btnSnapshot = document.getElementById('btn-snapshot');
const uploadVideo = document.getElementById('upload-video');
const uploadAudio = document.getElementById('upload-audio');

// Tillstånd (State)
let currentMode = 'video'; // 'video' eller 'audio'
let activeMedia = video;
let audioCtx = null;
let analyser = null;
let dataArray = null;
let isAudioSetup = false;

// Initiera Web Audio API för ljudanalys på Canvas
function setupAudioContext() {
  if (isAudioSetup) return;

  const AudioContext = window.AudioContext || window.webkitAudioContext;
  audioCtx = new AudioContext();
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;

  // Koppla både video och audio till samma analyserare
  const videoSource = audioCtx.createMediaElementSource(video);
  const audioSource = audioCtx.createMediaElementSource(audio);

  videoSource.connect(analyser);
  audioSource.connect(analyser);
  analyser.connect(audioCtx.destination);

  dataArray = new Uint8Array(analyser.frequencyBinCount);
  isAudioSetup = true;
}

// Formatera sekunder till MM:SS
function formatTime(seconds) {
  if (isNaN(seconds)) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

// Växla mellan Video- och Ljudläge
function switchMode(mode) {
  activeMedia.pause();
  currentMode = mode;

  if (mode === 'video') {
    activeMedia = video;
    btnModeVideo.classList.add('active');
    btnModeAudio.classList.remove('active');
  } else {
    activeMedia = audio;
    btnModeAudio.classList.add('active');
    btnModeVideo.classList.remove('active');
  }

  activeMedia.volume = volumeSlider.value;
  updateProgress();
}

btnModeVideo.addEventListener('click', () => switchMode('video'));
btnModeAudio.addEventListener('click', () => switchMode('audio'));

// Spela, Pausa & Spola
btnPlay.addEventListener('click', () => {
  setupAudioContext();
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  activeMedia.play();
});

btnPause.addEventListener('click', () => {
  activeMedia.pause();
});

btnRewind.addEventListener('click', () => {
  activeMedia.currentTime = Math.max(0, activeMedia.currentTime - 5);
});

btnForward.addEventListener('click', () => {
  activeMedia.currentTime = Math.min(activeMedia.duration || 0, activeMedia.currentTime + 5);
});

// Volymkontroll & Mute
volumeSlider.addEventListener('input', (e) => {
  const val = parseFloat(e.target.value);
  video.volume = val;
  audio.volume = val;
  video.muted = val === 0;
  audio.muted = val === 0;
  volumeLabel.textContent = `${Math.round(val * 100)}%`;
  btnMute.textContent = val === 0 ? '🔇' : '🔊';
});

btnMute.addEventListener('click', () => {
  const isMuted = !activeMedia.muted;
  video.muted = isMuted;
  audio.muted = isMuted;
  btnMute.textContent = isMuted ? '🔇' : '🔊';
  volumeLabel.textContent = isMuted ? '0%' : `${Math.round(volumeSlider.value * 100)}%`;
});

// Tidslinje & Progressbar
function updateProgress() {
  if (!activeMedia.duration) {
    progressBar.style.width = '0%';
    currentTimeEl.textContent = '00:00';
    durationEl.textContent = '00:00';
    return;
  }
  const percent = (activeMedia.currentTime / activeMedia.duration) * 100;
  progressBar.style.width = `${percent}%`;
  currentTimeEl.textContent = formatTime(activeMedia.currentTime);
  durationEl.textContent = formatTime(activeMedia.duration);
}

[video, audio].forEach(media => {
  media.addEventListener('timeupdate', () => {
    if (media === activeMedia) updateProgress();
  });
  media.addEventListener('loadedmetadata', () => {
    if (media === activeMedia) updateProgress();
  });
});

progressContainer.addEventListener('click', (e) => {
  if (!activeMedia.duration) return;
  const rect = progressContainer.getBoundingClientRect();
  const clickX = e.clientX - rect.left;
  activeMedia.currentTime = (clickX / rect.width) * activeMedia.duration;
});

// Ladda upp egna lokala filer
uploadVideo.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) {
    video.src = URL.createObjectURL(file);
    switchMode('video');
  }
});

uploadAudio.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) {
    audio.src = URL.createObjectURL(file);
    switchMode('audio');
  }
});

// Spara ögonblicksbild från Canvas
btnSnapshot.addEventListener('click', () => {
  const link = document.createElement('a');
  link.download = `canvas-snapshot-${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
});

// ==========================================
// CANVAS RENDERING LOOP (Video & Ljud)
// ==========================================
function renderCanvas() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (currentMode === 'video') {
    drawVideoWithFilter();
  } else {
    // Mörk bakgrund i ljudläge
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Rita ljudvisualisering ovanpå (alltid i ljudläge, eller valfritt i videoläge)
  const visType = visualizerSelect.value;
  if (isAudioSetup && (currentMode === 'audio' || visType !== 'none')) {
    drawAudioVisualizer(visType === 'none' ? 'bars' : visType);
  }

  requestAnimationFrame(renderCanvas);
}

function drawVideoWithFilter() {
  const filter = filterSelect.value;
  ctx.save();

  if (filter === 'mirror') {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }

  if (filter === 'pixelate') {
    const scale = 0.08;
    const w = canvas.width * scale;
    const h = canvas.height * scale;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(video, 0, 0, w, h);
    ctx.drawImage(canvas, 0, 0, w, h, 0, 0, canvas.width, canvas.height);
  } else {
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  }

  ctx.restore();

  // Pixel-baserade filter (Svartvitt / Inverterad)
  if (filter === 'grayscale' || filter === 'invert') {
    try {
      const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = frame.data;
      for (let i = 0; i < data.length; i += 4) {
        if (filter === 'grayscale') {
          const avg = (data[i] + data[i + 1] + data[i + 2]) / 3;
          data[i] = data[i + 1] = data[i + 2] = avg;
        } else if (filter === 'invert') {
          data[i] = 255 - data[i];
          data[i + 1] = 255 - data[i + 1];
          data[i + 2] = 255 - data[i + 2];
        }
      }
      ctx.putImageData(frame, 0, 0);
    } catch (e) {
      // Ignorera CORS-varning om extern video saknar rätt headers
    }
  }
}

function drawAudioVisualizer(type) {
  if (type === 'bars') {
    analyser.getByteFrequencyData(dataArray);
    const barWidth = (canvas.width / dataArray.length) * 2.2;
    let x = 0;

    for (let i = 0; i < dataArray.length; i++) {
      const barHeight = (dataArray[i] / 255) * (canvas.height * 0.65);
      ctx.fillStyle = `hsla(${200 + (i * 1.2)}, 85%, 60%, 0.85)`;
      ctx.fillRect(x, canvas.height - barHeight, barWidth - 2, barHeight);
      x += barWidth;
    }
  } else if (type === 'wave') {
    analyser.getByteTimeDomainData(dataArray);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();

    const sliceWidth = canvas.width / dataArray.length;
    let x = 0;

    for (let i = 0; i < dataArray.length; i++) {
      const v = dataArray[i] / 128.0;
      const y = (v * canvas.height) / 2;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      x += sliceWidth;
    }

    ctx.lineTo(canvas.width, canvas.height / 2);
    ctx.stroke();
  }
}

// Starta animationsloopen
requestAnimationFrame(renderCanvas);
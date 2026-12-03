const video = document.getElementById('video');
const buttonRegister = document.getElementById('register');const nameBox = document.getElementById('name');
const buttonComparation = document.getElementById('comparation');
const statusEl = document.getElementById('status');
const canvas = document.createElement('canvas');

const TOTAL_REGISTER = 5;
const INTERVAL_MS = 500;
const MAX_ATTEMPTS_COMPARE = 10;
const MAX_ATTEMPTS_REGISTER = 50;

// Limiares do filtro de qualidade (ajuste olhando o console)
const SHARPNESS_MIN = 40;
const BRIGHTNESS_MIN = 40;
const BRIGHTNESS_MAX = 220;

let stream = null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Câmera ----------
async function camOn() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: true });
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    await video.play();
    await waitVideoReady();
  } catch (err) {
    stream = null;
    statusEl.textContent = 'Não foi possível acessar a câmera: ' + err;
  }
}

function waitVideoReady() {
  return new Promise((resolve) => {
    if (video.readyState >= 2 && video.videoWidth > 0) return resolve();
    video.onloadeddata = () => resolve();
  });
}

function camOff() {
  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }
  video.srcObject = null;
}

// ---------- Captura de frame ----------
function drawFrame() {
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d').drawImage(video, 0, 0);
}

function canvasToBlob(quality = 0.9) {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

// Brilho médio e nitidez (variância do Laplaciano) numa versão reduzida do frame
function frameQuality() {
  const w = 160;
  const h = Math.round((canvas.height / canvas.width) * w);
  const small = document.createElement('canvas');
  small.width = w;
  small.height = h;
  const ctx = small.getContext('2d');
  ctx.drawImage(canvas, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  const gray = new Float32Array(w * h);
  let sum = 0;
  for (let i = 0; i < w * h; i++) {
    const g = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    gray[i] = g;
    sum += g;
  }
  const brightness = sum / (w * h);

  let lapSum = 0;
  let lapSq = 0;
  let n = 0;
  for (let y = 1; y < h - 1; y++)
    {
    for (let x = 1; x < w - 1; x++)
      {
      const i = y * w + x;
      const lap = gray[i - 1] + gray[i + 1] + gray[i - w] + gray[i + w] - 4 * gray[i];
      lapSum += lap;
      lapSq += lap * lap;
      n++;
    }
  }
  const mean = lapSum / n;
  const sharpness = lapSq / n - mean * mean;

  return { brightness, sharpness };
}

// Captura um frame e só devolve o blob se passar no filtro de qualidade
async function captureGoodFrame()
{
  if (!video.videoWidth) return { blob: null, reason: 'Câmera ainda não está pronta.' };
  drawFrame();
  const { brightness, sharpness } = frameQuality();
  if (brightness < BRIGHTNESS_MIN) return { blob: null, reason: 'Imagem muito escura.' };
  if (brightness > BRIGHTNESS_MAX) return { blob: null, reason: 'Imagem muito clara.' };
  if (sharpness < SHARPNESS_MIN) return { blob: null, reason: 'Imagem desfocada, fique parado.' };
  return { blob: await canvasToBlob(), reason: null };
}

function setButtons(disabled) {
  buttonRegister.disabled = disabled;
  buttonComparation.disabled = disabled;
}

// ---------- Comparação ----------
buttonComparation.onclick = async () => {
  setButtons(true);
  try {
    if (!stream) await camOn();
    if (!stream) return;

    let attempts = 0;
    while (attempts < MAX_ATTEMPTS_COMPARE) {
      const { blob, reason } = await captureGoodFrame();
      if (!blob) {
        statusEl.textContent = reason;
        attempts++;
        await sleep(INTERVAL_MS);
        continue;
      }

      const formData = new FormData();
      formData.append('image', blob, 'capture.jpg');

      try {
        const resp = await fetch('/detect', { method: 'POST', body: formData });
        const result = await resp.json();

        if (result.rosto_detectado && result.reconhecido) {
          statusEl.textContent = 'Rosto reconhecido!';
          camOff();
          return;
        }
        statusEl.textContent = result.rosto_detectado
          ? 'Rosto não reconhecido!'
          : result.mensagem || 'Nenhum rosto válido.';
      } catch (e) {
        statusEl.textContent = 'Erro ao tentar se comunicar com o servidor.';
      }

      attempts++;
      await sleep(INTERVAL_MS);
    }

    camOff();
    statusEl.textContent = 'Número máximo de tentativas atingido.';
  } finally {
    setButtons(false);
  }
};

// ---------- Registro ----------
buttonRegister.onclick = async () => {
  setButtons(true);
  try {
    if (!stream) await camOn();
    if (!stream) return;
    const nameRead = nameBox.value.trim();

    const blobs = [];
    let attempts = 0;

    // 1) Coleta TOTAL_REGISTER frames bons, espaçados no tempo
    while (blobs.length < TOTAL_REGISTER && attempts < MAX_ATTEMPTS_REGISTER) {
      const { blob, reason } = await captureGoodFrame();
      if (blob) {
        blobs.push(blob);
        statusEl.textContent = `Captura ${blobs.length}/${TOTAL_REGISTER}`;
        await sleep(INTERVAL_MS * 2); // espaça mais para variar a pose
      } else {
        statusEl.textContent = reason;
        attempts++;
        await sleep(INTERVAL_MS);
      }
    }

    if (blobs.length < TOTAL_REGISTER) {
      camOff();
      statusEl.textContent = 'Não foi possível capturar frames bons o suficiente.';
      return;
    }

    // 2) Envia todos de uma vez e envia o nome do registro de embedding
    const formData = new FormData();
    blobs.forEach((b, i) => formData.append('imageArray', b, `capture${i}.jpg`));
    formData.append('name', nameRead);

    try {
      const resp = await fetch('/register', { method: 'POST', body: formData});
      const result = await resp.json();

      if (result.rosto_registrado) {
        statusEl.textContent = 'Rosto registrado com sucesso!';
      } else {
        statusEl.textContent = result.mensagem || 'Erro ao registrar rosto.';
      }
    } catch (e) {
      statusEl.textContent = 'Erro ao tentar se comunicar com o servidor.';
    }
    camOff();
  } finally {
    setButtons(false);
  }
};
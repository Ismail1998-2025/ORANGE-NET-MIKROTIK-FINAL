const CARDS = [
    { username: '2269727192', password: '455427' },
    { username: 'admin', password: '12345' },
    { username: '1234567890', password: '123456' },
    { username: '9876543210', password: '654321' }
];

const SESSION_TIME = 8 * 3600;
let currentUsername = '';
let scanRunning = false;
let stream = null;

// Initialize Tesseract
let tessPromise = Tesseract.createScheduler();
Tesseract.createWorker().then(worker => {
    tessPromise.addWorker(worker);
});

function switchTab(tab) {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

    if (tab === 'manual') {
        document.querySelectorAll('.tab')[0].classList.add('active');
        document.getElementById('manualTab').classList.add('active');
    } else {
        document.querySelectorAll('.tab')[1].classList.add('active');
        document.getElementById('scanTab').classList.add('active');
    }
    clearMsg();
}

async function loginManual(e) {
    e.preventDefault();
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();

    if (!username || !password) {
        showMsg('الرجاء ملء جميع الحقول', 'error');
        return;
    }

    const card = CARDS.find(c => c.username === username && c.password === password);
    if (card) {
        currentUsername = username;
        showMsg('✓ دخول ناجح!', 'success');
        playSound(800);
        vibrate([100]);
        setTimeout(showSuccess, 800);
    } else {
        showMsg('✗ البيانات غير صحيحة', 'error');
        playSound(400);
        vibrate([100, 50, 100]);
        document.getElementById('password').value = '';
    }
}

async function openCamera() {
    document.getElementById('loginScreen').classList.remove('active');
    document.getElementById('cameraScreen').classList.add('active');

    try {
        stream = await navigator.mediaDevices.getUserMedia({
            video: { 
                facingMode: 'environment',
                width: { ideal: 1920 },
                height: { ideal: 1080 }
            }
        });

        const video = document.getElementById('cameraVideo');
        video.srcObject = stream;

        scanRunning = true;
        continueScan();
    } catch (err) {
        alert('❌ لا يمكن الوصول للكاميرا');
        closeCamera();
    }
}

async function continueScan() {
    if (!scanRunning) return;

    const video = document.getElementById('cameraVideo');
    if (video.readyState !== video.HAVE_ENOUGH_DATA) {
        setTimeout(continueScan, 100);
        return;
    }

    const canvas = document.getElementById('canvas');
    const ctx = canvas.getContext('2d');

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(video, -canvas.width, 0);
    ctx.restore();

    // تحسين الصورة
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    enhanceImage(imageData);
    ctx.putImageData(imageData, 0, 0);

    try {
        const { data: { text } } = await Tesseract.recognize(canvas, 'eng+ara', {
            logger: () => {},
            tessedit_char_whitelist: '0123456789',
            tessedit_pageseg_mode: 11
        });

        if (text && text.trim()) {
            const numbers = extractNumbers(text);
            if (numbers.length >= 2) {
                const username = numbers[0];
                const password = numbers[1];

                document.getElementById('username').value = username;
                document.getElementById('password').value = password;

                const card = CARDS.find(c => c.username === username && c.password === password);
                if (card) {
                    currentUsername = username;
                    document.getElementById('statusText').innerHTML = '<span style="color:#00FF88;">✓ تم التعرف!</span>';

                    playSound(900);
                    vibrate([50, 100, 50, 100, 50]);

                    scanRunning = false;
                    setTimeout(() => {
                        closeCamera();
                        showSuccess();
                    }, 800);
                    return;
                } else {
                    document.getElementById('statusText').textContent = '✓ تم القراءة...';
                    playSound(600);
                }
            }
        }
    } catch (err) {
        console.log('OCR Processing...');
    }

    if (scanRunning) {
        setTimeout(continueScan, 400);
    }
}

function enhanceImage(imageData) {
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2];
        let gray = r * 0.299 + g * 0.587 + b * 0.114;
        gray = (gray - 128) * 2 + 128;
        gray = Math.max(0, Math.min(255, gray));
        if (gray > 200) gray = 255;
        else if (gray < 50) gray = 0;
        else gray = gray > 128 ? 255 : 0;
        data[i] = data[i + 1] = data[i + 2] = gray;
    }
}

function extractNumbers(text) {
    const cleaned = text.replace(/[^0-9]/g, ' ').trim();
    const parts = cleaned.split(/\s+/).filter(p => p.length > 2);
    return parts.slice(0, 2);
}

function closeCamera() {
    scanRunning = false;
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        stream = null;
    }
    document.getElementById('cameraScreen').classList.remove('active');
    document.getElementById('loginScreen').classList.add('active');
    document.getElementById('statusText').textContent = 'جاري المسح...';
}

function showSuccess() {
    document.getElementById('loginScreen').classList.remove('active');
    document.getElementById('successScreen').classList.add('active');
    document.getElementById('displayUsername').textContent = currentUsername;

    let timeLeft = SESSION_TIME;
    setInterval(() => {
        const h = String(Math.floor(timeLeft / 3600)).padStart(2, '0');
        const m = String(Math.floor((timeLeft % 3600) / 60)).padStart(2, '0');
        const s = String(timeLeft % 60).padStart(2, '0');
        document.getElementById('sessionTimer').textContent = `${h}:${m}:${s}`;
        if (timeLeft > 0) timeLeft--;
    }, 1000);
}

function goBack() {
    document.getElementById('successScreen').classList.remove('active');
    document.getElementById('loginScreen').classList.add('active');
    document.getElementById('username').value = '';
    document.getElementById('password').value = '';
    switchTab('manual');
}

function logout() {
    if (confirm('هل تريد قطع الاتصال؟')) {
        location.reload();
    }
}

function showSales() {
    document.getElementById('salesModal').classList.add('show');
}

function closeSales() {
    document.getElementById('salesModal').classList.remove('show');
}

function openWhatsApp() {
    window.open('https://wa.me/+966501234567', '_blank');
}

function showMsg(text, type) {
    const msg = document.getElementById('msgBox');
    msg.textContent = text;
    msg.className = `msg-box show ${type}`;
    if (type !== 'warning') {
        setTimeout(() => msg.classList.remove('show'), 4000);
    }
}

function clearMsg() {
    document.getElementById('msgBox').classList.remove('show');
}

function playSound(freq) {
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = freq;
        osc.type = 'sine';
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
    } catch (e) {}
}

function vibrate(pattern) {
    if (navigator.vibrate) navigator.vibrate(pattern);
}

console.log('%c✓ ORANGE NET - Ready for MikroTik', 'color:#FF6600;font-size:14px;font-weight:bold;');

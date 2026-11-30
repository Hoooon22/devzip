import React, { useEffect, useRef } from 'react';
import LabShell from '../../components/lab/LabShell';
import '../../styles/Hush.css';

// HUSH — 끓어오를수록 잦아드는 소리 (일상의 사소한 현상 × 시뮬레이터 × Web Audio × 설명 문장 없이).
//   소재: 물 끓이기. 누구나 매일 겪지만 평생 눈치 못 채는 음향 사실 하나 —
//         물은 "끓기 직전"이 가장 시끄럽고, 팔팔 끓으면 오히려 조용해진다.
//         바닥에서 생긴 작은 기포가 아직 찬 윗물 속에서 터지며(공동현상) 높은 소음을 낸다.
//         온 물이 100도가 되면 기포가 수면까지 살아 올라 조용히 터지므로, 붕괴 소음이 사라진다.
//   형식: 시뮬레이터 — 불을 만지면 물 온도가 따라 오르고, 그 온도의 '소리'가 즉시 바뀐다.
//         위아래로 쓸어 끓기 직전의 시끄러운 띠를 지났다 다시 돌아올 수 있다.
//   기술: Web Audio — 끓는 소리를 통째로 합성한다. 루프 화이트노이즈 → 밴드패스(중심 주파수가
//         온도에 따라 높은 쉿↔낮은 꿀렁으로 이동) → 음량(0.82 근처 최고, 완전 끓음에서 하강),
//         그 위에 기포 하나하나를 짧은 상향 사인 글라이드(bloop)로 흩뿌린다. Canvas는 그리기뿐.
//   제약: 설명 문장 없이, 만지면 알게 — 화면에 안내 문구·숫자가 없다. 아래 불씨를 끌어올리면
//         물이 데워지고, 소리의 고리(음량)가 커졌다가 끓는 순간 오히려 줄어드는 걸 귀와 눈으로 안다.
//
//   도전("이게 될까"): 끓는 물소리를 순수 Web Audio로 빚고, 그 핵심 역설(가장 시끄러운 건
//         끓기 직전이고 팔팔 끓으면 조용해진다)을 음량·음높이 곡선으로 재현해, 손으로 온도를
//         쓸면 소리가 최고조를 지나 "쉬—" 잦아드는 아치가 또렷이 들리게 만드는 일.

// ── 음향 모델 ────────────────────────────────────────────────
//   온도 t(0..1, 1=끓음)에서 소리 성분을 뽑는다.
const acoustics = (t) => {
    // 고주파 쉿(기포 붕괴) — 0.5부터 올라 0.82에서 최고, 그 뒤 급락(완전 끓음에서 ~0.25).
    let hiss = 0;
    if (t > 0.5) {
        hiss = t <= 0.82 ? (t - 0.5) / 0.32 : 1 - ((t - 0.82) / 0.18) * 0.75;
    }
    hiss = Math.max(0, Math.min(1, hiss));
    // 저주파 꿀렁임(큰 기포가 수면에서 터짐) — 0.86부터 끝까지 오름.
    const roll = Math.max(0, Math.min(1, (t - 0.86) / 0.14)) * 0.8;
    const bed = hiss * 0.72 + roll * 0.38;              // 전체 음량 — 0.82 근처 최고, 끓음에서 하강
    const balance = hiss / (hiss + roll + 1e-4);         // 1=쉿 우세, 0=꿀렁 우세
    const freq = 360 + 2840 * balance;                   // 밴드패스 중심 — 높(쉿)→낮(꿀렁)
    return { hiss, roll, bed, balance, freq };
};

// 기포 하나 — 짧은 상향 사인 글라이드. 작은 기포는 높고 짧게, 큰 기포는 낮고 길게.
const spawnBloop = (ctx, dest, freq, dur, gain) => {
    const t0 = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, t0);
    o.frequency.exponentialRampToValueAtTime(freq * 1.9, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest);
    o.start(t0); o.stop(t0 + dur + 0.03);
};

// 루프 화이트노이즈 베드 — 밴드패스 중심/음량을 매 프레임 쫓아가게 한다.
const buildBed = (ctx, master) => {
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    src.connect(bp); bp.connect(gain); gain.connect(master);
    src.start();
    return { src, bp, gain };
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));

const Hush = () => {
    const canvasRef = useRef(null);

    // 시뮬레이션 상태 — 모두 ref (rAF 루프가 읽고 쓴다).
    const heatRef = useRef(0);        // 불세기(0..1) — 포인터가 정함
    const tempRef = useRef(0);        // 물 온도(0..1) — heat 를 쫓아감
    const interactedRef = useRef(false);

    // 오디오 노드.
    const ctxRef = useRef(null);
    const masterRef = useRef(null);
    const bloopRef = useRef(null);    // bloop 전용 버스(약한 로우패스)
    const bedRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return undefined;
        const g = canvas.getContext('2d');

        const bubbles = [];   // 끓는 기포(물 안에서 오름)
        const rings = [];     // 소리 고리(음량 시각화)
        const steam = [];     // 김
        let raf = 0;
        let last = performance.now();
        let bubbleAcc = 0;
        let ringAcc = 0;
        let steamAcc = 0;

        // ── 오디오 깨우기(사용자 제스처에서) ──
        const ensureAudio = () => {
            if (ctxRef.current) {
                if (ctxRef.current.state === 'suspended') ctxRef.current.resume();
                return;
            }
            try {
                const ctx = new (window.AudioContext || window.webkitAudioContext)();
                const master = ctx.createGain();
                master.gain.value = 0.5;
                master.connect(ctx.destination);
                const bloopBus = ctx.createGain();
                bloopBus.gain.value = 1;
                const soft = ctx.createBiquadFilter();
                soft.type = 'lowpass'; soft.frequency.value = 5200;
                bloopBus.connect(soft); soft.connect(master);
                ctxRef.current = ctx;
                masterRef.current = master;
                bloopRef.current = bloopBus;
                bedRef.current = buildBed(ctx, master);
            } catch { /* 오디오 미지원 — 무음으로도 화면은 동작 */ }
        };

        // ── 포인터 → 불세기(위로 쓸수록 뜨겁게) ──
        const setFromPointer = (clientY) => {
            const rect = canvas.getBoundingClientRect();
            const y = clientY - rect.top;
            // 위쪽 10% ~ 아래쪽 90% 구간을 1..0 으로.
            heatRef.current = clamp01(1 - (y - rect.height * 0.08) / (rect.height * 0.8));
        };
        let dragging = false;
        const onDown = (e) => {
            dragging = true;
            interactedRef.current = true;
            ensureAudio();
            setFromPointer(e.clientY);
            if (canvas.setPointerCapture && e.pointerId != null) {
                try { canvas.setPointerCapture(e.pointerId); } catch { /* noop */ }
            }
        };
        const onMove = (e) => { if (dragging) setFromPointer(e.clientY); };
        const onUp = () => { dragging = false; };
        canvas.addEventListener('pointerdown', onDown);
        canvas.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);

        // ── 그리기 좌표 ──
        const palette = () => {
            const dark = document.querySelector('.lab-os')?.getAttribute('data-theme') === 'dark';
            return dark
                ? { enamel: '#E9E2D2', enamelEdge: '#CDC6B4', ink: '#2B2A24', water: '#5E7C86', waterLo: '#43606B', steam: 'rgba(210,214,210,0.5)', flame: '#F08A2E', flameHot: '#FFCB5B', ring: '#F08A2E' }
                : { enamel: '#F3ECDD', enamelEdge: '#D8D0BC', ink: '#2B2A24', water: '#6E8C96', waterLo: '#50707B', steam: 'rgba(120,124,120,0.4)', flame: '#EC7A1E', flameHot: '#FBC24B', ring: '#EC7A1E' };
        };

        const draw = (now) => {
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;

            // 온도가 불세기를 쫓아감 — 가열 빠르게, 식는 건 느리게(물리적 느낌).
            const target = heatRef.current;
            const temp = tempRef.current;
            const k = target > temp ? 2.3 : 1.0;
            tempRef.current = temp + (target - temp) * Math.min(1, k * dt);
            const t = tempRef.current;
            const ac = acoustics(t);

            // ── 오디오 파라미터 추종 ──
            const ctx = ctxRef.current;
            if (ctx && bedRef.current) {
                const tt = ctx.currentTime;
                bedRef.current.bp.frequency.setTargetAtTime(ac.freq, tt, 0.05);
                bedRef.current.bp.Q.setTargetAtTime(0.6 + ac.balance * 0.9, tt, 0.05);
                bedRef.current.gain.gain.setTargetAtTime(0.0001 + ac.bed * 0.5, tt, 0.05);
                // 기포 bloop 산포 — 음향 활동량에 비례. 쉿 우세면 많고 높고 짧게, 꿀렁이면 적고 낮고 길게.
                const rate = 3 + ac.hiss * 30 + ac.roll * 9;   // 초당 개수
                bubbleAcc += dt * rate;
                while (bubbleAcc >= 1) {
                    bubbleAcc -= 1;
                    const pitch = (200 + 780 * ac.balance) * (0.82 + Math.random() * 0.4);
                    const dur = 0.03 + (1 - ac.balance) * 0.11 + Math.random() * 0.02;
                    const amp = (0.04 + (1 - ac.balance) * 0.05) * (0.7 + Math.random() * 0.5);
                    if (bloopRef.current) spawnBloop(ctx, bloopRef.current, pitch, dur, amp);
                }
            }

            // ── 레이아웃 ──
            const dpr = window.devicePixelRatio || 1;
            const W = canvas.clientWidth;
            const H = canvas.clientHeight;
            if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
                canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
            }
            g.setTransform(dpr, 0, 0, dpr, 0, 0);
            g.clearRect(0, 0, W, H);
            const col = palette();

            const potW = Math.min(W * 0.52, 340);
            const potH = potW * 0.62;
            const potX = W / 2 - potW / 2;
            const potTop = H * 0.30;
            const potBot = potTop + potH;
            const cx = W / 2;
            const waterTop = potTop + potH * 0.24;

            // ── 소리 고리(음량) — 끓기 직전 가장 크고, 끓으면 줄어든다 ──
            ringAcc += dt * (1 + ac.bed * 9);
            while (ringAcc >= 1) { ringAcc -= 1; if (ac.bed > 0.03) rings.push({ r: potW * 0.42, a: Math.min(0.5, ac.bed * 0.7) }); }
            for (let i = rings.length - 1; i >= 0; i -= 1) {
                const rg = rings[i];
                rg.r += dt * 120; rg.a -= dt * 0.55;
                if (rg.a <= 0) { rings.splice(i, 1); continue; }
                g.beginPath();
                g.arc(cx, (potTop + potBot) / 2, rg.r, Math.PI * 0.08, Math.PI * 0.92);
                g.strokeStyle = col.ring; g.globalAlpha = rg.a; g.lineWidth = 2; g.stroke();
                g.beginPath();
                g.arc(cx, (potTop + potBot) / 2, rg.r, Math.PI * 1.08, Math.PI * 1.92);
                g.stroke();
            }
            g.globalAlpha = 1;

            // ── 김(수증기) ──
            steamAcc += dt * (ac.hiss * 4 + ac.roll * 10 + (t > 0.55 ? 2 : 0));
            while (steamAcc >= 1) {
                steamAcc -= 1;
                steam.push({ x: cx + (Math.random() - 0.5) * potW * 0.5, y: waterTop, life: 1, sway: Math.random() * 6.28, r: 6 + Math.random() * 8 });
            }
            for (let i = steam.length - 1; i >= 0; i -= 1) {
                const s = steam[i];
                s.y -= dt * (26 + 18 * ac.roll); s.life -= dt * 0.5; s.sway += dt * 2;
                if (s.life <= 0 || s.y < potTop - H * 0.26) { steam.splice(i, 1); continue; }
                g.beginPath();
                g.arc(s.x + Math.sin(s.sway) * 10, s.y, s.r * (1.4 - s.life * 0.5), 0, Math.PI * 2);
                g.fillStyle = col.steam; g.globalAlpha = s.life * 0.5; g.fill();
            }
            g.globalAlpha = 1;

            // ── 불꽃(아래) — 높이 ∝ 불세기 ──
            const flameBaseY = potBot + H * 0.14;
            const fh = (0.1 + heatRef.current * 0.9) * H * 0.2;
            const flick = Math.sin(now / 55) * 0.08 + Math.sin(now / 33) * 0.05;
            const drawFlame = (ox, scale, color) => {
                g.beginPath();
                const w = potW * 0.17 * scale;
                const h = fh * scale * (1 + flick);
                g.moveTo(cx + ox - w, flameBaseY);
                g.quadraticCurveTo(cx + ox - w * 0.7, flameBaseY - h * 0.5, cx + ox, flameBaseY - h);
                g.quadraticCurveTo(cx + ox + w * 0.7, flameBaseY - h * 0.5, cx + ox + w, flameBaseY);
                g.closePath();
                g.fillStyle = color; g.fill();
            };
            if (heatRef.current > 0.02) {
                for (let i = -2; i <= 2; i += 1) drawFlame(i * potW * 0.13, 1, col.flame);
                for (let i = -2; i <= 2; i += 1) drawFlame(i * potW * 0.13, 0.55, col.flameHot);
            }

            // ── 냄비 + 물 ──
            // 몸체
            const r = potH * 0.12;
            g.beginPath();
            g.moveTo(potX + r, potTop);
            g.lineTo(potX + potW - r, potTop);
            g.quadraticCurveTo(potX + potW, potTop, potX + potW, potTop + r);
            g.lineTo(potX + potW, potBot - r);
            g.quadraticCurveTo(potX + potW, potBot, potX + potW - r, potBot);
            g.lineTo(potX + r, potBot);
            g.quadraticCurveTo(potX, potBot, potX, potBot - r);
            g.lineTo(potX, potTop + r);
            g.quadraticCurveTo(potX, potTop, potX + r, potTop);
            g.closePath();
            g.save();
            g.clip();
            // 물
            g.fillStyle = t > 0.5 ? col.water : col.waterLo;
            g.fillRect(potX, waterTop, potW, potBot - waterTop);
            // 물 기포(시각) — 쉿 우세면 작고 많게, 꿀렁이면 크고 느리게
            bubbles.forEach((b) => { b.y -= b.vy * dt; b.x += Math.sin(b.y * 0.05 + b.seed) * 6 * dt; });
            for (let i = bubbles.length - 1; i >= 0; i -= 1) {
                if (bubbles[i].y < waterTop + 2) { bubbles.splice(i, 1); continue; }
                const b = bubbles[i];
                g.beginPath();
                g.arc(b.x, b.y, b.r, 0, Math.PI * 2);
                g.fillStyle = 'rgba(255,255,255,0.5)';
                g.globalAlpha = 0.5; g.fill(); g.globalAlpha = 1;
            }
            // 수면 일렁임
            g.beginPath();
            g.moveTo(potX, waterTop);
            for (let x = 0; x <= potW; x += 8) {
                const yy = waterTop + Math.sin(x * 0.08 + now / 160) * (1 + ac.bed * 5);
                g.lineTo(potX + x, yy);
            }
            g.lineTo(potX + potW, waterTop); g.closePath();
            g.fillStyle = 'rgba(255,255,255,0.12)'; g.fill();
            g.restore();
            // 냄비 테두리 + 손잡이
            g.strokeStyle = col.ink; g.lineWidth = 3.2;
            g.stroke(); // 현재 경로가 냄비 몸체
            g.lineWidth = 6; g.lineCap = 'round';
            g.beginPath();
            g.moveTo(potX, potTop + potH * 0.28);
            g.lineTo(potX - potW * 0.16, potTop + potH * 0.2);
            g.moveTo(potX + potW, potTop + potH * 0.28);
            g.lineTo(potX + potW + potW * 0.16, potTop + potH * 0.2);
            g.stroke();
            g.lineCap = 'butt';

            // 물 기포 생성(시각) — rate 는 음향과 동일 논리
            const vrate = ac.hiss * 34 + ac.roll * 10;
            if (Math.random() < vrate * dt) {
                const big = 1 - ac.balance;      // 끓을수록 큰 기포
                bubbles.push({
                    x: potX + potW * (0.12 + Math.random() * 0.76),
                    y: potBot - potH * 0.05,
                    r: 1.4 + big * 5 + Math.random() * 2,
                    vy: 34 + ac.hiss * 70 - big * 20 + Math.random() * 20,
                    seed: Math.random() * 6.28,
                });
                if (bubbles.length > 160) bubbles.shift();
            }

            // ── 조작 힌트(설명 문장 없이: 도형만) — 아직 안 만졌을 때만 ──
            if (!interactedRef.current) {
                const pulse = 0.4 + 0.4 * (0.5 + 0.5 * Math.sin(now / 420));
                g.globalAlpha = pulse;
                g.strokeStyle = col.flame; g.lineWidth = 2.4; g.lineCap = 'round';
                const hy = flameBaseY - fh - 14;
                const bob = Math.sin(now / 420) * 5;
                // 위를 가리키는 겹화살표(쓸어올리라는 뜻) — 글자 아님
                for (let j = 0; j < 2; j += 1) {
                    const yy = hy - bob - j * 11;
                    g.beginPath();
                    g.moveTo(cx - 9, yy + 8); g.lineTo(cx, yy); g.lineTo(cx + 9, yy + 8);
                    g.stroke();
                }
                g.globalAlpha = 1; g.lineCap = 'butt';
            }

            raf = requestAnimationFrame(draw);
        };
        raf = requestAnimationFrame(draw);

        return () => {
            cancelAnimationFrame(raf);
            canvas.removeEventListener('pointerdown', onDown);
            canvas.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            if (ctxRef.current) { try { ctxRef.current.close(); } catch { /* noop */ } }
            ctxRef.current = null;
        };
    }, []);

    return (
        <LabShell
            title="Hush"
            subtitle="끓어오를수록 잦아드는 소리 · 끓기 직전이 가장 시끄럽다"
            eyebrow="일상의 사소한 현상 / 시뮬레이터"
            path="hush"
        >
            <section className="hush-wrap" aria-label="끓는 물소리 시뮬레이터">
                <div className="hush-stage">
                    <canvas ref={canvasRef} className="hush-canvas" />
                </div>
            </section>
        </LabShell>
    );
};

export default Hush;

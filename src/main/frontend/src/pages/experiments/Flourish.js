import React, { useEffect, useRef, useState } from 'react';
import LabShell from '../../components/lab/LabShell';
import '../../styles/Flourish.css';

// FLOURISH — 획이 불꽃이 되는 새해 폭죽 (뉴스·트렌드 × 미니게임 × 포인터 궤적 × 색 3개).
//   소재: 뉴스·트렌드 — 새해 카운트다운. 연말이면 전 세계가 하늘로 불꽃을 쏘아 올린다.
//         특정 행사·장소가 아니라, 한 해를 보내며 누구나 올려다보는 보편적 밤하늘.
//   형식: 미니게임 — 폭죽 몇 발로 쇼를 꾸민다. 높이 터질수록, 다른 모양을 많이 쓸수록 점수.
//         너무 짧게 그으면 불발(失敗) — 연기만 남고 한 발을 날린다.
//   기술: 포인터 궤적 — 손으로 밤하늘에 "획"을 긋는다. 쏘아 올린 불꽃은 당신이 그린 그 궤적을
//         그대로 거슬러 올라, 획의 끝에서 터진다. 그리는 손의 모양(곧게/휘게/빠르게/크게)이
//         곧 불꽃의 종류(모란·수양버들·국화·반짝이)를 가른다.
//         (오늘의 축 뽑기는 기술=Canvas 2D였으나, 뉴스트렌드×미니게임×Canvas×색3개 네 축이
//          9월 Songpyeon과 글자 그대로 똑같아 — 클론 — 기술 축을 한 칸 밀어 포인터 궤적으로 왔다.)
//   제약: 색은 3개까지만 — 밤 네이비(60) · 뼈빛 회백(30) · 금박 앰버(10). 무지개 불꽃 대신
//         금박 한 색으로만 그린, 자정의 새해 연하장 같은 하늘.
//
//   도전("이게 될까"): 자유롭게 그은 손의 궤적을 라이브러리 없이 모양으로 분류해(길이·속도·굽이),
//     "곧게 그으면 모란, 휘게 그으면 수양버들, 빠르게 톡 치면 반짝이, 크고 느리게 쓸면 국화"로
//     눈에 띄게 다른 불꽃이 나오게 — 즉 그리는 버릇이 그대로 불꽃의 성격이 되게 만드는 것.

const SHELLS = 10;

// ── 색 3개 (강조는 금박 계열 틴트만 사용) ──
// 밤하늘(#0e1526)은 캔버스 배경·반투명 덮기 리터럴과 CSS 그라데이션에서 직접 칠한다.
const BONE = '#d8cdb4';       // 30 — 뼈빛 회백 (지면·연기·별·글자)
const GOLD = '#f0c04e';       // 10 — 금박 앰버 (불꽃·획)
const GOLD_HI = '#fff3d0';    // 금박의 하이라이트(흰금)

// 불꽃 종류
const KINDS = {
    peony: { name: '모란', desc: '둥글게 한 번에 터진다', bonus: 0 },
    willow: { name: '수양버들', desc: '길게 늘어져 흘러내린다', bonus: 12 },
    mum: { name: '국화', desc: '큰 꽃이 사방으로 뻗는다', bonus: 20 },
    crackle: { name: '반짝이', desc: '잘게 부서져 깜빡인다', bonus: 6 },
    dud: { name: '불발', desc: '더 높이, 더 길게 그어 올리세요', bonus: 0 },
};

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const rand = (a, b) => a + Math.random() * (b - a);

const Flourish = () => {
    const [shells, setShells] = useState(SHELLS);
    const [score, setScore] = useState(0);
    const [phase, setPhase] = useState('ready');      // ready | flying | over
    const [last, setLast] = useState(null);            // { kind, rating }
    const [grade, setGrade] = useState(null);

    const canvasRef = useRef(null);
    const wrapRef = useRef(null);

    // 모든 가변 게임 상태는 ref (rAF가 리렌더 없이 매 프레임 읽고 씀)
    const g = useRef({
        w: 480, h: 600, dpr: 1,
        ground: 560,
        stars: [],
        stroke: null,          // 그리는 중: { pts:[{x,y,t}] }
        shell: null,           // 날아가는 중: { path:[{x,y}], i, kind, topY, dud }
        particles: [],
        smoke: [],
        phase: 'ready',
        shellsLeft: SHELLS,
        score: 0,
        kindsUsed: new Set(),
        duds: 0,
    });

    // React 상태로 밀어 올리기(이벤트/터짐 시점에만)
    const sync = () => {
        const s = g.current;
        setShells(s.shellsLeft);
        setScore(s.score);
        setPhase(s.phase);
    };

    useEffect(() => {
        const cv = canvasRef.current;
        const ctx = cv.getContext('2d');
        const s = g.current;

        const setup = () => {
            const rect = wrapRef.current.getBoundingClientRect();
            const w = clamp(rect.width, 280, 520);
            const h = Math.round(w * 1.28);
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            s.w = w; s.h = h; s.dpr = dpr;
            s.ground = h - 34;
            cv.width = w * dpr;
            cv.height = h * dpr;
            cv.style.width = `${w}px`;
            cv.style.height = `${h}px`;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            // 별을 상단에 흩뿌림(뼈빛)
            s.stars = Array.from({ length: 46 }).map(() => ({
                x: rand(0, w), y: rand(0, h * 0.74), r: rand(0.5, 1.4), a: rand(0.12, 0.5),
            }));
        };
        setup();

        // ── 손 궤적 → 불꽃 분류 ──
        const analyze = (pts) => {
            if (pts.length < 2) return { kind: 'dud', path: pts, topY: s.ground };
            let pathLen = 0;
            let topY = pts[0].y;
            for (let i = 1; i < pts.length; i += 1) {
                pathLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
                if (pts[i].y < topY) topY = pts[i].y;
            }
            const first = pts[0];
            const lastP = pts[pts.length - 1];
            const netLen = Math.hypot(lastP.x - first.x, lastP.y - first.y) || 1;
            const dur = Math.max(0.05, (lastP.t - first.t) / 1000);
            const speed = pathLen / dur;             // px/s
            const curl = pathLen / netLen;            // 굽이(1=곧게, 클수록 휘거나 되돌림)
            const rose = first.y - topY;              // 위로 얼마나 올라갔나

            // 불발: 너무 짧거나, 거의 위로 안 올라감
            if (pathLen < 70 || rose < 46) {
                return { kind: 'dud', path: pts, topY };
            }
            let kind = 'peony';
            if (curl > 1.5) kind = 'willow';
            else if (speed > 1600 && pathLen < 240) kind = 'crackle';
            else if (pathLen > 300 && speed < 680) kind = 'mum';
            return { kind, path: pts, topY };
        };

        // 궤적을 일정 간격으로 리샘플(포탄이 고르게 지나가도록)
        const resample = (pts, step = 7) => {
            if (pts.length < 2) return pts.map((p) => ({ x: p.x, y: p.y }));
            const out = [{ x: pts[0].x, y: pts[0].y }];
            let prev = pts[0];
            let acc = 0;
            for (let i = 1; i < pts.length; i += 1) {
                let cx = prev.x; let cy = prev.y;
                let seg = Math.hypot(pts[i].x - cx, pts[i].y - cy);
                const dirx = (pts[i].x - cx) / (seg || 1);
                const diry = (pts[i].y - cy) / (seg || 1);
                while (acc + seg >= step) {
                    const d = step - acc;
                    cx += dirx * d; cy += diry * d;
                    out.push({ x: cx, y: cy });
                    seg -= d; acc = 0;
                }
                acc += seg;
                prev = pts[i];
            }
            out.push({ x: pts[pts.length - 1].x, y: pts[pts.length - 1].y });
            return out;
        };

        // ── 불꽃 터뜨리기 ──
        const burst = (x, y, kind) => {
            const parts = s.particles;
            if (kind === 'crackle') {
                for (let i = 0; i < 46; i += 1) {
                    const a = rand(0, Math.PI * 2); const sp = rand(40, 150);
                    parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.5, 1), max: 1, g: 60, twk: true, w: rand(1, 2.2), line: false });
                }
            } else if (kind === 'willow') {
                for (let i = 0; i < 64; i += 1) {
                    const a = rand(-Math.PI * 0.9, -Math.PI * 0.1); const sp = rand(70, 210);
                    parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(1.4, 2.4), max: 2.4, g: 150, twk: false, w: rand(1.4, 2.6), line: true, len: rand(6, 14) });
                }
            } else if (kind === 'mum') {
                for (let i = 0; i < 92; i += 1) {
                    const a = (i / 92) * Math.PI * 2 + rand(-0.06, 0.06); const sp = rand(200, 300);
                    parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(1.1, 1.8), max: 1.8, g: 110, twk: false, w: rand(1.6, 2.8), line: true, len: rand(5, 10) });
                }
            } else { // peony
                for (let i = 0; i < 76; i += 1) {
                    const a = (i / 76) * Math.PI * 2 + rand(-0.05, 0.05); const sp = rand(150, 230);
                    parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.9, 1.5), max: 1.5, g: 120, twk: false, w: rand(1.8, 3), line: false });
                }
            }
            // 중심 섬광
            parts.push({ x, y, vx: 0, vy: 0, life: 0.3, max: 0.3, g: 0, twk: false, w: 16, line: false, flash: true });
        };

        // ── 발사 처리 ──
        const launch = (rawPts) => {
            const info = analyze(rawPts);
            s.shellsLeft -= 1;
            if (info.kind === 'dud') {
                s.duds += 1;
                // 포탄이 궤적 절반쯤 가다 꺼진다
                const path = resample(rawPts);
                s.shell = { path, i: 0, kind: 'dud', topY: info.topY, dud: true, cut: Math.floor(path.length * rand(0.3, 0.6)) };
            } else {
                const path = resample(rawPts);
                s.shell = { path, i: 0, kind: info.kind, topY: info.topY, dud: false };
            }
            s.phase = 'flying';
            setLast(null);
            sync();
        };

        // 발사가 끝나(터지거나 불발) 점수/상태 정산
        const settleBurst = (shell) => {
            if (shell.dud) {
                s.smoke.push({ x: shell.path[shell.cut].x, y: shell.path[shell.cut].y, r: 6, life: 1.2, max: 1.2 });
                setLast({ kind: 'dud', rating: 0 });
            } else {
                const rating = clamp((s.ground - shell.topY) / (s.h * 0.82), 0, 1);
                const base = Math.round(rating * 100);
                const add = base + KINDS[shell.kind].bonus + (s.kindsUsed.has(shell.kind) ? 0 : 25);
                s.kindsUsed.add(shell.kind);
                s.score += add;
                setLast({ kind: shell.kind, rating });
            }
            s.shell = null;
            if (s.shellsLeft <= 0) {
                // 아직 남은 입자/연기가 사라질 때까지 기다렸다 종료 처리는 ready 전환에서
                s.phase = 'ending';
            } else {
                s.phase = 'ready';
            }
            sync();
        };

        const finishShow = () => {
            s.phase = 'over';
            const variety = s.kindsUsed.size >= 4 ? 80 : s.kindsUsed.size >= 3 ? 50 : s.kindsUsed.size >= 2 ? 20 : 0;
            const total = s.score + variety;
            let txt;
            if (s.duds >= 4) txt = '연기만 자욱한 밤이었다';
            else if (total >= 900) txt = '온 하늘이 금빛 — 올해의 피날레';
            else if (total >= 640) txt = '환호가 터진다';
            else if (total >= 380) txt = '제법 쇼가 됐다';
            else txt = '조촐하지만, 한 해를 보냈다';
            setGrade({ total, variety, duds: s.duds, kinds: s.kindsUsed.size, txt });
            setPhase('over');
        };

        // ── 입력(포인터 궤적) ──
        const toLocal = (e) => {
            const rect = cv.getBoundingClientRect();
            return { x: e.clientX - rect.left, y: e.clientY - rect.top, t: performance.now() };
        };
        const onDown = (e) => {
            if (s.phase !== 'ready' || s.shellsLeft <= 0) return;
            cv.setPointerCapture?.(e.pointerId);
            const p = toLocal(e);
            s.stroke = { pts: [p] };
        };
        const onMove = (e) => {
            if (!s.stroke) return;
            const p = toLocal(e);
            const pts = s.stroke.pts;
            const prev = pts[pts.length - 1];
            if (Math.hypot(p.x - prev.x, p.y - prev.y) >= 3) pts.push(p);
        };
        const onUp = () => {
            if (!s.stroke) return;
            const pts = s.stroke.pts;
            s.stroke = null;
            launch(pts);
        };

        cv.addEventListener('pointerdown', onDown);
        cv.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);

        // ── 렌더 + 업데이트 루프 ──
        let raf = 0;
        let lastT = performance.now();
        const loop = (t) => {
            const dt = Math.min(0.05, (t - lastT) / 1000);
            lastT = t;
            const { w, h } = s;

            // 밤하늘 — 반투명으로 덮어 꼬리 잔상
            ctx.fillStyle = 'rgba(14,21,38,0.30)';
            ctx.fillRect(0, 0, w, h);

            // 별(뼈빛) 다시 그림(잔상에 안 지워지게)
            for (const st of s.stars) {
                ctx.globalAlpha = st.a;
                ctx.fillStyle = BONE;
                ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
            }
            ctx.globalAlpha = 1;

            // 지면 + 발사대(뼈빛)
            ctx.strokeStyle = 'rgba(216,205,180,0.5)';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(0, s.ground + 12); ctx.lineTo(w, s.ground + 12); ctx.stroke();
            ctx.fillStyle = 'rgba(216,205,180,0.6)';
            ctx.beginPath(); ctx.moveTo(w / 2 - 6, s.ground + 12); ctx.lineTo(w / 2 + 6, s.ground + 12); ctx.lineTo(w / 2, s.ground); ctx.closePath(); ctx.fill();

            // 그리는 중인 획(금박 리본)
            if (s.stroke && s.stroke.pts.length > 1) {
                const pts = s.stroke.pts;
                ctx.strokeStyle = GOLD;
                ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
                ctx.shadowColor = GOLD; ctx.shadowBlur = 8;
                ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
                for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
                ctx.stroke();
                ctx.shadowBlur = 0;
                // 손끝에 불씨
                const tip = pts[pts.length - 1];
                ctx.fillStyle = GOLD_HI;
                ctx.beginPath(); ctx.arc(tip.x, tip.y, 3.4, 0, Math.PI * 2); ctx.fill();
            }

            // 날아오르는 포탄 — 자기가 그려진 궤적을 그대로 따라감
            if (s.shell) {
                const sh = s.shell;
                const stepPerFrame = Math.max(1, Math.round((760 * dt) / 7)); // ≈760px/s
                sh.i += stepPerFrame;
                const end = sh.dud ? sh.cut : sh.path.length - 1;
                const idx = Math.min(sh.i, end);
                const p = sh.path[idx];
                // 지나온 꼬리
                ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.lineCap = 'round';
                ctx.shadowColor = GOLD; ctx.shadowBlur = 10;
                ctx.beginPath();
                const tail = Math.max(0, idx - 10);
                ctx.moveTo(sh.path[tail].x, sh.path[tail].y);
                for (let i = tail + 1; i <= idx; i += 1) ctx.lineTo(sh.path[i].x, sh.path[i].y);
                ctx.stroke();
                ctx.shadowBlur = 0;
                ctx.fillStyle = GOLD_HI;
                ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();

                if (sh.i >= end) {
                    if (!sh.dud) burst(p.x, p.y, sh.kind);
                    settleBurst(sh);
                }
            }

            // 입자
            const parts = s.particles;
            for (let i = parts.length - 1; i >= 0; i -= 1) {
                const p = parts[i];
                p.life -= dt;
                if (p.life <= 0) { parts.splice(i, 1); continue; }
                if (!p.flash) {
                    p.vy += p.g * dt;
                    p.vx *= 0.985; p.vy *= 0.985;
                    p.x += p.vx * dt; p.y += p.vy * dt;
                }
                const a = clamp(p.life / p.max, 0, 1);
                let alpha = a;
                if (p.twk) alpha = a * (0.4 + 0.6 * Math.random());
                ctx.globalAlpha = alpha;
                ctx.strokeStyle = GOLD; ctx.fillStyle = a > 0.6 ? GOLD_HI : GOLD;
                if (p.flash) {
                    ctx.globalAlpha = a * 0.9;
                    ctx.fillStyle = GOLD_HI;
                    ctx.beginPath(); ctx.arc(p.x, p.y, p.w * a + 2, 0, Math.PI * 2); ctx.fill();
                } else if (p.line) {
                    ctx.lineWidth = p.w;
                    const nx = p.vx; const ny = p.vy;
                    const m = Math.hypot(nx, ny) || 1;
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(p.x - (nx / m) * p.len, p.y - (ny / m) * p.len);
                    ctx.stroke();
                } else {
                    ctx.beginPath(); ctx.arc(p.x, p.y, p.w, 0, Math.PI * 2); ctx.fill();
                }
            }
            ctx.globalAlpha = 1;

            // 연기(불발) — 뼈빛 회백
            const smoke = s.smoke;
            for (let i = smoke.length - 1; i >= 0; i -= 1) {
                const sm = smoke[i];
                sm.life -= dt; sm.r += dt * 14; sm.y -= dt * 10;
                if (sm.life <= 0) { smoke.splice(i, 1); continue; }
                ctx.globalAlpha = clamp(sm.life / sm.max, 0, 1) * 0.34;
                ctx.fillStyle = BONE;
                ctx.beginPath(); ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2); ctx.fill();
            }
            ctx.globalAlpha = 1;

            // 쇼 종료: 남은 입자/연기 다 사라지면 결과
            if (s.phase === 'ending' && parts.length === 0 && smoke.length === 0) {
                finishShow();
            }

            raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);

        const onResize = () => setup();
        window.addEventListener('resize', onResize);

        return () => {
            cancelAnimationFrame(raf);
            cv.removeEventListener('pointerdown', onDown);
            cv.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onUp);
            window.removeEventListener('resize', onResize);
        };
    }, []);

    // 새 쇼
    const restart = () => {
        const s = g.current;
        s.shell = null; s.stroke = null; s.particles = []; s.smoke = [];
        s.phase = 'ready'; s.shellsLeft = SHELLS; s.score = 0;
        s.kindsUsed = new Set(); s.duds = 0;
        setLast(null); setGrade(null);
        setShells(SHELLS); setScore(0); setPhase('ready');
    };

    const lastKind = last ? KINDS[last.kind] : null;

    return (
        <LabShell
            title="Flourish"
            subtitle="밤하늘에 획을 그어 쏘아 올리는 새해 불꽃 — 그린 모양이 곧 불꽃이 된다"
            eyebrow="news · minigame · pointer trajectory"
            path="flourish"
        >
            <section className="fl-wrap" aria-label="새해 불꽃 쏘아 올리기">
                <div className="fl-hud">
                    <div className="fl-shells" aria-label={`남은 폭죽 ${shells}발`}>
                        {Array.from({ length: SHELLS }).map((_, i) => (
                            <span key={i} className={`fl-pip${i < shells ? ' on' : ''}`} />
                        ))}
                    </div>
                    <div className="fl-score k-mono">
                        <span className="fl-score-n">{score}</span>
                        <span className="fl-score-u">빛</span>
                    </div>
                </div>

                <div className="fl-stage" ref={wrapRef}>
                    <canvas ref={canvasRef} className="fl-canvas" />

                    {phase === 'ready' && shells === SHELLS && !last && (
                        <span className="fl-cue k-mono">하늘로 획을 그어 올리세요 ↑</span>
                    )}

                    {phase === 'over' && grade && (
                        <div className="fl-over" role="status">
                            <p className="fl-over-txt">{grade.txt}</p>
                            <p className="fl-over-sub k-mono">
                                빛 {grade.total} · 모양 {grade.kinds}종{grade.variety ? ` (+${grade.variety})` : ''}
                                {grade.duds ? ` · 불발 ${grade.duds}` : ''}
                            </p>
                            <button type="button" className="fl-btn" onClick={restart}>새 쇼</button>
                        </div>
                    )}
                </div>

                <div className="fl-readout" aria-live="polite">
                    {phase === 'over' ? (
                        <p className="fl-empty">한 해의 마지막 밤, 당신의 하늘이었다.</p>
                    ) : lastKind ? (
                        <p className={`fl-last${last.kind === 'dud' ? ' dud' : ''}`}>
                            <b>{lastKind.name}</b> · {lastKind.desc}
                        </p>
                    ) : (
                        <p className="fl-empty">곧게 · 휘게 · 톡 · 크게 — 긋는 모양마다 다른 불꽃이 핀다.</p>
                    )}
                </div>

                {phase !== 'over' && (
                    <button type="button" className="fl-btn ghost" onClick={restart}>처음부터</button>
                )}

                <section className="fl-read">
                    <h3>그린 획이 그대로 불꽃이 된다</h3>
                    <p>
                        연말이면 세계는 하늘로 불꽃을 쏘아 올린다. 여기선 손으로 밤하늘에 <b>획</b>을 긋는다.
                        쏘아 올린 불꽃은 당신이 그린 <b>그 궤적을 그대로 거슬러 올라</b>, 획의 끝에서 터진다.
                        높이 올릴수록 큰 점수, 너무 짧으면 <b>불발</b> — 연기만 남고 한 발을 날린다.
                    </p>
                    <p>
                        그리는 <b>모양</b>이 곧 불꽃의 성격이다. <b>곧게</b> 그으면 둥근 모란, <b>휘게</b> 그으면
                        늘어지는 수양버들, <b>톡</b> 빠르게 치면 잘게 부서지는 반짝이, <b>크고 느리게</b> 쓸면
                        사방으로 뻗는 국화. 서로 다른 모양을 많이 쓸수록 쇼가 풍성해진다.
                    </p>
                    <p className="fl-disc">
                        * 라이브러리 없이 손 궤적의 길이·속도·굽이(경로/직선 비율)만으로 네 종류를 가른다.
                        색은 셋뿐 — 밤 네이비·뼈빛 회백·금박 앰버로만 그린 자정의 연하장.
                    </p>
                </section>
            </section>
        </LabShell>
    );
};

export default Flourish;

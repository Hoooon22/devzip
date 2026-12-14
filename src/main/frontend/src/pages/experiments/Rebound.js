import React, { useCallback, useEffect, useRef, useState } from 'react';
import LabShell from '../../components/lab/LabShell';
import '../../styles/Rebound.css';

// REBOUND — 넘어뜨려도 다시 서는 오뚝이 (낡은 것 × 성향 테스트 × rAF 물리 × 버튼 3개 이하).
//   소재: 낡은 것 — 오뚝이(부도옹, 不倒翁). 밑이 무거워 아무리 밀어도 결국 다시 선다.
//   형식: 성향 테스트 — "쓰러지지 않는 것을 당신은 어떻게 다루나". 여섯 번 밀면 유형이 나온다.
//         질문·선택지가 없다. 미는 손버릇(세기·리듬) 자체가 답이 된다.
//   기술: requestAnimationFrame 물리 — 밑이 무거운 진자(복원 토크 -K·sinθ + 감쇠). 잡아
//         기울였다 놓으면 놓는 순간의 각속도(힘)를 안고 몇 번 흔들리다 선다. 엔진 없이 직접 적분.
//   제약: 버튼 3개 이하 — 어느 화면도 버튼은 최대 1개(놀이 중 "처음부터", 결과 "다시"). 조작은 오뚝이를 끄는 것뿐.
//
//   도전("이게 될까"): 밑 무거운 복원 진자를 손으로 적분해 "밀면 다시 서는" 감각을 세우고,
//     잡아 끄는 속도(세게/살살)와 "멎기 전에 또 미는가/다 멎기를 기다리는가"(몰아치기/뜸들이기)
//     두 축을 미는 손버릇에서만 읽어, 질문 한 줄 없이 네 유형으로 가르는 것.

const LW = 360;
const LH = 440;
const CX = 180;
const GROUND = 362;       // 오뚝이 접지(회전 피벗) y
const CAP = 1.14;         // 최대 기울기(통통한 밑동이 바닥에 걸리는 한계)
const K = 34;             // 복원 세기 → 고유 진동수
const DAMP = 2.4;         // 감쇠
const N = 6;              // 미는 횟수

// 밀 때 판정 임계값
const FORCE_HARD = 7;     // 평균 놓는 각속도 ≥ 이면 '세게'
const MOVE_TH_A = 0.08;   // 아직 흔들리는 중(각도)
const MOVE_TH_W = 0.6;    // 아직 흔들리는 중(각속도)

// 복고 완구/부도옹 팔레트 (60 상아 · 30 세피아 · 10 주홍)
const C = {
    paper: '#efe6d3',
    paper2: '#f6efe0',
    ink: '#2e2620',
    inkSoft: '#8a7a62',
    red: '#d8452e',
    redDeep: '#a9321c',
    cream: '#f3ead6',
    shadow: 'rgba(46,38,32,0.16)',
};

const TYPES = {
    hard_burst: {
        name: '파도',
        tag: 'RELENTLESS',
        line: '쓰러질 틈을 주지 않고 몰아친다.',
        b: '흔들리는 걸 보면 멈추질 못한다. 끝장을 봐야 직성이 풀리는 추진형.',
    },
    hard_wait: {
        name: '한 방',
        tag: 'ONE STRIKE',
        line: '세게 한 번, 그리고 완전히 멎을 때까지 지켜본다.',
        b: '결정은 굵고 짧게. 결과를 끝까지 확인하고 다음을 둔다. 결단·관망형.',
    },
    soft_burst: {
        name: '잔물결',
        tag: 'RIPPLE',
        line: '약하게, 그러나 쉼 없이 건드린다.',
        b: '큰 힘을 쓰지 않는다. 작은 손길을 쌓아 흐름을 만드는 지속형.',
    },
    soft_wait: {
        name: '외길',
        tag: 'PATIENT',
        line: '꼭 필요할 때 살짝 한 번, 나머지는 기다린다.',
        b: '서두르지 않는다. 오뚝이가 스스로 서기를 믿는 절제형.',
    },
};

const classify = (knocks) => {
    const avgForce = knocks.reduce((s, k) => s + k.speed, 0) / knocks.length;
    const movingRatio = knocks.filter((k) => k.moving).length / knocks.length;
    const f = avgForce >= FORCE_HARD ? 'hard' : 'soft';
    const r = movingRatio >= 0.5 ? 'burst' : 'wait';
    return {
        key: `${f}_${r}`,
        force: f,
        rhythm: r,
        avgForce,
        movingRatio,
        ...TYPES[`${f}_${r}`],
    };
};

const Rebound = () => {
    const canvasRef = useRef(null);
    const rafRef = useRef(0);
    const lastRef = useRef(0);
    const wRef = useRef(null);

    const [count, setCount] = useState(0);        // 지금까지 센 미는 횟수
    const [result, setResult] = useState(null);
    const phaseRef = useRef('play');               // play | result

    const build = () => ({
        theta: 0,
        omega: 0,
        grabbing: false,
        targetTheta: 0,
        maxAbs: 0,          // 이번 잡는 동안 최대 기울기
        grabMoving: false,  // 잡기 시작할 때 아직 흔들리고 있었나
        knocks: [],
        pulse: 0,           // 유휴 안내 맥동
        flash: 0,           // 센 순간 반짝임
    });

    const reset = useCallback(() => {
        const w = wRef.current;
        if (w) {
            w.theta = 0; w.omega = 0; w.grabbing = false;
            w.targetTheta = 0; w.maxAbs = 0; w.grabMoving = false;
            w.knocks = []; w.flash = 0;
        }
        phaseRef.current = 'play';
        setResult(null);
        setCount(0);
    }, []);

    // 포인터 → 논리 x → 목표 기울기
    const toTarget = (clientX) => {
        const canvas = canvasRef.current;
        if (!canvas) return 0;
        const rect = canvas.getBoundingClientRect();
        const lx = (clientX - rect.left) * (LW / rect.width);
        const t = Math.max(-1, Math.min(1, (lx - CX) / 180));
        return t * CAP;
    };

    const onDown = useCallback((e) => {
        if (phaseRef.current !== 'play') return;
        const w = wRef.current;
        if (!w) return;
        e.preventDefault();
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
        w.grabbing = true;
        w.maxAbs = Math.abs(w.theta);
        w.grabMoving = Math.abs(w.theta) > MOVE_TH_A || Math.abs(w.omega) > MOVE_TH_W;
        w.targetTheta = toTarget(e.clientX);
    }, []);

    const onMove = useCallback((e) => {
        const w = wRef.current;
        if (!w || !w.grabbing) return;
        w.targetTheta = toTarget(e.clientX);
    }, []);

    const onUp = useCallback((e) => {
        const w = wRef.current;
        if (!w || !w.grabbing) return;
        w.grabbing = false;
        try { e.currentTarget.releasePointerCapture(e.pointerId); } catch (err) { /* noop */ }
        // 유효한 밀기였나 — 충분히 기울였거나 놓는 순간 속도가 있을 때만 센다
        const speed = Math.abs(w.omega);
        if (w.maxAbs > 0.12 || speed > 1.2) {
            w.knocks.push({ speed, moving: w.grabMoving });
            w.flash = 1;
            const n = w.knocks.length;
            setCount(n);
            if (n >= N) {
                phaseRef.current = 'result';
                setResult(classify(w.knocks));
            }
        }
    }, []);

    // ── 물리 ──────────────────────────────────────────────
    const step = (dt) => {
        const w = wRef.current;
        w.pulse += dt;
        if (w.flash > 0) w.flash = Math.max(0, w.flash - dt * 3);

        if (w.grabbing) {
            // 잡는 동안엔 손가락을 따라 기울고, 그 변화율이 곧 각속도(= 놓을 때의 힘)
            const prev = w.theta;
            const nt = Math.max(-CAP, Math.min(CAP, w.targetTheta));
            const inst = (nt - prev) / Math.max(dt, 1 / 120);
            w.omega = 0.55 * w.omega + 0.45 * inst;
            w.theta = nt;
            w.maxAbs = Math.max(w.maxAbs, Math.abs(nt));
            return;
        }

        // 밑 무거운 진자: θ'' = -K·sinθ − DAMP·ω  (여러 번 적분)
        const sub = 4;
        const h = dt / sub;
        for (let i = 0; i < sub; i += 1) {
            const a = -K * Math.sin(w.theta) - DAMP * w.omega;
            w.omega += a * h;
            w.theta += w.omega * h;
            if (w.theta > CAP) { w.theta = CAP; w.omega = -Math.abs(w.omega) * 0.35; }
            if (w.theta < -CAP) { w.theta = -CAP; w.omega = Math.abs(w.omega) * 0.35; }
        }
    };

    // ── 그리기 ────────────────────────────────────────────
    const drawDoll = (ctx, theta) => {
        ctx.save();
        ctx.translate(CX, GROUND);
        ctx.rotate(theta);

        // 밑동(무거운 반구)
        ctx.fillStyle = C.red;
        ctx.beginPath();
        ctx.arc(0, -72, 72, 0, Math.PI * 2);
        ctx.fill();
        // 머리
        ctx.beginPath();
        ctx.arc(0, -150, 44, 0, Math.PI * 2);
        ctx.fill();

        // 바닥쪽 짙은 추(무게중심이 아래임을 보여줌)
        ctx.fillStyle = C.redDeep;
        ctx.beginPath();
        ctx.arc(0, -40, 72, Math.PI * 0.12, Math.PI * 0.88);
        ctx.fill();

        // 배에 둘린 크림 띠
        ctx.strokeStyle = C.cream;
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.arc(0, -72, 50, Math.PI * 0.08, Math.PI * 0.92);
        ctx.stroke();

        // 얼굴판
        ctx.fillStyle = C.cream;
        ctx.beginPath();
        ctx.arc(0, -150, 30, 0, Math.PI * 2);
        ctx.fill();

        // 눈
        ctx.fillStyle = C.ink;
        ctx.beginPath(); ctx.arc(-11, -154, 5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(11, -154, 5, 0, Math.PI * 2); ctx.fill();
        // 눈썹(살짝 올라간 완구 표정)
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-18, -166); ctx.lineTo(-6, -163); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(18, -166); ctx.lineTo(6, -163); ctx.stroke();
        // 입
        ctx.beginPath();
        ctx.arc(0, -142, 7, Math.PI * 0.12, Math.PI * 0.88);
        ctx.stroke();
        // 볼
        ctx.fillStyle = 'rgba(216,69,46,0.35)';
        ctx.beginPath(); ctx.arc(-22, -146, 5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(22, -146, 5, 0, Math.PI * 2); ctx.fill();

        // 외곽선
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, -72, 72, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, -150, 44, 0, Math.PI * 2); ctx.stroke();

        ctx.restore();
    };

    const draw = (ctx) => {
        const w = wRef.current;
        ctx.clearRect(0, 0, LW, LH);

        // 바닥
        ctx.strokeStyle = 'rgba(46,38,32,0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(26, GROUND + 2);
        ctx.lineTo(LW - 26, GROUND + 2);
        ctx.stroke();

        // 그림자(기울면 늘어지고 옆으로 밀림)
        const sx = CX + Math.sin(w.theta) * 60;
        const sw = 70 + Math.abs(Math.sin(w.theta)) * 40;
        ctx.fillStyle = C.shadow;
        ctx.beginPath();
        ctx.ellipse(sx, GROUND + 6, sw, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        // 유휴 안내 — 첫 밀기 전, 오뚝이 둘레에 맥동하는 테두리 + 미는 손짓 화살
        if (w.knocks.length === 0 && !w.grabbing && Math.abs(w.theta) < 0.02) {
            const p = (Math.sin(w.pulse * 3) + 1) / 2;
            ctx.strokeStyle = `rgba(216,69,46,${0.18 + p * 0.3})`;
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 7]);
            ctx.beginPath();
            ctx.arc(CX, GROUND - 96, 104 + p * 6, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            // 오른쪽에서 톡 미는 손짓 화살
            const ax = 300 - p * 10;
            ctx.strokeStyle = C.inkSoft;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(ax + 22, GROUND - 120);
            ctx.lineTo(ax, GROUND - 120);
            ctx.moveTo(ax + 8, GROUND - 128);
            ctx.lineTo(ax, GROUND - 120);
            ctx.lineTo(ax + 8, GROUND - 112);
            ctx.stroke();
        }

        // 센 순간 반짝임(얼굴 둘레)
        if (w.flash > 0) {
            ctx.strokeStyle = `rgba(216,69,46,${w.flash * 0.7})`;
            ctx.lineWidth = 3;
            const r = 50 + (1 - w.flash) * 30;
            ctx.save();
            ctx.translate(CX, GROUND);
            ctx.rotate(w.theta);
            ctx.beginPath();
            ctx.arc(0, -150, r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        drawDoll(ctx, w.theta);
    };

    // ── 루프 ──────────────────────────────────────────────
    useEffect(() => {
        const canvas = canvasRef.current;
        const dpr = window.devicePixelRatio || 1;
        canvas.width = LW * dpr;
        canvas.height = LH * dpr;
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);
        wRef.current = build();

        const loop = (ts) => {
            if (!lastRef.current) lastRef.current = ts;
            let dt = (ts - lastRef.current) / 1000;
            lastRef.current = ts;
            if (dt > 0.033) dt = 0.033;
            step(dt);
            draw(ctx);
            rafRef.current = requestAnimationFrame(loop);
        };
        rafRef.current = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(rafRef.current);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const done = count >= N;

    return (
        <LabShell
            title="Rebound"
            subtitle="넘어뜨려도 다시 서는 오뚝이 — 미는 손버릇이 당신을 말한다"
            eyebrow="old things · personality · rAF physics"
            path="rebound"
        >
            <section className="rb-wrap" aria-label="오뚝이 성향 테스트">
                <div className="rb-stage">
                    <div className="rb-pips" aria-hidden="true">
                        {Array.from({ length: N }).map((_, i) => (
                            <span key={i} className={`rb-pip ${i < count ? 'on' : ''}`} />
                        ))}
                    </div>

                    <canvas
                        ref={canvasRef}
                        className="rb-canvas"
                        onPointerDown={onDown}
                        onPointerMove={onMove}
                        onPointerUp={onUp}
                        onPointerCancel={onUp}
                        role="img"
                        aria-label="오뚝이 — 잡아서 끌었다 놓으면 흔들리다 다시 선다"
                    />

                    {!done && (
                        <p className="rb-hint">
                            {count === 0
                                ? '오뚝이를 잡아 끌었다 놓아보세요'
                                : `${N - count}번 더 — 당신 편한 대로 미세요`}
                        </p>
                    )}

                    {count > 0 && !done && (
                        <button type="button" className="rb-btn rb-ghost" onClick={reset}>
                            처음부터
                        </button>
                    )}
                </div>

                {done && result && (
                    <div className="rb-result" aria-live="polite">
                        <span className="rb-r-tag k-mono">{result.tag}</span>
                        <h2 className="rb-r-name">{result.name}</h2>
                        <p className="rb-r-line">{result.line}</p>
                        <p className="rb-r-b">{result.b}</p>
                        <div className="rb-axes" aria-hidden="true">
                            <div className="rb-axis">
                                <span className={result.force === 'soft' ? 'on' : ''}>살살</span>
                                <span className="rb-ax-bar"><i style={{ left: `${Math.min(100, (result.avgForce / 16) * 100)}%` }} /></span>
                                <span className={result.force === 'hard' ? 'on' : ''}>세게</span>
                            </div>
                            <div className="rb-axis">
                                <span className={result.rhythm === 'wait' ? 'on' : ''}>뜸들이기</span>
                                <span className="rb-ax-bar"><i style={{ left: `${Math.round(result.movingRatio * 100)}%` }} /></span>
                                <span className={result.rhythm === 'burst' ? 'on' : ''}>몰아치기</span>
                            </div>
                        </div>
                        <button type="button" className="rb-btn" onClick={reset}>
                            다시
                        </button>
                    </div>
                )}

                <section className="rb-read">
                    <h3>오뚝이는 왜 다시 설까</h3>
                    <p>
                        <b>오뚝이(부도옹, 不倒翁)</b>는 밑동에 무거운 추가 들어 있고 아래가 둥글다. 기울이면
                        <b> 무게중심이 접지점 바깥으로 밀려</b>, 중력이 다시 세우는 쪽으로 <b>복원 토크</b>를 만든다.
                        그래서 아무리 밀어도 몇 번 흔들리다 끝내 똑바로 선다 — 밑이 무거운 진자와 같은 원리다.
                    </p>
                    <p>
                        이 테스트엔 질문도 선택지도 없다. 오뚝이를 <b>잡아 끌었다 놓는 손버릇</b>만 읽는다. 놓는
                        순간의 <b>각속도</b>가 얼마나 센지(살살↔세게), 그리고 <b>아직 흔들리는 중에 또 미는지 / 완전히
                        멎기를 기다렸다 미는지</b>(몰아치기↔뜸들이기) — 두 축으로 네 유형이 갈린다.
                    </p>
                    <p className="rb-disc">
                        * 물리는 Matter.js 같은 엔진 없이 requestAnimationFrame 안에서 복원 토크(−K·sinθ)와 감쇠를
                        직접 적분한다. 유형은 재미로 보는 것이다.
                    </p>
                </section>
            </section>
        </LabShell>
    );
};

export default Rebound;

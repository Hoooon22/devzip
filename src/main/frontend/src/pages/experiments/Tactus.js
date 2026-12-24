import React, { useCallback, useEffect, useRef, useState } from 'react';
import LabShell from '../../components/lab/LabShell';
import '../../styles/Tactus.css';

// TACTUS — 손으로 찾는 박자 (감각 × 진짜 쓰는 도구 × SVG 애니메이션 × 60초 안에 끝나는 경험).
//   소재: 감각 — 박자/빠르기는 몸으로 "느끼는" 것이지 화면에 있는 게 아니다. 머릿속에 도는
//         노래의 템포, 걷는 리듬… 그 느껴지는 박자를 손끝으로 두드려(탭) 눈에 보이는 진자로 옮긴다.
//   형식: 진짜 쓰는 도구 — 음악가가 실제로 쓰는 탭 템포 메트로놈. 몇 번 두드리면 BPM과
//         이탈리아어 빠르기말이 잡힌다. (오늘의 축은 "생성기"였으나 — 뒤 주석 참고 — 한 칸 밀었다.)
//   기술: SVG 애니메이션 — 메첼식 메트로놈을 SVG로 그리고, rAF가 삼각함수(angle = A·sin φ)로
//         진자 각도를 매 프레임 갱신해 각 박에서 정확히 양끝에 닿게 흔든다. 물리 적분이 아니라
//         닫힌식 사인이라 템포를 바꿔도 위상이 끊기지 않는다. 소리는 쓰지 않는다 — "느끼던 박자를
//         눈으로 본다"가 이 실험의 전부라, 침묵하는 메트로놈이 곧 소재 그 자체다.
//   제약: 60초 안에 끝나는 경험 — 두드려서 템포가 잡히고 이름이 뜨기까지 몇 초. BPM은 곧
//         "1분(60초)에 몇 박" 이라, 60초가 이 도구의 눈금 단위가 된다.
//
//   도전("이게 될까"): 불규칙한 손두드림에서 템포를 깨끗이 뽑아내고(이상치 버리는 롤링 평균),
//     그 템포로 SVG 진자가 매 박마다 정확히 양끝에 닿게 흔들되, 계속 두드려 속도를 고쳐도
//     진자가 튀지 않고 매끈하게 빨라지고 느려지게 — 위상을 끊지 않고 주기만 바꾸는 것.

const VB_W = 260;
const VB_H = 320;
const PIVOT_X = 130;
const PIVOT_Y = 262;
const AMP = 15;              // 진자 최대 기울기(도)
const RESET_GAP = 2400;      // ms — 이보다 오래 쉬면 새 템포로 시작
const BPM_MIN = 40;
const BPM_MAX = 220;
const WEIGHT_TOP = 92;       // 느린 템포일수록 추가 위(피벗에서 멂)
const WEIGHT_BOT = 206;      // 빠를수록 추가 아래(피벗에 가까움)

// 이탈리아어 빠르기말 — 음악가가 실제로 읽는 "느껴지는" 어휘.
const MARKS = [
    { max: 60, it: 'Largo', ko: '아주 느리게' },
    { max: 76, it: 'Adagio', ko: '느리고 폭넓게' },
    { max: 108, it: 'Andante', ko: '걷는 빠르기' },
    { max: 120, it: 'Moderato', ko: '보통 빠르기' },
    { max: 168, it: 'Allegro', ko: '빠르고 경쾌하게' },
    { max: 200, it: 'Presto', ko: '매우 빠르게' },
    { max: 9999, it: 'Prestissimo', ko: '극히 빠르게' },
];
const markFor = (bpm) => MARKS.find((m) => bpm < m.max) || MARKS[MARKS.length - 1];

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

const Tactus = () => {
    const [bpm, setBpm] = useState(0);        // 0 = 아직 안 잡힘
    const [taps, setTaps] = useState(0);      // UI 힌트용 두드린 횟수

    // rAF / 로직이 읽는 가변 상태는 전부 ref (리렌더 없이 매 프레임 갱신)
    const stampsRef = useRef([]);             // 최근 탭 시각(ms)
    const lastTapRef = useRef(0);
    const periodRef = useRef(0);              // 한 박의 길이(초) = 60/bpm
    const runningRef = useRef(false);
    const phaseRef = useRef(Math.PI / 2);     // sin 위상 — π/2에서 +AMP(오른끝)

    const armRef = useRef(null);
    const lampLRef = useRef(null);
    const lampRRef = useRef(null);
    const bobGlowRef = useRef(null);
    const weightRef = useRef(null);

    // 추 위치(세로) — 템포에 따라 미끄러진다 (메첼식: 빠를수록 아래)
    const applyWeight = useCallback((b) => {
        if (!weightRef.current) return;
        const t = (clamp(b, BPM_MIN, BPM_MAX) - BPM_MIN) / (BPM_MAX - BPM_MIN);
        const y = WEIGHT_TOP + t * (WEIGHT_BOT - WEIGHT_TOP);
        weightRef.current.setAttribute('transform', `translate(0 ${y - 150})`);
    }, []);

    // 한 번 두드릴 때
    const onTap = useCallback(() => {
        const now = performance.now();
        const fresh = now - lastTapRef.current > RESET_GAP;
        lastTapRef.current = now;

        if (fresh) stampsRef.current = [];
        stampsRef.current.push(now);
        if (stampsRef.current.length > 7) stampsRef.current.shift();
        setTaps(stampsRef.current.length);

        const s = stampsRef.current;
        if (s.length < 2) {
            // 첫 탭 — 다운비트만 잡아두고 진자는 아직 멈춤
            phaseRef.current = Math.PI / 2;
            return;
        }

        // 연속 간격 → 이상치 버린 평균
        const gaps = [];
        for (let i = 1; i < s.length; i += 1) gaps.push(s[i] - s[i - 1]);
        let use = gaps;
        if (gaps.length >= 4) {
            const sorted = [...gaps].sort((a, b) => a - b);
            use = sorted.slice(1, -1); // 최소·최대 하나씩 버림
        }
        const avg = use.reduce((a, b) => a + b, 0) / use.length;
        const nextBpm = Math.round(clamp(60000 / avg, BPM_MIN, BPM_MAX));

        periodRef.current = 60 / nextBpm;
        setBpm(nextBpm);
        applyWeight(nextBpm);

        // 두 번째 탭(시퀀스 시작)에서만 위상을 양끝에 앵커 → 이후엔 매끈하게 속도만 바뀜
        if (s.length === 2) phaseRef.current = Math.PI / 2;
        runningRef.current = true;
    }, [applyWeight]);

    const reset = useCallback(() => {
        stampsRef.current = [];
        lastTapRef.current = 0;
        runningRef.current = false;
        periodRef.current = 0;
        phaseRef.current = Math.PI / 2;
        setBpm(0);
        setTaps(0);
        if (armRef.current) armRef.current.setAttribute('transform', `rotate(0 ${PIVOT_X} ${PIVOT_Y})`);
        if (lampLRef.current) lampLRef.current.setAttribute('opacity', '0');
        if (lampRRef.current) lampRRef.current.setAttribute('opacity', '0');
        if (bobGlowRef.current) bobGlowRef.current.setAttribute('opacity', '0');
    }, []);

    // rAF 루프 + Space 두드리기 (한 번만 바인딩, ref에서 읽음)
    useEffect(() => {
        let raf = 0;
        let last = performance.now();

        const loop = (t) => {
            const dt = Math.min(0.05, (t - last) / 1000);
            last = t;

            if (runningRef.current && periodRef.current > 0) {
                // 한 박 = 양끝에서 반대 양끝 = 위상 π 전진
                phaseRef.current += (dt / periodRef.current) * Math.PI;
                if (phaseRef.current > 1e6) phaseRef.current %= Math.PI * 2;
                const s = Math.sin(phaseRef.current);
                const angle = AMP * s;
                if (armRef.current) {
                    armRef.current.setAttribute('transform', `rotate(${angle.toFixed(3)} ${PIVOT_X} ${PIVOT_Y})`);
                }
                // 양끝에 닿을수록 그쪽 램프가 번쩍(^8로 날카롭게)
                const edge = Math.pow(Math.abs(s), 8);
                if (lampRRef.current) lampRRef.current.setAttribute('opacity', (s > 0 ? edge : 0).toFixed(3));
                if (lampLRef.current) lampLRef.current.setAttribute('opacity', (s < 0 ? edge : 0).toFixed(3));
                if (bobGlowRef.current) bobGlowRef.current.setAttribute('opacity', (edge * 0.9).toFixed(3));
            }
            raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);

        const onKey = (e) => {
            if (e.code === 'Space' || e.key === ' ') {
                e.preventDefault();
                if (!e.repeat) onTap();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener('keydown', onKey);
        };
    }, [onTap]);

    const mark = bpm ? markFor(bpm) : null;

    return (
        <LabShell
            title="Tactus"
            subtitle="느끼던 박자를 손끝으로 두드리면 — 눈으로 보는 메트로놈"
            eyebrow="senses · real tool · SVG animation"
            path="tactus"
        >
            <section className="tc-wrap" aria-label="탭 템포 메트로놈">
                <button
                    type="button"
                    className="tc-stage"
                    onPointerDown={(e) => { e.preventDefault(); onTap(); }}
                    aria-label="두드려서 박자를 잡으세요 — 클릭 또는 스페이스바"
                >
                    <svg className="tc-svg" viewBox={`0 0 ${VB_W} ${VB_H}`} role="img" aria-hidden="true">
                        {/* 몸통(호두나무 피라미드) */}
                        <polygon className="tc-body" points="52,288 208,288 156,44 104,44" />
                        <polygon className="tc-body-face" points="104,44 156,44 150,288 110,288" />
                        <rect className="tc-base" x="44" y="286" width="172" height="14" rx="3" />

                        {/* 정적 눈금(상아) — 진자 뒤 */}
                        <g className="tc-scale">
                            {Array.from({ length: 9 }).map((_, i) => {
                                const y = 96 + i * 16;
                                const wide = i % 2 === 0;
                                return (
                                    <line
                                        key={i}
                                        x1={PIVOT_X - (wide ? 16 : 9)}
                                        x2={PIVOT_X + (wide ? 16 : 9)}
                                        y1={y}
                                        y2={y}
                                    />
                                );
                            })}
                        </g>

                        {/* 양끝 박 램프(앰버) */}
                        <circle ref={lampLRef} className="tc-lamp" cx="70" cy="70" r="7" opacity="0" />
                        <circle ref={lampRRef} className="tc-lamp" cx="190" cy="70" r="7" opacity="0" />

                        {/* 진자 — 피벗을 축으로 회전 */}
                        <g ref={armRef} transform={`rotate(0 ${PIVOT_X} ${PIVOT_Y})`}>
                            <line className="tc-arm" x1={PIVOT_X} y1={PIVOT_Y} x2={PIVOT_X} y2="62" />
                            <circle className="tc-tip" cx={PIVOT_X} cy="60" r="4" />
                            {/* 미끄러지는 추(황동) — 템포에 따라 위아래 */}
                            <g ref={weightRef} transform="translate(0 0)">
                                <circle ref={bobGlowRef} className="tc-bob-glow" cx={PIVOT_X} cy="150" r="20" opacity="0" />
                                <rect className="tc-weight" x={PIVOT_X - 15} y="138" width="30" height="24" rx="3" />
                                <line className="tc-weight-line" x1={PIVOT_X - 9} x2={PIVOT_X + 9} y1="150" y2="150" />
                            </g>
                        </g>

                        {/* 피벗 캡(황동) */}
                        <circle className="tc-pivot" cx={PIVOT_X} cy={PIVOT_Y} r="8" />
                    </svg>

                    {bpm === 0 && (
                        <span className="tc-cue k-mono">
                            {taps === 1 ? 'TAP · TAP · TAP…' : 'TAP'}
                        </span>
                    )}
                </button>

                <div className="tc-readout" aria-live="polite">
                    {bpm === 0 ? (
                        <p className="tc-empty">머릿속 박자를 손끝으로 두드려 보세요 — 두 번이면 잡힙니다.</p>
                    ) : (
                        <>
                            <div className="tc-bpm">
                                <span className="tc-bpm-n k-mono">{bpm}</span>
                                <span className="tc-bpm-u k-mono">BPM</span>
                            </div>
                            <p className="tc-mark">
                                <b>{mark.it}</b> · {mark.ko}
                            </p>
                            <p className="tc-min k-mono">{`1분(60초)에 ${bpm}번`}</p>
                        </>
                    )}
                </div>

                <button type="button" className="tc-reset" onClick={reset}>
                    다시
                </button>

                <section className="tc-read">
                    <h3>박자는 느끼는 것, 화면엔 없다</h3>
                    <p>
                        빠르기는 귀와 몸으로 <b>느끼는</b> 감각이지 눈에 보이는 물건이 아니다. 머릿속에 도는
                        노래, 뛰는 걸음… 그 <b>느껴지는 박자</b>를 손끝으로 두드리면(탭 템포), 이 도구가
                        속도를 읽어 <b>흔들리는 진자</b>와 <b>BPM</b>으로 눈앞에 세워 놓는다.
                    </p>
                    <p>
                        <b>BPM</b>은 <b>beats per minute</b> — 1분(60초)에 몇 박인가다. 그래서 60초가 이
                        눈금의 단위다. 추는 메첼식 메트로놈처럼 <b>빠를수록 아래로</b> 미끄러진다(피벗에
                        가까울수록 짧은 진자, 빠른 박). 소리는 일부러 뺐다 — 느끼던 박자를 <b>눈으로</b> 보는
                        것이 전부라, 침묵하는 메트로놈이 곧 이 실험이다.
                    </p>
                    <p className="tc-disc">
                        * 두드린 간격에서 가장 크고 작은 하나를 버린 평균으로 템포를 잡고, 진자 각도는
                        rAF가 매 프레임 angle = {'15°·sin φ'} 로 갱신해 매 박마다 정확히 양끝에 닿게 한다.
                    </p>
                </section>
            </section>
        </LabShell>
    );
};

export default Tactus;

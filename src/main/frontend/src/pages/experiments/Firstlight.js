import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import LabShell from '../../components/lab/LabShell';
import '../../styles/Firstlight.css';

// FIRSTLIGHT — 새해 첫 해돋이 선.
//   해돋이 시각 = 720 − 4·(경도 + 시간각) − 균시차 (분, UTC) + 540 (KST).
//   시간각 = acos( cos(천정각)/(cosφ·cosδ) − tanφ·tanδ ), 천정각 = 90.833° + 0.0293°·√고도(m).
//   해수면에서 같은 순간 해가 뜨는 점을 이으면 선 하나가 되고, 그 선은 계절마다 기운다.
//   겨울엔 남쪽으로 갈수록 낮이 길어 선이 "남동쪽이 먼저"로 눕는다 — 그래서 더 동쪽인 호미곶이 간절곶에 진다.
//   node 검증(1월 1일): 독도 7:26 · 간절곶 7:31 · 호미곶 7:32 · 정동진 7:39 · 서울 7:47 (공표 시각과 일치),
//   천왕봉(1915m) 7:30:30으로 간절곶(7:31:08)보다 빠름. 춘분엔 호미곶, 하지엔 정동진이 해안 1등.

const RAD = Math.PI / 180;
const LON0 = 124.8;
const LON1 = 132.4;
const LAT0 = 32.9;
const LAT1 = 38.9;
const KX = 65;
const KY = 80;
const VW = (LON1 - LON0) * KX;
const VH = (LAT1 - LAT0) * KY;
const px = (lon) => (lon - LON0) * KX;
const py = (lat) => (LAT1 - lat) * KY;

const solar = (doy) => {
    const g = ((2 * Math.PI) / 365) * (doy - 1.1); // 한국의 해돋이 무렵
    const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g)
        - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g)
        - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g)
        - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    return { eq, dec };
};

const hourAngle = (dec, lat, alt) => {
    const zen = (90.833 + 0.0293 * Math.sqrt(alt)) * RAD;
    return Math.acos(Math.cos(zen) / (Math.cos(lat * RAD) * Math.cos(dec)) - Math.tan(lat * RAD) * Math.tan(dec)) / RAD;
};

// KST 기준 해돋이 시각(분)
const sunrise = (sun, lat, lon, alt) => 1260 - 4 * (lon + hourAngle(sun.dec, lat, alt)) - sun.eq;

const fmt = (m) => {
    const r = Math.round(m);
    return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`;
};

const dateLabel = (doy) => {
    const d = new Date(2027, 0, doy);
    return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};

// 약도(손으로 딴 남한 해안선) — 경도, 위도
const LAND = [
    [126.68, 37.95], [127.1, 38.28], [127.8, 38.32], [128.36, 38.61], [128.6, 38.1], [129.05, 37.65],
    [129.35, 37.1], [129.43, 36.6], [129.57, 36.05], [129.45, 35.6], [129.36, 35.36], [129.2, 35.15],
    [128.85, 35.05], [128.6, 34.85], [128.05, 34.9], [127.75, 34.7], [127.3, 34.5], [126.9, 34.4],
    [126.55, 34.3], [126.3, 34.6], [126.4, 35.0], [126.45, 35.6], [126.6, 35.95], [126.5, 36.4],
    [126.15, 36.75], [126.55, 37.0], [126.6, 37.45], [126.55, 37.75],
];
const LAND_PTS = LAND.map(([lon, lat]) => `${px(lon).toFixed(1)},${py(lat).toFixed(1)}`).join(' ');

// kind: coast(육지 해안) / isle(섬) / peak(산)
const SPOTS = [
    { name: '독도', lat: 37.24, lon: 131.87, alt: 0, kind: 'isle', side: 'end' },
    { name: '울릉도', lat: 37.5, lon: 130.87, alt: 0, kind: 'isle', side: 'end' },
    { name: '정동진', lat: 37.69, lon: 129.03, alt: 0, kind: 'coast', side: 'start' },
    { name: '호미곶', lat: 36.08, lon: 129.57, alt: 0, kind: 'coast', side: 'start' },
    { name: '간절곶', lat: 35.36, lon: 129.36, alt: 0, kind: 'coast', side: 'start' },
    { name: '성산일출봉', lat: 33.46, lon: 126.94, alt: 0, kind: 'isle', side: 'start' },
    { name: '땅끝', lat: 34.3, lon: 126.53, alt: 0, kind: 'coast', side: 'end' },
    { name: '지리산 천왕봉', lat: 35.34, lon: 127.73, alt: 1915, kind: 'peak', side: 'end' },
    { name: '한라산 백록담', lat: 33.36, lon: 126.53, alt: 1947, kind: 'peak', side: 'end' },
    { name: '서울 남산', lat: 37.55, lon: 126.99, alt: 262, kind: 'peak', side: 'end' },
];

const PRESETS = [
    { label: '새해 첫날', doy: 1 },
    { label: '춘분', doy: 80 },
    { label: '하지', doy: 172 },
    { label: '추분', doy: 266 },
];

const LATS = [];
for (let lat = LAT0; lat <= LAT1 + 0.01; lat += 0.5) LATS.push(lat);

const Firstlight = () => {
    const [doy, setDoy] = useState(1);
    const [frac, setFrac] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [useAlt, setUseAlt] = useState(true);
    const [pin, setPin] = useState({ lat: 36.35, lon: 127.38 });
    const [pinAlt, setPinAlt] = useState(0);

    useEffect(() => {
        if (!playing) return undefined;
        const id = setInterval(() => setFrac((f) => Math.min(1, f + 0.004)), 50);
        return () => clearInterval(id);
    }, [playing]);

    useEffect(() => {
        if (frac >= 1) setPlaying(false);
    }, [frac]);

    const sun = solar(doy);
    const corners = [[LAT0, LON0], [LAT0, LON1], [LAT1, LON0], [LAT1, LON1]].map(([la, lo]) => sunrise(sun, la, lo, 0));
    const tMin = Math.min(...corners) - 1;
    const tMax = Math.max(...corners) + 1;
    const t = tMin + frac * (tMax - tMin);

    // 해수면 해돋이 선: 시각 t에 막 해가 뜨는 경도(위도별)
    const line = LATS.map((lat) => [px((1260 - sun.eq - t) / 4 - hourAngle(sun.dec, lat, 0)), py(lat)]);
    const linePts = line.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const litPts = `${linePts} ${VW + 3000},0 ${VW + 3000},${VH}`;

    const rows = SPOTS.map((s) => ({ ...s, rise: sunrise(sun, s.lat, s.lon, useAlt ? s.alt : 0) }));
    const pinRise = sunrise(sun, pin.lat, pin.lon, pinAlt);
    const ranked = [...rows, { name: '내 자리', kind: 'pin', rise: pinRise }].sort((a, b) => a.rise - b.rise);
    const coastFirst = rows.filter((r) => r.kind === 'coast').sort((a, b) => a.rise - b.rise)[0];

    // 같은 경도에서 위도 1° 남쪽이 몇 분 먼저 뜨는가 (음수면 북쪽이 먼저)
    const tilt = 4 * (hourAngle(sun.dec, 35.5, 0) - hourAngle(sun.dec, 36.5, 0));
    const tiltText = Math.abs(tilt) < 0.15
        ? '오늘은 선이 거의 남북으로 선다 — 순수하게 동쪽일수록 먼저다.'
        : `오늘은 같은 경도에서 ${tilt > 0 ? '남쪽' : '북쪽'}으로 1° 갈 때마다 해가 ${Math.abs(tilt).toFixed(1)}분 먼저 뜬다 — 선이 ${tilt > 0 ? '남동쪽' : '북동쪽'}부터 닿게 눕는다.`;

    const pickDay = (d) => {
        setDoy(d);
        setFrac(0);
        setPlaying(false);
    };

    const onMap = (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const lon = LON0 + (((e.clientX - r.left) / r.width) * VW) / KX;
        const lat = LAT1 - (((e.clientY - r.top) / r.height) * VH) / KY;
        setPin({ lat, lon });
    };

    const land = (cls) => (
        <g className={cls}>
            <polygon points={LAND_PTS} />
            <ellipse cx={px(126.55)} cy={py(33.38)} rx={27} ry={14} />
            <circle cx={px(130.87)} cy={py(37.5)} r={4} />
            <circle cx={px(131.87)} cy={py(37.24)} r={2.5} />
        </g>
    );

    return (
        <LabShell
            title="FIRSTLIGHT"
            eyebrow="the sunrise line, tilted by the season"
            subtitle={'// 해는 동쪽 끝이 아니라, 기울어진 선이 먼저 닿는 곳에서 뜬다'}
            path="firstlight"
        >
            <section className="fli-wrap" aria-label="새해 첫 해돋이 선 실험">
                <Link to="/" className="fli-back">← 돌아가기</Link>

                <div className="fli-mission">
                    <b>실험</b> 시각을 밀어 <em>해돋이 선</em>이 한반도를 쓸고 지나가게 하라. 지도를 눌러 내 자리를 꽂고,
                    날짜와 높이를 바꿔 누가 먼저 해를 보는지 순위가 뒤집히는 걸 확인한다.
                </div>

                <div className="fli-board">
                    <div className="fli-clock">
                        <span className="fli-date">{dateLabel(doy)}</span>
                        <span className="fli-time">{fmt(t)}</span>
                        <span className="fli-unit">KST</span>
                    </div>
                    <svg
                        className="fli-map"
                        viewBox={`0 0 ${VW} ${VH}`}
                        onClick={onMap}
                        role="img"
                        aria-label="한반도 약도와 해돋이 선"
                    >
                        <defs>
                            <clipPath id="fli-lit"><polygon points={litPts} /></clipPath>
                        </defs>
                        <rect className="fli-sea" width={VW} height={VH} />
                        {land('fli-land')}
                        <g clipPath="url(#fli-lit)">
                            <rect className="fli-sea-lit" width={VW} height={VH} />
                            {land('fli-land-lit')}
                        </g>
                        <polyline className="fli-line" points={linePts} />
                        {rows.map((s) => {
                            const lit = t >= s.rise;
                            const x = px(s.lon);
                            const y = py(s.lat);
                            return (
                                <g key={s.name} className={lit ? 'fli-spot is-lit' : 'fli-spot'}>
                                    {s.kind === 'peak'
                                        ? <polygon points={`${x},${y - 6} ${x - 5.5},${y + 4} ${x + 5.5},${y + 4}`} />
                                        : <circle cx={x} cy={y} r={4.5} />}
                                    <text
                                        x={s.side === 'end' ? x - 9 : x + 9}
                                        y={y + 4}
                                        textAnchor={s.side}
                                    >
                                        {s.name}
                                    </text>
                                </g>
                            );
                        })}
                        <g className={t >= pinRise ? 'fli-pin is-lit' : 'fli-pin'}>
                            <rect x={px(pin.lon) - 6} y={py(pin.lat) - 6} width={12} height={12} />
                            <text x={px(pin.lon)} y={py(pin.lat) - 11} textAnchor="middle">내 자리</text>
                        </g>
                    </svg>
                    <p className="fli-cap">
                        선은 해수면 기준이다. 세모(산꼭대기)는 수평선 너머를 내려다보기 때문에 선이 닿기 전에 먼저 불이 켜진다.
                    </p>
                </div>

                <div className="fli-panel">
                    <div className="fli-row">
                        <button type="button" className="fli-btn fli-go" onClick={() => { if (frac >= 1) setFrac(0); setPlaying((p) => !p); }}>
                            {playing ? '■ 멈춤' : '▶ 해 띄우기'}
                        </button>
                        <label className="fli-slider">
                            <span>시각 {fmt(t)}</span>
                            <input
                                type="range"
                                min="0"
                                max="1"
                                step="0.002"
                                value={frac}
                                onChange={(e) => { setPlaying(false); setFrac(Number(e.target.value)); }}
                            />
                        </label>
                    </div>
                    <div className="fli-row">
                        {PRESETS.map((p) => (
                            <button
                                key={p.label}
                                type="button"
                                className={doy === p.doy ? 'fli-btn is-on' : 'fli-btn'}
                                onClick={() => pickDay(p.doy)}
                            >
                                {p.label}
                            </button>
                        ))}
                    </div>
                    <label className="fli-slider">
                        <span>날짜 {dateLabel(doy)}</span>
                        <input type="range" min="1" max="365" value={doy} onChange={(e) => pickDay(Number(e.target.value))} />
                    </label>
                    <label className="fli-slider">
                        <span>내 자리 높이 {pinAlt}m · 해돋이 {fmt(pinRise)}</span>
                        <input type="range" min="0" max="2000" step="50" value={pinAlt} onChange={(e) => setPinAlt(Number(e.target.value))} />
                    </label>
                    <label className="fli-check">
                        <input type="checkbox" checked={useAlt} onChange={(e) => setUseAlt(e.target.checked)} />
                        <span>산 높이 반영 (끄면 산도 해수면으로 계산)</span>
                    </label>
                </div>

                <div className="fli-panel">
                    <p className="fli-verdict">{tiltText}</p>
                    <p className="fli-verdict">
                        이날 육지 해안 1등은 <em>{coastFirst.name}</em> ({fmt(coastFirst.rise)}).
                    </p>
                    <ol className="fli-rank">
                        {ranked.map((r) => (
                            <li key={r.name} className={`${t >= r.rise ? 'is-lit' : ''} ${r.kind === 'pin' ? 'is-pin' : ''}`}>
                                <span className="fli-rank-name">{r.name}</span>
                                <span className="fli-rank-time">{fmt(r.rise)}</span>
                            </li>
                        ))}
                    </ol>
                </div>

                <div className="fli-note">
                    <b>왜 기울까</b> 해돋이 시각은 경도만으로 정해지지 않는다. 겨울엔 남쪽일수록 낮이 길어 같은 경도라도 남쪽이 먼저 밝는다.
                    그래서 새해 첫날엔 더 동쪽인 호미곶보다 남쪽의 간절곶이 먼저고, 여름이 되면 선이 반대로 누워 정동진이 앞선다.
                    높이도 한몫한다 — 높이 오를수록 수평선이 아래로 꺼져 해가 일찍 보인다. 지도는 손으로 딴 약도이며 시각은 지형·날씨를 뺀 천문 계산값이다.
                </div>
            </section>
        </LabShell>
    );
};

export default Firstlight;

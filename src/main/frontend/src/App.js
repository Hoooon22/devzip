import React, { useEffect } from 'react';
import { HelmetProvider } from 'react-helmet-async';
import './App.css';
import Main from "./pages/Main";
import Guestbook from "./pages/Guestbook";
import Joke from "./pages/Joke";
// import Lolpatch from "./pages/Lolpatch";
import ApiPage from './pages/ApiPage';
import Dashboard from './pages/Dashboard';
import TrendChat from './pages/TrendChat';
import ChatRoomPage from "./pages/ChatRoomPage";
import TraceBoard from './pages/traceboard/index.js';
import AccessLogs from './pages/AccessLogs';
import PhysicsQuiz from './pages/PhysicsQuiz';
import PhysicsLab from './pages/PhysicsLab';
import LiveChatListPage from "./pages/LiveChatListPage";
import LiveChatRoomPage from "./pages/LiveChatRoomPage";
import Hopperbox from './pages/Hopperbox';
import ChaoticMusicBox from './pages/ChaoticMusicBox';
import Conflux from './pages/Conflux';
import Chora from './pages/Chora';
import CommandStack from './pages/CommandStack';
import CommandStackDownload from './pages/CommandStackDownload';
import ApiExperiment from './pages/ApiExperiment';
import Library from './pages/Library';
import LabOrigins from './pages/LabOrigins';
import Constellation from './pages/Constellation';
import RestApi from './pages/experiments/RestApi';
import JsonApi from './pages/experiments/JsonApi';
import SoapApi from './pages/experiments/SoapApi';
import GrpcApi from './pages/experiments/GrpcApi';
import GraphQLApi from './pages/experiments/GraphQLApi';
import TippingPoint from './pages/experiments/TippingPoint';
import GhostFeed from './pages/experiments/GhostFeed';
import QubitLab from './pages/experiments/QubitLab';
import NostalgiaEngine from './pages/experiments/NostalgiaEngine';
import ContextWindow from './pages/experiments/ContextWindow';
import LatencyArena from './pages/experiments/LatencyArena';
import UncannyValley from './pages/experiments/UncannyValley';
import Murmuration from './pages/experiments/Murmuration';
import RubberBand from './pages/experiments/RubberBand';
import EdgeRun from './pages/experiments/EdgeRun';
import Lossy from './pages/experiments/Lossy';
import FanOut from './pages/experiments/FanOut';
import Tokenizer from './pages/experiments/Tokenizer';
import BreakingPoint from './pages/experiments/BreakingPoint';
import MovementLab from './pages/experiments/MovementLab';
import Diffusion from './pages/experiments/Diffusion';
import Mixture from './pages/experiments/Mixture';
import Interpolate from './pages/experiments/Interpolate';
import Speculative from './pages/experiments/Speculative';
import Eavesdrop from './pages/experiments/Eavesdrop';
import FeedRank from './pages/experiments/FeedRank';
import Quantize from './pages/experiments/Quantize';
import Reach from './pages/experiments/Reach';
import Synthetic from './pages/experiments/Synthetic';
import Islands from './pages/experiments/Islands';
import Converge from './pages/experiments/Converge';
import Throttle from './pages/experiments/Throttle';
import Evolve from './pages/experiments/Evolve';
import RealityGap from './pages/experiments/RealityGap';
import Quorum from './pages/experiments/Quorum';
import ConsistentHash from './pages/experiments/ConsistentHash';
import Retrieval from './pages/experiments/Retrieval';
import Attention from './pages/experiments/Attention';
import Pathfind from './pages/experiments/Pathfind';
import Bracket from './pages/experiments/Bracket';
import Lotto from './pages/experiments/Lotto';
import Thermal from './pages/experiments/Thermal';
import Grid from './pages/experiments/Grid';
import Crossflow from './pages/experiments/Crossflow';
import Spiking from './pages/experiments/Spiking';
import Merkle from './pages/experiments/Merkle';
import Bullwhip from './pages/experiments/Bullwhip';
import Kessler from './pages/experiments/Kessler';
import Kalman from './pages/experiments/Kalman';
import Biodegrade from './pages/experiments/Biodegrade';
import Terraform from './pages/experiments/Terraform';
import Slime from './pages/experiments/Slime';
import Ergosphere from './pages/experiments/Ergosphere';
import Arago from './pages/experiments/Arago';
import SlowLight from './pages/experiments/SlowLight';
import Sync from './pages/experiments/Sync';
import ReverseSprinkler from './pages/experiments/ReverseSprinkler';
import Bell from './pages/experiments/Bell';
import Deniable from './pages/experiments/Deniable';
import Criticality from './pages/experiments/Criticality';
import Desalinate from './pages/experiments/Desalinate';
import Radiant from './pages/experiments/Radiant';
import Syzygy from './pages/experiments/Syzygy';
import Drydown from './pages/experiments/Drydown';
import Wildcard from './pages/experiments/Wildcard';
import Sandpile from './pages/experiments/Sandpile';
import Pirouette from './pages/experiments/Pirouette';
import Steganos from './pages/experiments/Steganos';
import Montyhall from './pages/experiments/Montyhall';
import Myriad from './pages/experiments/Myriad';
import Cardinal from './pages/experiments/Cardinal';
import Placebo from './pages/experiments/Placebo';
import Blindtime from './pages/experiments/Blindtime';
import Airlock from './pages/experiments/Airlock';
import Stampede from './pages/experiments/Stampede';
import Swelter from './pages/experiments/Swelter';
import Scotoma from './pages/experiments/Scotoma';
import Confound from './pages/experiments/Confound';
import Crossbar from './pages/experiments/Crossbar';
import Coincide from './pages/experiments/Coincide';
import Slowlane from './pages/experiments/Slowlane';
import Timbre from './pages/experiments/Timbre';
import Cairn from './pages/experiments/Cairn';
import Standoff from './pages/experiments/Standoff';
import Overrun from './pages/experiments/Overrun';
import ZeroClick from './pages/experiments/ZeroClick';
import Tally from './pages/experiments/Tally';
import Ruleset from './pages/experiments/Ruleset';
import Malkkeut from './pages/experiments/Malkkeut';
import Denominator from './pages/experiments/Denominator';
import Matchstick from './pages/experiments/Matchstick';
import Mixtape from './pages/experiments/Mixtape';
import Fovea from './pages/experiments/Fovea';
import Apex from './pages/experiments/Apex';
import Grain from './pages/experiments/Grain';
import Songpyeon from './pages/experiments/Songpyeon';
import Brim from './pages/experiments/Brim';
import Waft from './pages/experiments/Waft';
import Tell from './pages/experiments/Tell';
import Cleave from './pages/experiments/Cleave';
import Palp from './pages/experiments/Palp';
import Hush from './pages/experiments/Hush';
import Dwindle from './pages/experiments/Dwindle';
import Trapdoor from './pages/experiments/Trapdoor';
import Rebound from './pages/experiments/Rebound';
import Tactus from './pages/experiments/Tactus';
import Flourish from './pages/experiments/Flourish';
import Slosh from './pages/experiments/Slosh';
import Firstlight from './pages/experiments/Firstlight';
import Toll from './pages/experiments/Toll';
import ViewportMeta from './components/ViewportMeta';
import RouteTracker from './components/traceboard/RouteTracker';
import PresencePing from './components/PresencePing';
import ProtectedRoute from './components/auth/ProtectedRoute';
import CommandPalette from './components/CommandPalette';
import { Routes, Route, BrowserRouter } from "react-router-dom";
import { initTracker } from './services/traceboard/tracker';
import Overview from './components/dashboard/views/Overview';
import SystemView from './components/dashboard/views/SystemView';

function App() {
  // 트래커 초기화
  useEffect(() => {
    // 트레이스보드 초기화
    initTracker({
      // 필요한 경우 설정 변경
      trackClicks: true,
      trackPageViews: true,
      trackScroll: true,
      trackForms: true
    });
    
    console.log('트레이스보드 트래커가 초기화되었습니다.');
  }, []);

  return (
    <HelmetProvider>
      <BrowserRouter>
        {/* 반응형 뷰포트 설정 컴포넌트 */}
        <ViewportMeta />
      
      {/* 라우트 추적 컴포넌트 */}
      <RouteTracker />

      {/* 실시간 접속자(presence) 하트비트 */}
      <PresencePing />

      <Routes>
        {/* 메인 페이지 */}
        <Route path="/" element={<Main />} /> 

        {/* 방명록 페이지 */}
        <Route path="/Guestbook" element={<Guestbook />} />

        {/* 농담 페이지 */}
        <Route path="/Joke" element={<Joke />} />

        {/* api 모음 페이지 */}
        <Route path="/apiPage" element={<ApiPage />} />

        {/* Dashboard 모음 페이지 - 관리자 전용 */}
        <Route 
          path="/dashboard"
          element={
            <ProtectedRoute requireAdmin={true}>
              <Dashboard />
            </ProtectedRoute>
          }
        >
          <Route index element={<Overview />} />
          <Route path="system" element={<SystemView />} />
        </Route>
        
        {/* TraceBoard 로그 대시보드 페이지 - 관리자 전용 */}
        <Route
          path="/traceboard"
          element={
            <ProtectedRoute requireAdmin={true}>
              <TraceBoard />
            </ProtectedRoute>
          }
        />

        {/* 접근 로그 페이지 - 관리자 전용 */}
        <Route
          path="/access-logs"
          element={
            <ProtectedRoute requireAdmin={true}>
              <AccessLogs />
            </ProtectedRoute>
          }
        />

        {/* Trend 채팅 페이지 */}
        <Route path="/trendchat" element={<TrendChat />} />
        <Route path="/chat/:roomId" element={<ChatRoomPage />} />

        {/* 실시간 채팅 페이지 */}
        <Route 
          path="/livechat" 
          element={
            <ProtectedRoute>
              <LiveChatListPage />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/livechat/:roomId" 
          element={
            <ProtectedRoute>
              <LiveChatRoomPage />
            </ProtectedRoute>
          } 
        />

        {/* 물리 퀴즈 페이지 */}
        <Route path="/physics-quiz" element={<PhysicsQuiz />} />

        {/* 물리 엔진 놀이터 */}
        <Route path="/physics-lab" element={<PhysicsLab />} />

        {/* Hopperbox 페이지 - 로그인 필수 */}
        <Route
          path="/hopperbox"
          element={
            <ProtectedRoute>
              <Hopperbox />
            </ProtectedRoute>
          }
        />

        {/* 카오틱 뮤직박스 페이지 - 로그인 필수 */}
        <Route
          path="/chaotic-music-box"
          element={
            <ProtectedRoute>
              <ChaoticMusicBox />
            </ProtectedRoute>
          }
        />

        {/* Conflux 소개 페이지 */}
        <Route path="/conflux" element={<Conflux />} />

        {/* Chora 소개 페이지 */}
        <Route path="/chora" element={<Chora />} />

        {/* Command Stack 소개 및 다운로드 페이지 */}
        <Route path="/commandstack" element={<CommandStack />} />
        <Route path="/commandstack/download" element={<CommandStackDownload />} />

        {/* API 실험실 페이지 */}
        <Route path="/api-experiment" element={<ApiExperiment />} />
        <Route path="/api-experiment/rest" element={<RestApi />} />
        <Route path="/api-experiment/json" element={<JsonApi />} />
        <Route path="/api-experiment/soap" element={<SoapApi />} />
        <Route path="/api-experiment/grpc" element={<GrpcApi />} />
        <Route path="/api-experiment/graphql" element={<GraphQLApi />} />
        <Route path="/tipping-point" element={<TippingPoint />} />
        <Route path="/ghost-feed" element={<GhostFeed />} />
        <Route path="/qubit-lab" element={<QubitLab />} />
        <Route path="/nostalgia-engine" element={<NostalgiaEngine />} />
        <Route path="/context-window" element={<ContextWindow />} />
        <Route path="/latency-arena" element={<LatencyArena />} />
        <Route path="/uncanny-valley" element={<UncannyValley />} />
        <Route path="/murmuration" element={<Murmuration />} />
        <Route path="/rubber-band" element={<RubberBand />} />
        <Route path="/edge-run" element={<EdgeRun />} />
        <Route path="/lossy" element={<Lossy />} />
        <Route path="/fan-out" element={<FanOut />} />
        <Route path="/tokenizer" element={<Tokenizer />} />
        <Route path="/breaking-point" element={<BreakingPoint />} />
        <Route path="/movement-lab" element={<MovementLab />} />
        <Route path="/diffusion" element={<Diffusion />} />
        <Route path="/mixture" element={<Mixture />} />
        <Route path="/interpolate" element={<Interpolate />} />
        <Route path="/speculative" element={<Speculative />} />
        <Route path="/eavesdrop" element={<Eavesdrop />} />
        <Route path="/feed-rank" element={<FeedRank />} />
        <Route path="/quantize" element={<Quantize />} />
        <Route path="/reach" element={<Reach />} />
        <Route path="/synthetic" element={<Synthetic />} />
        <Route path="/islands" element={<Islands />} />
        <Route path="/converge" element={<Converge />} />
        <Route path="/throttle" element={<Throttle />} />
        <Route path="/evolve" element={<Evolve />} />
        <Route path="/reality-gap" element={<RealityGap />} />
        <Route path="/quorum" element={<Quorum />} />
        <Route path="/consistent-hash" element={<ConsistentHash />} />
        <Route path="/retrieval" element={<Retrieval />} />
        <Route path="/attention" element={<Attention />} />
        <Route path="/pathfind" element={<Pathfind />} />
        <Route path="/bracket" element={<Bracket />} />
        <Route path="/lotto" element={<Lotto />} />
        <Route path="/thermal" element={<Thermal />} />
        <Route path="/grid" element={<Grid />} />
        <Route path="/crossflow" element={<Crossflow />} />
        <Route path="/spiking" element={<Spiking />} />
        <Route path="/merkle" element={<Merkle />} />
        <Route path="/bullwhip" element={<Bullwhip />} />
        <Route path="/kessler" element={<Kessler />} />
        <Route path="/kalman" element={<Kalman />} />
        <Route path="/biodegrade" element={<Biodegrade />} />
        <Route path="/terraform" element={<Terraform />} />
        <Route path="/slime" element={<Slime />} />
        <Route path="/ergosphere" element={<Ergosphere />} />
        <Route path="/arago" element={<Arago />} />
        <Route path="/slow-light" element={<SlowLight />} />
        <Route path="/sync" element={<Sync />} />
        <Route path="/reverse-sprinkler" element={<ReverseSprinkler />} />
        <Route path="/bell" element={<Bell />} />
        <Route path="/deniable" element={<Deniable />} />
        <Route path="/criticality" element={<Criticality />} />
        <Route path="/desalinate" element={<Desalinate />} />
        <Route path="/radiant" element={<Radiant />} />
        <Route path="/syzygy" element={<Syzygy />} />
        <Route path="/drydown" element={<Drydown />} />
        <Route path="/wildcard" element={<Wildcard />} />
        <Route path="/sandpile" element={<Sandpile />} />
        <Route path="/pirouette" element={<Pirouette />} />
        <Route path="/steganos" element={<Steganos />} />
        <Route path="/montyhall" element={<Montyhall />} />
        <Route path="/myriad" element={<Myriad />} />
        <Route path="/cardinal" element={<Cardinal />} />
        <Route path="/placebo" element={<Placebo />} />
        <Route path="/blindtime" element={<Blindtime />} />
        <Route path="/airlock" element={<Airlock />} />
        <Route path="/stampede" element={<Stampede />} />
        <Route path="/swelter" element={<Swelter />} />
        <Route path="/scotoma" element={<Scotoma />} />
        <Route path="/confound" element={<Confound />} />
        <Route path="/crossbar" element={<Crossbar />} />
        <Route path="/coincide" element={<Coincide />} />
        <Route path="/slowlane" element={<Slowlane />} />
        <Route path="/timbre" element={<Timbre />} />
        <Route path="/cairn" element={<Cairn />} />
        <Route path="/standoff" element={<Standoff />} />
        <Route path="/overrun" element={<Overrun />} />
        <Route path="/zero-click" element={<ZeroClick />} />
        <Route path="/tally" element={<Tally />} />
        <Route path="/ruleset" element={<Ruleset />} />
        <Route path="/malkkeut" element={<Malkkeut />} />
        <Route path="/denominator" element={<Denominator />} />
        <Route path="/matchstick" element={<Matchstick />} />
        <Route path="/mixtape" element={<Mixtape />} />
        <Route path="/fovea" element={<Fovea />} />
        <Route path="/apex" element={<Apex />} />
        <Route path="/grain" element={<Grain />} />
        <Route path="/songpyeon" element={<Songpyeon />} />
        <Route path="/brim" element={<Brim />} />
        <Route path="/waft" element={<Waft />} />
        <Route path="/tell" element={<Tell />} />
        <Route path="/cleave" element={<Cleave />} />
        <Route path="/palp" element={<Palp />} />
        <Route path="/hush" element={<Hush />} />
        <Route path="/dwindle" element={<Dwindle />} />
        <Route path="/trapdoor" element={<Trapdoor />} />
        <Route path="/rebound" element={<Rebound />} />
        <Route path="/tactus" element={<Tactus />} />
        <Route path="/flourish" element={<Flourish />} />
        <Route path="/slosh" element={<Slosh />} />
        <Route path="/firstlight" element={<Firstlight />} />
        <Route path="/toll" element={<Toll />} />

        {/* 자료실 페이지 */}
        <Route path="/library" element={<Library />} />
        <Route path="/lab-origins" element={<LabOrigins />} />

        {/* 실험 별자리 맵 */}
        <Route path="/constellation" element={<Constellation />} />

        {/* 롤 패치노트 페이지 */}
        {/* <Route path="/Lolpatch" element={<Lolpatch />} /> */}

        </Routes>

        {/* 전역 명령 팔레트 (Cmd/Ctrl+K) */}
        <CommandPalette />
      </BrowserRouter>
    </HelmetProvider>
  );
}

export default App;

import React, { useState } from 'react';
import { Scale, Smartphone, Users, Volume2, VolumeX } from 'lucide-react';
import { useParty } from './context/PartyContext';
import { PartyProvider } from './context/PartyProvider';
import { useRoom } from './context/RoomContext';
import { RoomProvider } from './context/RoomProvider';
import type { GameId } from './types/party';
import { GameHub } from './components/GameHub';
import { PlayersModal } from './components/PlayersModal';
import { PunishmentModal } from './components/PunishmentModal';
import { RoomGate } from './components/RoomGate';
import { RoomShell } from './components/RoomShell';
import { OhanaGame } from './games/OhanaGame';
import { SpyfallGame } from './games/SpyfallGame';
import { TruthOrDareGame } from './games/TruthOrDareGame';
import { NeverHaveIEverGame } from './games/NeverHaveIEverGame';
import { MostLikelyGame } from './games/MostLikelyGame';
import { TimeBombGame } from './games/TimeBombGame';
import { PartyWheelGame } from './games/PartyWheelGame';
import { soundEngine } from './utils/sound';

function readRoomCodeFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') ?? '').replace(/\D/g, '').slice(0, 4);
  } catch {
    return '';
  }
}

const PartyAppShell: React.FC = () => {
  const {
    players,
    soundEnabled,
    toggleSound,
    activePunishmentEmoji,
    activePunishmentLabel,
  } = useParty();

  const { room } = useRoom();

  const [initialUrlCode] = useState<string>(() => readRoomCodeFromUrl());
  const [viewMode, setViewMode] = useState<'local' | 'room-gate'>(() =>
    readRoomCodeFromUrl() ? 'room-gate' : 'local'
  );
  const [activeGame, setActiveGame] = useState<GameId>('hub');
  const [playersModalOpen, setPlayersModalOpen] = useState(false);
  const [punishmentModalOpen, setPunishmentModalOpen] = useState(false);

  const inActiveRoom = Boolean(room);

  const goHome = () => {
    setViewMode('local');
    setActiveGame('hub');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openGame = (id: GameId) => {
    setViewMode('local');
    setActiveGame(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openRoomMode = () => {
    setViewMode('room-gate');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="app-shell">
      <header className="top-nav">
        <div className="top-nav-inner">
          <button
            type="button"
            className="brand-btn"
            onClick={() => {
              soundEngine.playTap();
              if (!inActiveRoom) goHome();
            }}
            aria-label="WONG TAEK รวมเกมวงเหล้า"
          >
            <span className="brand-badge" aria-hidden="true">
              🍻
            </span>
            <span>
              <span className="brand-title">WONG TAEK วงแตก</span>
              <span className="brand-sub">
                {inActiveRoom
                  ? `โหมดห้องออนไลน์ #${room?.code}`
                  : 'ไพ่โอฮาน่า & รวมเกมปาร์ตี้ 7 เกม'}
              </span>
            </span>
          </button>

          <nav className="nav-controls" aria-label="ตั้งค่าวงและห้อง">
            {!inActiveRoom ? (
              <>
                <button
                  type="button"
                  className="nav-pill nav-pill-cyan"
                  onClick={() => {
                    soundEngine.playTap();
                    openRoomMode();
                  }}
                >
                  <Smartphone size={15} aria-hidden="true" />
                  <span>ห้องหลายเครื่อง</span>
                </button>

                <button
                  type="button"
                  className="nav-pill nav-pill-amber"
                  onClick={() => {
                    soundEngine.playTap();
                    setPunishmentModalOpen(true);
                  }}
                  title={`โหมดบทลงโทษ: ${activePunishmentLabel}`}
                >
                  <Scale size={15} aria-hidden="true" />
                  <span aria-hidden="true">{activePunishmentEmoji}</span>
                  <span>บทลงโทษ</span>
                </button>

                <button
                  type="button"
                  className="nav-pill"
                  onClick={() => {
                    soundEngine.playTap();
                    setPlayersModalOpen(true);
                  }}
                >
                  <Users size={15} aria-hidden="true" />
                  <span>ในวง {players.length} คน</span>
                </button>
              </>
            ) : null}

            <button
              type="button"
              className="nav-pill icon-only"
              onClick={toggleSound}
              aria-label={soundEnabled ? 'ปิดเสียงเอฟเฟกต์' : 'เปิดเสียงเอฟเฟกต์'}
              title={soundEnabled ? 'เสียงเอฟเฟกต์: เปิด' : 'เสียงเอฟเฟกต์: ปิด'}
            >
              {soundEnabled ? (
                <Volume2 size={17} aria-hidden="true" />
              ) : (
                <VolumeX size={17} aria-hidden="true" />
              )}
            </button>
          </nav>
        </div>
      </header>

      <main className="main-stage">
        {inActiveRoom ? (
          <RoomShell />
        ) : viewMode === 'room-gate' ? (
          <RoomGate initialRoomCode={initialUrlCode} onBack={goHome} />
        ) : (
          <>
            {activeGame === 'hub' ? (
              <GameHub
                onSelectGame={openGame}
                onOpenPlayers={() => setPlayersModalOpen(true)}
                onOpenPunishment={() => setPunishmentModalOpen(true)}
                onOpenRoomMode={openRoomMode}
              />
            ) : null}
            {activeGame === 'ohana' ? <OhanaGame onBack={goHome} /> : null}
            {activeGame === 'spyfall' ? <SpyfallGame onBack={goHome} /> : null}
            {activeGame === 'truth-or-dare' ? <TruthOrDareGame onBack={goHome} /> : null}
            {activeGame === 'never-have-i-ever' ? <NeverHaveIEverGame onBack={goHome} /> : null}
            {activeGame === 'most-likely' ? <MostLikelyGame onBack={goHome} /> : null}
            {activeGame === 'time-bomb' ? <TimeBombGame onBack={goHome} /> : null}
            {activeGame === 'party-wheel' ? <PartyWheelGame onBack={goHome} /> : null}
          </>
        )}
      </main>

      <PlayersModal open={playersModalOpen} onClose={() => setPlayersModalOpen(false)} />
      <PunishmentModal open={punishmentModalOpen} onClose={() => setPunishmentModalOpen(false)} />
    </div>
  );
};

export function App() {
  return (
    <PartyProvider>
      <RoomProvider>
        <PartyAppShell />
      </RoomProvider>
    </PartyProvider>
  );
}

export default App;

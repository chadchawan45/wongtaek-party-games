import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Crown, Users, Volume2, VolumeX } from 'lucide-react';
import { useParty } from './context/PartyContext';
import { PartyProvider } from './context/PartyProvider';
import { useRoom } from './context/RoomContext';
import { RoomProvider } from './context/RoomProvider';
import { useVip } from './context/VipContext';
import { VipProvider } from './context/VipProvider';
import type { PublicAdBanner } from './types/admin';
import type { GameId } from './types/party';
import type { RoomGameId } from './types/room';
import { GameHub } from './components/GameHub';
import { AdminDashboard } from './components/AdminDashboard';
import { InGameInterstitialAd } from './components/InGameInterstitialAd';
import { InGameStickyAd } from './components/InGameStickyAd';
import { InfoPages, type InfoPageId } from './components/InfoPages';
import { PlayersModal } from './components/PlayersModal';
import { PunishmentModal } from './components/PunishmentModal';
import { PartyBackdrop } from './components/PartyBackdrop';
import { PunishmentIcon } from './components/PartyGraphics';
import { RoomGate } from './components/RoomGate';
import { RoomShell } from './components/RoomShell';
import { ShareButton } from './components/ShareButton';
import { VipModal } from './components/VipModal';
import { VipStorePage } from './components/VipStorePage';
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

function readInfoPageFromPath(): InfoPageId | null {
  try {
    const p = window.location.pathname.replace(/\/+$/, '');
    if (p === '/guide') return 'guide';
    if (p === '/privacy') return 'privacy';
    if (p === '/terms') return 'terms';
    if (p === '/about') return 'about';
  } catch {
    // Ignore
  }
  return null;
}

function isAdminPath(): boolean {
  try {
    return window.location.pathname.replace(/\/+$/, '') === '/admin';
  } catch {
    return false;
  }
}

function isVipStorePath(): boolean {
  try {
    return window.location.pathname.replace(/\/+$/, '') === '/vip';
  } catch {
    return false;
  }
}

const PartyAppShell: React.FC = () => {
  const { soundEnabled, toggleSound, punishment, players } = useParty();
  const { room } = useRoom();
  const { isVip, siteConfig, adBanners, openVipModal } = useVip();

  const [initialUrlCode] = useState<string>(() => readRoomCodeFromUrl());
  const [infoPage, setInfoPage] = useState<InfoPageId | null>(() => readInfoPageFromPath());
  const [adminView, setAdminView] = useState<boolean>(() => isAdminPath());
  const [vipStoreView, setVipStoreView] = useState<boolean>(() => isVipStorePath());
  const [viewMode, setViewMode] = useState<'local' | 'room-gate'>(() =>
    readRoomCodeFromUrl() ? 'room-gate' : 'local'
  );
  const [activeGame, setActiveGame] = useState<GameId>('hub');
  const [playersModalOpen, setPlayersModalOpen] = useState(false);
  const [punishmentModalOpen, setPunishmentModalOpen] = useState(false);
  const [interstitialBanner, setInterstitialBanner] = useState<PublicAdBanner | null>(null);

  const lastInterstitialAtRef = useRef<number>(0);
  const interstitialIndexRef = useRef<number>(0);
  const hasPlayedGameRef = useRef<boolean>(false);
  const prevRoomGameRef = useRef<RoomGameId | null>(null);

  useEffect(() => {
    const onPopState = () => {
      setInfoPage(readInfoPageFromPath());
      setAdminView(isAdminPath());
      setVipStoreView(isVipStorePath());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const inActiveRoom = Boolean(room);
  const isAtHome =
    !inActiveRoom &&
    !adminView &&
    !vipStoreView &&
    !infoPage &&
    viewMode === 'local' &&
    activeGame === 'hub';

  const isPlayingLocalGame =
    !inActiveRoom &&
    !adminView &&
    !vipStoreView &&
    !infoPage &&
    viewMode === 'local' &&
    activeGame !== 'hub';

  const isPlayingRoomGame = Boolean(inActiveRoom && room && room.activeGame !== 'lobby');
  const isPlayingAnyGame = isPlayingLocalGame || isPlayingRoomGame;

  const adsSuppressedByVip =
    isVip || Boolean(inActiveRoom && room?.isVip && siteConfig.adHideForRoomVip);

  const gameBanners = useMemo(
    () => adBanners.filter((b) => b.placement === 'all' || b.placement === 'game'),
    [adBanners]
  );

  const showStickyInGameAd =
    isPlayingAnyGame && siteConfig.adStickyInGame && !adsSuppressedByVip && gameBanners.length > 0;

  const maybeShowInterstitial = useCallback(() => {
    if (!siteConfig.adInterstitialEnabled || adsSuppressedByVip || gameBanners.length === 0) {
      return;
    }
    const now = Date.now();
    const cooldownMs = Math.max(15, siteConfig.adInterstitialCooldownSec) * 1000;
    if (lastInterstitialAtRef.current > 0 && now - lastInterstitialAtRef.current < cooldownMs) {
      return;
    }
    lastInterstitialAtRef.current = now;
    const picked = gameBanners[interstitialIndexRef.current % gameBanners.length];
    interstitialIndexRef.current += 1;
    if (picked) {
      setInterstitialBanner(picked);
    }
  }, [
    siteConfig.adInterstitialEnabled,
    siteConfig.adInterstitialCooldownSec,
    adsSuppressedByVip,
    gameBanners,
  ]);

  // Trigger interstitial break card smoothly when a synced room finishes or switches games
  useEffect(() => {
    const currentRoomGame = room?.activeGame ?? null;
    const prevRoomGame = prevRoomGameRef.current;
    prevRoomGameRef.current = currentRoomGame;

    if (prevRoomGame && prevRoomGame !== 'lobby' && currentRoomGame && prevRoomGame !== currentRoomGame) {
      const id = window.setTimeout(() => {
        maybeShowInterstitial();
      }, 0);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [room?.activeGame, maybeShowInterstitial]);

  const setUrlPath = (path: string) => {
    try {
      if (window.location.pathname !== path) {
        window.history.pushState(null, '', path);
      }
    } catch {
      // Ignore history errors
    }
  };

  const goHome = () => {
    const wasPlayingLocalGame = isPlayingLocalGame;
    setAdminView(false);
    setVipStoreView(false);
    setInfoPage(null);
    setViewMode('local');
    setActiveGame('hub');
    setUrlPath('/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (wasPlayingLocalGame) {
      maybeShowInterstitial();
    }
  };

  const openVipStore = () => {
    setAdminView(false);
    setInfoPage(null);
    setVipStoreView(true);
    setUrlPath('/vip');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openInfoPage = (page: InfoPageId) => {
    setInfoPage(page);
    setViewMode('local');
    setUrlPath(`/${page}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openGame = (id: GameId) => {
    const shouldCheckBreak = hasPlayedGameRef.current && id !== 'hub';
    if (id !== 'hub') {
      hasPlayedGameRef.current = true;
    }
    setInfoPage(null);
    setViewMode('local');
    setActiveGame(id);
    setUrlPath('/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (shouldCheckBreak) {
      maybeShowInterstitial();
    }
  };

  const openRoomMode = () => {
    setInfoPage(null);
    setViewMode('room-gate');
    setUrlPath('/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className={`app-shell ${showStickyInGameAd ? 'has-sticky-ad' : ''}`}>
      <PartyBackdrop />
      <header className="top-nav">
        <div className="top-nav-inner">
          {!isAtHome && !inActiveRoom ? (
            <button
              type="button"
              className="nav-pill"
              onClick={() => {
                soundEngine.playTap();
                goHome();
              }}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>หน้าหลัก</span>
            </button>
          ) : (
            <button
              type="button"
              className="brand-btn"
              onClick={() => {
                soundEngine.playTap();
                if (!inActiveRoom) goHome();
              }}
              aria-label="WONG TAEK วงแตก"
            >
              <img
                src="/art/brand-logo.jpg"
                alt=""
                width={38}
                height={38}
                className="brand-logo-img"
              />
              <span className="brand-wordmark">
                <span className="brand-title">วงแตก</span>
                <span className="brand-sub">WONG TAEK</span>
              </span>
            </button>
          )}

          <nav className="nav-controls" aria-label="ตั้งค่าด่วน">
            {!inActiveRoom && !isAtHome && !adminView && !vipStoreView && !infoPage && viewMode === 'local' ? (
              <>
                <button
                  type="button"
                  className="nav-pill icon-only"
                  onClick={() => {
                    soundEngine.playTap();
                    setPunishmentModalOpen(true);
                  }}
                  aria-label="ตั้งค่าบทลงโทษ"
                  title="ตั้งค่าบทลงโทษ"
                >
                  <PunishmentIcon preset={punishment.preset} size={16} />
                </button>
                <button
                  type="button"
                  className="nav-pill"
                  onClick={() => {
                    soundEngine.playTap();
                    setPlayersModalOpen(true);
                  }}
                  aria-label={`จัดการผู้เล่น (${players.length} คน)`}
                >
                  <Users size={15} aria-hidden="true" />
                  <span>{players.length}</span>
                </button>
              </>
            ) : null}

            {isAtHome ? (
              <>
                <button
                  type="button"
                  className={`nav-pill vip-nav-pill ${isVip ? 'is-vip' : ''}`}
                  onClick={() => {
                    soundEngine.playTap();
                    openVipModal();
                  }}
                >
                  <Crown size={15} aria-hidden="true" />
                  <span>{isVip ? 'VIP' : 'VIP'}</span>
                </button>
                <ShareButton compact />
              </>
            ) : null}

            <button
              type="button"
              className="nav-pill icon-only"
              onClick={toggleSound}
              aria-label={soundEnabled ? 'ปิดเสียง' : 'เปิดเสียง'}
              title={soundEnabled ? 'ปิดเสียง' : 'เปิดเสียง'}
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
        {adminView ? (
          <AdminDashboard onBackHome={goHome} />
        ) : vipStoreView ? (
          <VipStorePage onStartPlay={goHome} />
        ) : inActiveRoom ? (
          <RoomShell />
        ) : infoPage ? (
          <InfoPages page={infoPage} onNavigate={openInfoPage} onStartPlay={goHome} />
        ) : viewMode === 'room-gate' ? (
          <div className="game-stage-wrap">
            <RoomGate initialRoomCode={initialUrlCode} onBack={goHome} />
          </div>
        ) : activeGame === 'hub' ? (
          <GameHub
            onSelectGame={openGame}
            onOpenPlayers={() => setPlayersModalOpen(true)}
            onOpenPunishment={() => setPunishmentModalOpen(true)}
            onOpenRoomMode={openRoomMode}
            onOpenInfoPage={openInfoPage}
          />
        ) : (
          <div className="game-stage-wrap">
            {activeGame === 'ohana' ? <OhanaGame onBack={goHome} /> : null}
            {activeGame === 'spyfall' ? <SpyfallGame onBack={goHome} /> : null}
            {activeGame === 'truth-or-dare' ? <TruthOrDareGame onBack={goHome} /> : null}
            {activeGame === 'never-have-i-ever' ? <NeverHaveIEverGame onBack={goHome} /> : null}
            {activeGame === 'most-likely' ? <MostLikelyGame onBack={goHome} /> : null}
            {activeGame === 'time-bomb' ? <TimeBombGame onBack={goHome} /> : null}
            {activeGame === 'party-wheel' ? <PartyWheelGame onBack={goHome} /> : null}
          </div>
        )}
      </main>

      {showStickyInGameAd ? (
        <InGameStickyAd
          banners={gameBanners}
          onUpgradeVip={() =>
            openVipModal('อัปเกรด VIP เพื่อปิดโฆษณาระหว่างเล่นทั้งหมดและปลดล็อกทุกเกมแบบจัดเต็ม!')
          }
        />
      ) : null}

      <InGameInterstitialAd
        open={Boolean(interstitialBanner && !adsSuppressedByVip)}
        banner={interstitialBanner}
        skipSeconds={siteConfig.adInterstitialSkipSec}
        onClose={() => setInterstitialBanner(null)}
        onUpgradeVip={() =>
          openVipModal('อัปเกรด VIP เพื่อปิดโฆษณาคั่นเกมทั้งหมด และเพิ่มสมาชิกในห้องได้สูงสุด 16 คน!')
        }
      />

      <PlayersModal open={playersModalOpen} onClose={() => setPlayersModalOpen(false)} />
      <PunishmentModal open={punishmentModalOpen} onClose={() => setPunishmentModalOpen(false)} />
      <VipModal onOpenVipStore={openVipStore} />
    </div>
  );
};

export function App() {
  return (
    <VipProvider>
      <PartyProvider>
        <RoomProvider>
          <PartyAppShell />
        </RoomProvider>
      </PartyProvider>
    </VipProvider>
  );
}

export default App;

import React, { useState } from 'react';
import {
  Check,
  Copy,
  HeartHandshake,
  Home,
  Link2,
  PawPrint,
  UserPlus,
} from 'lucide-react';
import {
  CoupleProfile,
  CoupleTheme,
  MonthlyOverview,
  PartnerSlot,
} from '../types/finance';
import { formatDop } from '../utils/finance';

interface CoupleProgressBannerProps {
  couple: CoupleProfile;
  overview: MonthlyOverview;
  isSignedIn: boolean;
  activePartnerSlot: PartnerSlot;
  onSelectActiveSlot: (slot: PartnerSlot) => void;
  onUpdateCouple: (
    patch: Partial<Pick<CoupleProfile, 'partner1Name' | 'partner2Name' | 'theme'>>,
  ) => void;
  onCreateCoupleWorkspace: (
    partner1Name: string,
    partner2Name: string,
    theme: CoupleTheme,
  ) => Promise<string | null>;
  onJoinCoupleByCode: (code: string, myName: string) => Promise<boolean>;
  onSignIn: () => void;
}

function getStageInfo(percent: number, theme: CoupleTheme) {
  if (percent >= 85) {
    return {
      stage: 5,
      title: theme === 'house' ? 'Hogar iluminado y completo' : 'Mascota feliz en su hogar',
      subtitle: 'Meta mensual alcanzada',
    };
  }
  if (percent >= 60) {
    return {
      stage: 4,
      title: theme === 'house' ? 'Fachada, jardín y detalles' : 'Casita lista y parque verde',
      subtitle: 'Recta final del mes',
    };
  }
  if (percent >= 40) {
    return {
      stage: 3,
      title: theme === 'house' ? 'Techo y ventanas instalados' : 'Mascota juguetona y feliz',
      subtitle: 'Avance sólido en equipo',
    };
  }
  if (percent >= 20) {
    return {
      stage: 2,
      title: theme === 'house' ? 'Paredes levantándose' : 'Cachorro conociendo su espacio',
      subtitle: 'Buen arranque quincenal',
    };
  }
  return {
    stage: 1,
    title: theme === 'house' ? 'Planos y cimientos listos' : 'Camita y plato preparados',
    subtitle: 'Comiencen abonando juntos',
  };
}

const EvolvingIllustration: React.FC<{ theme: CoupleTheme; stage: number }> = ({
  theme,
  stage,
}) => {
  if (theme === 'house') {
    return (
      <svg
        viewBox="0 0 220 140"
        className="w-44 h-28 sm:w-52 sm:h-32 shrink-0"
        role="img"
        aria-label={`Progreso de construcción de casa etapa ${stage} de 5`}
      >
        {/* Sky backdrop */}
        <rect x="6" y="6" width="208" height="128" rx="14" fill="#F1F5F9" />
        {/* Sun at higher stages */}
        {stage >= 4 && (
          <circle cx="182" cy="30" r="12" fill="#FCD34D" opacity={stage === 5 ? 1 : 0.75} />
        )}
        {/* Ground */}
        <rect
          x="16"
          y="108"
          width="188"
          height="12"
          rx="6"
          fill={stage >= 4 ? '#86EFAC' : '#CBD5E1'}
        />
        {/* Stage 1+: Foundation slab */}
        <rect x="48" y="102" width="124" height="8" rx="2" fill="#64748B" />
        {stage === 1 && (
          <g stroke="#94A3B8" strokeDasharray="3 3" strokeWidth="1.5" fill="none">
            <rect x="56" y="62" width="108" height="40" />
            <path d="M50 62 L110 34 L170 62" />
          </g>
        )}
        {/* Stage 2+: Walls */}
        {stage >= 2 && (
          <rect
            x="56"
            y="60"
            width="108"
            height="42"
            rx="2"
            fill={stage >= 4 ? '#FFF7ED' : '#E2E8F0'}
            stroke="#334155"
            strokeWidth="2"
          />
        )}
        {/* Stage 2+: Door frame */}
        {stage >= 2 && (
          <rect
            x="98"
            y="74"
            width="24"
            height="28"
            rx="2"
            fill={stage >= 4 ? '#0F172A' : '#94A3B8'}
          />
        )}
        {/* Stage 3+: Roof & Windows */}
        {stage >= 3 && (
          <>
            <polygon
              points="44,62 110,24 176,62"
              fill={stage >= 4 ? '#EA580C' : '#475569'}
              stroke="#1E293B"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <rect
              x="66"
              y="72"
              width="20"
              height="16"
              rx="2"
              fill={stage >= 4 ? '#FEF08A' : '#BAE6FD'}
              stroke="#334155"
              strokeWidth="1.5"
            />
            <rect
              x="134"
              y="72"
              width="20"
              height="16"
              rx="2"
              fill={stage >= 4 ? '#FEF08A' : '#BAE6FD'}
              stroke="#334155"
              strokeWidth="1.5"
            />
          </>
        )}
        {/* Stage 4+: Trees & garden */}
        {stage >= 4 && (
          <>
            <rect x="28" y="88" width="5" height="20" fill="#78350F" />
            <circle cx="30.5" cy="82" r="11" fill="#22C55E" />
            <rect x="186" y="92" width="5" height="16" fill="#78350F" />
            <circle cx="188.5" cy="86" r="9" fill="#16A34A" />
          </>
        )}
        {/* Stage 5: Chimney, warm smoke & heart */}
        {stage >= 5 && (
          <>
            <rect x="142" y="28" width="12" height="18" fill="#9A3412" />
            <circle cx="148" cy="20" r="3.5" fill="#CBD5E1" />
            <circle cx="154" cy="14" r="4.5" fill="#E2E8F0" />
            <path
              d="M110 47 C106 42, 99 44, 102 50 L110 57 L118 50 C121 44, 114 42, 110 47 Z"
              fill="#FFFFFF"
            />
          </>
        )}
      </svg>
    );
  }

  // Pet theme
  return (
    <svg
      viewBox="0 0 220 140"
      className="w-44 h-28 sm:w-52 sm:h-32 shrink-0"
      role="img"
      aria-label={`Progreso de mascota etapa ${stage} de 5`}
    >
      <rect x="6" y="6" width="208" height="128" rx="14" fill="#F1F5F9" />
      <rect
        x="16"
        y="108"
        width="188"
        height="12"
        rx="6"
        fill={stage >= 4 ? '#86EFAC' : '#CBD5E1'}
      />
      {/* Stage 1+: Cozy Cushion & Bowl */}
      <ellipse cx="105" cy="105" rx="34" ry="8" fill="#FB923C" />
      <rect x="150" y="99" width="22" height="9" rx="3" fill="#3B82F6" />

      {/* Stage 1: Paw prints waiting */}
      {stage === 1 && (
        <g fill="#94A3B8">
          <circle cx="66" cy="96" r="3" />
          <circle cx="62" cy="91" r="1.5" />
          <circle cx="66" cy="90" r="1.5" />
          <circle cx="70" cy="91" r="1.5" />
        </g>
      )}

      {/* Stage 4+: Pet house */}
      {stage >= 4 && (
        <g>
          <rect x="26" y="68" width="44" height="40" rx="3" fill="#FDE68A" stroke="#78350F" strokeWidth="1.5" />
          <polygon points="20,70 48,46 76,70" fill="#EA580C" stroke="#78350F" strokeWidth="1.5" />
          <path d="M40 108 L40 88 A8 8 0 0 1 56 88 L56 108 Z" fill="#451A03" />
        </g>
      )}

      {/* Stage 2+: Puppy */}
      {stage >= 2 && (
        <g transform={stage >= 4 ? 'translate(10, 0)' : 'translate(0, 0)'}>
          {/* Body */}
          <ellipse cx="104" cy="92" rx="18" ry="14" fill="#D97706" />
          {/* Tail */}
          <path
            d={stage >= 3 ? 'M121 88 Q134 74 129 68' : 'M120 92 Q128 88 127 83'}
            stroke="#B45309"
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
          {/* Collar */}
          {stage >= 3 && (
            <rect x="92" y="79" width="24" height="4" rx="2" fill="#EF4444" />
          )}
          {/* Head */}
          <circle cx="104" cy="66" r="15" fill="#F59E0B" />
          {/* Ears */}
          <ellipse cx="90" cy="66" rx="5" ry="10" fill="#92400E" />
          <ellipse cx="118" cy="66" rx="5" ry="10" fill="#92400E" />
          {/* Eyes & Nose */}
          <circle cx="99" cy="64" r="2.2" fill="#0F172A" />
          <circle cx="109" cy="64" r="2.2" fill="#0F172A" />
          <ellipse cx="104" cy="69" rx="3.2" ry="2.2" fill="#0F172A" />
          <path d="M101 73 Q104 76 107 73" stroke="#0F172A" strokeWidth="1.5" fill="none" />
        </g>
      )}

      {/* Stage 3+: Toy ball */}
      {stage >= 3 && <circle cx="142" cy="102" r="6" fill="#EC4899" />}

      {/* Stage 5: Heart & Sparkles */}
      {stage >= 5 && (
        <g>
          <path
            d="M114 34 C110 29, 103 31, 106 37 L114 44 L122 37 C125 31, 118 29, 114 34 Z"
            fill="#EF4444"
          />
          <circle cx="164" cy="40" r="4" fill="#FACC15" />
          <circle cx="62" cy="34" r="3.5" fill="#FACC15" />
        </g>
      )}
    </svg>
  );
};

export const CoupleProgressBanner: React.FC<CoupleProgressBannerProps> = ({
  couple,
  overview,
  isSignedIn,
  activePartnerSlot,
  onSelectActiveSlot,
  onUpdateCouple,
  onCreateCoupleWorkspace,
  onJoinCoupleByCode,
  onSignIn,
}) => {
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [myNameDraft, setMyNameDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showLinkPanel, setShowLinkPanel] = useState(false);

  const stageInfo = getStageInfo(overview.completionPercent, couple.theme);

  const handleCopyCode = async () => {
    if (!couple.inviteCode) return;
    try {
      await navigator.clipboard.writeText(couple.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCreateCode = async () => {
    setBusy(true);
    await onCreateCoupleWorkspace(
      couple.partner1Name,
      couple.partner2Name,
      couple.theme,
    );
    setBusy(false);
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCodeInput.trim()) return;
    setBusy(true);
    const ok = await onJoinCoupleByCode(
      joinCodeInput,
      myNameDraft || couple.partner2Name,
    );
    setBusy(false);
    if (ok) {
      setShowLinkPanel(false);
      setJoinCodeInput('');
    }
  };

  return (
    <section
      aria-label="Progreso en pareja"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: Illustration + Stage info */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <EvolvingIllustration theme={couple.theme} stage={stageInfo.stage} />

          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <HeartHandshake className="w-4 h-4 text-slate-700 shrink-0" />
              <h2 className="text-base font-semibold text-slate-900">
                Meta compartida · Etapa {stageInfo.stage} de 5
              </h2>
            </div>

            <p className="text-sm font-medium text-slate-800">{stageInfo.title}</p>
            <p className="text-xs text-slate-500">
              {stageInfo.subtitle} · {overview.completionPercent}% de los pagos del mes cubiertos
            </p>

            {/* Theme + Active payer controls */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs">
                <button
                  type="button"
                  onClick={() => onUpdateCouple({ theme: 'house' })}
                  className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 transition-colors ${
                    couple.theme === 'house'
                      ? 'bg-white text-slate-900 font-medium shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>Casa</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateCouple({ theme: 'pet' })}
                  className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 transition-colors ${
                    couple.theme === 'pet'
                      ? 'bg-white text-slate-900 font-medium shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <PawPrint className="w-3.5 h-3.5" />
                  <span>Mascota</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowLinkPanel((v) => !v)}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>
                  {couple.inviteCode
                    ? `Código: ${couple.inviteCode}`
                    : 'Vincular 2 teléfonos'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Partner names, active slot & contributions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:w-[440px] shrink-0">
          <div
            className={`p-3 rounded-xl border transition-colors ${
              activePartnerSlot === 'p1'
                ? 'border-slate-900 bg-slate-50/80'
                : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <input
                type="text"
                value={couple.partner1Name}
                onChange={(e) => onUpdateCouple({ partner1Name: e.target.value })}
                aria-label="Nombre persona 1"
                className="text-xs font-semibold text-slate-900 bg-transparent border-b border-transparent focus:border-slate-400 focus:outline-none w-full min-w-0"
              />
              <button
                type="button"
                onClick={() => onSelectActiveSlot('p1')}
                className={`text-[11px] font-medium shrink-0 ${
                  activePartnerSlot === 'p1' ? 'text-slate-900 underline' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {activePartnerSlot === 'p1' ? 'Activo' : 'Usar'}
              </button>
            </div>
            <p className="text-sm font-semibold text-emerald-700 font-mono-num">
              {formatDop(overview.partner1PaidTotal)}
            </p>
            <p className="text-[11px] text-slate-500 tabular-nums">
              Abonado · Ingreso {formatDop(overview.partner1Income)}
            </p>
          </div>

          <div
            className={`p-3 rounded-xl border transition-colors ${
              activePartnerSlot === 'p2'
                ? 'border-slate-900 bg-slate-50/80'
                : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <input
                type="text"
                value={couple.partner2Name}
                onChange={(e) => onUpdateCouple({ partner2Name: e.target.value })}
                aria-label="Nombre persona 2"
                className="text-xs font-semibold text-slate-900 bg-transparent border-b border-transparent focus:border-slate-400 focus:outline-none w-full min-w-0"
              />
              <button
                type="button"
                onClick={() => onSelectActiveSlot('p2')}
                className={`text-[11px] font-medium shrink-0 ${
                  activePartnerSlot === 'p2' ? 'text-slate-900 underline' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {activePartnerSlot === 'p2' ? 'Activo' : 'Usar'}
              </button>
            </div>
            <p className="text-sm font-semibold text-blue-700 font-mono-num">
              {formatDop(overview.partner2PaidTotal)}
            </p>
            <p className="text-[11px] text-slate-500 tabular-nums">
              Abonado · Ingreso {formatDop(overview.partner2Income)}
            </p>
          </div>
        </div>
      </div>

      {/* Collapsible Multi-Device Link Panel (Android <-> iPhone / Android <-> Android) */}
      {showLinkPanel && (
        <div className="pt-3 border-t border-slate-100 space-y-3">
          {!isSignedIn ? (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
              <p className="text-xs text-slate-600">
                Para sincronizar en tiempo real entre Android e iPhone (o dos Android), inicia sesión con Google en ambos teléfonos y vinculen el código.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 shrink-0"
              >
                Iniciar sesión con Google
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <p className="text-xs font-semibold text-slate-900">
                  1. Crear cuenta compartida e invitar a tu pareja
                </p>
                {couple.inviteCode ? (
                  <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2">
                    <div>
                      <p className="text-sm font-bold font-mono-num text-slate-900">
                        {couple.inviteCode}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {couple.memberUids.length}/2 personas vinculadas
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyCode()}
                      className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md inline-flex items-center gap-1"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleCreateCode()}
                    className="px-3 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50"
                  >
                    Generar código de pareja
                  </button>
                )}
              </div>

              <form
                onSubmit={(e) => void handleJoin(e)}
                className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2"
              >
                <p className="text-xs font-semibold text-slate-900">
                  2. ¿Ya te enviaron un código? Únete aquí
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    placeholder="Código (ej. MF-8K4P)"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    className="flex-1 min-w-[120px] px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg uppercase font-mono-num focus:outline-none focus:border-slate-900"
                  />
                  <input
                    type="text"
                    placeholder="Tu nombre"
                    value={myNameDraft}
                    onChange={(e) => setMyNameDraft(e.target.value)}
                    className="w-28 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                  <button
                    type="submit"
                    disabled={busy || joinCodeInput.trim().length < 4}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-40 inline-flex items-center gap-1"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Vincular</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

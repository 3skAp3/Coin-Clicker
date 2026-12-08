import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";

const COIN_TRAVEL = 8; // seconds to cross the screen

interface Upgrade {
  id: string;
  name: string;
  description: string;
  baseCost: number;
  maxCount?: number;
  effect: string;
  tier: 1 | 2 | 3;
}

interface FloatingText {
  id: number;
  text: string;
  x: number;
  y: number;
  color: string;
}

const LOAN_COST = 1_000_000;
const TIER3_COST = 50_000_000;

const UPGRADES: Upgrade[] = [
  // ── Tier 1 ──
  { id: "polish",   name: "Lucky Polish",   description: "+2 coins per flip",                  baseCost: 15,   effect: "click",   tier: 1 },
  { id: "press",    name: "Gold Press",     description: "+5 coins per flip",                  baseCost: 80,   effect: "click",   tier: 1 },
  { id: "mint",     name: "Mint",           description: "+1 coin/sec passively",              baseCost: 120,  effect: "passive", tier: 1 },
  { id: "shield",   name: "Streak Shield",  description: "Tails halves streak instead of resetting", baseCost: 250, maxCount: 1, effect: "special", tier: 1 },
  { id: "auto",     name: "Auto-Flipper",   description: "Flips automatically every 4 sec",   baseCost: 400,  effect: "auto",    tier: 1 },
  { id: "vault",    name: "Gold Vault",     description: "+8 coins/sec passively",             baseCost: 800,  effect: "passive", tier: 1 },
  { id: "casino",   name: "The Casino",     description: "+25 coins/sec passively",            baseCost: 5000, effect: "passive", tier: 1 },
  // ── Tier 2 ──
  { id: "gilded",   name: "Gilded Coin",    description: "+20 coins per flip",                 baseCost: 8_000,    effect: "click",   tier: 2 },
  { id: "forge",    name: "The Forge",      description: "+50 coins per flip",                 baseCost: 40_000,   effect: "click",   tier: 2 },
  { id: "doubler",  name: "Streak Doubler", description: "Streak multiplier ×1.5 instead of ×2 but never resets on tails", baseCost: 25_000, maxCount: 1, effect: "doubler", tier: 2 },
  { id: "syndicate",name: "The Syndicate",  description: "+120 coins/sec passively",           baseCost: 60_000,   effect: "passive", tier: 2 },
  { id: "speedflip",name: "Speed Flip",     description: "Auto-flipper fires twice as fast",   baseCost: 80_000,   maxCount: 1, effect: "speedflip", tier: 2 },
  { id: "empire",   name: "Coin Empire",    description: "+500 coins/sec passively",           baseCost: 250_000,  effect: "passive", tier: 2 },
  { id: "godhand",  name: "God Hand",       description: "+200 coins per flip",                baseCost: 500_000,  effect: "click",   tier: 2 },
  { id: "oracle",   name: "The Oracle",     description: "60% chance of heads instead of 50%", baseCost: 750_000, maxCount: 1, effect: "oracle",  tier: 2 },
  // ── Tier 3 ──
  { id: "t3stone",  name: "Philosopher’s Stone", description: "+2,000 coins per flip",              baseCost: 2_000_000,  effect: "click",    tier: 3 },
  { id: "t3engine", name: "Coin Engine",         description: "+10,000 coins/sec passively",       baseCost: 5_000_000,  effect: "passive",  tier: 3 },
  { id: "t3fate",   name: "Loaded Fate",         description: "70% chance of heads",               baseCost: 8_000_000,  maxCount: 1, effect: "fate",     tier: 3 },
  { id: "t3hyper",  name: "Hyper Flipper",       description: "Auto-flipper fires every 1 sec",    baseCost: 12_000_000, maxCount: 1, effect: "hyper",    tier: 3 },
  { id: "t3abyss",  name: "Abyssal Mint",        description: "+50,000 coins/sec passively",       baseCost: 25_000_000, effect: "passive",  tier: 3 },
  { id: "t3ascend", name: "Ascension",           description: "+10,000 coins per flip",            baseCost: 40_000_000, effect: "click",    tier: 3 },
  { id: "t3nexus",  name: "Nexus Core",          description: "+250,000 coins/sec passively",      baseCost: 100_000_000, effect: "passive", tier: 3 },
  { id: "t3abs",    name: "Absolute Multiplier", description: "×2 all earnings (stacks)",          baseCost: 200_000_000, effect: "mult",     tier: 3 },
];

// Minecraft-style splash texts
const SPLASH_TEXTS = [
  "Try clicking!",
  "Save your progress!",
  "As seen on TV!",
  "Little rubber baby buggy bumpers!",
  "100% pure!",
  "Limited edition!",
  "Flipping awesome!",
  "Heads or tails?",
  "Take a break or two!",
  "Streaks for days!",
  "Made with love!",
  "Absolutely fabulous!",
  "Now with more coins!",
  "Does anyone ever read these?",
  "Just keep clicking...",
  "This is fine.",
  "One more flip...",
  "Tier 3 when?",
  "Never trust a tails!",
  "Click responsibly!",
  "I did it, Caden!!!!",
  "What next?",
  "Export, Import, Export!",
  "http://youtube.com/coolfactscoolfactss!",
  "Works best in fulscreen!",
];

function upgradeCost(upg: Upgrade, count: number) {
  return Math.floor(upg.baseCost * Math.pow(1.35, count));
}

function computeStats(counts: Record<string, number>) {
  let baseClick = 1;
  let passivePerSec = 0;
  let hasShield = false;
  let autoFlipCount = 0;
  let hasDoubler = false;
  let hasSpeedFlip = false;
  let hasHyperFlip = false;
  let headsChance = 0.5;
  let baseMultiplier = 1;
  if (counts["polish"])    baseClick     += 2   * counts["polish"];
  if (counts["press"])     baseClick     += 5   * counts["press"];
  if (counts["mint"])      passivePerSec += 1   * counts["mint"];
  if (counts["vault"])     passivePerSec += 8   * counts["vault"];
  if (counts["casino"])    passivePerSec += 25  * counts["casino"];
  if (counts["shield"] > 0) hasShield = true;
  if (counts["auto"])      autoFlipCount  = counts["auto"];
  if (counts["gilded"])    baseClick     += 20  * counts["gilded"];
  if (counts["forge"])     baseClick     += 50  * counts["forge"];
  if (counts["godhand"])   baseClick     += 200 * counts["godhand"];
  if (counts["syndicate"]) passivePerSec += 120 * counts["syndicate"];
  if (counts["empire"])    passivePerSec += 500 * counts["empire"];
  if (counts["doubler"] > 0) hasDoubler = true;
  if (counts["speedflip"] > 0) hasSpeedFlip = true;
  if (counts["oracle"] > 0) headsChance = 0.6;
  // Tier 3
  if (counts["t3stone"])   baseClick     += 2_000   * counts["t3stone"];
  if (counts["t3engine"])  passivePerSec += 10_000  * counts["t3engine"];
  if (counts["t3fate"] > 0) headsChance  = 0.7;
  if (counts["t3hyper"] > 0) hasHyperFlip = true;
  if (counts["t3abyss"])   passivePerSec += 50_000  * counts["t3abyss"];
  if (counts["t3ascend"])  baseClick     += 10_000  * counts["t3ascend"];
  if (counts["t3nexus"])   passivePerSec += 250_000 * counts["t3nexus"];
  if (counts["t3abs"] > 0) baseMultiplier = Math.pow(2, counts["t3abs"]);
  return { baseClick, passivePerSec, hasShield, autoFlipCount, hasDoubler, hasSpeedFlip, hasHyperFlip, headsChance, baseMultiplier };
}

function fmt(n: number) {
  if (n >= 1_000_000_000) return (n / 1_000_000_000).toFixed(2) + "B";
  if (n >= 1_000_000)     return (n / 1_000_000).toFixed(2) + "M";
  if (n >= 1_000)         return (n / 1_000).toFixed(1) + "K";
  return Math.floor(n).toString();
}

let floatId = 0;

export default function App() {
  const [gameMode, setGameMode] = useState<"normal" | "hard" | "easy" | null>(null);
  const costMult = gameMode === "hard" ? 2 : gameMode === "easy" ? 0.5 : 1;
  const [coins, setCoins] = useState(0);
  const [totalEarned, setTotalEarned] = useState(0);
  const [streak, setStreak] = useState(0);
  const [rotation, setRotation] = useState(0);
  const [isFlipping, setIsFlipping] = useState(false);
  const [lastResult, setLastResult] = useState<"heads" | "tails" | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [floats, setFloats] = useState<FloatingText[]>([]);
  const [totalFlips, setTotalFlips] = useState(0);
  const [shopTier, setShopTier] = useState<1 | 2 | 3>(1);
  const [tier2Unlocked, setTier2Unlocked] = useState(false);
  const [tier3Unlocked, setTier3Unlocked] = useState(false);
  const [goldenCoin, setGoldenCoin] = useState<{ id: number; y: number; fromRight: boolean } | null>(null);
  const [permanentMult, setPermanentMult] = useState(1);
  const autoTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const goldenCoinTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const goldenCoinId = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const stats = computeStats(counts);
  const autoInterval = stats.hasHyperFlip ? 1000 : stats.hasSpeedFlip ? 2000 : 4000;

  // spawn golden coin at random intervals (60–120 sec)
  useEffect(() => {
    function scheduleNext() {
      const delay = 60_000 + Math.random() * 60_000;
      goldenCoinTimer.current = setTimeout(() => {
        const id = ++goldenCoinId.current;
        const y = 15 + Math.random() * 60;
        const fromRight = Math.random() < 0.5;
        setGoldenCoin({ id, y, fromRight });
        setTimeout(() => setGoldenCoin((c) => (c?.id === id ? null : c)), COIN_TRAVEL * 1000);
        scheduleNext();
      }, delay);
    }
    scheduleNext();
    return () => { if (goldenCoinTimer.current) clearTimeout(goldenCoinTimer.current); };
  }, []);

  function catchGoldenCoin() {
    setGoldenCoin(null);
    setCoins((c) => {
      const mult = 1.1 + Math.random() * 0.4;
      const bonus = Math.floor(c * mult);
      setTotalEarned((e) => e + bonus);
      addFloat(`×${mult.toFixed(2)}!`, "#fde047");
      return c + bonus;
    });
  }

  // passive income
  useEffect(() => {
    if (stats.passivePerSec === 0) return;
    const t = setInterval(() => {
      const earned = stats.passivePerSec * permanentMult * stats.baseMultiplier;
      setCoins((c) => c + earned);
      setTotalEarned((e) => e + earned);
    }, 1000);
    return () => clearInterval(t);
  }, [stats.passivePerSec, permanentMult, stats.baseMultiplier]);

  const doFlip = useCallback(
    (fromAuto = false) => {
      if (isFlipping) return;
      setIsFlipping(true);
      setTotalFlips((t) => t + 1);
      const newResult = Math.random() < stats.headsChance ? "heads" : "tails";
      const spins = 5 + Math.floor(Math.random() * 3);
      const targetFace = newResult === "tails" ? 180 : 0;
      setRotation((prev) => {
        const min = prev + spins * 360;
        const rem = min % 360;
        return rem <= targetFace ? min - rem + targetFace : min - rem + 360 + targetFace;
      });
      setTimeout(() => {
        setLastResult(newResult);
        setIsFlipping(false);
        if (newResult === "heads") {
          setStreak((s) => {
            const multiplier = stats.hasDoubler ? Math.pow(1.5, s) : Math.pow(2, s);
            const earned = Math.floor(stats.baseClick * multiplier * permanentMult * stats.baseMultiplier);
            setCoins((c) => c + earned);
            setTotalEarned((e) => e + earned);
            if (!fromAuto) addFloat(`+${fmt(earned)}`, hard ? "#ef4444" : easy ? "#a3e635" : "#f0b428");
            return s + 1;
          });
        } else {
          setStreak((s) => {
            if (stats.hasDoubler) {
              // doubler: streak never resets on tails
              if (!fromAuto) addFloat("Tails! (streak kept)", "#8aaa88");
              return s;
            }
            const next = stats.hasShield ? Math.max(0, Math.floor(s / 2)) : 0;
            if (!fromAuto) addFloat(stats.hasShield && s > 0 ? "Tails! (shielded)" : "Tails!", "#6a8a68");
            return next;
          });
        }
      }, 1000);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isFlipping, stats.baseClick, stats.hasShield, stats.hasDoubler, stats.headsChance, permanentMult, gameMode]
  );

  useEffect(() => {
    if (autoTimer.current) clearInterval(autoTimer.current);
    if (stats.autoFlipCount === 0) return;
    const interval = autoInterval / stats.autoFlipCount;
    autoTimer.current = setInterval(() => doFlip(true), interval);
    return () => { if (autoTimer.current) clearInterval(autoTimer.current); };
  }, [stats.autoFlipCount, autoInterval, doFlip]);

  function addFloat(text: string, color: string) {
    const id = floatId++;
    setFloats((f) => [...f, { id, text, x: 38 + Math.random() * 24, y: 25 + Math.random() * 20, color }]);
    setTimeout(() => setFloats((f) => f.filter((fl) => fl.id !== id)), 1200);
  }

  function buyUpgrade(upg: Upgrade) {
    const count = counts[upg.id] ?? 0;
    if (upg.maxCount !== undefined && count >= upg.maxCount) return;
    const cost = upgradeCost(upg, count) * costMult;
    if (coins < cost) return;
    setCoins((c) => c - cost);
    setCounts((u) => ({ ...u, [upg.id]: (u[upg.id] ?? 0) + 1 }));
  }

  const tier2Cost = LOAN_COST * costMult;
  function unlockTier2() {
    if (coins < tier2Cost) return;
    setCoins((c) => c - tier2Cost);
    setTier2Unlocked(true);
    setShopTier(2);
  }

  const tier3Cost = TIER3_COST * costMult;
  function unlockTier3() {
    if (coins < tier3Cost) return;
    setCoins((c) => c - tier3Cost);
    setTier3Unlocked(true);
    setShopTier(3);
  }

  function backToTitle() {
    setGameMode(null);
    setCoins(0);
    setTotalEarned(0);
    setTotalFlips(0);
    setStreak(0);
    setCounts({});
    setTier2Unlocked(false);
    setTier3Unlocked(false);
    setPermanentMult(1);
    setShopTier(1);
    setLastResult(null);
    setIsFlipping(false);
  }

  function exportSave() {
    const data = JSON.stringify({
      version: 1,
      gameMode,
      coins,
      totalEarned,
      totalFlips,
      streak,
      counts,
      tier2Unlocked,
      tier3Unlocked,
      permanentMult,
      shopTier,
    }, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `coin-clicker-save.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function importSave(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const d = JSON.parse(ev.target?.result as string);
        if (!d.gameMode) return;
        setGameMode(d.gameMode);
        setCoins(d.coins ?? 0);
        setTotalEarned(d.totalEarned ?? 0);
        setTotalFlips(d.totalFlips ?? 0);
        setStreak(d.streak ?? 0);
        setCounts(d.counts ?? {});
        setTier2Unlocked(d.tier2Unlocked ?? false);
        setTier3Unlocked(d.tier3Unlocked ?? false);
        setPermanentMult(d.permanentMult ?? 1);
        setShopTier(d.shopTier ?? 1);
        setLastResult(null);
        setIsFlipping(false);
      } catch {}
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  const streakMult = stats.hasDoubler ? Math.pow(1.5, streak) : Math.pow(2, streak);
  const pointsNextFlip = Math.floor(stats.baseClick * streakMult * permanentMult * stats.baseMultiplier);
  const visibleUpgrades = UPGRADES.filter((u) => u.tier === shopTier);
  const hard = gameMode === "hard";
  const easy = gameMode === "easy";

  // Theme palette per mode (exceptions: coin heads, COIN CLICKER title)
  const G = {
    gold:      hard ? "#ef4444" : easy ? "#a3e635" : "#f0b428",
    goldMid:   hard ? "#dc2626" : easy ? "#65a30d" : "#d4a017",
    goldFaint: (a: number) => hard ? `rgba(239,68,68,${a})` : easy ? `rgba(163,230,53,${a})` : `rgba(212,160,23,${a})`,
    goldGlow:  (a: number) => hard ? `rgba(239,68,68,${a})` : easy ? `rgba(163,230,53,${a})` : `rgba(240,180,40,${a})`,
    purp:      hard ? "#f0f0f0" : easy ? "#34d399" : "#c084fc",
    purpMid:   hard ? "#d4d4d4" : easy ? "#059669" : "#a855f7",
    purpDark:  hard ? "#888888" : easy ? "#064e3b" : "#7c3aed",
    purpText:  hard ? "#ffffff" : easy ? "#d1fae5" : "#e9d5ff",
    purpSub:   hard ? "#e8e8e8" : easy ? "#6ee7b7" : "#a78bfa",
    purpFade:  hard ? "#909090" : easy ? "#065f46" : "#6a5a8a",
    purpFaint: (a: number) => hard ? `rgba(240,240,240,${a})` : easy ? `rgba(52,211,153,${a})` : `rgba(192,132,252,${a})`,
    purpGlow:  (a: number) => hard ? `rgba(220,220,220,${a})` : easy ? `rgba(5,150,105,${a})` : `rgba(168,85,247,${a})`,
    // Tier 3: hard=turquoise, normal=silver/grey, easy=pink
    t3:        hard ? "#22d3ee" : easy ? "#f472b6" : "#94a3b8",
    t3Mid:     hard ? "#06b6d4" : easy ? "#ec4899" : "#64748b",
    t3Dark:    hard ? "#155e75" : easy ? "#9d174d" : "#334155",
    t3Text:    hard ? "#cffafe" : easy ? "#fce7f3" : "#f1f5f9",
    t3Sub:     hard ? "#67e8f9" : easy ? "#f9a8d4" : "#cbd5e1",
    t3Fade:    hard ? "#164e63" : easy ? "#831843" : "#1e293b",
    t3Faint:   (a: number) => hard ? `rgba(34,211,238,${a})` : easy ? `rgba(244,114,182,${a})` : `rgba(148,163,184,${a})`,
    t3Glow:    (a: number) => hard ? `rgba(6,182,212,${a})` : easy ? `rgba(236,72,153,${a})` : `rgba(100,116,139,${a})`,
  };

  return (
    <AnimatePresence mode="wait">
      {gameMode === null ? (
        <motion.div key="title" className="size-full" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
          <TitleScreen onSelect={setGameMode} />
        </motion.div>
      ) : (
        <motion.div key="game" className="size-full flex" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
    <div className="size-full flex flex-col overflow-hidden" style={{ fontFamily: "'Chakra Petch', sans-serif", background: "#080e09" }}>
      {/* ── Top bar ── */}
      <div className="flex items-center justify-between px-4 py-2 shrink-0" style={{ borderBottom: `1px solid ${G.goldFaint(0.12)}` }}>
        <button
          onClick={backToTitle}
          className="text-xs tracking-widest uppercase font-semibold transition-opacity hover:opacity-100"
          style={{ color: G.gold, opacity: 0.55, fontFamily: "'JetBrains Mono', monospace" }}
        >
          ← Title
        </button>
        <div className="flex gap-2">
          <button
            onClick={exportSave}
            className="text-xs tracking-widest uppercase font-semibold px-3 py-1 rounded transition-all"
            style={{ color: G.gold, border: `1px solid ${G.goldFaint(0.25)}`, background: G.goldFaint(0.06), fontFamily: "'JetBrains Mono', monospace" }}
          >
            Export Save
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="text-xs tracking-widest uppercase font-semibold px-3 py-1 rounded transition-all"
            style={{ color: G.gold, border: `1px solid ${G.goldFaint(0.25)}`, background: G.goldFaint(0.06), fontFamily: "'JetBrains Mono', monospace" }}
          >
            Import Save
          </button>
          <input ref={fileInputRef} type="file" accept=".json" onChange={importSave} style={{ display: "none" }} />
        </div>
      </div>
      {/* ── Main content ── */}
      <div className="flex flex-1 overflow-hidden">
      {/* ── Left: coin area ── */}
      <div className="flex flex-col items-center justify-center flex-1 gap-8 relative px-8">
        <div className="text-center">
          <div className="text-xs tracking-[0.3em] text-muted-foreground uppercase mb-1">
            {hard ? "💀 Hard Mode" : easy ? "🌿 Easy Mode" : "Game of Chance"}
          </div>
          <h1 className="text-4xl font-bold" style={{ letterSpacing: "0.05em", color: G.gold }}>CoinClicker</h1>
        </div>
        <div className="flex gap-8">
          <Stat label="Coins"    value={fmt(coins)}                            highlight gold={G.gold} goldGlow={G.goldGlow(0.5)} />
          <Stat label="Per Flip" value={fmt(pointsNextFlip)}                   gold={G.gold} goldGlow={G.goldGlow(0.5)} />
          <Stat label="Per Sec"  value={fmt(stats.passivePerSec * permanentMult * stats.baseMultiplier)} gold={G.gold} goldGlow={G.goldGlow(0.5)} />
        </div>
        {/* Coin */}
        <div className="relative">
          {floats.map((f) => (
            <motion.div
              key={f.id}
              initial={{ opacity: 1, y: 0 }}
              animate={{ opacity: 0, y: -60 }}
              transition={{ duration: 1.1, ease: "easeOut" }}
              style={{
                position: "absolute", left: `${f.x}%`, top: `${f.y}%`,
                color: f.color, fontFamily: "'JetBrains Mono', monospace",
                fontWeight: 700, fontSize: 18, pointerEvents: "none",
                zIndex: 10, whiteSpace: "nowrap", textShadow: "0 0 12px currentColor",
              }}
            >
              {f.text}
            </motion.div>
          ))}
          <button
            onClick={() => doFlip(false)}
            disabled={isFlipping}
            className="relative block focus:outline-none disabled:cursor-not-allowed"
            style={{ perspective: 900, width: 200, height: 200 }}
            aria-label="Flip coin"
          >
            <motion.div
              style={{ transformStyle: "preserve-3d", width: 200, height: 200 }}
              animate={{ rotateY: rotation }}
              transition={{ duration: 1, ease: "easeOut" }}
              whileTap={!isFlipping ? { scale: 0.93 } : {}}
            >
              {/* Heads — always gold, never themed */}
              <div style={{
                position: "absolute", width: 200, height: 200, borderRadius: "50%",
                backfaceVisibility: "hidden",
                background: "radial-gradient(circle at 35% 30%, #ffe47a, #c8860a)",
                border: "6px solid #b8760a",
                boxShadow: "0 0 32px rgba(212,160,23,0.5), inset 0 -8px 16px rgba(0,0,0,0.35), inset 0 4px 8px rgba(255,255,200,0.3)",
                display: "flex", alignItems: "center", justifyContent: "center",
                cursor: isFlipping ? "not-allowed" : "pointer",
              }}>
                <span style={{ fontSize: 80, fontWeight: 900, color: "#7a4a00", lineHeight: 1, fontFamily: "'Chakra Petch', sans-serif" }}>H</span>
              </div>
              {/* Tails */}
              <div style={{
                position: "absolute", width: 200, height: 200, borderRadius: "50%",
                backfaceVisibility: "hidden", transform: "rotateY(180deg)",
                background: "radial-gradient(circle at 35% 30%, #c8d8c0, #4a6a48)",
                border: "6px solid #3a5a38",
                boxShadow: "0 0 24px rgba(100,160,100,0.3), inset 0 -8px 16px rgba(0,0,0,0.35)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <span style={{ fontSize: 80, fontWeight: 900, color: "#1a2e1a", lineHeight: 1, fontFamily: "'Chakra Petch', sans-serif" }}>T</span>
              </div>
            </motion.div>
            {!isFlipping && (
              <div style={{
                position: "absolute", inset: -8, borderRadius: "50%",
                border: `2px solid ${G.goldFaint(0.25)}`, pointerEvents: "none",
                animation: "pulse-ring 2s ease-in-out infinite",
              }} />
            )}
          </button>
        </div>
        {/* Result / streak */}
        <div className="flex flex-col items-center gap-2 min-h-14">
          <AnimatePresence mode="wait">
            {lastResult && !isFlipping && (
              <motion.div
                key={`${lastResult}-${totalFlips}`}
                initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="text-lg font-semibold tracking-wide"
                style={{ color: lastResult === "heads" ? G.gold : "#6a8a68" }}
              >
                {lastResult === "heads" ? `HEADS — +${fmt(pointsNextFlip)}` : "TAILS"}
              </motion.div>
            )}
          </AnimatePresence>
          {streak > 0 && (
            <div className="text-sm tracking-widest" style={{ color: G.gold, fontFamily: "'JetBrains Mono', monospace", textShadow: `0 0 8px ${G.goldGlow(0.6)}` }}>
              🔥 {streak}× STREAK — next worth {fmt(pointsNextFlip)} coins
            </div>
          )}
        </div>
        <div className="text-xs tracking-widest text-muted-foreground" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
          {totalFlips.toLocaleString()} total flips · {fmt(totalEarned)} all-time
        </div>
      </div>
      {/* ── Right: shop panel ── */}
      <div className="w-80 flex flex-col border-l overflow-y-auto" style={{ background: "#0a1409", borderColor: G.goldFaint(0.15), scrollbarWidth: "none" }}>
        {/* Shop header */}
        <div className="px-5 pt-6 pb-4 border-b" style={{ borderColor: G.goldFaint(0.12) }}>
          <div className="flex items-center justify-between mb-1">
            <div className="text-xs tracking-[0.25em] text-muted-foreground uppercase">
              Shop — <span style={{ color: shopTier === 3 ? G.t3 : shopTier === 2 ? G.purp : G.gold }}>Tier {shopTier}</span>
            </div>
            {tier2Unlocked && (
              <div className="flex gap-1">
                <TierTab active={shopTier === 1} onClick={() => setShopTier(1)} label="I"   gold={G.gold} goldFaint={G.goldFaint} />
                <TierTab active={shopTier === 2} onClick={() => setShopTier(2)} label="II"  gold={G.purp} goldFaint={G.purpFaint} />
                {tier3Unlocked && (
                  <TierTab active={shopTier === 3} onClick={() => setShopTier(3)} label="III" gold={G.t3} goldFaint={G.t3Faint} />
                )}
              </div>
            )}
          </div>
          <div className="text-2xl font-bold" style={{ fontFamily: "'JetBrains Mono', monospace", color: G.gold }}>
            {fmt(coins)} <span className="text-sm font-normal text-muted-foreground">coins</span>
          </div>
        </div>
        {/* Upgrades list */}
        <div className="flex flex-col gap-2 p-4">
          {visibleUpgrades.map((upg) => {
            const count = counts[upg.id] ?? 0;
            const maxed = upg.maxCount !== undefined && count >= upg.maxCount;
            const cost = upgradeCost(upg, count) * costMult;
            const canAfford = coins >= cost && !maxed;
            const isT2 = upg.tier === 2;
            const isT3 = upg.tier === 3;
            const accentColor = isT3 ? G.t3     : isT2 ? G.purp     : G.gold;
            const accentFaint = isT3 ? G.t3Faint : isT2 ? G.purpFaint : G.goldFaint;
            const accentMid   = isT3 ? G.t3Mid   : isT2 ? G.purpMid   : G.goldMid;
            const accentText  = isT3 ? G.t3Text  : isT2 ? G.purpText  : "#e8d9a0";
            const borderColor   = maxed ? "rgba(255,255,255,0.04)" : canAfford ? accentFaint(0.4) : "rgba(255,255,255,0.06)";
            const bgColor       = maxed ? "rgba(255,255,255,0.01)" : canAfford ? accentFaint(0.07) : "rgba(255,255,255,0.02)";
            return (
              <button
                key={upg.id}
                onClick={() => buyUpgrade(upg)}
                disabled={!canAfford}
                className="text-left rounded-lg p-3 transition-all duration-150"
                style={{ background: bgColor, border: `1px solid ${borderColor}`, cursor: canAfford ? "pointer" : "not-allowed", opacity: maxed ? 0.35 : canAfford ? 1 : 0.5 }}
              >
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <div className="font-semibold text-sm mb-0.5" style={{ color: canAfford ? accentText : "#6a8a68" }}>
                      {upg.name}
                      {count > 0 && (
                        <span className="ml-2 text-xs px-1.5 py-0.5 rounded" style={{ background: accentFaint(0.2), color: accentColor, fontFamily: "'JetBrains Mono', monospace" }}>
                          {maxed ? "MAXED" : `×${count}`}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">{upg.description}</div>
                  </div>
                  <div className="text-right shrink-0" style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13, fontWeight: 700, color: maxed ? "#3a4a3a" : canAfford ? accentColor : "#6a8a68" }}>
                    {maxed ? "—" : fmt(cost)}
                  </div>
                </div>
                {!maxed && (
                  <div className="mt-2 h-0.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.06)" }}>
                    <div className="h-full rounded-full transition-all duration-300" style={{ width: `${Math.min(100, (coins / cost) * 100)}%`, background: canAfford ? accentMid : "#3a5a38" }} />
                  </div>
                )}
              </button>
            );
          })}
        </div>
        {/* Tier 2 unlock */}
        {!tier2Unlocked && (() => {
          const canAfford = coins >= tier2Cost;
          return (
            <div className="mx-4 rounded-xl p-4" style={{ border: `2px solid ${canAfford ? G.purpFaint(0.6) : G.purpFaint(0.2)}`, background: canAfford ? G.purpFaint(0.1) : "rgba(255,255,255,0.02)", boxShadow: canAfford ? `0 0 24px ${G.purpFaint(0.2)}` : "none", transition: "all 0.3s" }}>
              <div className="text-xs tracking-widest uppercase mb-1 font-bold" style={{ color: G.purp }}>⚡ Tier 2 Shop</div>
              <div className="text-sm font-semibold text-white mb-1">Unlock advanced upgrades</div>
              <div className="text-xs mb-4" style={{ color: G.purpSub }}>Spend {fmt(tier2Cost)} coins to unlock powerful Tier 2 upgrades.</div>
              <button
                onClick={unlockTier2}
                disabled={!canAfford}
                className="w-full py-3 rounded-lg font-bold tracking-widest uppercase text-sm transition-all"
                style={{
                  background: canAfford ? `linear-gradient(135deg, ${G.purpDark}, ${G.purpMid})` : "rgba(255,255,255,0.04)",
                  border: `1px solid ${canAfford ? G.purpMid : "rgba(255,255,255,0.08)"}`,
                  color: canAfford ? "#fff" : "#4a4a6a",
                  cursor: canAfford ? "pointer" : "not-allowed",
                  boxShadow: canAfford ? `0 0 20px ${G.purpGlow(0.4)}` : "none",
                  letterSpacing: "0.1em",
                }}
              >
                Buy for {fmt(tier2Cost)} coins
              </button>
              <div className="mt-3 h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.06)" }}>
                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, (coins / tier2Cost) * 100)}%`, background: `linear-gradient(90deg, ${G.purpDark}, ${G.purpMid})` }} />
              </div>
              <div className="text-right text-xs mt-1" style={{ color: G.purpFade, fontFamily: "'JetBrains Mono', monospace" }}>
                {fmt(Math.min(coins, tier2Cost))} / {fmt(tier2Cost)}
              </div>
            </div>
          );
        })()}
        {/* Tier 3 unlock */}
        {tier2Unlocked && !tier3Unlocked && (() => {
          const canAfford = coins >= tier3Cost;
          return (
            <div className="mx-4 rounded-xl p-4" style={{ border: `2px solid ${canAfford ? G.t3Faint(0.6) : G.t3Faint(0.2)}`, background: canAfford ? G.t3Faint(0.1) : "rgba(255,255,255,0.02)", boxShadow: canAfford ? `0 0 24px ${G.t3Faint(0.2)}` : "none", transition: "all 0.3s" }}>
              <div className="text-xs tracking-widest uppercase mb-1 font-bold" style={{ color: G.t3 }}>✦ Tier 3 Shop</div>
              <div className="text-sm font-semibold text-white mb-1">Unlock endgame upgrades</div>
              <div className="text-xs mb-4" style={{ color: G.t3Sub }}>Spend {fmt(tier3Cost)} coins to access devastating Tier 3 power.</div>
              <button
                onClick={unlockTier3}
                disabled={!canAfford}
                className="w-full py-3 rounded-lg font-bold tracking-widest uppercase text-sm transition-all"
                style={{
                  background: canAfford ? `linear-gradient(135deg, ${G.t3Dark}, ${G.t3Mid})` : "rgba(255,255,255,0.04)",
                  border: `1px solid ${canAfford ? G.t3Mid : "rgba(255,255,255,0.08)"}`,
                  color: canAfford ? "#fff" : "#4a4a6a",
                  cursor: canAfford ? "pointer" : "not-allowed",
                  boxShadow: canAfford ? `0 0 20px ${G.t3Glow(0.4)}` : "none",
                  letterSpacing: "0.1em",
                }}
              >
                Buy for {fmt(tier3Cost)} coins
              </button>
              <div className="mt-3 h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.06)" }}>
                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, (coins / tier3Cost) * 100)}%`, background: `linear-gradient(90deg, ${G.t3Dark}, ${G.t3Mid})` }} />
              </div>
              <div className="text-right text-xs mt-1" style={{ color: G.t3Fade, fontFamily: "'JetBrains Mono', monospace" }}>
                {fmt(Math.min(coins, tier3Cost))} / {fmt(tier3Cost)}
              </div>
            </div>
          );
        })()}
        {/* Passive summary */}
        {stats.passivePerSec > 0 && (
          <div className="mx-4 mb-4 p-3 rounded-lg text-xs" style={{ background: "rgba(58,90,56,0.2)", border: "1px solid rgba(100,160,100,0.2)", color: "#8aaa88", fontFamily: "'JetBrains Mono', monospace" }}>
            Passive income: {fmt(Math.floor(stats.passivePerSec * permanentMult * stats.baseMultiplier))} coins/sec
          </div>
        )}
      </div>
      </div>{/* ── end main content ── */}
      {/* ── Golden coin overlay ── */}
      <AnimatePresence>
        {goldenCoin && (
          <motion.button
            key={goldenCoin.id}
            onClick={catchGoldenCoin}
            aria-label="Catch the golden coin!"
            initial={{ x: goldenCoin.fromRight ? "100vw" : "-120px", rotate: 0 }}
            animate={{ x: goldenCoin.fromRight ? "-120px" : "100vw", rotate: goldenCoin.fromRight ? -360 : 360 }}
            exit={{ opacity: 0 }}
            transition={{ duration: COIN_TRAVEL, ease: "linear", opacity: { duration: 0.1 } }}
            style={{
              position: "fixed", top: `${goldenCoin.y}%`, zIndex: 50,
              width: 64, height: 64, borderRadius: "50%",
              border: "none", padding: 0, cursor: "pointer",
              background: "radial-gradient(circle at 35% 30%, #fff7a0, #f59e0b)",
              boxShadow: "0 0 24px 8px rgba(251,191,36,0.7), 0 0 60px 20px rgba(251,191,36,0.3)",
              animation: "golden-shimmer 1.2s ease-in-out infinite alternate",
            }}
          >
            <span style={{ fontSize: 28, lineHeight: 1, display: "block", textAlign: "center", paddingTop: 14 }}>💰</span>
          </motion.button>
        )}
      </AnimatePresence>
      <style>{`
        @keyframes pulse-ring {
          0%, 100% { transform: scale(1); opacity: 0.4; }
          50% { transform: scale(1.06); opacity: 0.9; }
        }
        @keyframes golden-shimmer {
          0%   { box-shadow: 0 0 24px 8px rgba(251,191,36,0.7), 0 0 60px 20px rgba(251,191,36,0.3); }
          100% { box-shadow: 0 0 40px 16px rgba(251,191,36,1),  0 0 90px 32px rgba(251,191,36,0.5); }
        }
      `}</style>
    </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function TitleScreen({ onSelect }: { onSelect: (mode: "normal" | "hard" | "easy") => void }) {
  // Pick a random splash text once on mount
  const [splash] = useState(() => SPLASH_TEXTS[Math.floor(Math.random() * SPLASH_TEXTS.length)]);

  return (
    <div
      className="size-full flex flex-col items-center justify-center relative overflow-hidden"
      style={{ fontFamily: "'Chakra Petch', sans-serif", background: "#080e09" }}
    >
      {/* Background glow blobs */}
      <div style={{ position: "absolute", top: "20%", left: "30%", width: 400, height: 400, borderRadius: "50%", background: "radial-gradient(circle, rgba(212,160,23,0.07) 0%, transparent 70%)", pointerEvents: "none" }} />
      <div style={{ position: "absolute", bottom: "15%", right: "25%", width: 300, height: 300, borderRadius: "50%", background: "radial-gradient(circle, rgba(168,85,247,0.06) 0%, transparent 70%)", pointerEvents: "none" }} />

      {/* Decorative coin strip */}
      <div className="absolute top-0 left-0 right-0 flex justify-around opacity-10 pointer-events-none" style={{ paddingTop: 24 }}>
        {["H","T","H","T","H","T","H","T"].map((l, i) => (
          <div key={i} style={{ width: 40, height: 40, borderRadius: "50%", background: l === "H" ? "radial-gradient(circle at 35% 30%, #ffe47a, #c8860a)" : "radial-gradient(circle at 35% 30%, #c8d8c0, #4a6a48)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 900, color: l === "H" ? "#7a4a00" : "#1a2e1a" }}>
            {l}
          </div>
        ))}
      </div>

      {/* Logo + title */}
      <motion.div
        className="flex flex-col items-center mb-12 relative"
        initial={{ opacity: 0, y: -30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
      >
        {/* Big coin */}
        <motion.div
          animate={{ rotateY: [0, 360] }}
          transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
          style={{ width: 100, height: 100, borderRadius: "50%", background: "radial-gradient(circle at 35% 30%, #ffe47a, #c8860a)", border: "5px solid #b8760a", boxShadow: "0 0 48px rgba(212,160,23,0.6), inset 0 -6px 12px rgba(0,0,0,0.3)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 28 }}
        >
          <span style={{ fontSize: 44, fontWeight: 900, color: "#7a4a00", lineHeight: 1 }}>H</span>
        </motion.div>

        <div className="text-xs tracking-[0.5em] uppercase mb-3" style={{ color: "#6a8a68" }}>Game of Chance</div>

        <h1
          className="text-center font-bold relative"
          style={{ fontSize: 72, letterSpacing: "0.06em", lineHeight: 1, color: "#f0b428", textShadow: "0 0 60px rgba(240,180,40,0.5), 0 0 120px rgba(240,180,40,0.2)" }}
        >
          COIN CLICKER
        </h1>

{/* ── Minecraft-style Splash Text ── */}
<motion.div
  initial={{ opacity: 0, scale: 0.5, rotate: -12 }}
  animate={{ 
    opacity: 1, 
    scale: [1, 1.04, 1],
    rotate: -35,
  }}
  transition={{ 
    opacity: { duration: 0.4, delay: 0.6 },
    scale: { duration: 1.6, repeat: Infinity, ease: "easeInOut", delay: 0.8 },
    rotate: { duration: 0 }
  }}
  style={{
    position: "absolute",
    top: "68%",
    right: "-160px",
    color: "#ffdead",
    fontSize: 24,
    fontWeight: 700,
    fontFamily: "'Chakra Petch', sans-serif",
    textShadow: "0 0 6px rgba(255,255,0,0.45), 1px 1px 0 #3a2a00",
    whiteSpace: "nowrap",
    pointerEvents: "none",
    zIndex: 10,
  }}
>
  {splash}
</motion.div>

        <div className="mt-3 text-sm tracking-widest" style={{ color: "#6a8a68", fontFamily: "'JetBrains Mono', monospace" }}>
          flip · earn · upgrade
        </div>
      </motion.div>

      {/* Mode cards */}
      <motion.div
        className="flex gap-6"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.25, ease: "easeOut" }}
      >
        {/* Easy */}
        <button
          onClick={() => onSelect("easy")}
          className="flex flex-col items-center gap-4 rounded-2xl transition-all duration-200"
          style={{ width: 190, padding: "28px 24px", background: "rgba(163,230,53,0.07)", border: "2px solid rgba(163,230,53,0.3)", cursor: "pointer" }}
          onMouseEnter={e => { const el = e.currentTarget as HTMLElement; el.style.background = "rgba(163,230,53,0.13)"; el.style.borderColor = "rgba(163,230,53,0.6)"; el.style.boxShadow = "0 0 32px rgba(163,230,53,0.2)"; el.style.transform = "scale(1.04)"; }}
          onMouseLeave={e => { const el = e.currentTarget as HTMLElement; el.style.background = "rgba(163,230,53,0.07)"; el.style.borderColor = "rgba(163,230,53,0.3)"; el.style.boxShadow = "none"; el.style.transform = "scale(1)"; }}
        >
          <span style={{ fontSize: 52 }}>🌿</span>
          <div>
            <div className="text-xl font-bold mb-1" style={{ color: "#a3e635", letterSpacing: "0.08em" }}>EASY</div>
            <div className="text-xs leading-relaxed" style={{ color: "#8a9a88" }}>All costs ÷2.<br />Sit back and enjoy.</div>
          </div>
          <div className="mt-1 px-4 py-1.5 rounded-full text-xs font-bold" style={{ background: "rgba(163,230,53,0.15)", border: "1px solid rgba(163,230,53,0.4)", color: "#a3e635", letterSpacing: "0.1em" }}>
            CHILL
          </div>
        </button>

        {/* Divider */}
        <div className="flex items-center" style={{ color: "#3a4a3a", fontSize: 11, fontFamily: "'JetBrains Mono', monospace", letterSpacing: "0.2em" }}>OR</div>

        {/* Normal */}
        <button
          onClick={() => onSelect("normal")}
          className="flex flex-col items-center gap-4 rounded-2xl transition-all duration-200"
          style={{ width: 190, padding: "28px 24px", background: "rgba(212,160,23,0.07)", border: "2px solid rgba(212,160,23,0.3)", cursor: "pointer" }}
          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "rgba(212,160,23,0.13)"; (e.currentTarget as HTMLElement).style.borderColor = "rgba(212,160,23,0.6)"; (e.currentTarget as HTMLElement).style.boxShadow = "0 0 32px rgba(212,160,23,0.2)"; (e.currentTarget as HTMLElement).style.transform = "scale(1.04)"; }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "rgba(212,160,23,0.07)"; (e.currentTarget as HTMLElement).style.borderColor = "rgba(212,160,23,0.3)"; (e.currentTarget as HTMLElement).style.boxShadow = "none"; (e.currentTarget as HTMLElement).style.transform = "scale(1)"; }}
        >
          <span style={{ fontSize: 52 }}>🪙</span>
          <div>
            <div className="text-xl font-bold mb-1" style={{ color: "#f0b428", letterSpacing: "0.08em" }}>NORMAL</div>
            <div className="text-xs leading-relaxed" style={{ color: "#8a9a88" }}>Standard costs.<br />The classic experience.</div>
          </div>
          <div className="mt-1 px-4 py-1.5 rounded-full text-xs font-bold" style={{ background: "rgba(212,160,23,0.15)", border: "1px solid rgba(212,160,23,0.4)", color: "#f0b428", letterSpacing: "0.1em" }}>
            PLAY
          </div>
        </button>

        {/* Divider */}
        <div className="flex items-center" style={{ color: "#3a4a3a", fontSize: 11, fontFamily: "'JetBrains Mono', monospace", letterSpacing: "0.2em" }}>OR</div>

        {/* Hard */}
        <button
          onClick={() => onSelect("hard")}
          className="flex flex-col items-center gap-4 rounded-2xl transition-all duration-200"
          style={{ width: 190, padding: "28px 24px", background: "rgba(239,68,68,0.07)", border: "2px solid rgba(239,68,68,0.3)", cursor: "pointer" }}
          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "rgba(239,68,68,0.13)"; (e.currentTarget as HTMLElement).style.borderColor = "rgba(239,68,68,0.6)"; (e.currentTarget as HTMLElement).style.boxShadow = "0 0 32px rgba(239,68,68,0.2)"; (e.currentTarget as HTMLElement).style.transform = "scale(1.04)"; }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "rgba(239,68,68,0.07)"; (e.currentTarget as HTMLElement).style.borderColor = "rgba(239,68,68,0.3)"; (e.currentTarget as HTMLElement).style.boxShadow = "none"; (e.currentTarget as HTMLElement).style.transform = "scale(1)"; }}
        >
          <span style={{ fontSize: 52 }}>💀</span>
          <div>
            <div className="text-xl font-bold mb-1" style={{ color: "#f87171", letterSpacing: "0.08em" }}>HARD</div>
            <div className="text-xs leading-relaxed" style={{ color: "#8a9a88" }}>All costs ×2.<br />Not for the faint-hearted.</div>
          </div>
          <div className="mt-1 px-4 py-1.5 rounded-full text-xs font-bold" style={{ background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.4)", color: "#f87171", letterSpacing: "0.1em" }}>
            DARE
          </div>
        </button>
      </motion.div>

      {/* Bottom coin strip */}
      <div className="absolute bottom-0 left-0 right-0 flex justify-around opacity-10 pointer-events-none" style={{ paddingBottom: 20 }}>
        {["T","H","T","H","T","H","T","H"].map((l, i) => (
          <div key={i} style={{ width: 40, height: 40, borderRadius: "50%", background: l === "H" ? "radial-gradient(circle at 35% 30%, #ffe47a, #c8860a)" : "radial-gradient(circle at 35% 30%, #c8d8c0, #4a6a48)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 900, color: l === "H" ? "#7a4a00" : "#1a2e1a" }}>
            {l}
          </div>
        ))}
      </div>

      <style>{`
        @keyframes pulse-ring {
          0%, 100% { transform: scale(1); opacity: 0.4; }
          50% { transform: scale(1.06); opacity: 0.9; }
        }
      `}</style>
    </div>
  );
}

function Stat({ label, value, highlight, gold, goldGlow }: { label: string; value: string; highlight?: boolean; gold: string; goldGlow: string }) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <div className="text-xs tracking-[0.2em] text-muted-foreground uppercase">{label}</div>
      <div style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, fontSize: highlight ? 28 : 20, color: highlight ? gold : "#e8d9a0", textShadow: highlight ? `0 0 16px ${goldGlow}` : "none" }}>
        {value}
      </div>
    </div>
  );
}


function TierTab({ active, onClick, label, gold, goldFaint }: { active: boolean; onClick: () => void; label: string; gold: string; goldFaint: (a: number) => string }) {
  return (
    <button
      onClick={onClick}
      className="px-2 py-0.5 rounded text-xs font-bold transition-all"
      style={{
        background: active ? goldFaint(0.15) : "transparent",
        border: `1px solid ${active ? gold : "rgba(255,255,255,0.1)"}`,
        color: active ? gold : "#6a8a68",
        cursor: "pointer",
      }}
    >
      {label}
    </button>
  );
}

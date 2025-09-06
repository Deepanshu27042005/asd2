import { useEffect, useMemo, useRef, useState } from "react";
import { Recycle, Trash2, Leaf, Play, Pause, Timer } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";

type Category = "trash" | "non-trash";

interface ItemTemplate {
  name: string;
  category: Category;
  info: string;
  emoji: string; // sprite representation
}

interface ItemInstance extends ItemTemplate {
  id: string;
  x: number; // percent 0-100
  y: number; // percent 0-100
}

const ITEM_LIBRARY: ItemTemplate[] = [
  { name: "Plastic Bottle", category: "non-trash", info: "Empty plastic bottles go in recycling. Rinse first and keep caps on where accepted.", emoji: "🥤" },
  { name: "Banana Peel", category: "non-trash", info: "Organic waste belongs in compost. It turns into nutrient-rich soil instead of landfill methane.", emoji: "🍌" },
  { name: "Chip Bag", category: "trash", info: "Most chip bags are multi-layer plastic and are not recyclable curbside.", emoji: "🍟" },
  { name: "Glass Jar", category: "non-trash", info: "Clean glass jars are recyclable. Remove food residue first.", emoji: "🫙" },
  { name: "Styrofoam Cup", category: "trash", info: "Expanded polystyrene (Styrofoam) is not accepted by most curbside programs.", emoji: "🥤" },
  { name: "Paper Sheet", category: "non-trash", info: "Dry paper can be recycled. If greasy or soaked, it may belong in compost or trash depending on rules.", emoji: "📄" },
  { name: "Battery", category: "non-trash", info: "Batteries are hazardous. Take to e‑waste collection — never landfill trash.", emoji: "🔋" },
  { name: "Greasy Pizza Box", category: "trash", info: "Heavily soiled pizza boxes are contaminated and usually belong in trash (unless your city composts them).", emoji: "🍕" },
  { name: "Aluminum Can", category: "non-trash", info: "Rinse and recycle aluminum cans — they are highly recyclable.", emoji: "🥫" },
  { name: "Cardboard", category: "non-trash", info: "Flatten and recycle clean cardboard.", emoji: "📦" },
  { name: "Coffee Cup (lined)", category: "trash", info: "Most paper cups are plastic‑lined and not recyclable curbside.", emoji: "☕" },
  { name: "Food Scraps", category: "non-trash", info: "Compost food scraps where facilities exist.", emoji: "🥗" },
  { name: "Light Bulb", category: "non-trash", info: "Take bulbs to special collection — do not trash.", emoji: "💡" },
  { name: "Plastic Cutlery", category: "trash", info: "Disposable cutlery is generally not recyclable.", emoji: "🍴" },
];

const LEVEL_TIME = 60; // seconds

function randomBetween(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

function distance(a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function Index() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [items, setItems] = useState<ItemInstance[]>([]);
  const [carryingId, setCarryingId] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [wrongOpen, setWrongOpen] = useState(false);
  const [wrongInfo, setWrongInfo] = useState<ItemTemplate | null>(null);
  const [completed, setCompleted] = useState(false);
  const [running, setRunning] = useState(true);
  const initialized = useRef(false);
  const [timeLeft, setTimeLeft] = useState(LEVEL_TIME);

  const playerSize = 6; // percent (larger sprite)
  const [player, setPlayer] = useState({ x: 50, y: 50, speed: 35 }); // speed: % per second
  const keys = useRef(new Set<string>());

  const bins = useMemo(
    () => [
      { key: "trash" as Category, x: 8, y: 72, w: 18, h: 22 },
      { key: "non-trash" as Category, x: 74, y: 72, w: 18, h: 22 },
    ],
    [],
  );

  const seedItems = (count = 10) => {
    const pool = shuffle(ITEM_LIBRARY).slice(0, Math.min(count, ITEM_LIBRARY.length));
    const initial: ItemInstance[] = pool.map((tmpl, i) => ({
      id: `${i}-${Date.now()}`,
      x: randomBetween(12, 88),
      y: randomBetween(12, 64),
      ...tmpl,
    }));
    setItems(initial);
  };

  useEffect(() => {
    seedItems();
    setScore(0);
    setCompleted(false);
    setCarryingId(null);
    setPlayer((p) => ({ ...p, x: 50, y: 50 }));
    setTimeLeft(LEVEL_TIME);
    initialized.current = true;
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d"].includes(e.key)) {
        keys.current.add(e.key);
      }
      if (e.key === " ") e.preventDefault();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.current.delete(e.key);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  // main loop
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(100, now - last) / 1000; // seconds
      last = now;
      if (running) {
        setPlayer((p) => {
          let { x, y } = p;
          const speed = p.speed * dt;
          const up = keys.current.has("ArrowUp") || keys.current.has("w");
          const down = keys.current.has("ArrowDown") || keys.current.has("s");
          const left = keys.current.has("ArrowLeft") || keys.current.has("a");
          const right = keys.current.has("ArrowRight") || keys.current.has("d");
          const dx = (Number(right) - Number(left)) * speed;
          const dy = (Number(down) - Number(up)) * speed;
          x = Math.max(0, Math.min(100, x + dx));
          y = Math.max(0, Math.min(100, y + dy));
          return { ...p, x, y };
        });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running]);

  // timer countdown
  useEffect(() => {
    if (!running || completed) return;
    if (timeLeft <= 0) {
      setCompleted(true);
      return;
    }
    const id = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearInterval(id);
  }, [running, timeLeft, completed]);

  // pause timer when wrong dialog is open and restore prior state when it closes
  const prevRunningRef = useRef(true);
  useEffect(() => {
    if (wrongOpen) {
      prevRunningRef.current = running;
      setRunning(false);
    } else {
      setRunning(prevRunningRef.current);
    }
  }, [wrongOpen]);

  useEffect(() => {
    if (!carryingId) {
      const near = items.find((it) => distance(it, player) < 6);
      if (near) setCarryingId(near.id);
    } else {
      const binHit = bins.find((b) =>
        player.x > b.x && player.x < b.x + b.w && player.y > b.y && player.y < b.y + b.h,
      );
      if (binHit) {
        const item = items.find((i) => i.id === carryingId);
        if (item) {
          const correct = binHit.key === item.category;
          setItems((prev) => prev.filter((i) => i.id !== item.id));
          setCarryingId(null);
          if (correct) {
            setScore((s) => s + 10);
            toast({ title: "+10", description: `${item.name} sorted correctly!` });
          } else {
            setScore((s) => Math.max(0, s - 5));
            setWrongInfo(item);
            setWrongOpen(true);
          }
        }
      }
    }
  }, [player.x, player.y, carryingId, items, bins]);

  useEffect(() => {
    if (initialized.current && items.length === 0 && !completed) setCompleted(true);
  }, [items, completed]);

  const carryingItem = items.find((i) => i.id === carryingId) || null;

  const resetLevel = () => {
    seedItems();
    setScore(0);
    setCompleted(false);
    setCarryingId(null);
    setPlayer((p) => ({ ...p, x: 50, y: 50 }));
    setTimeLeft(LEVEL_TIME);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-lime-50 to-emerald-100 dark:from-emerald-900/40 dark:via-lime-900/20 dark:to-emerald-900/40">
      <header className="sticky top-0 z-40 backdrop-blur supports-[backdrop-filter]:bg-background/60 bg-white/60 dark:bg-black/30 border-b border-border">
        <div className="container mx-auto flex items-center justify-between py-3">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
            <Leaf className="h-6 w-6" />
            <h1 className="font-bold text-lg">EcoSort</h1>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <div className="rounded-md bg-emerald-600/10 text-emerald-800 dark:text-emerald-200 px-3 py-1 font-medium">
              Score: {score}
            </div>
            <div className="hidden sm:flex items-center gap-2 text-muted-foreground">
              <Timer className="h-4 w-4" />
              <span>{Math.max(0, timeLeft)}s</span>
            </div>
            <div className="hidden sm:flex items-center gap-2 text-muted-foreground">
              <span>Move</span>
              <kbd className="px-1.5 py-0.5 rounded border bg-muted">WASD</kbd>
              <span className="text-xs">or</span>
              <kbd className="px-1.5 py-0.5 rounded border bg-muted">Arrows</kbd>
            </div>
            <Button variant="secondary" onClick={() => setRunning((r) => !r)} className="gap-2">
              {running ? <><Pause className="h-4 w-4" /> Pause</> : <><Play className="h-4 w-4" /> Resume</>}
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        <div
          ref={containerRef}
          className="relative mx-auto w-full max-w-5xl aspect-[16/9] rounded-2xl overflow-hidden border bg-gradient-to-br from-emerald-100 to-lime-100 dark:from-emerald-950 dark:to-lime-950 shadow-xl"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(255,255,255,0.6),transparent_40%),radial-gradient(circle_at_80%_70%,rgba(255,255,255,0.4),transparent_40%)] dark:bg-[radial-gradient(circle_at_25%_20%,rgba(255,255,255,0.08),transparent_40%),radial-gradient(circle_at_80%_70%,rgba(255,255,255,0.05),transparent_40%)]" />
          <GridPattern />

          {/* timer bar */}
          <div className="absolute top-2 right-2 left-2 h-2 rounded bg-white/50 border overflow-hidden">
            <div
              className="h-full bg-emerald-600 transition-[width] duration-300"
              style={{ width: `${(Math.max(0, timeLeft) / LEVEL_TIME) * 100}%` }}
            />
          </div>

          {bins.map((b) => (
            <div
              key={b.key}
              style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` }}
              className="absolute rounded-lg border-2 border-emerald-400/60 bg-white/70 dark:bg-white/10 backdrop-blur flex flex-col items-center justify-center shadow-inner"
            >
              {b.key === "trash" ? (
                <Trash2 className="h-8 w-8 text-rose-600" />
              ) : (
                <Recycle className="h-8 w-8 text-emerald-600" />
              )}
              <span className="mt-1 text-xs font-semibold uppercase tracking-wide text-emerald-900 dark:text-emerald-100">
                {b.key === "trash" ? "Trash" : "Non‑Trash"}
              </span>
            </div>
          ))}

          {items.filter(it => it.id !== carryingId).map((it) => (
            <div
              key={it.id}
              style={{ left: `${it.x}%`, top: `${it.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2"
            >
              <div className="px-2 py-1 rounded-full bg-white/90 dark:bg-emerald-900/60 border shadow flex items-center gap-1 text-xs">
                <span className="text-base leading-none">{it.emoji}</span>
                <span>{it.name}</span>
              </div>
            </div>
          ))}

          {/* Player sprite */}
          <div
            style={{ left: `${player.x}%`, top: `${player.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 transition-transform"
          >
            <div
              className="relative flex items-center justify-center"
              style={{ width: `${playerSize}vmin`, height: `${playerSize}vmin` }}
            >
              <PixelCollectorSprite />
              <div className="absolute -top-5 left-1/2 -translate-x-1/2 text-xs font-semibold text-emerald-900 dark:text-emerald-100">
                You
              </div>
            </div>
          </div>

          {/* Carry indicator */}
          {carryingItem && (
            <div
              style={{ left: `${player.x}%`, top: `${player.y - 6}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2"
            >
              <div className="px-2 py-1 rounded-md bg-emerald-600 text-white text-xs shadow">
                Carrying: {carryingItem.emoji} {carryingItem.name}
              </div>
            </div>
          )}

          {/* Mobile controls */}
          <div className="absolute bottom-3 left-3 sm:hidden grid grid-cols-3 gap-2">
            <ControlPad onDir={(d, down) => {
              const add = (k: string) => down ? keys.current.add(k) : keys.current.delete(k);
              if (d === "up") add("ArrowUp");
              if (d === "down") add("ArrowDown");
              if (d === "left") add("ArrowLeft");
              if (d === "right") add("ArrowRight");
            }} />
          </div>

          {/* HUD */}
          <div className="absolute top-10 left-3 rounded-md bg-white/70 dark:bg-black/30 backdrop-blur border px-3 py-2 text-sm shadow">
            <div className="font-semibold">Items remaining: {items.length}</div>
            <div className="text-muted-foreground">Walk near litter to pick it up. Drop into the correct bin.</div>
          </div>

          {/* Complete / time-up overlay */}
          {completed && (
            <div className="absolute inset-0 grid place-items-center bg-black/50">
              <div className="rounded-2xl bg-white dark:bg-emerald-950 border shadow-xl p-6 w-[90%] max-w-md text-center">
                <h2 className="text-2xl font-bold text-emerald-800 dark:text-emerald-100">{items.length === 0 ? "Level Complete!" : "Time's Up"}</h2>
                <p className="mt-2 text-muted-foreground">{items.length === 0 ? "Great job keeping the environment clean." : "Try sorting faster next time!"}</p>
                <div className="mt-4 text-lg font-semibold">Final Score: {score}</div>
                <div className="mt-6 flex justify-center gap-3">
                  <Button onClick={resetLevel} className="bg-emerald-600 hover:bg-emerald-700">Play Again</Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <Dialog open={wrongOpen} onOpenChange={setWrongOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Oops — wrong bin</DialogTitle>
            {wrongInfo && (
              <DialogDescription>
                {wrongInfo.name}: {wrongInfo.info}
              </DialogDescription>
            )}
          </DialogHeader>
          <div className="mt-2 text-rose-600 font-semibold">-5 points</div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function GridPattern() {
  return (
    <div className="absolute inset-0 opacity-[0.15] dark:opacity-[0.12] pointer-events-none">
      <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" className="text-emerald-700" />
      </svg>
    </div>
  );
}


function PixelCollectorSprite() {
  // 32x32 pixel sprite using crisp rectangles
  return (
    <svg viewBox="0 0 32 32" className="w-full h-full" shapeRendering="crispEdges" style={{ imageRendering: "pixelated" }}>
      {/* bin */}
      <rect x="18" y="16" width="8" height="10" fill="#7c7f88" />
      <rect x="18" y="15" width="8" height="1" fill="#5f626a" />
      <rect x="19" y="17" width="6" height="7" fill="#a1a5ad" />
      {/* person */}
      <rect x="8" y="10" width="6" height="6" fill="#5a3a1b" /> {/* hair */}
      <rect x="9" y="12" width="4" height="4" fill="#f6d2b1" /> {/* face */}
      <rect x="7" y="16" width="8" height="6" fill="#2e7d32" /> {/* shirt */}
      <rect x="6" y="22" width="4" height="8" fill="#2b3d4f" /> {/* left leg */}
      <rect x="11" y="22" width="4" height="8" fill="#2b3d4f" /> {/* right leg */}
      <rect x="7" y="20" width="3" height="2" fill="#f6d2b1" /> {/* left hand */}
      <rect x="14" y="19" width="3" height="2" fill="#f6d2b1" /> {/* right hand */}
      {/* grabbed trash */}
      <rect x="22" y="14" width="2" height="2" fill="#2f855a" />
    </svg>
  );
}

function ControlPad({ onDir }: { onDir: (dir: "up" | "down" | "left" | "right", down: boolean) => void }) {
  const Btn = ({ dir, label }: { dir: "up" | "down" | "left" | "right"; label: string }) => (
    <button
      onMouseDown={() => onDir(dir, true)}
      onMouseUp={() => onDir(dir, false)}
      onMouseLeave={() => onDir(dir, false)}
      onTouchStart={(e) => { e.preventDefault(); onDir(dir, true); }}
      onTouchEnd={() => onDir(dir, false)}
      className="size-12 rounded-lg bg-white/70 dark:bg-white/10 border shadow active:scale-95"
    >
      {label}
    </button>
  );
  return (
    <div className="grid grid-cols-3 gap-2">
      <div />
      <Btn dir="up" label="▲" />
      <div />
      <Btn dir="left" label="◀" />
      <div />
      <Btn dir="right" label="▶" />
      <div />
      <Btn dir="down" label="▼" />
      <div />
    </div>
  );
}

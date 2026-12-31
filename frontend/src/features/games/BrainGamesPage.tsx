import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Award,
  Crown,
  Flame,
  Gamepad2,
  Grid,
  Heart,
  Keyboard,
  Lightbulb,
  Medal,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
  Trophy,
  Zap,
} from "lucide-react";
import { nexoraApi } from "../../api/nexora";
import {
  CountUpNumber,
  FloatingEmblem3D,
  LinearProgressBeam,
  OrbitalAmbient2D,
  PageTransition,
  PerspectiveTiltCard3D,
  PulseBeacon2D,
  StaggerItem2D,
} from "../../components/motion/MotionPrimitives";
import { Card, SkeletonBlock } from "../../components/ui";
import { useToast } from "../../context/ToastContext";

// ==================== DATA ====================

const TECH_WORDS = [
  { word: "REACT", hint: "Popular component-based frontend UI library" },
  { word: "STACK", hint: "LIFO data structure used in function calls" },
  { word: "QUEUE", hint: "FIFO data structure for async task pipelines" },
  { word: "GRAPH", hint: "Nodes and edges powering social networks" },
  { word: "TOKEN", hint: "Signed credential unit in JWT authentication" },
  { word: "ASYNC", hint: "Non-blocking concurrent execution paradigm" },
  { word: "CACHE", hint: "Fast in-memory storage layer like Redis" },
  { word: "INDEX", hint: "Database B-Tree structure accelerating queries" },
  { word: "MERGE", hint: "Combining branches or divide-and-conquer sort" },
  { word: "PROXY", hint: "Intermediary server routing client requests" },
  { word: "LINUX", hint: "Open-source OS kernel powering cloud servers" },
  { word: "REGEX", hint: "Pattern syntax for string matching & parsing" },
  { word: "FLASK", hint: "Lightweight Python micro web framework" },
  { word: "MYSQL", hint: "Popular open-source relational SQL database" },
  { word: "REDIS", hint: "In-memory key-value store & Celery broker" },
  { word: "NGINX", hint: "High-performance reverse proxy & web server" },
  { word: "SWIFT", hint: "Apple language for iOS & macOS apps" },
  { word: "CLASS", hint: "Object-oriented blueprint defining state & behavior" },
  { word: "ARRAY", hint: "Contiguous O(1)-indexed linear data structure" },
  { word: "BYTES", hint: "8-bit fundamental unit of digital information" },
  { word: "DEBUG", hint: "Tracing and fixing defects in running code" },
  { word: "FETCH", hint: "Browser API for making asynchronous HTTP requests" },
  { word: "OAUTH", hint: "Delegated authorization protocol used for SSO" },
  { word: "ROUTE", hint: "URL path mapped to a controller or view" },
  { word: "SHELL", hint: "Command-line interpreter for OS automation" },
  { word: "SPARK", hint: "Distributed big-data processing engine" },
  { word: "TUPLE", hint: "Immutable ordered sequence type in Python" },
  { word: "YIELD", hint: "Keyword turning a Python function into a generator" },
  { word: "QUERY", hint: "Structured request to retrieve database records" },
  { word: "MUTEX", hint: "Lock ensuring mutually exclusive thread access" },
];

const KEYBOARD_ROWS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "DEL"],
];

interface BlitzQuestion {
  prompt: string;
  options: string[];
  correct: number;
  tag: string;
}

const BLITZ_POOL: BlitzQuestion[] = [
  { prompt: "Time complexity of Binary Search on a sorted array?", options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"], correct: 1, tag: "Big-O" },
  { prompt: "HTTP status code for 'Unauthorized'?", options: ["400", "401", "403", "404"], correct: 1, tag: "APIs" },
  { prompt: "HTTP status code for 'Forbidden'?", options: ["401", "403", "405", "429"], correct: 1, tag: "APIs" },
  { prompt: "HTTP status code for 'Too Many Requests'?", options: ["408", "413", "429", "503"], correct: 2, tag: "APIs" },
  { prompt: "HTTP status code for 'Created'?", options: ["200", "201", "204", "301"], correct: 1, tag: "APIs" },
  { prompt: "Data structure backing Breadth-First Search (BFS)?", options: ["Stack", "Queue", "Trie", "Heap"], correct: 1, tag: "DSA" },
  { prompt: "Data structure backing Depth-First Search (DFS) recursion?", options: ["Queue", "Stack", "Bloom Filter", "Ring Buffer"], correct: 1, tag: "DSA" },
  { prompt: "Which SQL clause filters grouped aggregates?", options: ["WHERE", "HAVING", "ORDER BY", "DISTINCT"], correct: 1, tag: "SQL" },
  { prompt: "Which SQL join keeps all rows from the left table?", options: ["INNER JOIN", "LEFT JOIN", "CROSS JOIN", "SELF JOIN"], correct: 1, tag: "SQL" },
  { prompt: "2^10 equals how many bytes (1 KiB)?", options: ["512", "1000", "1024", "2048"], correct: 2, tag: "CS Math" },
  { prompt: "Output of Python: len({1, 2, 2, 3, 3})?", options: ["2", "3", "4", "5"], correct: 1, tag: "Python" },
  { prompt: "Output of Python: [1, 2, 3][-1]?", options: ["1", "2", "3", "IndexError"], correct: 2, tag: "Python" },
  { prompt: "Which Python keyword creates a generator?", options: ["return", "yield", "async", "lambda"], correct: 1, tag: "Python" },
  { prompt: "Fastest average key-value lookup structure?", options: ["Linked List", "Hash Map", "BST", "Linear Array"], correct: 1, tag: "DSA" },
  { prompt: "Worst-case time complexity of QuickSort?", options: ["O(n)", "O(n log n)", "O(n²)", "O(log n)"], correct: 2, tag: "Big-O" },
  { prompt: "Guaranteed worst-case time complexity of MergeSort?", options: ["O(n)", "O(n log n)", "O(n²)", "O(2ⁿ)"], correct: 1, tag: "Big-O" },
  { prompt: "Inserting at the top of a Min-Heap takes?", options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"], correct: 1, tag: "DSA" },
  { prompt: "Transformer attention computes token similarity via?", options: ["Q·Kᵀ", "BFS", "Bubble Sort", "RSA"], correct: 0, tag: "NLP" },
  { prompt: "In NLP, TF-IDF stands for Term Frequency - Inverse ____ Frequency?", options: ["Data", "Document", "Dimension", "Dense"], correct: 1, tag: "NLP" },
  { prompt: "Cosine similarity between two identical unit vectors is?", options: ["0.0", "0.5", "1.0", "-1.0"], correct: 2, tag: "AI/ML" },
  { prompt: "Which regularization adds L1 penalty causing sparse weights?", options: ["Ridge", "Lasso", "Dropout", "BatchNorm"], correct: 1, tag: "AI/ML" },
  { prompt: "Which metric balances Precision and Recall via harmonic mean?", options: ["MAE", "F1 Score", "R²", "MSE"], correct: 1, tag: "AI/ML" },
  { prompt: "Which PostgreSQL command inspects query execution plans?", options: ["TRACE", "EXPLAIN ANALYZE", "INSPECT", "DESCRIBE PLAN"], correct: 1, tag: "SQL" },
  { prompt: "ACID in databases stands for Atomicity, Consistency, Isolation, and ____?", options: ["Distribution", "Durability", "Deduplication", "Dependency"], correct: 1, tag: "SQL" },
  { prompt: "Which HTTP method is designed to be idempotent for replacing a resource?", options: ["POST", "PUT", "CONNECT", "PATCH"], correct: 1, tag: "APIs" },
  { prompt: "Default port for PostgreSQL connections?", options: ["3306", "5432", "6379", "27017"], correct: 1, tag: "Infra" },
  { prompt: "Default port for Redis server?", options: ["5432", "6379", "8080", "9092"], correct: 1, tag: "Infra" },
  { prompt: "In Git, which command reapplies commits on top of another base?", options: ["git stash", "git rebase", "git bisect", "git tag"], correct: 1, tag: "Git" },
  { prompt: "In React, which hook runs side effects after render?", options: ["useMemo", "useEffect", "useRef", "useReducer"], correct: 1, tag: "React" },
  { prompt: "Which React hook persists a mutable value without triggering re-render?", options: ["useState", "useRef", "useContext", "useCallback"], correct: 1, tag: "React" },
  { prompt: "Dijkstra's algorithm finds shortest paths using which strategy?", options: ["Greedy + Priority Queue", "Backtracking", "Divide & Conquer", "Two Pointers"], correct: 0, tag: "DSA" },
  { prompt: "In a tree with V vertices, how many edges does it have?", options: ["V", "V - 1", "V + 1", "2V"], correct: 1, tag: "DSA" },
  { prompt: "Climbing Stairs (1 or 2 steps at a time) for n=5 has how many ways?", options: ["5", "8", "10", "13"], correct: 1, tag: "DP" },
  { prompt: "Which symmetric encryption block standard is widely used with TLS?", options: ["AES", "MD5", "SHA-1", "Base64"], correct: 0, tag: "Security" },
  { prompt: "Hashing passwords in Django/Auth should use?", options: ["Base64", "MD5", "PBKDF2 / Argon2", "ROT13"], correct: 2, tag: "Security" },
  { prompt: "CAP theorem says a partitioned distributed store trades Consistency vs?", options: ["Concurrency", "Availability", "Authentication", "Latency"], correct: 1, tag: "Systems" },
];

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildProceduralBlitzQuestions(count = 24): BlitzQuestion[] {
  const generated: BlitzQuestion[] = [];
  for (let i = 0; i < count; i++) {
    const mode = i % 4;
    if (mode === 0) {
      // Binary to Decimal
      const n = 9 + Math.floor(Math.random() * 48);
      const bin = n.toString(2);
      const distractors = new Set<number>([n]);
      while (distractors.size < 4) {
        distractors.add(Math.max(1, n + (Math.floor(Math.random() * 9) - 4)));
      }
      const opts = shuffleArray(Array.from(distractors));
      generated.push({
        prompt: `Convert binary ${bin} to decimal:`,
        options: opts.map(String),
        correct: opts.indexOf(n),
        tag: "Binary",
      });
    } else if (mode === 1) {
      // Bitwise XOR / AND
      const a = 5 + Math.floor(Math.random() * 18);
      const b = 3 + Math.floor(Math.random() * 15);
      const isXor = i % 2 === 1;
      const ans = isXor ? a ^ b : a & b;
      const distractors = new Set<number>([ans]);
      while (distractors.size < 4) {
        distractors.add(Math.max(0, ans + Math.floor(Math.random() * 7) - 3));
      }
      const opts = shuffleArray(Array.from(distractors));
      generated.push({
        prompt: `Compute bitwise (${a} ${isXor ? "^" : "&"} ${b}):`,
        options: opts.map(String),
        correct: opts.indexOf(ans),
        tag: "Bitwise",
      });
    } else if (mode === 2) {
      // Arithmetic / Quadratic sequence
      const start = 2 + Math.floor(Math.random() * 8);
      const step = 3 + Math.floor(Math.random() * 7);
      const seq = [0, 1, 2, 3].map((k) => start + k * step + k * k);
      const ans = start + 4 * step + 16;
      const distractors = new Set<number>([ans, ans + 2, ans - 2, ans + 4]);
      const opts = shuffleArray(Array.from(distractors));
      generated.push({
        prompt: `Next number in pattern: ${seq.join(", ")}, ___?`,
        options: opts.map(String),
        correct: opts.indexOf(ans),
        tag: "Pattern",
      });
    } else {
      // Modulo arithmetic
      const x = 23 + Math.floor(Math.random() * 65);
      const mod = 5 + Math.floor(Math.random() * 7);
      const ans = x % mod;
      const distractors = new Set<number>([ans]);
      while (distractors.size < 4) {
        distractors.add(Math.floor(Math.random() * mod));
      }
      const opts = shuffleArray(Array.from(distractors));
      generated.push({
        prompt: `What is (${x} % ${mod})?`,
        options: opts.map(String),
        correct: opts.indexOf(ans),
        tag: "CS Math",
      });
    }
  }
  return generated;
}

function buildBlitzSessionDeck(): BlitzQuestion[] {
  return shuffleArray([...BLITZ_POOL, ...buildProceduralBlitzQuestions(24)]);
}

const PINPOINT_PUZZLES = [
  {
    id: "pin-git",
    title: "Version Control",
    clues: ["Commit", "Branch", "Merge", "Rebase", "Stash"],
    answers: ["git", "version control"],
    explanation: "All five are fundamental operations in Git distributed version control.",
  },
  {
    id: "pin-sql",
    title: "Relational Data",
    clues: ["SELECT", "JOIN", "INDEX", "ACID", "SCHEMA"],
    answers: ["sql", "database", "postgresql", "rdbms"],
    explanation: "Core concepts powering relational SQL databases like PostgreSQL.",
  },
  {
    id: "pin-nlp",
    title: "Applied AI",
    clues: ["Token", "Embedding", "Attention", "Transformer", "Fine-Tuning"],
    answers: ["nlp", "llm", "natural language processing", "ai"],
    explanation: "Key building blocks of modern NLP and Large Language Models.",
  },
  {
    id: "pin-cloud",
    title: "Cloud Native",
    clues: ["Pod", "Node", "Ingress", "Deployment", "Helm"],
    answers: ["kubernetes", "k8s", "containers"],
    explanation: "Core Kubernetes container orchestration resources and tooling.",
  },
  {
    id: "pin-react",
    title: "Modern Frontend",
    clues: ["JSX", "Component", "State", "Hook", "Virtual DOM"],
    answers: ["react", "reactjs", "react.js"],
    explanation: "Core architectural primitives of React UI development.",
  },
  {
    id: "pin-dsa",
    title: "Computer Science",
    clues: ["Stack", "Queue", "Hash Map", "Binary Tree", "Graph"],
    answers: ["data structures", "dsa", "algorithms"],
    explanation: "Fundamental linear and non-linear Data Structures used in software engineering.",
  },
  {
    id: "pin-http",
    title: "Web Protocol",
    clues: ["Headers", "Status Code", "TLS", "GET / POST", "REST"],
    answers: ["http", "https", "api", "web"],
    explanation: "Core concepts behind the HTTP/HTTPS web application protocol.",
  },
  {
    id: "pin-docker",
    title: "Containerization",
    clues: ["Image", "Layer", "Volume", "Dockerfile", "Compose"],
    answers: ["docker", "container", "containers"],
    explanation: "Essential components used to package and run Docker containers.",
  },
  {
    id: "pin-security",
    title: "App Security",
    clues: ["Salt", "JWT", "OAuth", "RBAC", "CORS"],
    answers: ["security", "authentication", "auth", "cybersecurity"],
    explanation: "Fundamental web authentication, authorization, and security mechanisms.",
  },
  {
    id: "pin-django",
    title: "Backend Framework",
    clues: ["ORM", "Migrations", "Serializer", "Middleware", "Celery"],
    answers: ["django", "python", "drf"],
    explanation: "Core ecosystem components of Python Django & DRF web backends.",
  },
  {
    id: "pin-sysdesign",
    title: "Distributed Systems",
    clues: ["Load Balancer", "Sharding", "CDN", "Rate Limiter", "Replication"],
    answers: ["system design", "distributed systems", "architecture", "scaling"],
    explanation: "Building blocks of scalable high-throughput system design.",
  },
  {
    id: "pin-ml",
    title: "Machine Learning",
    clues: ["Gradient Descent", "Overfitting", "Cross-Validation", "Precision", "Epoch"],
    answers: ["machine learning", "ml", "deep learning"],
    explanation: "Core training and evaluation concepts in Machine Learning.",
  },
];

// ==================== MAIN COMPONENT ====================

export const BrainGamesPage: React.FC = () => {
  const { pushToast } = useToast();
  const qc = useQueryClient();
  const [activeGame, setActiveGame] = useState<"memory" | "wordle" | "blitz" | "pinpoint">("memory");
  const [lbFilter, setLbFilter] = useState("");

  const statsQuery = useQuery({
    queryKey: ["brain-games-stats", lbFilter],
    queryFn: () => nexoraApi.brainGamesStats(lbFilter || undefined).then((r) => r.data),
  });

  const recordMutation = useMutation({
    mutationFn: nexoraApi.recordBrainGameAttempt,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["brain-games-stats"] });
    },
  });

  // ==================== GAME 1: MEMORY PATTERN MATRIX ====================
  const [memPhase, setMemPhase] = useState<"idle" | "showing" | "input" | "over">("idle");
  const [memLevel, setMemLevel] = useState(1);
  const [memScore, setMemScore] = useState(0);
  const [memLives, setMemLives] = useState(3);
  const [sequence, setSequence] = useState<number[]>([]);
  const [userStep, setUserStep] = useState(0);
  const [litTile, setLitTile] = useState<number | null>(null);
  const [flashWrong, setFlashWrong] = useState<number | null>(null);

  const playSequence = useCallback((seq: number[]) => {
    setMemPhase("showing");
    setUserStep(0);
    seq.forEach((tile, idx) => {
      setTimeout(() => setLitTile(tile), idx * 520 + 250);
      setTimeout(() => setLitTile(null), idx * 520 + 580);
    });
    setTimeout(() => setMemPhase("input"), seq.length * 520 + 620);
  }, []);

  const startMemoryGame = () => {
    setMemLevel(1);
    setMemScore(0);
    setMemLives(3);
    const firstSeq = Array.from({ length: 3 }, () => Math.floor(Math.random() * 16));
    setSequence(firstSeq);
    playSequence(firstSeq);
  };

  const handleTileClick = (idx: number) => {
    if (memPhase !== "input") return;
    setLitTile(idx);
    setTimeout(() => setLitTile(null), 180);

    if (sequence[userStep] === idx) {
      const nextStep = userStep + 1;
      if (nextStep === sequence.length) {
        const earned = 25 * memLevel;
        const newTotal = memScore + earned;
        setMemScore(newTotal);
        const nextLevel = memLevel + 1;
        setMemLevel(nextLevel);
        pushToast(`Level ${memLevel} cleared! +${earned} pts`, "success");
        const nextSeq = [...sequence, Math.floor(Math.random() * 16)];
        setSequence(nextSeq);
        setTimeout(() => playSequence(nextSeq), 450);
      } else {
        setUserStep(nextStep);
      }
    } else {
      setFlashWrong(idx);
      setTimeout(() => setFlashWrong(null), 320);
      const remaining = memLives - 1;
      setMemLives(remaining);
      if (remaining <= 0) {
        setMemPhase("over");
        if (memScore > 0) {
          recordMutation.mutate({
            game_type: "MEMORY_MATRIX",
            puzzle_id: `matrix-lvl-${memLevel}-${Date.now()}`,
            puzzle_title: `Memory Grid Level ${memLevel}`,
            solved: true,
            score: memScore,
            attempts_used: 3,
            time_seconds: memLevel * 6,
          });
        }
      } else {
        pushToast(`Missed tile! ${remaining} heart(s) left — watch sequence again`, "error");
        setTimeout(() => playSequence(sequence), 500);
      }
    }
  };

  // ==================== GAME 2: TECH CODE BREAKER (WORDLE) ====================
  const [wordDeck] = useState(() => shuffleArray(TECH_WORDS));
  const [wordIdx, setWordIdx] = useState(0);
  const targetObj = wordDeck[wordIdx % wordDeck.length];
  const [guesses, setGuesses] = useState<string[]>([]);
  const [currentGuess, setCurrentGuess] = useState("");
  const [wordStatus, setWordStatus] = useState<"playing" | "won" | "lost">("playing");
  const [showHint, setShowHint] = useState(false);

  const resetWordle = (nextIdx: number) => {
    setWordIdx(nextIdx);
    setGuesses([]);
    setCurrentGuess("");
    setWordStatus("playing");
    setShowHint(false);
  };

  const evaluateGuess = (guess: string, target: string) => {
    const res: ("correct" | "present" | "absent")[] = Array(5).fill("absent");
    const targetArr = target.split("");
    for (let i = 0; i < 5; i++) {
      if (guess[i] === targetArr[i]) {
        res[i] = "correct";
        targetArr[i] = "_";
      }
    }
    for (let i = 0; i < 5; i++) {
      if (res[i] === "correct") continue;
      const found = targetArr.indexOf(guess[i]);
      if (found !== -1) {
        res[i] = "present";
        targetArr[found] = "_";
      }
    }
    return res;
  };

  const submitWordGuess = useCallback(() => {
    if (wordStatus !== "playing") return;
    if (currentGuess.length !== 5) {
      pushToast("Enter a 5-letter engineering term", "info");
      return;
    }
    const nextGuesses = [...guesses, currentGuess];
    setGuesses(nextGuesses);
    setCurrentGuess("");
    if (currentGuess === targetObj.word) {
      const score = Math.max(50, 140 - nextGuesses.length * 15);
      setWordStatus("won");
      recordMutation.mutate({
        game_type: "CODE_BREAKER",
        puzzle_id: `word-${targetObj.word}`,
        puzzle_title: `Code Breaker: ${targetObj.word}`,
        solved: true,
        score,
        attempts_used: nextGuesses.length,
        time_seconds: nextGuesses.length * 8,
      });
      pushToast(`Cracked '${targetObj.word}' in ${nextGuesses.length} tries! +${score} pts`, "success");
    } else if (nextGuesses.length >= 6) {
      setWordStatus("lost");
      recordMutation.mutate({
        game_type: "CODE_BREAKER",
        puzzle_id: `word-${targetObj.word}`,
        puzzle_title: `Code Breaker: ${targetObj.word}`,
        solved: false,
        score: 10,
        attempts_used: 6,
        time_seconds: 45,
      });
    }
  }, [currentGuess, guesses, pushToast, recordMutation, targetObj.word, wordStatus]);

  const handleKeyInput = useCallback(
    (key: string) => {
      if (activeGame !== "wordle" || wordStatus !== "playing") return;
      if (key === "ENTER") submitWordGuess();
      else if (key === "DEL" || key === "BACKSPACE") setCurrentGuess((g) => g.slice(0, -1));
      else if (/^[A-Z]$/.test(key) && currentGuess.length < 5) setCurrentGuess((g) => g + key);
    },
    [activeGame, currentGuess.length, submitWordGuess, wordStatus],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeGame !== "wordle") return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      handleKeyInput(e.key.toUpperCase());
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeGame, handleKeyInput]);

  const keyColors = useMemo(() => {
    const map: Record<string, "correct" | "present" | "absent"> = {};
    guesses.forEach((g) => {
      const evals = evaluateGuess(g, targetObj.word);
      g.split("").forEach((ch, i) => {
        const prev = map[ch];
        if (prev === "correct") return;
        if (evals[i] === "correct" || (!prev && evals[i]) || (prev === "absent" && evals[i] === "present")) {
          map[ch] = evals[i];
        }
      });
    });
    return map;
  }, [guesses, targetObj.word]);

  // ==================== GAME 3: 60s SPEED BLITZ ====================
  const [blitzPhase, setBlitzPhase] = useState<"idle" | "running" | "done">("idle");
  const [timeLeft, setTimeLeft] = useState(60);
  const [blitzDeck, setBlitzDeck] = useState<BlitzQuestion[]>(() => buildBlitzSessionDeck());
  const [blitzCursor, setBlitzCursor] = useState(0);
  const [blitzScore, setBlitzScore] = useState(0);
  const [blitzStreak, setBlitzStreak] = useState(0);
  const [blitzAnswered, setBlitzAnswered] = useState(0);
  const [blitzCorrect, setBlitzCorrect] = useState(0);
  const [blitzFeedback, setBlitzFeedback] = useState<"correct" | "wrong" | null>(null);

  useEffect(() => {
    if (blitzPhase !== "running") return;
    if (timeLeft <= 0) {
      setBlitzPhase("done");
      recordMutation.mutate({
        game_type: "SPEED_BLITZ",
        puzzle_id: `blitz-${Date.now()}`,
        puzzle_title: `60s Speed Blitz (${blitzCorrect}/${blitzAnswered})`,
        solved: blitzCorrect > 0,
        score: blitzScore,
        attempts_used: Math.max(1, blitzAnswered),
        time_seconds: 60,
      });
      pushToast(`Time's up! Speed Blitz score: ${blitzScore} pts`, "success");
      return;
    }
    const timer = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearInterval(timer);
  }, [blitzAnswered, blitzCorrect, blitzPhase, blitzScore, pushToast, recordMutation, timeLeft]);

  const startBlitz = () => {
    setBlitzDeck(buildBlitzSessionDeck());
    setBlitzCursor(0);
    setBlitzPhase("running");
    setTimeLeft(60);
    setBlitzScore(0);
    setBlitzStreak(0);
    setBlitzAnswered(0);
    setBlitzCorrect(0);
  };

  const currentBlitzQ = blitzDeck[blitzCursor] || BLITZ_POOL[0];

  const answerBlitz = (optIdx: number) => {
    if (blitzPhase !== "running" || blitzFeedback) return;
    const isHit = optIdx === currentBlitzQ.correct;
    setBlitzAnswered((a) => a + 1);
    if (isHit) {
      const nextStreak = blitzStreak + 1;
      const mult = Math.min(4, 1 + Math.floor(nextStreak / 3));
      setBlitzStreak(nextStreak);
      setBlitzCorrect((c) => c + 1);
      setBlitzScore((s) => s + 20 * mult);
      setBlitzFeedback("correct");
    } else {
      setBlitzStreak(0);
      setBlitzFeedback("wrong");
    }
    setTimeout(() => {
      setBlitzFeedback(null);
      setBlitzCursor((prev) => {
        const next = prev + 1;
        if (next >= blitzDeck.length) {
          setBlitzDeck(buildBlitzSessionDeck());
          return 0;
        }
        return next;
      });
    }, 260);
  };

  // ==================== GAME 4: TECH PINPOINT ====================
  const [pinIdx, setPinIdx] = useState(0);
  const [revealedClues, setRevealedClues] = useState(1);
  const [guessPin, setGuessPin] = useState("");
  const [pinStatus, setPinStatus] = useState<"playing" | "won" | "lost">("playing");
  const currentPin = PINPOINT_PUZZLES[pinIdx];

  const handlePinGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinStatus !== "playing" || !guessPin.trim()) return;
    const norm = guessPin.trim().toLowerCase();
    if (currentPin.answers.some((a) => norm === a || norm.includes(a))) {
      const score = Math.max(40, 115 - revealedClues * 15);
      setPinStatus("won");
      setRevealedClues(5);
      recordMutation.mutate({
        game_type: "PINPOINT",
        puzzle_id: currentPin.id,
        puzzle_title: `Pinpoint: ${currentPin.title}`,
        solved: true,
        score,
        attempts_used: revealedClues,
        time_seconds: 15,
      });
      pushToast(`Solved Pinpoint! +${score} pts`, "success");
    } else if (revealedClues >= 5) {
      setPinStatus("lost");
    } else {
      setRevealedClues((c) => c + 1);
    }
    setGuessPin("");
  };

  const leaderboard = statsQuery.data?.leaderboard ?? [];
  const topThree = leaderboard.slice(0, 3);

  return (
    <PageTransition className="space-y-6">
      {/* Vibrant Hero Banner with 2D Orbital Backdrop & 3D Floating Emblem */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-navy-900 via-indigo-900 to-teal-800 text-white p-6 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <OrbitalAmbient2D />
        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-teal-300 text-xs font-bold mb-2">
            <FloatingEmblem3D>
              <Gamepad2 className="h-3.5 w-3.5" />
            </FloatingEmblem3D>
            NEXORA Skill Arena & Live Global Leaderboard
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Play, Compete & Climb the Leaderboard
          </h1>
          <p className="text-sm text-slate-200 mt-1 max-w-2xl">
            Challenge yourself with Memory Pattern Grids, Tech Code Breaker (Wordle), 60-Second Speed Blitz, and Tech Pinpoint — keep your daily streak alive to avoid missed-day reminders!
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
          <div className="px-4 py-3 rounded-xl bg-white/10 border border-amber-300/35 text-center backdrop-blur-sm">
            <p className="text-[10px] uppercase tracking-wider text-amber-200 font-bold flex items-center justify-center gap-1">
              <Flame className="h-3 w-3 text-amber-300" /> Streak
            </p>
            <p className="text-2xl font-extrabold mt-0.5 text-amber-300">
              <CountUpNumber value={statsQuery.data?.streak?.current_streak ?? 0} suffix="d" />
            </p>
          </div>
          <div className="px-4 py-3 rounded-xl bg-white/10 border border-white/15 text-center backdrop-blur-sm">
            <p className="text-[10px] uppercase tracking-wider text-teal-200 font-bold">Your Rank</p>
            <p className="text-2xl font-extrabold mt-0.5">
              {statsQuery.data?.my_rank ? `#${statsQuery.data.my_rank}` : "—"}
            </p>
          </div>
          <div className="px-4 py-3 rounded-xl bg-white/10 border border-white/15 text-center backdrop-blur-sm">
            <p className="text-[10px] uppercase tracking-wider text-teal-200 font-bold">Total Pts</p>
            <p className="text-2xl font-extrabold mt-0.5">
              <CountUpNumber value={statsQuery.data?.total_score ?? 0} />
            </p>
          </div>
          <div className="px-4 py-3 rounded-xl bg-white/10 border border-white/15 text-center backdrop-blur-sm">
            <p className="text-[10px] uppercase tracking-wider text-teal-200 font-bold">Best Game</p>
            <p className="text-2xl font-extrabold mt-0.5">
              <CountUpNumber value={statsQuery.data?.best_score ?? 0} />
            </p>
          </div>
        </div>
      </div>

      {/* Daily Streak Tracker & Missed-Day Protection Card */}
      {(() => {
        const streak = statsQuery.data?.streak;
        const cur = streak?.current_streak ?? 0;
        const best = streak?.longest_streak ?? 0;
        const playedToday = streak?.played_today ?? false;
        const atRisk = streak?.streak_at_risk ?? false;
        const missed = streak?.missed_day ?? false;
        const milestoneTarget = cur < 7 ? 7 : cur < 14 ? 14 : 30;
        const milestonePct = Math.min(100, Math.round((cur / milestoneTarget) * 100));
        return (
          <Card className="p-5 border-gold-200/80 bg-gradient-to-r from-white via-amber-50/30 to-indigo-50/30 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <FloatingEmblem3D>
                  <div
                    className={`h-12 w-12 rounded-2xl flex items-center justify-center shadow-md ${
                      playedToday
                        ? "bg-gradient-to-br from-amber-400 to-orange-500 text-white"
                        : atRisk
                        ? "bg-gradient-to-br from-rose-500 to-amber-500 text-white"
                        : "bg-navy-900 text-gold-300"
                    }`}
                  >
                    <Flame className="h-6 w-6" />
                  </div>
                </FloatingEmblem3D>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base font-extrabold text-slate-900">
                      Daily Arena Streak: {cur} {cur === 1 ? "Day" : "Days"}
                    </h2>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        playedToday
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : atRisk
                          ? "bg-amber-50 text-amber-800 border border-amber-300"
                          : missed
                          ? "bg-rose-50 text-rose-700 border border-rose-200"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      <PulseBeacon2D color={playedToday ? "emerald" : atRisk ? "amber" : "gold"} />
                      {playedToday
                        ? "Completed Today ✓"
                        : atRisk
                        ? "At Risk — Play today to protect streak!"
                        : missed
                        ? "Missed Day — Reminder sent · Play to restart!"
                        : "Play a round to ignite your Day 1 streak"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Longest Streak: <strong className="text-slate-800">{best} days</strong> · Total Active Days:{" "}
                    <strong className="text-slate-800">{streak?.total_days_played ?? 0}</strong> · Auto missed-day
                    notifications enabled via In-App, Email & SMS preferences
                  </p>
                </div>
              </div>

              <div className="w-full lg:w-64 space-y-1.5">
                <div className="flex justify-between text-[11px] font-bold text-slate-600">
                  <span>Next Tier ({milestoneTarget}-Day Badge)</span>
                  <span>
                    {cur}/{milestoneTarget} days
                  </span>
                </div>
                <LinearProgressBeam percent={milestonePct} tone={playedToday ? "gold" : atRisk ? "amber" : "indigo"} />
              </div>
            </div>

            {streak?.weekly_activity && streak.weekly_activity.length > 0 && (
              <div className="grid grid-cols-7 gap-2 pt-1">
                {streak.weekly_activity.map((day, i) => (
                  <StaggerItem2D key={day.date} index={i}>
                    <div
                      className={`rounded-xl p-2 text-center border transition ${
                        day.played
                          ? "bg-gradient-to-b from-amber-50 to-orange-50/70 border-amber-300 text-amber-900 shadow-xs"
                          : day.is_today
                          ? "bg-indigo-50/60 border-dashed border-indigo-400 text-indigo-800"
                          : "bg-slate-50 border-slate-200 text-slate-400"
                      }`}
                    >
                      <p className="text-[10px] font-bold uppercase">{day.is_today ? "Today" : day.day_label}</p>
                      <div className="my-1 flex justify-center">
                        <Flame
                          className={`h-4 w-4 ${
                            day.played ? "fill-amber-500 text-orange-500" : "text-slate-300"
                          }`}
                        />
                      </div>
                      <p className="text-[10px] font-semibold">
                        {day.played ? `+${day.points}` : day.is_today ? "Open" : "—"}
                      </p>
                    </div>
                  </StaggerItem2D>
                ))}
              </div>
            )}
          </Card>
        );
      })()}

      {/* Game Switcher Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["memory", "Memory Pattern Grid", Grid, "Visual Recall"],
            ["wordle", "Tech Code Breaker", Keyboard, "Wordle Style"],
            ["blitz", "60s Speed Blitz", Zap, "Combo Multiplier"],
            ["pinpoint", "Tech Pinpoint", Lightbulb, "5-Clue Deduction"],
          ] as const
        ).map(([id, label, Icon, badge]) => (
          <button
            key={id}
            onClick={() => setActiveGame(id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeGame === id
                ? "bg-indigo-600 text-white shadow-md"
                : "bg-white border border-slate-200 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40"
            }`}
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] ${
                activeGame === id ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
              }`}
            >
              {badge}
            </span>
          </button>
        ))}
      </div>

      {/* Main Split: Game Stage (Left 7 cols) + Live Podium & Leaderboard (Right 5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* ==================== GAME 1: MEMORY MATRIX ==================== */}
          {activeGame === "memory" && (
            <Card className="p-6 space-y-5 border-indigo-100">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-indigo-600" /> Memory Pattern Grid
                  </h2>
                  <p className="text-xs text-slate-500">
                    Watch the glowing tile sequence carefully, then repeat it in exact order!
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs font-bold">
                  <span className="px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-700">
                    Level {memLevel}
                  </span>
                  <span className="px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700">
                    Score: {memScore}
                  </span>
                  <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-rose-50 text-rose-600">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <Heart
                        key={i}
                        className={`h-3.5 w-3.5 ${i < memLives ? "fill-rose-500 text-rose-500" : "text-slate-300"}`}
                      />
                    ))}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-center space-y-4">
                <div
                  style={{ perspective: "900px" }}
                  className="grid grid-cols-4 gap-2.5 p-4 rounded-2xl bg-slate-900 shadow-inner"
                >
                  {Array.from({ length: 16 }).map((_, idx) => {
                    const isLit = litTile === idx;
                    const isBad = flashWrong === idx;
                    return (
                      <motion.button
                        key={idx}
                        whileHover={memPhase === "input" ? { scale: 1.06, rotateX: -6, rotateY: 6 } : undefined}
                        whileTap={{ scale: 0.92, rotateX: 12 }}
                        animate={
                          isLit
                            ? { rotateY: [0, 18, 0], scale: 1.08 }
                            : isBad
                            ? { rotateZ: [-5, 5, -5, 0] }
                            : { rotateY: 0, scale: 1 }
                        }
                        transition={{ duration: 0.22 }}
                        style={{ transformStyle: "preserve-3d" }}
                        disabled={memPhase !== "input"}
                        onClick={() => handleTileClick(idx)}
                        className={`h-14 w-14 sm:h-16 sm:w-16 rounded-xl transition-all duration-150 ${
                          isBad
                            ? "bg-rose-500 shadow-[0_0_20px_rgba(244,63,94,0.8)]"
                            : isLit
                            ? "bg-teal-400 shadow-[0_0_24px_rgba(45,212,191,0.9)]"
                            : memPhase === "input"
                            ? "bg-slate-800 hover:bg-slate-700 border border-slate-700 cursor-pointer"
                            : "bg-slate-800/70 border border-slate-800"
                        }`}
                      />
                    );
                  })}
                </div>

                {memPhase === "idle" && (
                  <button
                    onClick={startMemoryGame}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 shadow-md"
                  >
                    <Play className="h-4 w-4" /> Start Memory Challenge
                  </button>
                )}
                {memPhase === "showing" && (
                  <p className="text-xs font-bold text-teal-700 animate-pulse">
                    Watch the pattern carefully...
                  </p>
                )}
                {memPhase === "input" && (
                  <p className="text-xs font-bold text-indigo-700">
                    Your turn! Click tile {userStep + 1} of {sequence.length}
                  </p>
                )}
                {memPhase === "over" && (
                  <div className="w-full p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-bold text-indigo-950 text-sm">
                        Game Over — Final Score: {memScore} pts (Level {memLevel})
                      </p>
                      <p className="text-xs text-indigo-700">Your score has been posted to the leaderboard!</p>
                    </div>
                    <button
                      onClick={startMemoryGame}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Play Again
                    </button>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* ==================== GAME 2: TECH CODE BREAKER (WORDLE) ==================== */}
          {activeGame === "wordle" && (
            <Card className="p-6 space-y-5 border-indigo-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <Keyboard className="h-5 w-5 text-indigo-600" /> Tech Code Breaker (Word #{wordIdx + 1})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Crack the hidden 5-letter engineering term in 6 tries. Type on your keyboard or tap keys below.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowHint((h) => !h)}
                    className="px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-xs font-semibold"
                  >
                    {showHint ? "Hide Hint" : "Show Hint"}
                  </button>
                  <button
                    onClick={() => resetWordle((wordIdx + 1) % TECH_WORDS.length)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50"
                  >
                    New Word
                  </button>
                </div>
              </div>

              {showHint && (
                <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium">
                  Hint: {targetObj.hint}
                </div>
              )}

              {/* 6x5 Wordle Grid */}
              <div className="flex flex-col items-center gap-1.5">
                {Array.from({ length: 6 }).map((_, r) => {
                  const guessStr = guesses[r] || (r === guesses.length ? currentGuess : "");
                  const isSubmitted = r < guesses.length;
                  const evals = isSubmitted ? evaluateGuess(guessStr, targetObj.word) : [];
                  return (
                    <div key={r} className="flex gap-1.5">
                      {Array.from({ length: 5 }).map((__, c) => {
                        const letter = guessStr[c] || "";
                        const st = evals[c];
                        const tileCls =
                          st === "correct"
                            ? "bg-emerald-600 border-emerald-600 text-white"
                            : st === "present"
                            ? "bg-amber-500 border-amber-500 text-white"
                            : st === "absent"
                            ? "bg-slate-500 border-slate-500 text-white"
                            : letter
                            ? "bg-white border-indigo-400 text-slate-900"
                            : "bg-slate-50 border-slate-200 text-slate-900";
                        return (
                          <motion.div
                            key={c}
                            animate={isSubmitted ? { rotateX: [0, 90, 0] } : {}}
                            transition={{ duration: 0.3, delay: c * 0.05 }}
                            className={`h-11 w-11 sm:h-12 sm:w-12 rounded-xl border-2 font-extrabold text-lg flex items-center justify-center ${tileCls}`}
                          >
                            {letter}
                          </motion.div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>

              {wordStatus !== "playing" && (
                <div
                  className={`p-4 rounded-xl border flex items-center justify-between gap-3 ${
                    wordStatus === "won"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                      : "bg-rose-50 border-rose-200 text-rose-900"
                  }`}
                >
                  <p className="text-sm font-bold">
                    {wordStatus === "won"
                      ? `Decoded '${targetObj.word}'!`
                      : `Out of tries — The word was '${targetObj.word}'.`}
                  </p>
                  <button
                    onClick={() => resetWordle((wordIdx + 1) % TECH_WORDS.length)}
                    className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold"
                  >
                    Next Word →
                  </button>
                </div>
              )}

              {/* On-Screen Keyboard */}
              <div className="space-y-1.5 pt-1">
                {KEYBOARD_ROWS.map((row, ri) => (
                  <div key={ri} className="flex justify-center gap-1">
                    {row.map((k) => {
                      const kc = keyColors[k];
                      const cls =
                        kc === "correct"
                          ? "bg-emerald-600 text-white"
                          : kc === "present"
                          ? "bg-amber-500 text-white"
                          : kc === "absent"
                          ? "bg-slate-400 text-white"
                          : "bg-slate-200 text-slate-800 hover:bg-slate-300";
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => handleKeyInput(k)}
                          className={`px-2 sm:px-3 py-2.5 rounded-lg text-xs font-bold transition ${cls}`}
                        >
                          {k}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* ==================== GAME 3: 60s SPEED BLITZ ==================== */}
          {activeGame === "blitz" && (
            <Card className="p-6 space-y-5 border-indigo-100">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <Zap className="h-5 w-5 text-amber-500" /> 60-Second CS & Logic Blitz
                  </h2>
                  <p className="text-xs text-slate-500">
                    Answer fast! Build streaks to activate up to 4x Fire Multipliers before the timer hits 0.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-900 text-white">
                    <Timer className="h-3.5 w-3.5 text-teal-300" /> {timeLeft}s
                  </span>
                  <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                    <Flame className="h-3.5 w-3.5" /> {Math.min(4, 1 + Math.floor(blitzStreak / 3))}x Combo ({blitzStreak})
                  </span>
                  <span className="px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {blitzScore} pts
                  </span>
                </div>
              </div>

              {blitzPhase === "idle" && (
                <div className="py-10 text-center space-y-4">
                  <p className="text-sm text-slate-600 max-w-md mx-auto">
                    Test your speed across Binary, Bitwise Logic, Big-O Complexity, SQL, Python, and NLP Trivia.
                  </p>
                  <button
                    onClick={startBlitz}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-sm hover:bg-amber-400 shadow-md"
                  >
                    <Play className="h-4 w-4" /> Launch 60s Speed Blitz
                  </button>
                </div>
              )}

              {blitzPhase === "running" && (
                <div className="space-y-4">
                  <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-teal-500 to-indigo-600 transition-all duration-1000"
                      style={{ width: `${(timeLeft / 60) * 100}%` }}
                    />
                  </div>
                  <div
                    className={`p-5 rounded-2xl border transition ${
                      blitzFeedback === "correct"
                        ? "bg-emerald-50 border-emerald-400"
                        : blitzFeedback === "wrong"
                        ? "bg-rose-50 border-rose-400"
                        : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold uppercase">
                      {currentBlitzQ.tag} · Q#{blitzCursor + 1}
                    </span>
                    <p className="text-base font-bold text-slate-900 mt-2">
                      {currentBlitzQ.prompt}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {currentBlitzQ.options.map((opt, idx) => (
                      <button
                        key={`${blitzCursor}-${opt}-${idx}`}
                        onClick={() => answerBlitz(idx)}
                        className="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/40 text-left font-bold text-sm text-slate-800 transition"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {blitzPhase === "done" && (
                <div className="p-6 rounded-2xl bg-indigo-50 border border-indigo-200 text-center space-y-3">
                  <Trophy className="h-10 w-10 text-amber-500 mx-auto" />
                  <h3 className="text-xl font-extrabold text-slate-900">
                    Final Blitz Score: {blitzScore} Points!
                  </h3>
                  <p className="text-xs text-slate-600">
                    Accuracy: {blitzCorrect} / {blitzAnswered} correct answers in 60 seconds.
                  </p>
                  <button
                    onClick={startBlitz}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold"
                  >
                    <RotateCcw className="h-4 w-4" /> Play Again
                  </button>
                </div>
              )}
            </Card>
          )}

          {/* ==================== GAME 4: TECH PINPOINT ==================== */}
          {activeGame === "pinpoint" && (
            <Card className="p-6 space-y-5 border-indigo-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Tech Pinpoint: {currentPin.title}</h2>
                  <p className="text-xs text-slate-500">Guess the connecting tech concept in as few clues as possible.</p>
                </div>
                <div className="flex flex-wrap gap-1">
                  {PINPOINT_PUZZLES.map((p, i) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setPinIdx(i);
                        setRevealedClues(1);
                        setPinStatus("playing");
                        setGuessPin("");
                      }}
                      className={`h-8 w-8 rounded-lg text-xs font-bold ${
                        pinIdx === i ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {currentPin.clues.map((clue, i) => (
                  <div
                    key={clue}
                    className={`p-3 rounded-xl border text-sm font-semibold flex justify-between ${
                      i < revealedClues
                        ? "bg-indigo-50/70 border-indigo-200 text-indigo-950"
                        : "bg-slate-100 border-slate-200 text-slate-400"
                    }`}
                  >
                    <span>Clue #{i + 1}</span>
                    <span>{i < revealedClues ? clue : "Locked"}</span>
                  </div>
                ))}
              </div>

              {pinStatus === "playing" ? (
                <form onSubmit={handlePinGuess} className="flex flex-wrap gap-2">
                  <input
                    value={guessPin}
                    onChange={(e) => setGuessPin(e.target.value)}
                    placeholder="Enter tech theme (e.g. Git, SQL, NLP, Kubernetes)..."
                    className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                  <button type="submit" className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold">
                    Guess
                  </button>
                  {revealedClues < 5 && (
                    <button
                      type="button"
                      onClick={() => setRevealedClues((c) => Math.min(5, c + 1))}
                      className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold"
                    >
                      Next Clue
                    </button>
                  )}
                </form>
              ) : (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5">
                  <p className="font-bold text-sm text-emerald-900">
                    Answer: {currentPin.answers[0].toUpperCase()}
                  </p>
                  <p className="text-xs text-emerald-800">{currentPin.explanation}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setPinIdx((i) => (i + 1) % PINPOINT_PUZZLES.length);
                      setRevealedClues(1);
                      setPinStatus("playing");
                      setGuessPin("");
                    }}
                    className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold"
                  >
                    Next Round →
                  </button>
                </div>
              )}
            </Card>
          )}
        </div>

        {/* ==================== RIGHT RAIL: LIVE PODIUM & GLOBAL LEADERBOARD ==================== */}
        <div className="lg:col-span-5 space-y-5">
          <Card className="p-5 space-y-4 border-amber-200/80 bg-gradient-to-b from-white to-amber-50/20">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Trophy className="h-5 w-5 text-amber-500" /> Global Leaderboard
              </h2>
              <select
                value={lbFilter}
                onChange={(e) => setLbFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                aria-label="Filter leaderboard by game"
              >
                <option value="">All Games</option>
                <option value="MEMORY_MATRIX">Memory Pattern</option>
                <option value="CODE_BREAKER">Code Breaker</option>
                <option value="SPEED_BLITZ">60s Speed Blitz</option>
                <option value="PINPOINT">Tech Pinpoint</option>
              </select>
            </div>

            {statsQuery.isLoading ? (
              <SkeletonBlock className="h-52" />
            ) : !leaderboard.length ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No scores yet — play any game on the left to claim Rank #1!
              </p>
            ) : (
              <>
                {/* Top 3 Animated 3D Podium */}
                <div className="grid grid-cols-3 gap-2 pt-2">
                  {[1, 0, 2].map((pos) => {
                    const p = topThree[pos];
                    if (!p) return <div key={pos} />;
                    const isFirst = pos === 0;
                    return (
                      <PerspectiveTiltCard3D key={p.user_id} maxTilt={10}>
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={`rounded-xl p-3 text-center border flex flex-col items-center justify-end h-full ${
                            isFirst
                              ? "bg-gradient-to-b from-amber-100 to-amber-50 border-amber-300 shadow-sm -mt-2"
                              : pos === 1
                              ? "bg-slate-100 border-slate-300"
                              : "bg-orange-50/70 border-orange-200"
                          }`}
                        >
                          {isFirst ? (
                            <FloatingEmblem3D>
                              <Crown className="h-5 w-5 text-amber-500 mb-1" />
                            </FloatingEmblem3D>
                          ) : (
                            <Medal className={`h-4 w-4 mb-1 ${pos === 1 ? "text-slate-500" : "text-amber-700"}`} />
                          )}
                          <div className="h-9 w-9 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center">
                            {p.full_name.slice(0, 2).toUpperCase()}
                          </div>
                          <p className="text-xs font-bold text-slate-900 mt-1.5 truncate w-full">
                            {p.full_name}
                          </p>
                          <p className="text-[10px] text-slate-500 flex items-center justify-center gap-1">
                            #{p.rank}
                            {(p.current_streak ?? 0) > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-orange-600 font-bold">
                                · 🔥{p.current_streak}d
                              </span>
                            )}
                          </p>
                          <p className="text-sm font-extrabold text-indigo-700 mt-0.5">{p.total_score} pts</p>
                        </motion.div>
                      </PerspectiveTiltCard3D>
                    );
                  })}
                </div>

                {/* Ranked Table */}
                <div className="divide-y divide-slate-100 border rounded-xl bg-white overflow-hidden">
                  {leaderboard.map((row) => (
                    <div
                      key={row.user_id}
                      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs ${
                        row.is_me ? "bg-indigo-50/90 font-semibold" : ""
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`h-6 w-6 rounded-full flex items-center justify-center font-bold text-[11px] shrink-0 ${
                            row.rank === 1
                              ? "bg-amber-400 text-slate-950"
                              : row.rank === 2
                              ? "bg-slate-300 text-slate-900"
                              : row.rank === 3
                              ? "bg-amber-700 text-white"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {row.rank}
                        </span>
                        <div className="min-w-0">
                          <p className="text-slate-900 truncate">
                            {row.full_name} {row.is_me && <span className="text-indigo-700">(You)</span>}
                          </p>
                          <p className="text-[10px] text-slate-500 flex items-center gap-1.5">
                            <span>
                              {row.puzzles_solved} solved · Best: {row.best_score}
                            </span>
                            {(row.current_streak ?? 0) > 0 && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full bg-amber-50 text-orange-600 font-bold border border-amber-200">
                                🔥 {row.current_streak}d
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      <span className="font-extrabold text-indigo-700 shrink-0">{row.total_score} pts</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>

          {/* Recent Personal Matches */}
          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Award className="h-4 w-4 text-indigo-600" /> Your Recent Runs
            </h3>
            {!(statsQuery.data?.recent_attempts ?? []).length ? (
              <p className="text-xs text-slate-500">Finish any game above to log your first score.</p>
            ) : (
              <div className="space-y-2">
                {statsQuery.data?.recent_attempts.slice(0, 5).map((a: any) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{a.puzzle_title}</p>
                      <p className="text-[10px] text-slate-500">{a.game_type.replace(/_/g, " ")}</p>
                    </div>
                    <span className="font-bold text-emerald-700 shrink-0">+{a.score}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </PageTransition>
  );
};

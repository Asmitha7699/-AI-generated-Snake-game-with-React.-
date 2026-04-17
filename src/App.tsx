import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, Trophy } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const TRACKS = [
  {
    id: 1,
    title: 'Neon Horizon',
    artist: 'AI Generator - Alpha',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3'
  },
  {
    id: 2,
    title: 'Cybernetic Groove',
    artist: 'AI Generator - Beta',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3'
  },
  {
    id: 3,
    title: 'Synthwave Alpha',
    artist: 'AI Generator - Gamma',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3'
  }
];

const BOARD_SIZE = 20;
const CELL_SIZE = 20;
const INITIAL_SPEED = 150;
const MIN_SPEED = 50;

type Point = { x: number; y: number };
type Particle = { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string };

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);

  const audioRef = useRef<HTMLAudioElement>(null);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.5);
  const [isMuted, setIsMuted] = useState(false);

  const snakeRef = useRef<Point[]>([{ x: 10, y: 10 }]);
  const foodRef = useRef<Point>({ x: 15, y: 10 });
  const directionRef = useRef<Point>({ x: 1, y: 0 });
  const nextDirectionRef = useRef<Point>({ x: 1, y: 0 });
  const speedRef = useRef(INITIAL_SPEED);
  const lastTimeRef = useRef(0);
  const animationFrameIdRef = useRef<number | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const shakeTimeRef = useRef(0);

  const createParticles = useCallback((x: number, y: number, color: string, count: number) => {
    for (let i = 0; i < count; i++) {
      particlesRef.current.push({
        x: x * CELL_SIZE + CELL_SIZE / 2,
        y: y * CELL_SIZE + CELL_SIZE / 2,
        vx: (Math.random() - 0.5) * 8,
        vy: (Math.random() - 0.5) * 8,
        life: 1,
        maxLife: 20 + Math.random() * 20,
        color
      });
    }
  }, []);

  const spawnFood = useCallback(() => {
    let newFood: Point;
    while (true) {
      newFood = {
        x: Math.floor(Math.random() * BOARD_SIZE),
        y: Math.floor(Math.random() * BOARD_SIZE)
      };
      const isOnSnake = snakeRef.current.some(
        (segment) => segment.x === newFood.x && segment.y === newFood.y
      );
      if (!isOnSnake) break;
    }
    foodRef.current = newFood;
  }, []);

  const resetGame = useCallback(() => {
    snakeRef.current = [{ x: 10, y: 10 }];
    directionRef.current = { x: 1, y: 0 };
    nextDirectionRef.current = { x: 1, y: 0 };
    speedRef.current = INITIAL_SPEED;
    particlesRef.current = [];
    shakeTimeRef.current = 0;
    setScore(0);
    setGameOver(false);
    setGameStarted(true);
    spawnFood();
    lastTimeRef.current = performance.now();
  }, [spawnFood]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    
    // Screen shake
    if (shakeTimeRef.current > 0) {
      const dx = (Math.random() - 0.5) * 10 * (shakeTimeRef.current / 20);
      const dy = (Math.random() - 0.5) * 10 * (shakeTimeRef.current / 20);
      ctx.translate(dx, dy);
      shakeTimeRef.current--;
    }

    // Grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= BOARD_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * CELL_SIZE, 0);
      ctx.lineTo(i * CELL_SIZE, canvas.height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * CELL_SIZE);
      ctx.lineTo(canvas.width, i * CELL_SIZE);
      ctx.stroke();
    }

    // Draw Particles
    for (let i = particlesRef.current.length - 1; i >= 0; i--) {
      const p = particlesRef.current[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life++;
      
      const opacity = Math.max(0, 1 - p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = opacity;
      ctx.shadowBlur = 10;
      ctx.shadowColor = p.color;
      
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3 * opacity, 0, Math.PI * 2);
      ctx.fill();
      
      if (p.life >= p.maxLife) {
        particlesRef.current.splice(i, 1);
      }
    }
    ctx.globalAlpha = 1.0;

    // Draw Food
    ctx.shadowBlur = 15;
    ctx.shadowColor = '#ff2a85';
    ctx.fillStyle = '#ff2a85';
    ctx.beginPath();
    ctx.rect(
      foodRef.current.x * CELL_SIZE + 2,
      foodRef.current.y * CELL_SIZE + 2,
      CELL_SIZE - 4,
      CELL_SIZE - 4
    );
    ctx.fill();

    // Draw Snake
    ctx.shadowBlur = 15;
    ctx.shadowColor = '#00ff66';
    
    snakeRef.current.forEach((segment, index) => {
      ctx.fillStyle = index === 0 ? '#ffffff' : '#00ff66';
      ctx.beginPath();
      ctx.roundRect(
        segment.x * CELL_SIZE + 1,
        segment.y * CELL_SIZE + 1,
        CELL_SIZE - 2,
        CELL_SIZE - 2,
        4
      );
      ctx.fill();
    });

    ctx.restore();
  }, []);

  const gameLoop = useCallback((time: number) => {
    if (!gameStarted || gameOver) {
      draw();
      animationFrameIdRef.current = requestAnimationFrame(gameLoop);
      return;
    }

    const elapsed = time - lastTimeRef.current;
    
    // Always draw for smooth particle animation
    draw();

    if (elapsed >= speedRef.current) {
      directionRef.current = nextDirectionRef.current;
      const head = { ...snakeRef.current[0] };
      head.x += directionRef.current.x;
      head.y += directionRef.current.y;

      // Collisions
      if (
        head.x < 0 || head.x >= BOARD_SIZE || head.y < 0 || head.y >= BOARD_SIZE ||
        snakeRef.current.some((segment) => segment.x === head.x && segment.y === head.y)
      ) {
        shakeTimeRef.current = 20; // Big shake on death
        createParticles(snakeRef.current[0].x, snakeRef.current[0].y, '#00ff66', 30);
        setGameOver(true);
        animationFrameIdRef.current = requestAnimationFrame(gameLoop);
        return;
      }

      snakeRef.current.unshift(head);

      if (head.x === foodRef.current.x && head.y === foodRef.current.y) {
        shakeTimeRef.current = 5; // Mini shake on eat
        createParticles(head.x, head.y, '#ff2a85', 15);
        let newScore = 0;
        setScore((s) => {
          newScore = s + 10;
          return newScore;
        });
        speedRef.current = Math.max(MIN_SPEED, INITIAL_SPEED - Math.floor(newScore / 50) * 10);
        spawnFood();
      } else {
        snakeRef.current.pop();
      }

      lastTimeRef.current = time - (elapsed % speedRef.current);
    }

    animationFrameIdRef.current = requestAnimationFrame(gameLoop);
  }, [draw, gameOver, gameStarted, spawnFood, createParticles]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!gameStarted || gameOver) {
        if (e.key === 'Enter' || e.key === ' ') {
          resetGame();
        }
        return;
      }

      const currentDir = directionRef.current;
      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          e.preventDefault();
          if (currentDir.y !== 1) nextDirectionRef.current = { x: 0, y: -1 };
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          e.preventDefault();
          if (currentDir.y !== -1) nextDirectionRef.current = { x: 0, y: 1 };
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          if (currentDir.x !== 1) nextDirectionRef.current = { x: -1, y: 0 };
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          if (currentDir.x !== -1) nextDirectionRef.current = { x: 1, y: 0 };
          break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameOver, gameStarted, resetGame]);

  useEffect(() => {
    animationFrameIdRef.current = requestAnimationFrame(gameLoop);
    return () => {
      if (animationFrameIdRef.current) cancelAnimationFrame(animationFrameIdRef.current);
    };
  }, [gameLoop]);

  useEffect(() => {
    if (score > highScore) setHighScore(score);
  }, [score, highScore]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  useEffect(() => {
    if (isPlaying && audioRef.current) {
      audioRef.current.play().catch(console.error);
    }
  }, [currentTrackIndex, isPlaying]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play().catch(console.error);
    }
    setIsPlaying(!isPlaying);
  };

  const nextTrack = () => setCurrentTrackIndex((prev) => (prev + 1) % TRACKS.length);
  const prevTrack = () => setCurrentTrackIndex((prev) => (prev - 1 + TRACKS.length) % TRACKS.length);
  const handleAudioEnded = () => nextTrack();

  return (
    <div id="app-wrapper" className="min-h-screen bg-[#050505] text-white overflow-hidden relative flex flex-col items-center justify-center p-4">
      <div id="scanline-overlay" className="scanline"></div>
      
      <div id="bg-glow-pink" className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-[#ff2a85] opacity-5 blur-[120px] pointer-events-none"></div>
      <div id="bg-glow-cyan" className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-[#00f3ff] opacity-5 blur-[120px] pointer-events-none"></div>

      <motion.header 
        id="app-header"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 text-center z-10 w-full max-w-4xl flex items-center justify-between"
      >
        <div id="brand-title">
          <h1 id="title-text" className="text-4xl sm:text-5xl font-sans font-bold neon-text-cyan tracking-tighter uppercase uppercase">
            Neon <span id="title-accent" className="neon-text-pink">Snake</span>
          </h1>
          <p id="subtitle-text" className="font-mono text-sm uppercase tracking-widest text-[#888] mt-2">
            Synthwave Edition
          </p>
        </div>
        <div id="score-board" className="text-right flex flex-col items-end">
          <div id="high-score" className="flex items-center gap-2 mb-1">
            <Trophy id="trophy-icon" className="w-5 h-5 text-yellow-500" />
            <span id="high-score-val" className="font-mono text-xl text-yellow-500">{highScore}</span>
          </div>
          <motion.div 
            id="current-score"
            key={score}
            initial={{ scale: score > 0 ? 1.2 : 1 }}
            animate={{ scale: 1 }}
            className="font-mono text-sm bg-[#111] px-3 py-1 rounded neon-border-green uppercase tracking-wide"
          >
            Score: <span id="current-score-val" className="neon-text-green font-bold">{score}</span>
          </motion.div>
        </div>
      </motion.header>

      <main id="app-main" className="flex flex-col lg:flex-row gap-8 items-center justify-center w-full max-w-6xl z-10">
        
        {/* Game Canvas Container */}
        <motion.div 
          id="game-container-wrapper"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className="relative group w-full max-w-[400px]"
        >
          <div id="game-glow-bg" className="absolute inset-0 bg-[#00ff66] opacity-10 blur-xl rounded-xl transition-opacity duration-500 group-hover:opacity-20 pointer-events-none"></div>
          <div id="game-panel" className="bg-[#111] p-2 rounded-xl neon-border-green relative w-full aspect-square">
            <canvas
              id="game-canvas"
              ref={canvasRef}
              width={BOARD_SIZE * CELL_SIZE}
              height={BOARD_SIZE * CELL_SIZE}
              className="bg-[#050505] rounded-lg w-full h-full block"
            ></canvas>
            
            <AnimatePresence>
              {!gameStarted && !gameOver && (
                <motion.div 
                  id="overlay-start"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 backdrop-blur-sm rounded-xl"
                >
                  <p id="start-msg" className="font-mono text-lg neon-text-cyan mb-4 animate-pulse uppercase tracking-wider text-center px-4">
                    Press Enter or Space
                  </p>
                  <div id="controls-hint" className="flex gap-2">
                    <span id="key-w" className="p-2 bg-[#222] rounded border border-[#333] font-mono text-xs text-center w-8 h-8 flex items-center justify-center">W</span>
                    <span id="key-a" className="p-2 bg-[#222] rounded border border-[#333] font-mono text-xs text-center w-8 h-8 flex items-center justify-center">A</span>
                    <span id="key-s" className="p-2 bg-[#222] rounded border border-[#333] font-mono text-xs text-center w-8 h-8 flex items-center justify-center">S</span>
                    <span id="key-d" className="p-2 bg-[#222] rounded border border-[#333] font-mono text-xs text-center w-8 h-8 flex items-center justify-center">D</span>
                  </div>
                </motion.div>
              )}
              
              {gameOver && (
                <motion.div 
                  id="overlay-game-over"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm rounded-xl"
                >
                  <h2 id="game-over-title" className="text-4xl font-bold neon-text-pink mb-2 uppercase tracking-tight">Game Over</h2>
                  <p id="game-over-score" className="font-mono text-sm text-[#888] mb-6 tracking-widest uppercase">Final Score: {score}</p>
                  <button 
                    id="btn-restart"
                    onClick={resetGame}
                    className="px-6 py-3 bg-transparent neon-border-cyan neon-text-cyan hover:bg-[#00f3ff] hover:text-[#050505] transition-all duration-300 font-mono tracking-widest uppercase rounded focus:outline-none"
                  >
                    Restart
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        {/* Music Player */}
        <motion.div 
          id="music-player-panel"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-[#111] w-full max-w-sm rounded-xl p-6 neon-border-pink flex flex-col relative overflow-hidden backdrop-blur-md"
        >
          <div id="player-decor" className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-[rgba(255,42,133,0.1)] to-transparent pointer-events-none rounded-tr-xl"></div>
          
          <h2 id="player-title" className="font-mono text-xs tracking-[0.2em] uppercase text-[#ff2a85] mb-6">Currently Playing</h2>
          
          <div id="track-info" className="flex flex-col gap-1 mb-8">
            <h3 id="track-name" className="font-sans text-xl font-bold tracking-tight text-white line-clamp-1">
              {TRACKS[currentTrackIndex].title}
            </h3>
            <p id="track-artist" className="font-mono text-sm text-[#888] uppercase tracking-wide line-clamp-1">
              {TRACKS[currentTrackIndex].artist}
            </p>
          </div>

          <audio 
            id="audio-element"
            ref={audioRef} 
            src={TRACKS[currentTrackIndex].src} 
            onEnded={handleAudioEnded}
          />

          <div id="player-controls" className="flex items-center justify-center gap-6 mb-8">
            <button 
              id="btn-prev-track"
              onClick={prevTrack}
              className="text-[#888] hover:neon-text-cyan transition-colors"
              aria-label="Previous Track"
            >
              <SkipBack id="icon-prev" className="w-6 h-6" />
            </button>
            <button 
              id="btn-toggle-play"
              onClick={togglePlay}
              className="w-14 h-14 rounded-full bg-[#1a1a1a] border border-[#333] flex items-center justify-center hover:neon-border-pink hover:text-[#ff2a85] transition-all transform hover:scale-105 active:scale-95"
              aria-label={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? <Pause id="icon-pause" className="w-6 h-6 fill-current" /> : <Play id="icon-play" className="w-6 h-6 ml-1 fill-current" />}
            </button>
            <button 
              id="btn-next-track"
              onClick={nextTrack}
              className="text-[#888] hover:neon-text-cyan transition-colors"
              aria-label="Next Track"
            >
              <SkipForward id="icon-next" className="w-6 h-6" />
            </button>
          </div>

          <div id="volume-control-layout" className="flex items-center gap-4 border-t border-[#222] pt-6 relative z-20">
            <button 
              id="btn-toggle-mute"
              onClick={() => setIsMuted(!isMuted)}
              className="text-[#888] hover:text-white transition-colors"
              aria-label="Toggle Mute"
            >
              {isMuted || volume === 0 ? <VolumeX id="icon-vol-x" className="w-5 h-5" /> : <Volume2 id="icon-vol-2" className="w-5 h-5" />}
            </button>
            <input 
              id="volume-slider"
              type="range" 
              min="0" 
              max="1" 
              step="0.01" 
              value={isMuted ? 0 : volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              aria-label="Volume Slider"
              className="w-full h-1 bg-[#333] rounded-full appearance-none outline-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#00f3ff] hover:[&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(0,243,255,0.8)]"
            />
          </div>
          
          <div id="visualizer-container" className="mt-6 flex items-end justify-center gap-1 h-6 px-4 absolute bottom-0 left-0 right-0 opacity-30 pointer-events-none">
            {[...Array(20)].map((_, i) => (
              <motion.div 
                id={`visualizer-bar-${i}`}
                key={i} 
                className="w-full bg-[#ff2a85]"
                animate={{
                  height: isPlaying ? ['20%', '100%', '30%', '80%', '10%'] : '10%'
                }}
                transition={{
                  repeat: Infinity,
                  repeatType: "mirror",
                  duration: 0.5 + Math.random() * 0.5,
                  delay: i * 0.05
                }}
              />
            ))}
          </div>
        </motion.div>
      </main>

      <motion.footer 
        id="app-footer"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
        className="mt-auto pt-8 font-mono text-[10px] uppercase tracking-widest text-[#555] z-10 text-center"
      >
        Use WASD or ARROW KEYS to move &bull; Keep focus on the game area
      </motion.footer>
    </div>
  );
}

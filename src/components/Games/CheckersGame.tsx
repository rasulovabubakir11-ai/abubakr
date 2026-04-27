import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { RotateCcw, Trophy, Users, Cpu, History } from 'lucide-react';

type Color = 'white' | 'red';
type Piece = { color: Color; king: boolean };
type Board = (Piece | null)[][];

const INITIAL_BOARD: Board = Array(8).fill(null).map((_, r) => 
  Array(8).fill(null).map((_, c) => {
    if ((r + c) % 2 === 1) {
      if (r < 3) return { color: 'red', king: false };
      if (r > 4) return { color: 'white', king: false };
    }
    return null;
  })
);

export default function CheckersGame() {
  const [board, setBoard] = useState<Board>(INITIAL_BOARD);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [activeCapturePiece, setActiveCapturePiece] = useState<[number, number] | null>(null);
  const [turn, setTurn] = useState<Color>('white');
  const [scores, setScores] = useState({ white: 0, red: 0 });
  const [mode, setMode] = useState<'SOLO' | 'DUO'>('SOLO');
  const [isBotThinking, setIsBotThinking] = useState(false);
  const [gameOver, setGameOver] = useState<Color | 'None' | null>(null);

  // Helper: Valid moves for a piece
  const getValidMoves = useCallback((r: number, c: number, currentBoard: Board, captureOnly: boolean = false) => {
    const piece = currentBoard[r][c];
    if (!piece) return [];

    const moves: [number, number, [number, number] | null][] = [];
    const directions = [-1, 1];
    const columns = [-1, 1];

    if (piece.king) {
      // Flying King logic: can move any distance on diagonals
      for (const dr of directions) {
        for (const dc of columns) {
          let nr = r + dr;
          let nc = c + dc;
          let hasCaptured = false;
          let midPos: [number, number] | null = null;

          while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const target = currentBoard[nr][nc];
            if (!target) {
              if (!hasCaptured) {
                if (!captureOnly) moves.push([nr, nc, null]);
              } else {
                moves.push([nr, nc, midPos]);
              }
            } else {
              if (target.color === piece.color || hasCaptured) break;
              // Try to jump
              const jr = nr + dr;
              const jc = nc + dc;
              if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8 && !currentBoard[jr][jc]) {
                hasCaptured = true;
                midPos = [nr, nc];
                nr = jr - dr; // Offset for loop increment
                nc = jc - dc;
              } else {
                break;
              }
            }
            nr += dr;
            nc += dc;
          }
        }
      }
    } else {
      // Normal piece logic
      for (const dr of directions) {
        for (const dc of columns) {
          const nr = r + dr;
          const nc = c + dc;
          
          // Simple move (only forward unless king, but non-kings move only forward)
          const isForward = piece.color === 'white' ? dr < 0 : dr > 0;
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && !currentBoard[nr][nc] && isForward && !captureOnly) {
            moves.push([nr, nc, null]);
          }

          // Capture move (can be backward)
          const cr = r + dr * 2;
          const cc = c + dc * 2;
          const mr = r + dr;
          const mc = c + dc;
          if (cr >= 0 && cr < 8 && cc >= 0 && cc < 8 && !currentBoard[cr][cc]) {
            const midPiece = currentBoard[mr][mc];
            if (midPiece && midPiece.color !== piece.color) {
              moves.push([cr, cc, [mr, mc]]);
            }
          }
        }
      }
    }
    return moves;
  }, []);

  // Helper: Get all available captures for the current turn
  const getAllAvailableCaptures = useCallback((currentBoard: Board, color: Color) => {
    const captures: { from: [number, number], moves: [number, number, [number, number] | null][] }[] = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = currentBoard[r][c];
        if (piece && piece.color === color) {
          const validMoves = getValidMoves(r, c, currentBoard, true);
          const jumpMoves = validMoves.filter(m => m[2] !== null);
          if (jumpMoves.length > 0) {
            captures.push({ from: [r, c], moves: jumpMoves });
          }
        }
      }
    }
    return captures;
  }, [getValidMoves]);

  // Bot Logic
  const makeBotMove = useCallback(() => {
    if (gameOver || mode === 'DUO' || turn === 'white') return;

    setIsBotThinking(true);
    setTimeout(() => {
      const captures = getAllAvailableCaptures(board, 'red');
      let chosenMove: any = null;

      if (captures.length > 0) {
        // Must capture
        const cap = captures[Math.floor(Math.random() * captures.length)];
        const move = cap.moves[Math.floor(Math.random() * cap.moves.length)];
        chosenMove = { from: cap.from, to: [move[0], move[1]], capture: move[2] };
      } else {
        const allMoves: any[] = [];
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const piece = board[r][c];
            if (piece && piece.color === 'red') {
              const moves = getValidMoves(r, c, board);
              moves.forEach(m => allMoves.push({ from: [r, c], to: [m[0], m[1]], capture: m[2] }));
            }
          }
        }
        if (allMoves.length > 0) {
          chosenMove = allMoves[Math.floor(Math.random() * allMoves.length)];
        }
      }

      if (chosenMove) {
        let newBoard = board.map(row => [...row]);
        
        const executeMove = (mv: any, b: Board) => {
          const piece = b[mv.from[0]][mv.from[1]]!;
          b[mv.to[0]][mv.to[1]] = piece;
          b[mv.from[0]][mv.from[1]] = null;

          if (mv.capture) {
            b[mv.capture[0]][mv.capture[1]] = null;
            setScores(s => ({ ...s, red: s.red + 1 }));
            
            const nextCaptures = getValidMoves(mv.to[0], mv.to[1], b, true).filter(m => m[2] !== null);
            if (nextCaptures.length > 0) {
              const nextMove = { from: mv.to, to: [nextCaptures[0][0], nextCaptures[0][1]] as [number, number], capture: nextCaptures[0][2] };
              executeMove(nextMove, b);
            }
          }
          if (mv.to[0] === 7) piece.king = true;
        };

        executeMove(chosenMove, newBoard);
        setBoard(newBoard);
        setTurn('white');
      } else {
        setGameOver('white');
      }
      setIsBotThinking(false);
    }, 1000);
  }, [board, gameOver, mode, turn, getValidMoves, getAllAvailableCaptures]);

  useEffect(() => {
    if (turn === 'red' && mode === 'SOLO' && !isBotThinking && !gameOver) {
      makeBotMove();
    }
  }, [turn, mode, isBotThinking, gameOver, makeBotMove]);

  const handleClick = (r: number, c: number) => {
    if (gameOver || (mode === 'SOLO' && turn === 'red')) return;

    const piece = board[r][c];
    const availableCaptures = getAllAvailableCaptures(board, turn);
    const mustCapture = availableCaptures.length > 0;
    
    // If in the middle of a multi-capture, must continue with that piece
    if (activeCapturePiece) {
      const [sr, sc] = activeCapturePiece;
      if (r === sr && c === sc) return;

      const validMoves = getValidMoves(sr, sc, board, true).filter(m => m[2] !== null);
      const move = validMoves.find(m => m[0] === r && m[1] === c);

      if (move) {
        const [tr, tc, cap] = move;
        const newBoard = board.map(rowArr => [...rowArr]);
        const movingPiece = newBoard[sr][sc]!;
        newBoard[tr][tc] = movingPiece;
        newBoard[sr][sc] = null;

        if (cap) {
          newBoard[cap[0]][cap[1]] = null;
          setScores(s => ({ ...s, [turn]: s[turn as keyof typeof s] + 1 }));
        }

        // Check for more captures
        const nextCaptures = getValidMoves(tr, tc, newBoard, true).filter(m => m[2] !== null);
        
        if (nextCaptures.length > 0) {
          setBoard(newBoard);
          setActiveCapturePiece([tr, tc]);
          setSelected([tr, tc]);
          return;
        }

        // Promotion
        if (movingPiece.color === 'white' && tr === 0) movingPiece.king = true;
        if (movingPiece.color === 'red' && tr === 7) movingPiece.king = true;

        finishTurn(newBoard);
      }
      return;
    }

    if (selected) {
      const [sr, sc] = selected;
      const validMoves = getValidMoves(sr, sc, board, mustCapture);
      const move = validMoves.find(m => m[0] === r && m[1] === c);

      if (move) {
        const [tr, tc, cap] = move;
        const newBoard = board.map(rowArr => [...rowArr]);
        const movingPiece = newBoard[sr][sc]!;
        newBoard[tr][tc] = movingPiece;
        newBoard[sr][sc] = null;

        if (cap) {
          newBoard[cap[0]][cap[1]] = null;
          setScores(s => ({ ...s, [turn]: s[turn as keyof typeof s] + 1 }));
          
          // Check for multi-capture
          const nextCaptures = getValidMoves(tr, tc, newBoard, true).filter(m => m[2] !== null);
          if (nextCaptures.length > 0) {
            setBoard(newBoard);
            setActiveCapturePiece([tr, tc]);
            setSelected([tr, tc]);
            return;
          }
        }

        // King promotion
        if (movingPiece.color === 'white' && tr === 0) movingPiece.king = true;
        if (movingPiece.color === 'red' && tr === 7) movingPiece.king = true;

        finishTurn(newBoard);
      } else if (piece && piece.color === turn) {
        // Only select if not forced to capture with someone else
        if (mustCapture) {
           const canPieceCapture = availableCaptures.some(ac => ac.from[0] === r && ac.from[1] === c);
           if (canPieceCapture) setSelected([r, c]);
        } else {
           setSelected([r, c]);
        }
      } else {
        setSelected(null);
      }
    } else if (piece && piece.color === turn) {
      if (mustCapture) {
        const canPieceCapture = availableCaptures.some(ac => ac.from[0] === r && ac.from[1] === c);
        if (canPieceCapture) setSelected([r, c]);
      } else {
        setSelected([r, c]);
      }
    }
  };

  const finishTurn = (newBoard: Board) => {
    setBoard(newBoard);
    setTurn(turn === 'white' ? 'red' : 'white');
    setSelected(null);
    setActiveCapturePiece(null);

    // Check Win Condition
    const redCount = newBoard.flat().filter(p => p?.color === 'red').length;
    const whiteCount = newBoard.flat().filter(p => p?.color === 'white').length;
    if (redCount === 0) setGameOver('white');
    if (whiteCount === 0) setGameOver('red');
  };

  const reset = () => {
    setBoard(INITIAL_BOARD);
    setTurn('white');
    setScores({ white: 0, red: 0 });
    setSelected(null);
    setActiveCapturePiece(null);
    setGameOver(null);
    setIsBotThinking(false);
  };

  return (
    <div className="flex flex-col items-center gap-10 py-10 px-4 bg-zinc-950 border border-zinc-800 rounded-sm font-sans relative overflow-hidden">
      {/* Table Background Glow */}
      <div className="absolute inset-0 bg-red-900/5 pointer-events-none blur-3xl opacity-10" />

      {/* Header UI */}
      <div className="w-full max-w-4xl flex flex-col md:flex-row justify-between items-center gap-8 z-10">
        <div className="flex items-center gap-4">
           <button 
             onClick={() => { setMode('SOLO'); reset(); }}
             className={`p-4 rounded-sm border transition-all ${mode === 'SOLO' ? 'bg-red-600/10 border-red-600' : 'bg-zinc-900 border-zinc-800 hover:border-zinc-700'}`}
           >
              <Cpu className={`w-6 h-6 ${mode === 'SOLO' ? 'text-red-500' : 'text-zinc-600'}`} />
              <div className="text-[10px] font-black mt-2 text-zinc-500 uppercase tracking-tighter">SOLO BOT</div>
           </button>
           <button 
             onClick={() => { setMode('DUO'); reset(); }}
             className={`p-4 rounded-sm border transition-all ${mode === 'DUO' ? 'bg-zinc-900/50 border-orange-600/20 hover:border-orange-600/50' : 'bg-zinc-900 border-zinc-800'}`}
           >
              <Users className={`w-6 h-6 ${mode === 'DUO' ? 'text-orange-500' : 'text-zinc-600'}`} />
              <div className="text-[10px] font-black mt-2 text-zinc-500 uppercase tracking-tighter">DUO DUEL</div>
           </button>
        </div>

        <div className="flex items-center gap-8 bg-zinc-900/50 backdrop-blur-md border border-zinc-800 p-6 rounded-sm shadow-2xl">
           <div className="flex items-center gap-6">
              <div className="flex flex-col items-center">
                 <div className="w-8 h-8 rounded-full bg-white border-2 border-zinc-400 mb-2 shadow-lg" />
                 <div className={`text-xl font-black ${turn === 'white' ? 'text-white' : 'text-zinc-500'}`}>{scores.white}</div>
                 <div className="text-[8px] font-black text-zinc-600 uppercase">OQLAR</div>
              </div>
              <div className="h-12 w-px bg-zinc-800" />
              <div className="flex flex-col items-center">
                 <div className="w-8 h-8 rounded-full bg-red-600 border-2 border-red-800 mb-2 shadow-lg" />
                 <div className={`text-xl font-black ${turn === 'red' ? 'text-red-500' : 'text-zinc-500'}`}>{scores.red}</div>
                 <div className="text-[8px] font-black text-zinc-600 uppercase">QORALAR</div>
              </div>
           </div>
           <div className="h-10 w-px bg-zinc-800" />
           <div className="flex flex-col items-center">
              <div className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mb-1 font-bold">Hozirgi Gal</div>
              <div className={`text-2xl font-black uppercase italic tracking-tighter ${turn === 'white' ? 'text-white' : 'text-red-600'}`}>
                {turn === 'white' ? 'OQLAR' : 'QORALAR'}
              </div>
           </div>
        </div>
      </div>

      {/* Checkers Table */}
      <div className="relative group z-10 mb-8">
        {/* Decorative Frame */}
        <div className="absolute -inset-10 bg-[#2d1b0f] border-8 border-[#1d0b00] rounded shadow-[0_40px_80px_rgba(0,0,0,0.9)]" />
        <div className="absolute -inset-8 border-2 border-zinc-950/30 rounded pointer-events-none" />

        <div className="relative bg-zinc-950 p-2 shadow-inner border-4 border-zinc-900">
          <div className="grid grid-cols-8 border-2 border-zinc-900 bg-zinc-900">
            {board.map((rowArr, r) => 
              rowArr.map((piece, c) => {
                const isDark = (r + c) % 2 === 1;
                const isSelected = selected && selected[0] === r && selected[1] === c;
                const isValidMove = selected ? getValidMoves(selected[0], selected[1], board).some(m => m[0] === r && m[1] === c) : false;

                return (
                  <div 
                    key={`${r}-${c}`}
                    onClick={() => handleClick(r, c)}
                    className={`w-11 h-11 md:w-16 md:h-16 flex items-center justify-center cursor-pointer transition-all relative
                      ${isDark ? 'bg-[#3d2b1f]' : 'bg-[#a39480]'}
                      ${isSelected ? 'bg-yellow-500/40 ring-4 ring-yellow-500 ring-inset' : 'hover:brightness-110'}
                      ${isValidMove ? 'after:content-[""] after:w-3 after:h-3 after:bg-white/20 after:rounded-full' : ''}
                    `}
                  >
                    {piece && (
                      <motion.div 
                        layoutId={`piece-${r}-${c}-${piece.color}`}
                        className={`w-9 h-9 md:w-13 md:h-13 rounded-full border-2 shadow-2xl flex items-center justify-center relative
                          ${piece.color === 'white' ? 'bg-zinc-100 border-zinc-400' : 'bg-red-700 border-red-900'}
                          active:scale-95 transition-transform duration-75
                        `}
                      >
                        {/* Piece Texture Ridges */}
                        <div className="absolute inset-2 border border-black/10 rounded-full" />
                        <div className="absolute inset-3 border border-black/5 rounded-full" />
                        
                        {piece.king && (
                          <motion.div 
                            initial={{ scale: 0 }} 
                            animate={{ scale: 1 }} 
                            className="text-yellow-500 text-lg md:text-2xl drop-shadow-md z-10"
                          >
                            ★
                          </motion.div>
                        )}
                      </motion.div>
                    )}

                    {/* Hints */}
                    {isSelected && (
                      <div className="absolute inset-0 bg-yellow-500/5 animate-pulse" />
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className="w-full max-w-md flex flex-col gap-4 z-10">
        <button 
          onClick={reset}
          className="w-full bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white py-5 font-black uppercase text-xs flex items-center justify-center gap-4 transition-all border border-zinc-800 shadow-xl"
        >
          <RotateCcw className="w-4 h-4" /> DOSKANI TOZALASH
        </button>

        <div className="p-6 bg-zinc-900/30 border border-zinc-800/50 rounded-sm backdrop-blur-sm">
           <div className="flex items-center gap-3 mb-2">
              <History className="w-4 h-4 text-zinc-500" />
              <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Qisqa Yo'riqnoma</span>
           </div>
           <p className="text-[9px] font-mono text-zinc-600 uppercase leading-relaxed font-bold">
              Diagonal harakat: Faqat oldinga. <br/>
              Yeyish: Raqib ustidan sakshash. <br/>
              Shoh: Oxirgi qatorda dona yulduzga aylanib, barcha tomonga yura oladi.
           </p>
        </div>
      </div>

      {/* Winner Modal */}
      <AnimatePresence>
        {gameOver && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-xl p-8"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-zinc-900 border-2 border-zinc-800 p-12 text-center flex flex-col items-center gap-8 shadow-[0_0_100px_rgba(220,38,38,0.2)] max-w-sm"
            >
              <Trophy className="w-24 h-24 text-yellow-500 animate-bounce" />
              <div>
                <h2 className="text-5xl font-black text-white uppercase italic tracking-tighter mb-2">TAMOM!</h2>
                <div className={`text-2xl font-black uppercase tracking-tighter ${gameOver === 'white' ? 'text-white' : 'text-red-600'}`}>
                  {gameOver === 'white' ? 'OQLAR YUTDI' : 'QORALAR YUTDI'}
                </div>
                <div className="text-zinc-600 text-xs mt-4 uppercase tracking-[0.3em] font-black">Doska butunlay feth qilindi</div>
              </div>
              <button 
                onClick={reset}
                className="w-full bg-zinc-800 hover:bg-white hover:text-black text-white py-5 rounded-full font-black uppercase transition-all shadow-2xl"
              >
                YANGI JANG
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bot Thinking */}
      <AnimatePresence>
        {isBotThinking && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute bottom-10 left-1/2 -translate-x-1/2 bg-red-600 text-white px-8 py-3 rounded-full font-black text-[11px] uppercase tracking-widest flex items-center gap-4 shadow-[0_20px_40px_rgba(220,38,38,0.4)] z-20"
          >
            <div className="flex gap-1">
               <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
               <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{ animationDelay: '200ms' }} />
               <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{ animationDelay: '400ms' }} />
            </div>
            <span>BOT HARAKAT QILMOQDA...</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

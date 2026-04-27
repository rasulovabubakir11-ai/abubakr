import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, RotateCcw, Users, Cpu, ChevronLeft, ChevronRight, History } from 'lucide-react';
import { Chess, Move } from 'chess.js';

type GameMode = 'SOLO' | 'DUO';

export default function ChessGame() {
  const [game, setGame] = useState(new Chess());
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  const [mode, setMode] = useState<GameMode>('SOLO');
  const [gameOver, setGameOver] = useState<{ winner: string; reason: string } | null>(null);
  const [showValidMoves, setShowValidMoves] = useState<string[]>([]);
  const [isBotThinking, setIsBotThinking] = useState(false);

  // Bot Logic
  const makeBotMove = useCallback(() => {
    if (game.isGameOver() || mode === 'DUO' || game.turn() === 'w') return;

    setIsBotThinking(true);
    
    // Simulate thinking delay
    setTimeout(() => {
      const moves = game.moves();
      if (moves.length > 0) {
        // Simple Bot: Prefer captures, otherwise random
        const captureMoves = moves.filter(m => m.includes('x'));
        const chosenMove = captureMoves.length > 0 
          ? captureMoves[Math.floor(Math.random() * captureMoves.length)]
          : moves[Math.floor(Math.random() * moves.length)];
        
        const gameCopy = new Chess(game.fen());
        gameCopy.move(chosenMove);
        setGame(gameCopy);
        setMoveHistory(prev => [chosenMove, ...prev].slice(0, 10));
        
        if (gameCopy.isGameOver()) {
          checkGameOver(gameCopy);
        }
      }
      setIsBotThinking(false);
    }, 1000);
  }, [game, mode]);

  useEffect(() => {
    if (game.turn() === 'b' && mode === 'SOLO' && !isBotThinking && !gameOver) {
      makeBotMove();
    }
  }, [game, mode, makeBotMove, isBotThinking, gameOver]);

  const checkGameOver = (chess: Chess) => {
    if (chess.isCheckmate()) {
      setGameOver({ winner: chess.turn() === 'w' ? 'Qoralar' : 'Oqlar', reason: 'Mot (Checkmate)' });
    } else if (chess.isDraw()) {
      setGameOver({ winner: 'Hech kim', reason: 'Durang (Draw)' });
    } else if (chess.isGameOver()) {
      setGameOver({ winner: 'Noma\'lum', reason: 'O\'yin tugadi' });
    }
  };

  const onSquareClick = (square: string) => {
    if (gameOver || (mode === 'SOLO' && game.turn() === 'b')) return;

    if (selectedSquare) {
      try {
        const move = game.move({
          from: selectedSquare,
          to: square,
          promotion: 'q', // Always promote to queen for simplicity
        });

        if (move) {
          const newGame = new Chess(game.fen());
          setGame(newGame);
          setMoveHistory(prev => [move.san, ...prev].slice(0, 10));
          setSelectedSquare(null);
          setShowValidMoves([]);
          checkGameOver(newGame);
        } else {
          // Check if clicking another own piece
          const piece = game.get(square as any);
          if (piece && piece.color === game.turn()) {
            setSelectedSquare(square);
            setShowValidMoves(game.moves({ square: square as any, verbose: true }).map(m => m.to));
          } else {
            setSelectedSquare(null);
            setShowValidMoves([]);
          }
        }
      } catch (e) {
        // Invalid move, check if switching selection to another own piece
        const piece = game.get(square as any);
        if (piece && piece.color === game.turn()) {
          setSelectedSquare(square);
          setShowValidMoves(game.moves({ square: square as any, verbose: true }).map(m => m.to));
        } else {
          setSelectedSquare(null);
          setShowValidMoves([]);
        }
      }
    } else {
      const piece = game.get(square as any);
      if (piece && piece.color === game.turn()) {
        setSelectedSquare(square);
        setShowValidMoves(game.moves({ square: square as any, verbose: true }).map(m => m.to));
      }
    }
  };

  const resetGame = () => {
    setGame(new Chess());
    setMoveHistory([]);
    setSelectedSquare(null);
    setGameOver(null);
    setShowValidMoves([]);
    setIsBotThinking(false);
  };

  const getPieceSymbol = (type: string, color: string) => {
    const symbols: any = {
      p: { w: '♙', b: '♟' },
      r: { w: '♖', b: '♜' },
      n: { w: '♘', b: '♞' },
      b: { w: '♗', b: '♝' },
      q: { w: '♕', b: '♛' },
      k: { w: '♔', b: '♚' },
    };
    return symbols[type][color];
  };

  const board = game.board();

  return (
    <div className="flex flex-col items-center gap-8 py-10 px-4 bg-zinc-950 border border-zinc-800 rounded-sm relative overflow-hidden font-sans">
      {/* Table Background Glow */}
      <div className="absolute inset-0 bg-blue-900/5 pointer-events-none blur-3xl opacity-20" />

      {/* Header Info */}
      <div className="w-full max-w-4xl flex flex-col md:flex-row justify-between items-center gap-6 z-10">
        <div className="flex items-center gap-4">
           <button 
             onClick={() => { setMode('SOLO'); resetGame(); }}
             className={`p-4 rounded-sm border transition-all ${mode === 'SOLO' ? 'bg-blue-600/10 border-blue-600' : 'bg-zinc-900 border-zinc-800 hover:border-zinc-700'}`}
           >
              <Cpu className={`w-6 h-6 ${mode === 'SOLO' ? 'text-blue-500' : 'text-zinc-600'}`} />
              <div className="text-[10px] font-black mt-2 text-zinc-500 uppercase tracking-tighter">BOT REJIMI</div>
           </button>
           <button 
             onClick={() => { setMode('DUO'); resetGame(); }}
             className={`p-4 rounded-sm border transition-all ${mode === 'DUO' ? 'bg-orange-600/10 border-orange-600' : 'bg-zinc-900 border-zinc-800 hover:border-zinc-700'}`}
           >
              <Users className={`w-6 h-6 ${mode === 'DUO' ? 'text-orange-500' : 'text-zinc-600'}`} />
              <div className="text-[10px] font-black mt-2 text-zinc-500 uppercase tracking-tighter">1 VS 1</div>
           </button>
        </div>

        <div className="flex items-center gap-8 bg-zinc-900/50 backdrop-blur-md border border-zinc-800 p-6 rounded-sm shadow-2xl">
           <div className="flex flex-col items-center">
              <div className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mb-1">Hozirgi Navbat</div>
              <div className={`text-2xl font-black uppercase italic tracking-tighter ${game.turn() === 'w' ? 'text-white' : 'text-zinc-400'}`}>
                {game.turn() === 'w' ? 'OQLAR' : 'QORALAR'}
              </div>
           </div>
           <div className="h-10 w-px bg-zinc-800" />
           <div className="flex gap-4">
              <div className={`w-12 h-12 flex items-center justify-center rounded-full border-2 transition-all text-2xl font-bold ${game.turn() === 'w' ? 'border-blue-500 bg-white text-black' : 'border-zinc-800 bg-zinc-900 text-zinc-500'}`}>W</div>
              <div className={`w-12 h-12 flex items-center justify-center rounded-full border-2 transition-all text-2xl font-bold ${game.turn() === 'b' ? 'border-orange-500 bg-black text-white' : 'border-zinc-800 bg-zinc-900 text-zinc-500'}`}>B</div>
           </div>
        </div>
      </div>

      {/* Main Board Area */}
      <div className="flex flex-col lg:flex-row gap-12 items-start z-10">
        
        {/* Chess Table Visual */}
        <div className="relative">
          {/* Decorative Wood Frame */}
          <div className="absolute -inset-8 bg-[#3d2b1f] border-8 border-[#2d1b0f] rounded-lg shadow-[0_30px_60px_rgba(0,0,0,0.8)]" />
          <div className="absolute -inset-6 border-2 border-zinc-950/20 rounded pointer-events-none" />
          
          <div className="relative bg-zinc-950 p-2 shadow-inner border-4 border-zinc-900">
            <div className="grid grid-cols-8 border-2 border-zinc-900 bg-zinc-900">
              {board.map((rowArr, r) =>
                rowArr.map((piece, c) => {
                  const squareLabel = `${String.fromCharCode(97 + c)}${8 - r}`;
                  const isDark = (r + c) % 2 === 1;
                  const isSelected = selectedSquare === squareLabel;
                  const isValidMove = showValidMoves.includes(squareLabel);
                  const isCheck = piece?.type === 'k' && game.inCheck() && piece.color === game.turn();

                  return (
                    <div
                      key={squareLabel}
                      onClick={() => onSquareClick(squareLabel)}
                      className={`w-11 h-11 md:w-16 md:h-16 flex items-center justify-center text-4xl cursor-pointer transition-all relative
                        ${isDark ? 'bg-[#5c4033]' : 'bg-[#d2b48c]'}
                        ${isSelected ? 'bg-yellow-500/60' : ''}
                        ${isValidMove ? 'after:content-[""] after:w-3 after:h-3 after:bg-black/20 after:rounded-full after:absolute' : ''}
                        ${isCheck ? 'bg-red-600 animate-pulse outline outline-4 outline-red-600/50' : ''}
                        hover:brightness-90
                      `}
                    >
                      {/* Piece Icon */}
                      {piece && (
                        <motion.span 
                          layoutId={`piece-${piece.type}-${piece.color}-${squareLabel}`}
                          className={`
                            ${piece.color === 'w' ? 'text-white' : 'text-zinc-950'}
                            filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)] z-10
                          `}
                          initial={{ scale: 0.5, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ type: 'spring', damping: 20, stiffness: 300 }}
                        >
                          {getPieceSymbol(piece.type, piece.color)}
                        </motion.span>
                      )}

                      {/* Coordinates (Helpful but subtle) */}
                      {c === 0 && <span className="absolute left-0.5 top-0.5 text-[7px] font-bold text-black/30 pointer-events-none">{8-r}</span>}
                      {r === 7 && <span className="absolute right-0.5 bottom-0.5 text-[7px] font-bold text-black/30 pointer-events-none">{String.fromCharCode(97+c)}</span>}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Sidebar Controls */}
        <div className="w-full lg:w-72 flex flex-col gap-6">
          <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-sm shadow-xl">
             <div className="flex items-center gap-2 mb-4">
                <History className="w-4 h-4 text-blue-500" />
                <h3 className="text-xs font-black text-zinc-400 uppercase tracking-widest leading-none mt-1">O'YIN TARIXI</h3>
             </div>
             <div className="space-y-1.5 h-64 overflow-y-auto pr-2 custom-scrollbar flex flex-col-reverse">
                <AnimatePresence mode="popLayout">
                  {moveHistory.map((m, i) => (
                    <motion.div 
                      key={`${i}-${m}`}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex justify-between items-center bg-zinc-950 p-2.5 border-l-2 border-zinc-800 hover:border-blue-500 transition-all font-mono"
                    >
                      <span className="text-[10px] text-zinc-600 font-bold">#{moveHistory.length - i}</span>
                      <span className="text-xs text-zinc-300 font-black uppercase tracking-tighter">{m}</span>
                    </motion.div>
                  ))}
                </AnimatePresence>
                {moveHistory.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-zinc-800 py-10">
                    <History className="w-8 h-8 mb-2 opacity-10" />
                    <span className="text-[10px] font-black uppercase tracking-widest text-zinc-700">Tarix bo'sh</span>
                  </div>
                )}
             </div>
          </div>

          <button 
            onClick={resetGame}
            className="w-full bg-zinc-800 hover:bg-zinc-700 text-white py-5 font-black uppercase text-xs flex items-center justify-center gap-3 transition-colors border border-zinc-700 active:scale-95 shadow-lg group"
          >
            <RotateCcw className="w-4 h-4 group-hover:rotate-180 transition-transform duration-500" /> QAYTA BOSHLASH
          </button>
        </div>
      </div>

      {/* Game Over Modal */}
      <AnimatePresence>
        {gameOver && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-6"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-zinc-900 border-2 border-zinc-800 p-12 text-center flex flex-col items-center gap-8 shadow-[0_0_80px_rgba(37,99,235,0.2)] max-w-sm"
            >
              <Trophy className="w-24 h-24 text-yellow-500 animate-bounce" />
              <div>
                <h2 className="text-5xl font-black text-white uppercase italic tracking-tighter mb-2">TAMOM!</h2>
                <div className="text-blue-500 font-mono text-2xl uppercase font-black">{gameOver.winner} yutdi!</div>
                <div className="text-zinc-600 text-xs mt-3 uppercase tracking-[0.3em] font-bold">SABAB: {gameOver.reason}</div>
              </div>
              <button 
                onClick={resetGame}
                className="w-full bg-blue-600 hover:bg-blue-500 text-white py-5 rounded-full font-black uppercase transition-all shadow-[0_10px_20px_rgba(37,99,235,0.3)] active:scale-95"
              >
                YANGI O'YIN
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bot Thinking Display */}
      <AnimatePresence>
        {isBotThinking && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="absolute bottom-10 left-1/2 -translate-x-1/2 bg-blue-600 text-white px-8 py-3 rounded-full font-black text-[11px] uppercase tracking-widest flex items-center gap-4 shadow-[0_15px_30px_rgba(37,99,235,0.4)] z-20 border border-blue-400"
          >
            <div className="flex gap-1">
               <div className="w-1.5 h-1.5 bg-white rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
               <div className="w-1.5 h-1.5 bg-white rounded-full animate-bounce" style={{ animationDelay: '200ms' }} />
               <div className="w-1.5 h-1.5 bg-white rounded-full animate-bounce" style={{ animationDelay: '400ms' }} />
            </div>
            <span>BOT O'YLAMOQDA...</span>
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 3px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #27272a;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #3f3f46;
        }
      `}</style>
    </div>
  );
}

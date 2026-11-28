import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Monitor, Play, Sparkles, Users } from 'lucide-react';
import { api } from '../services/api';
import { saveHostToken, savePlayerSession } from '../services/socket';
import { SoundToggle } from '../components/SoundToggle';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'menu' | 'join' | 'tv'>('menu');
  const [roomCode, setRoomCode] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateGame = async () => {
    setError(null);
    setLoading(true);
    try {
      const created = await api.createRoom();
      saveHostToken(created.code, created.hostToken);
      navigate(`/host/${created.code}`);
    } catch (err: any) {
      setError(err.message || 'Не удалось создать комнату');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinGame = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const code = roomCode.trim().toUpperCase();
      const joined = await api.joinRoom(code, playerName.trim());
      savePlayerSession(joined.code, {
        playerId: joined.playerId,
        playerToken: joined.playerToken,
        playerName: joined.playerName,
      });
      navigate(`/play/${joined.code}`);
    } catch (err: any) {
      setError(err.message || 'Не удалось присоединиться к игре');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenTv = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const code = roomCode.trim().toUpperCase();
      await api.checkRoom(code);
      navigate(`/tv/${code}`);
    } catch (err: any) {
      setError(err.message || 'Комната не найдена');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between px-4 py-6 sm:py-10 relative overflow-hidden">
      {/* Верхняя панель */}
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-500/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-widest text-amber-300">
          <Sparkles className="h-3.5 w-3.5" />
          Телевизионная интеллектуальная викторина
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/library')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-slate-900/70 px-3 py-2 text-sm font-medium text-indigo-100 hover:border-amber-400/70 hover:text-amber-300 transition"
          >
            <BookOpen className="h-4 w-4 text-amber-400" />
            <span className="hidden sm:inline">Библиотека вопросов</span>
          </button>
          <SoundToggle />
        </div>
      </header>

      {/* Центральный экран шоу */}
      <main className="max-w-2xl w-full mx-auto my-auto py-10 text-center">
        <div className="mb-8">
          <div className="inline-block rounded-3xl border-2 border-amber-400/50 bg-gradient-to-b from-indigo-900/70 to-slate-950/90 px-8 py-4 shadow-[0_0_60px_rgba(250,204,21,0.25)]">
            <h1 className="font-display text-5xl sm:text-7xl md:text-8xl font-black tracking-tight gold-text drop-shadow">
              СВОЯК
            </h1>
          </div>
          <p className="mt-4 text-base sm:text-lg text-indigo-200/90 max-w-xl mx-auto">
            Три раунда, десятки категорий, честная серверная кнопка ответа, специальные модификаторы и режим большого экрана.
          </p>
        </div>

        {error && (
          <div className="mb-5 rounded-2xl border border-rose-400/60 bg-rose-500/15 px-4 py-3 text-sm font-medium text-rose-200 animate-pop-in">
            {error}
          </div>
        )}

        {mode === 'menu' && (
          <div className="studio-panel rounded-3xl p-6 sm:p-8 space-y-4 animate-pop-in">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                disabled={loading}
                onClick={handleCreateGame}
                className="group relative overflow-hidden rounded-2xl bg-gradient-to-b from-amber-400 via-yellow-400 to-amber-500 px-6 py-5 font-display text-xl font-black text-slate-950 shadow-2xl hover:brightness-110 transition animate-glow-gold flex flex-col items-center justify-center gap-2"
              >
                <Play className="h-7 w-7 fill-slate-950" />
                <span>{loading ? 'Создаем комнату...' : 'Создать игру'}</span>
                <span className="font-sans text-xs font-semibold text-slate-900/80">
                  Вы станете ведущим
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setMode('join');
                }}
                className="rounded-2xl border-2 border-indigo-400/50 bg-gradient-to-b from-indigo-600/40 to-indigo-950/80 px-6 py-5 font-display text-xl font-black text-white shadow-xl hover:border-amber-400 hover:bg-indigo-700/40 transition flex flex-col items-center justify-center gap-2"
              >
                <Users className="h-7 w-7 text-amber-300" />
                <span>Присоединиться к игре</span>
                <span className="font-sans text-xs font-medium text-indigo-200">
                  Подключиться по коду комнаты
                </span>
              </button>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-center gap-3 text-sm">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setMode('tv');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/25 bg-slate-950/60 px-4 py-2 text-indigo-200 hover:border-amber-400/60 hover:text-amber-300 transition"
              >
                <Monitor className="h-4 w-4" />
                Открыть экран для ТВ / проектора
              </button>
            </div>
          </div>
        )}

        {mode === 'join' && (
          <form
            onSubmit={handleJoinGame}
            className="studio-panel rounded-3xl p-6 sm:p-8 space-y-5 text-left animate-pop-in"
          >
            <h2 className="font-display text-2xl font-extrabold text-amber-300 text-center">
              Подключение к игре
            </h2>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-indigo-200 mb-1.5">
                Код комнаты
              </label>
              <input
                type="text"
                required
                maxLength={8}
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="Например: A7K92F"
                className="w-full rounded-2xl border-2 border-indigo-400/40 bg-slate-950/80 px-4 py-3.5 font-display text-2xl font-black tracking-[0.2em] text-center text-amber-300 uppercase placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-indigo-200 mb-1.5">
                Имя игрока
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={24}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Введите ваше имя"
                className="w-full rounded-2xl border-2 border-indigo-400/40 bg-slate-950/80 px-4 py-3.5 text-lg font-semibold text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setMode('menu')}
                className="rounded-2xl bg-slate-800 px-5 py-3.5 text-sm font-bold text-slate-200 hover:bg-slate-700 transition"
              >
                Назад
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 px-6 py-3.5 font-display text-lg font-black text-slate-950 shadow-lg hover:brightness-110 disabled:opacity-50 transition"
              >
                {loading ? 'Подключаемся...' : 'Войти в комнату'}
              </button>
            </div>
          </form>
        )}

        {mode === 'tv' && (
          <form
            onSubmit={handleOpenTv}
            className="studio-panel rounded-3xl p-6 sm:p-8 space-y-5 text-left animate-pop-in"
          >
            <h2 className="font-display text-2xl font-extrabold text-amber-300 text-center">
              Режим ТВ / Проектор (только просмотр)
            </h2>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-indigo-200 mb-1.5">
                Код комнаты
              </label>
              <input
                type="text"
                required
                maxLength={8}
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="A7K92F"
                className="w-full rounded-2xl border-2 border-indigo-400/40 bg-slate-950/80 px-4 py-3.5 font-display text-2xl font-black tracking-[0.2em] text-center text-amber-300 uppercase focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setMode('menu')}
                className="rounded-2xl bg-slate-800 px-5 py-3.5 text-sm font-bold text-slate-200 hover:bg-slate-700"
              >
                Назад
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 rounded-2xl bg-indigo-500 px-6 py-3.5 font-display text-lg font-bold text-white hover:bg-indigo-400 transition"
              >
                Открыть экран
              </button>
            </div>
          </form>
        )}
      </main>

      <footer className="text-center text-xs text-indigo-300/60">
        СВОЯК • Реальное время через Socket.IO • Поддержка смартфонов, планшетов и больших экранов
      </footer>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  Edit2,
  Image as ImageIcon,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CategoryDTO, QuestionWithAnswer } from '@svoyak/shared';
import { api } from '../services/api';

export const LibraryPage: React.FC = () => {
  const navigate = useNavigate();
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [selectedCatId, setSelectedCatId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<QuestionWithAnswer[]>([]);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Форма категории
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);

  // Форма вопроса
  const [qModalOpen, setQModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuestionWithAnswer | null>(null);
  const [qText, setQText] = useState('');
  const [qAnswer, setQAnswer] = useState('');
  const [qValue, setQValue] = useState(300);
  const [qDifficulty, setQDifficulty] = useState(2);
  const [qRoundHint, setQRoundHint] = useState(1);
  const [qExplanation, setQExplanation] = useState('');
  const [qImageUrl, setQImageUrl] = useState<string | null>(null);
  const [uploadingImg, setUploadingImg] = useState(false);

  const notify = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg((prev) => (prev === msg ? null : prev)), 4000);
  };

  const loadCategories = async () => {
    setLoading(true);
    try {
      const list = await api.listCategories(false);
      setUnauthorized(false);
      setCategories(list);
      if (!selectedCatId && list.length > 0) {
        setSelectedCatId(list[0].id);
      }
    } catch (err: any) {
      if (String(err.message || '').includes('только ведущему')) {
        setUnauthorized(true);
      } else {
        notify(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleUnlockLibrary = async (e: React.FormEvent) => {
    e.preventDefault();
    sessionStorage.setItem('svoyak_library_password', adminPassword.trim());
    await loadCategories();
  };

  const handleExportJson = async () => {
    try {
      const data = await api.exportLibrary();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'svoyak-library.json';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      notify(err.message);
    }
  };

  const loadQuestions = async (catId: string | null) => {
    if (!catId) {
      setQuestions([]);
      return;
    }
    try {
      const list = await api.listQuestions(catId);
      setQuestions(list);
    } catch (err: any) {
      notify(err.message);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    loadQuestions(selectedCatId);
  }, [selectedCatId]);

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    try {
      if (editingCatId) {
        await api.updateCategory(editingCatId, { name: catName, description: catDesc || null });
        notify('Категория обновлена');
      } else {
        const created = await api.createCategory({ name: catName, description: catDesc || null });
        setSelectedCatId(created.id);
        notify(`Категория «${created.name}» создана`);
      }
      setCatName('');
      setCatDesc('');
      setEditingCatId(null);
      await loadCategories();
    } catch (err: any) {
      notify(err.message);
    }
  };

  const handleDeleteCategory = async (cat: CategoryDTO) => {
    if (!window.confirm(`Удалить категорию «${cat.name}» вместе со всеми ее вопросами?`)) return;
    try {
      await api.deleteCategory(cat.id);
      if (selectedCatId === cat.id) setSelectedCatId(null);
      notify('Категория удалена');
      await loadCategories();
    } catch (err: any) {
      notify(err.message);
    }
  };

  const openQuestionModal = (q?: QuestionWithAnswer) => {
    if (q) {
      setEditingQuestion(q);
      setQText(q.text);
      setQAnswer(q.answer);
      setQValue(q.value);
      setQDifficulty(q.difficulty);
      setQRoundHint(q.roundHint);
      setQExplanation(q.explanation || '');
      setQImageUrl(q.imageUrl);
    } else {
      setEditingQuestion(null);
      setQText('');
      setQAnswer('');
      setQValue(300);
      setQDifficulty(2);
      setQRoundHint(1);
      setQExplanation('');
      setQImageUrl(null);
    }
    setQModalOpen(true);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const uploaded = await api.uploadImage(file);
      setQImageUrl(uploaded.imageUrl);
      notify('Изображение загружено');
    } catch (err: any) {
      notify(err.message);
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCatId) return;
    try {
      const payload = {
        categoryId: selectedCatId,
        text: qText,
        answer: qAnswer,
        value: Number(qValue),
        difficulty: Number(qDifficulty),
        roundHint: Number(qRoundHint),
        explanation: qExplanation || null,
        imageUrl: qImageUrl,
      };
      if (editingQuestion) {
        await api.updateQuestion(editingQuestion.id, payload);
        notify('Вопрос обновлен');
      } else {
        await api.createQuestion(payload);
        notify('Вопрос добавлен');
      }
      setQModalOpen(false);
      await loadQuestions(selectedCatId);
      await loadCategories();
    } catch (err: any) {
      notify(err.message);
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    if (!window.confirm('Удалить этот вопрос?')) return;
    try {
      await api.deleteQuestion(id);
      notify('Вопрос удален');
      await loadQuestions(selectedCatId);
      await loadCategories();
    } catch (err: any) {
      notify(err.message);
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await api.importLibrary(parsed);
      notify(
        `Импорт завершен: +${res.importedCategories} категорий, +${res.importedQuestions} вопросов`
      );
      await loadCategories();
      if (selectedCatId) await loadQuestions(selectedCatId);
    } catch (err: any) {
      notify(err.message || 'Ошибка чтения JSON-файла');
    } finally {
      e.target.value = '';
    }
  };

  const selectedCat = categories.find((c) => c.id === selectedCatId);

  if (unauthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <form
          onSubmit={handleUnlockLibrary}
          className="studio-panel max-w-md w-full rounded-3xl p-6 sm:p-8 text-center space-y-4 animate-pop-in"
        >
          <div className="text-4xl">🔒</div>
          <h1 className="font-display text-2xl font-black gold-text">
            Библиотека скрыта
          </h1>
          <p className="text-sm text-indigo-200">
            Просматривать и редактировать вопросы может только ведущий, создавший игру, либо администратор по паролю.
          </p>
          <input
            type="password"
            value={adminPassword}
            onChange={(e) => setAdminPassword(e.target.value)}
            placeholder="Пароль ведущего"
            className="w-full rounded-xl border border-indigo-400/30 bg-slate-950/80 px-4 py-3 text-sm text-white focus:border-amber-400 focus:outline-none"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-bold text-slate-200 hover:bg-slate-700"
            >
              На главную
            </button>
            <button
              type="submit"
              className="flex-1 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300"
            >
              Войти как ведущий
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      <header className="studio-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="rounded-xl border border-indigo-400/30 bg-slate-900/70 p-2 text-indigo-200 hover:border-amber-400"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="font-display text-2xl font-black gold-text">Библиотека вопросов</h1>
            <p className="text-xs text-indigo-200/80">
              Категории, вопросы с изображениями, импорт и экспорт JSON
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-slate-900/70 px-3.5 py-2 text-sm font-medium text-indigo-100 hover:border-amber-400"
          >
            <Download className="h-4 w-4 text-amber-400" />
            Экспорт JSON
          </button>

          <label className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-slate-900/70 px-3.5 py-2 text-sm font-medium text-indigo-100 hover:border-amber-400 cursor-pointer">
            <Upload className="h-4 w-4 text-emerald-400" />
            Импорт JSON
            <input type="file" accept=".json,application/json" onChange={handleImportJson} className="hidden" />
          </label>
        </div>
      </header>

      {statusMsg && (
        <div className="rounded-2xl border border-amber-400/50 bg-amber-500/15 px-4 py-3 text-sm font-semibold text-amber-200">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5 items-start">
        {/* Список категорий */}
        <aside className="studio-panel rounded-3xl p-4 space-y-4">
          <form onSubmit={handleSaveCategory} className="space-y-2 border-b border-indigo-500/20 pb-4">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
              {editingCatId ? 'Редактировать категорию' : 'Новая категория'}
            </div>
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Название категории"
              className="w-full rounded-xl border border-indigo-400/30 bg-slate-950/80 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
            <input
              type="text"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Краткое описание (необязательно)"
              className="w-full rounded-xl border border-indigo-400/30 bg-slate-950/80 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-xl bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                {editingCatId ? 'Сохранить' : 'Добавить категорию'}
              </button>
              {editingCatId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCatId(null);
                    setCatName('');
                    setCatDesc('');
                  }}
                  className="rounded-xl bg-slate-800 px-3 py-2 text-xs text-slate-300"
                >
                  Отмена
                </button>
              )}
            </div>
          </form>

          <div className="space-y-1.5 max-h-[60vh] overflow-y-auto pr-1">
            {loading ? (
              <div className="text-sm text-indigo-300 p-3">Загрузка...</div>
            ) : (
              categories.map((cat) => (
                <div
                  key={cat.id}
                  onClick={() => setSelectedCatId(cat.id)}
                  className={`rounded-xl border p-3 cursor-pointer transition flex items-center justify-between gap-2 ${
                    selectedCatId === cat.id
                      ? 'border-amber-400 bg-amber-400/15'
                      : 'border-indigo-500/20 bg-slate-900/60 hover:border-indigo-400/50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-white truncate">{cat.name}</div>
                    <div className="text-xs text-indigo-300">Вопросов: {cat.questionCount ?? 0}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCatId(cat.id);
                        setCatName(cat.name);
                        setCatDesc(cat.description || '');
                      }}
                      className="rounded-lg p-1.5 text-indigo-200 hover:bg-slate-800"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat)}
                      className="rounded-lg p-1.5 text-rose-300 hover:bg-rose-600 hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>

        {/* Вопросы выбранной категории */}
        <section className="studio-panel rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-400/20 pb-3">
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                {selectedCat ? selectedCat.name : 'Выберите категорию'}
              </h2>
              {selectedCat?.description && (
                <p className="text-xs text-indigo-200/80">{selectedCat.description}</p>
              )}
            </div>
            {selectedCat && (
              <button
                type="button"
                onClick={() => openQuestionModal()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300"
              >
                <Plus className="h-4 w-4" />
                Добавить вопрос
              </button>
            )}
          </div>

          <div className="space-y-3">
            {questions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-indigo-500/30 p-8 text-center text-sm text-indigo-300">
                В этой категории пока нет вопросов. Нажмите «Добавить вопрос».
              </div>
            ) : (
              questions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-indigo-500/25 bg-slate-900/70 p-4 flex flex-col sm:flex-row gap-4 justify-between"
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-lg bg-amber-400/20 border border-amber-400/40 px-2 py-0.5 font-display font-bold text-amber-300">
                        {q.value}
                      </span>
                      <span className="rounded-lg bg-indigo-500/25 px-2 py-0.5 text-indigo-200">
                        Сложность: {q.difficulty}/5
                      </span>
                      <span className="rounded-lg bg-slate-800 px-2 py-0.5 text-slate-300">
                        Тур {q.roundHint}
                      </span>
                      {q.imageUrl && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2 py-0.5 text-emerald-300">
                          <ImageIcon className="h-3 w-3" /> Фото
                        </span>
                      )}
                    </div>
                    <div className="font-semibold text-white">{q.text}</div>
                    <div className="text-sm text-emerald-300">
                      Ответ: <strong>{q.answer}</strong>
                    </div>
                    {q.explanation && (
                      <div className="text-xs text-indigo-200/75">{q.explanation}</div>
                    )}
                  </div>

                  {q.imageUrl && (
                    <img
                      src={q.imageUrl}
                      alt="Превью"
                      className="h-24 w-32 rounded-xl object-cover border border-indigo-400/30 shrink-0"
                    />
                  )}

                  <div className="flex sm:flex-col gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openQuestionModal(q)}
                      className="rounded-xl bg-slate-800 p-2 text-indigo-200 hover:bg-indigo-600 hover:text-white"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteQuestion(q.id)}
                      className="rounded-xl bg-slate-800 p-2 text-rose-300 hover:bg-rose-600 hover:text-white"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Модальное окно создания/редактирования вопроса */}
      {qModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm overflow-y-auto">
          <form
            onSubmit={handleSaveQuestion}
            className="studio-panel w-full max-w-xl rounded-3xl p-6 space-y-4 my-auto animate-pop-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-amber-300">
                {editingQuestion ? 'Редактировать вопрос' : 'Новый вопрос'}
              </h3>
              <button
                type="button"
                onClick={() => setQModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-indigo-200 mb-1">
                Формулировка вопроса
              </label>
              <textarea
                required
                rows={3}
                value={qText}
                onChange={(e) => setQText(e.target.value)}
                className="w-full rounded-xl border border-indigo-400/30 bg-slate-950/80 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-indigo-200 mb-1">
                Правильный ответ
              </label>
              <input
                type="text"
                required
                value={qAnswer}
                onChange={(e) => setQAnswer(e.target.value)}
                className="w-full rounded-xl border border-indigo-400/30 bg-slate-950/80 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-indigo-200 mb-1">Номинал</label>
                <input
                  type="number"
                  required
                  min={1}
                  step={1}
                  value={qValue}
                  onChange={(e) => setQValue(Number(e.target.value))}
                  className="w-full rounded-xl border border-indigo-400/30 bg-slate-950/80 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-indigo-200 mb-1">
                  Сложность (1–5)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={5}
                  value={qDifficulty}
                  onChange={(e) => setQDifficulty(Number(e.target.value))}
                  className="w-full rounded-xl border border-indigo-400/30 bg-slate-950/80 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-indigo-200 mb-1">
                  Тур (1–3)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={3}
                  value={qRoundHint}
                  onChange={(e) => setQRoundHint(Number(e.target.value))}
                  className="w-full rounded-xl border border-indigo-400/30 bg-slate-950/80 px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-indigo-200 mb-1">
                Пояснение (необязательно)
              </label>
              <input
                type="text"
                value={qExplanation}
                onChange={(e) => setQExplanation(e.target.value)}
                className="w-full rounded-xl border border-indigo-400/30 bg-slate-950/80 px-3 py-2 text-sm text-white"
              />
            </div>

            {/* Загрузка / замена / удаление изображения */}
            <div className="space-y-2 rounded-2xl border border-indigo-500/25 bg-slate-950/50 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-indigo-200">
                  Изображение (PNG, JPG, WEBP до 5 МБ)
                </span>
                <label className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-500 cursor-pointer">
                  <ImageIcon className="h-3.5 w-3.5" />
                  {uploadingImg ? 'Загрузка...' : qImageUrl ? 'Заменить фото' : 'Загрузить фото'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleUploadImage}
                    className="hidden"
                  />
                </label>
              </div>
              {qImageUrl && (
                <div className="relative inline-block">
                  <img
                    src={qImageUrl}
                    alt="Загруженное изображение"
                    className="max-h-40 rounded-xl border border-indigo-400/40"
                  />
                  <button
                    type="button"
                    onClick={() => setQImageUrl(null)}
                    className="absolute top-1.5 right-1.5 rounded-full bg-rose-600 p-1 text-white shadow hover:bg-rose-500"
                    title="Удалить изображение"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setQModalOpen(false)}
                className="rounded-xl bg-slate-800 px-4 py-2 text-sm text-slate-200"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="rounded-xl bg-amber-400 px-5 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300"
              >
                Сохранить вопрос
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

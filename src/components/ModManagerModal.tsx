import React, { useRef, useState } from 'react';
import { Download, Plus, Puzzle, Trash2, Upload, X } from 'lucide-react';
import { GameMod, validateImportedMod } from '../game/mods';
import { ModBlockPattern } from '../game/textures';

interface ModManagerModalProps {
  mods: GameMod[];
  onToggleMod: (id: string) => void;
  onAddMod: (mod: GameMod) => void;
  onDeleteMod: (id: string) => void;
  onClose: () => void;
}

const COLOR_SWATCHES = [
  '#10b981',
  '#38bdf8',
  '#f97316',
  '#a855f7',
  '#ec4899',
  '#eab308',
  '#ef4444',
  '#1e293b',
];

const PATTERNS: { value: ModBlockPattern; label: string }[] = [
  { value: 'crystal', label: 'Kristal' },
  { value: 'lamp', label: 'Lampu' },
  { value: 'brick', label: 'Bata' },
  { value: 'ore', label: 'Bijih' },
  { value: 'obsidian', label: 'Obsidian' },
  { value: 'checker', label: 'Kotak' },
];

export const ModManagerModal: React.FC<ModManagerModalProps> = ({
  mods,
  onToggleMod,
  onAddMod,
  onDeleteMod,
  onClose,
}) => {
  const [tab, setTab] = useState<'list' | 'create' | 'import'>('list');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Import state
  const [jsonText, setJsonText] = useState('');
  const [importError, setImportError] = useState('');

  // Custom mod builder state
  const [modName, setModName] = useState('');
  const [modAuthor, setModAuthor] = useState('Saya');
  const [blockName, setBlockName] = useState('Blok Kristal Ungu');
  const [blockColor, setBlockColor] = useState('#a855f7');
  const [blockPattern, setBlockPattern] = useState<ModBlockPattern>('crystal');
  const [blockEmissive, setBlockEmissive] = useState(true);
  const [includeBlock, setIncludeBlock] = useState(true);
  const [gravityMult, setGravityMult] = useState<number>(1);
  const [speedMult, setSpeedMult] = useState<number>(1);
  const [miningMult, setMiningMult] = useState<number>(1);
  const [peaceful, setPeaceful] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const valid = validateImportedMod(parsed);
        if (!valid) {
          setImportError('Format file mod tidak valid. Pastikan memiliki properti "name".');
          return;
        }
        setImportError('');
        onAddMod(valid);
        setTab('list');
      } catch {
        setImportError('Gagal membaca JSON dari file yang dipilih.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePasteImport = () => {
    try {
      const parsed = JSON.parse(jsonText);
      const valid = validateImportedMod(parsed);
      if (!valid) {
        setImportError('Format JSON mod tidak valid. Pastikan terdapat nama mod ("name").');
        return;
      }
      setImportError('');
      setJsonText('');
      onAddMod(valid);
      setTab('list');
    } catch {
      setImportError('Teks JSON tidak valid. Periksa tanda kurung dan kutip.');
    }
  };

  const handleExportMod = (mod: GameMod) => {
    const blob = new Blob([JSON.stringify(mod, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${mod.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.vcmod.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateCustomMod = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = modName.trim() || (includeBlock ? `Mod ${blockName}` : 'Mod Fisika Kustom');
    const newMod: GameMod = {
      id: `mod_user_${Date.now()}`,
      name: cleanName,
      author: modAuthor.trim() || 'Pemain',
      version: '1.0',
      description: includeBlock
        ? `Menambahkan blok kustom "${blockName}" dengan pengaturan fisika khusus.`
        : 'Mod pengaturan fisika dan permainan kustom.',
      enabled: true,
      builtIn: false,
      effects: {
        gravityMultiplier: gravityMult !== 1 ? gravityMult : undefined,
        speedMultiplier: speedMult !== 1 ? speedMult : undefined,
        miningSpeedMultiplier: miningMult !== 1 ? miningMult : undefined,
        peaceful,
      },
      blocks: includeBlock
        ? [
            {
              name: blockName.trim() || 'Blok Kustom',
              color: blockColor,
              pattern: blockPattern,
              hardness: 1.0,
              emissive: blockEmissive,
              sound: blockEmissive ? 'glass' : 'stone',
            },
          ]
        : [],
    };
    onAddMod(newMod);
    setModName('');
    setTab('list');
  };

  const activeCount = mods.filter((m) => m.enabled).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 overflow-y-auto">
      <div className="w-full max-w-3xl border-2 border-slate-700 bg-slate-900 p-6 shadow-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center bg-emerald-600/20 border border-emerald-500/40 text-emerald-400">
              <Puzzle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Pengelola Mod</h2>
              <p className="text-xs text-slate-400 font-mono tabular-nums">
                {activeCount} aktif dari {mods.length} mod terpasang
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            <X className="h-3.5 w-3.5" />
            <span>Tutup</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-4 flex items-center gap-1 bg-slate-950 p-1 border border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => setTab('list')}
            className={`flex-1 py-2 px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'list' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Mod Terpasang ({mods.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('create')}
            className={`flex-1 py-2 px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'create' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Buat Mod Sendiri
          </button>
          <button
            type="button"
            onClick={() => setTab('import')}
            className={`flex-1 py-2 px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'import' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Impor File (.json)
          </button>
        </div>

        {/* Tab Content */}
        <div className="mt-4 overflow-y-auto flex-1 pr-1">
          {tab === 'list' && (
            <div className="space-y-2.5">
              {mods.map((mod) => (
                <div
                  key={mod.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 border p-4 transition-colors ${
                    mod.enabled
                      ? 'border-emerald-500/45 bg-slate-800/80'
                      : 'border-slate-800 bg-slate-950/60'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-white">{mod.name}</span>
                      <span className="text-xs text-slate-400 font-mono">
                        v{mod.version} · {mod.author}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-300">{mod.description}</p>
                    {mod.blocks && mod.blocks.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-amber-300">
                        <span>Blok Baru: {mod.blocks.map((b) => b.name).join(', ')}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleExportMod(mod)}
                      title="Ekspor file mod (.json)"
                      className="flex h-9 w-9 items-center justify-center border border-slate-700 bg-slate-900 text-slate-300 hover:text-white transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    {!mod.builtIn && (
                      <button
                        type="button"
                        onClick={() => onDeleteMod(mod.id)}
                        title="Hapus Mod"
                        className="flex h-9 w-9 items-center justify-center border border-slate-700 bg-slate-900 text-rose-400 hover:bg-rose-950 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleMod(mod.id)}
                      className={`h-9 px-4 text-xs font-bold transition-colors whitespace-nowrap ${
                        mod.enabled
                          ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                          : 'border border-slate-600 bg-slate-900 text-slate-300 hover:text-white'
                      }`}
                    >
                      {mod.enabled ? 'Aktif' : 'Pasang / Aktifkan'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'create' && (
            <form onSubmit={handleCreateCustomMod} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Nama Mod
                  </label>
                  <input
                    type="text"
                    value={modName}
                    onChange={(e) => setModName(e.target.value)}
                    placeholder="Contoh: Paket Kristal Ajaib"
                    className="w-full border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Pembuat
                  </label>
                  <input
                    type="text"
                    value={modAuthor}
                    onChange={(e) => setModAuthor(e.target.value)}
                    className="w-full border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Custom Block Section */}
              <div className="border border-slate-800 bg-slate-950/60 p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">Tambahkan Blok Kustom Baru</span>
                  <button
                    type="button"
                    onClick={() => setIncludeBlock((v) => !v)}
                    className={`px-3 py-1 text-xs font-semibold border ${
                      includeBlock
                        ? 'border-emerald-500 bg-emerald-600/20 text-emerald-300'
                        : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    {includeBlock ? 'Sertakan Blok: Ya' : 'Sertakan Blok: Tidak'}
                  </button>
                </div>

                {includeBlock && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Nama Blok</label>
                      <input
                        type="text"
                        value={blockName}
                        onChange={(e) => setBlockName(e.target.value)}
                        className="w-full border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Pola Tekstur</label>
                      <div className="grid grid-cols-3 gap-1">
                        {PATTERNS.map((p) => (
                          <button
                            key={p.value}
                            type="button"
                            onClick={() => setBlockPattern(p.value)}
                            className={`py-1.5 text-[11px] font-medium border ${
                              blockPattern === p.value
                                ? 'border-amber-400 bg-slate-800 text-white'
                                : 'border-slate-800 bg-slate-950 text-slate-400'
                            }`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Warna Blok</label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {COLOR_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setBlockColor(hex)}
                            style={{ backgroundColor: hex }}
                            className={`h-7 w-7 border-2 ${
                              blockColor === hex ? 'border-white scale-110' : 'border-slate-700'
                            }`}
                          />
                        ))}
                        <input
                          type="color"
                          value={blockColor}
                          onChange={(e) => setBlockColor(e.target.value)}
                          className="h-7 w-9 cursor-pointer border border-slate-700 bg-slate-900 p-0.5"
                        />
                      </div>
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() => setBlockEmissive((v) => !v)}
                        className={`w-full py-2 px-3 text-xs font-semibold border ${
                          blockEmissive
                            ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                            : 'border-slate-700 bg-slate-900 text-slate-400'
                        }`}
                      >
                        {blockEmissive ? 'Bercahaya di Malam Hari: Aktif' : 'Bercahaya di Malam Hari: Tidak'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Physics & Gameplay Modifiers */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border border-slate-800 bg-slate-950/60 p-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Gravitasi</label>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { label: 'Bulan', val: 0.38 },
                      { label: 'Normal', val: 1 },
                      { label: 'Berat', val: 1.5 },
                    ].map((g) => (
                      <button
                        key={g.label}
                        type="button"
                        onClick={() => setGravityMult(g.val)}
                        className={`py-1.5 text-[11px] font-semibold border ${
                          gravityMult === g.val
                            ? 'border-emerald-500 bg-slate-800 text-white'
                            : 'border-slate-800 bg-slate-950 text-slate-400'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Kecepatan Gerak</label>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { label: 'Normal', val: 1 },
                      { label: 'Cepat', val: 1.5 },
                      { label: 'Kilat', val: 2.1 },
                    ].map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => setSpeedMult(s.val)}
                        className={`py-1.5 text-[11px] font-semibold border ${
                          speedMult === s.val
                            ? 'border-emerald-500 bg-slate-800 text-white'
                            : 'border-slate-800 bg-slate-950 text-slate-400'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Kecepatan Tambang</label>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { label: 'Normal', val: 1 },
                      { label: '2x', val: 2 },
                      { label: '5x', val: 5 },
                    ].map((m) => (
                      <button
                        key={m.label}
                        type="button"
                        onClick={() => setMiningMult(m.val)}
                        className={`py-1.5 text-[11px] font-semibold border ${
                          miningMult === m.val
                            ? 'border-emerald-500 bg-slate-800 text-white'
                            : 'border-slate-800 bg-slate-950 text-slate-400'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="sm:col-span-3">
                  <button
                    type="button"
                    onClick={() => setPeaceful((v) => !v)}
                    className={`px-3 py-1.5 text-xs font-semibold border ${
                      peaceful
                        ? 'border-emerald-500 bg-emerald-600/20 text-emerald-300'
                        : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    {peaceful ? 'Mode Damai (Tanpa Zombie): Aktif' : 'Mode Damai (Tanpa Zombie): Mati'}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-500 transition-colors"
              >
                <Plus className="h-4 w-4" />
                <span>Pasang & Aktifkan Mod</span>
              </button>
            </form>
          )}

          {tab === 'import' && (
            <div className="space-y-4">
              <div className="border border-dashed border-slate-700 bg-slate-950/60 p-6 text-center">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.vcmod"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <Upload className="mx-auto h-7 w-7 text-amber-400" />
                <p className="mt-2 text-sm font-semibold text-white">
                  Unggah File Mod (.json / .vcmod.json)
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Anda juga bisa mengekspor mod yang ada untuk melihat contoh strukturnya.
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 bg-amber-600 px-5 py-2 text-xs font-bold text-white hover:bg-amber-500 transition-colors"
                >
                  Pilih File JSON
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Atau Tempel Kode JSON Mod di Sini
                </label>
                <textarea
                  rows={5}
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                  placeholder='{"name": "Mod Saya", "effects": {"jumpMultiplier": 1.8}, "blocks": [{"name": "Blok Ruby", "color": "#e11d48", "pattern": "crystal", "emissive": true}]}'
                  className="w-full border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
                />
                {importError && <p className="mt-1.5 text-xs text-rose-400">{importError}</p>}
                <button
                  type="button"
                  onClick={handlePasteImport}
                  className="mt-2 border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700 transition-colors"
                >
                  Pasang dari Teks JSON
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

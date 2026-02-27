import { useState, useEffect, useRef } from "react";
import { Upload, Plus, Trash2, GripVertical, Download, Share2, Save } from "lucide-react";

export default function FestivalPosterEditor() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [isPanelOpen, setIsPanelOpen] = useState(true);
  const canvasRef = useRef<HTMLDivElement>(null);

  const [config, setConfig] = useState({
    aspect_ratio: "3/4",
    header: { dates: "", venue: "", logo_url: "" },
    background: { image_url: "", overlay_color: "#000000", overlay_opacity: 0.4 },
    typography: {
      font_family: "Bebas Neue",
      header_color: "#ffffff",
      tier_label_color: "#ffffff",
      artist_name_bg: "#000000",
      artist_name_color: "#ffffff",
    },
    tiers: [] as Array<{
      id: string;
      label: string;
      height: number;
      rows: Array<{
        artists: Array<{
          id: string;
          name: string;
          image_url: string;
          logo_url: string | null;
          col_span: 1 | 2 | 3;
          row_span?: 1 | 2 | 3;
        }>;
      }>;
    }>,
  });

  // Initialize session
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const editId = params.get("edit");

    if (editId) {
      fetch(`/api/festival-poster/sessions/${editId}`)
        .then((r) => r.json())
        .then((session) => {
          setSessionId(session.id);
          setSlug(session.slug);
          setConfig({ ...session.config, aspect_ratio: session.config.aspect_ratio || "3/4" });
          setLastSaved(new Date(session.updated_at));
        });
    } else {
      fetch("/api/festival-poster/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ config }),
      })
        .then((r) => r.json())
        .then((session) => {
          setSessionId(session.id);
          setSlug(session.slug);
          window.history.replaceState({}, "", `?edit=${session.id}`);
        });
    }
  }, []);

  // Auto-save
  useEffect(() => {
    if (!sessionId) return;

    const timer = setTimeout(() => {
      saveSession();
    }, 2000);

    return () => clearTimeout(timer);
  }, [config, sessionId]);

  const saveSession = async () => {
    if (!sessionId) return;
    setSaving(true);

    await fetch(`/api/festival-poster/sessions/${sessionId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ config }),
    });

    setSaving(false);
    setLastSaved(new Date());
  };

  const uploadFile = async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch("/api/festival-poster/upload", {
      method: "POST",
      body: formData,
    });

    const data = await response.json();
    return data.url;
  };

  const addTier = () => {
    setConfig({
      ...config,
      tiers: [
        ...config.tiers,
        {
          id: crypto.randomUUID(),
          label: `Tier ${config.tiers.length + 1}`,
          height: 200,
          rows: [{ artists: [] }],
        },
      ],
    });
  };

  const updateTier = (tierId: string, updates: Partial<typeof config.tiers[0]>) => {
    setConfig({
      ...config,
      tiers: config.tiers.map((t) => (t.id === tierId ? { ...t, ...updates } : t)),
    });
  };

  const deleteTier = (tierId: string) => {
    setConfig({
      ...config,
      tiers: config.tiers.filter((t) => t.id !== tierId),
    });
  };

  const addArtist = (tierId: string, rowIndex: number) => {
    setConfig({
      ...config,
      tiers: config.tiers.map((tier) => {
        if (tier.id !== tierId) return tier;
        const rows = [...tier.rows];
        rows[rowIndex].artists.push({
          id: crypto.randomUUID(),
          name: "",
          image_url: "",
          logo_url: null,
          col_span: 1,
          row_span: 1,
        });
        return { ...tier, rows };
      }),
    });
  };

  const updateArtist = (
    tierId: string,
    rowIndex: number,
    artistId: string,
    updates: Partial<typeof config.tiers[0]["rows"][0]["artists"][0]>
  ) => {
    setConfig({
      ...config,
      tiers: config.tiers.map((tier) => {
        if (tier.id !== tierId) return tier;
        const rows = [...tier.rows];
        rows[rowIndex].artists = rows[rowIndex].artists.map((a) =>
          a.id === artistId ? { ...a, ...updates } : a
        );
        return { ...tier, rows };
      }),
    });
  };

  const deleteArtist = (tierId: string, rowIndex: number, artistId: string) => {
    setConfig({
      ...config,
      tiers: config.tiers.map((tier) => {
        if (tier.id !== tierId) return tier;
        const rows = [...tier.rows];
        rows[rowIndex].artists = rows[rowIndex].artists.filter((a) => a.id !== artistId);
        return { ...tier, rows };
      }),
    });
  };

  const exportPNG = async () => {
    alert("Exporting... Right-click the poster and 'Save Image As' for now. Full export coming soon!");
  };

  const shareUrl = slug ? `https://popi.zo.space/festival-poster/view/${slug}` : "";

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-pink-800 to-orange-600 text-white font-sans overflow-hidden">
      <link
        href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Space+Grotesk:wght@400;700&family=Anton&family=Oswald:wght@700&display=swap"
        rel="stylesheet"
      />

      <div className="flex h-screen relative">
        {/* Toggle Button */}
        <button
          onClick={() => setIsPanelOpen(!isPanelOpen)}
          className="fixed z-50 flex items-center justify-center gap-2 font-bold text-sm transition-all
                     lg:top-4 lg:left-4 lg:px-4 lg:py-2 lg:bg-black/60 lg:hover:bg-black/80 lg:backdrop-blur-lg lg:border lg:border-white/20 lg:rounded-lg
                     max-lg:bottom-4 max-lg:right-4 max-lg:w-14 max-lg:h-14 max-lg:bg-pink-500 max-lg:hover:bg-pink-600 max-lg:rounded-full max-lg:shadow-2xl"
        >
          {isPanelOpen ? (
            <>
              <span className="text-xl lg:text-base">✕</span>
              <span className="hidden lg:inline">Close</span>
            </>
          ) : (
            <>
              <span className="text-xl lg:text-base">☰</span>
              <span className="hidden lg:inline">Edit</span>
            </>
          )}
        </button>

        {/* Controls Panel */}
        <div
          className={`w-96 bg-black/40 backdrop-blur-xl border-r border-white/10 overflow-y-auto p-6 space-y-6 transition-transform duration-200 ease-in-out
                      lg:relative lg:translate-x-0
                      max-lg:absolute max-lg:inset-y-0 max-lg:left-0 max-lg:z-40 max-lg:shadow-2xl
                      ${isPanelOpen ? 'max-lg:translate-x-0' : 'max-lg:-translate-x-full'}`}
        >
          <div className="flex items-center justify-between mb-8">
            <h1 className="text-3xl font-black tracking-tight" style={{ fontFamily: "Bebas Neue" }}>
              POSTER EDITOR
            </h1>
            <div className="flex items-center gap-2 text-xs text-white/60">
              {saving ? "Saving..." : lastSaved ? `Saved ${lastSaved.toLocaleTimeString()}` : ""}
            </div>
          </div>

          {/* Aspect Ratio Section */}
          <section className="space-y-4">
            <h2 className="text-lg font-bold uppercase tracking-wider text-pink-300">Aspect Ratio</h2>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "3:4", value: "3/4" },
                { label: "4:5", value: "4/5" },
                { label: "1:1", value: "1/1" },
                { label: "5:4", value: "5/4" },
                { label: "4:3", value: "4/3" },
                { label: "16:9", value: "16/9" },
              ].map((ratio) => (
                <button
                  key={ratio.value}
                  onClick={() => setConfig({ ...config, aspect_ratio: ratio.value })}
                  className={`px-3 py-2 text-sm font-bold rounded transition ${
                    config.aspect_ratio === ratio.value
                      ? "bg-pink-500 text-white"
                      : "bg-white/10 text-white/80 hover:bg-white/20"
                  }`}
                >
                  {ratio.label}
                </button>
              ))}
            </div>
          </section>

          {/* Header Section */}
          <section className="space-y-4">
            <h2 className="text-lg font-bold uppercase tracking-wider text-pink-300">Header</h2>
            <input
              type="text"
              placeholder="Dates (e.g., May 2 – 3, 2025)"
              value={config.header.dates}
              onChange={(e) =>
                setConfig({ ...config, header: { ...config.header, dates: e.target.value } })
              }
              className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-sm placeholder:text-white/40 focus:outline-none focus:border-pink-400"
            />
            <input
              type="text"
              placeholder="Venue"
              value={config.header.venue}
              onChange={(e) =>
                setConfig({ ...config, header: { ...config.header, venue: e.target.value } })
              }
              className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-sm placeholder:text-white/40 focus:outline-none focus:border-pink-400"
            />
            <label className="block">
              <span className="text-sm text-white/70 mb-1 block">Logo</span>
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const url = await uploadFile(file);
                    setConfig({ ...config, header: { ...config.header, logo_url: url } });
                  }
                }}
                className="w-full text-xs"
              />
            </label>
          </section>

          {/* Background Section */}
          <section className="space-y-4">
            <h2 className="text-lg font-bold uppercase tracking-wider text-pink-300">Background</h2>
            <label className="block">
              <span className="text-sm text-white/70 mb-1 block">Background Image</span>
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const url = await uploadFile(file);
                    setConfig({
                      ...config,
                      background: { ...config.background, image_url: url },
                    });
                  }
                }}
                className="w-full text-xs"
              />
            </label>
            <label className="block">
              <span className="text-sm text-white/70 mb-1 block">Overlay Color</span>
              <input
                type="color"
                value={config.background.overlay_color}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    background: { ...config.background, overlay_color: e.target.value },
                  })
                }
                className="w-full h-10 rounded cursor-pointer"
              />
            </label>
            <label className="block">
              <span className="text-sm text-white/70 mb-1 block">
                Overlay Opacity: {Math.round(config.background.overlay_opacity * 100)}%
              </span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={config.background.overlay_opacity}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    background: { ...config.background, overlay_opacity: parseFloat(e.target.value) },
                  })
                }
                className="w-full"
              />
            </label>
          </section>

          {/* Typography Section */}
          <section className="space-y-4">
            <h2 className="text-lg font-bold uppercase tracking-wider text-pink-300">Typography</h2>
            <label className="block">
              <span className="text-sm text-white/70 mb-1 block">Font Family</span>
              <select
                value={config.typography.font_family}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    typography: { ...config.typography, font_family: e.target.value },
                  })
                }
                className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-sm focus:outline-none focus:border-pink-400"
              >
                <option value="Bebas Neue">Bebas Neue</option>
                <option value="Anton">Anton</option>
                <option value="Oswald">Oswald</option>
                <option value="Space Grotesk">Space Grotesk</option>
              </select>
            </label>
          </section>

          {/* Lineup Tiers */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold uppercase tracking-wider text-pink-300">Lineup</h2>
              <button
                onClick={addTier}
                className="flex items-center gap-1 px-3 py-1 bg-pink-500 hover:bg-pink-600 rounded text-xs font-bold transition"
              >
                <Plus size={14} />
                Add Tier
              </button>
            </div>

            {config.tiers.map((tier) => (
              <div key={tier.id} className="bg-white/5 border border-white/10 rounded-lg p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <GripVertical size={16} className="text-white/40" />
                  <input
                    type="text"
                    value={tier.label}
                    onChange={(e) => updateTier(tier.id, { label: e.target.value })}
                    className="flex-1 bg-white/10 border border-white/20 rounded px-2 py-1 text-sm focus:outline-none focus:border-pink-400"
                  />
                  <button
                    onClick={() => deleteTier(tier.id)}
                    className="p-1 hover:bg-red-500/20 rounded transition"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <label className="block">
                  <span className="text-xs text-white/60">Height: {tier.height}px</span>
                  <input
                    type="range"
                    min="100"
                    max="400"
                    value={tier.height}
                    onChange={(e) => updateTier(tier.id, { height: parseInt(e.target.value) })}
                    className="w-full"
                  />
                </label>

                {tier.rows.map((row, rowIndex) => (
                  <div key={rowIndex} className="space-y-2">
                    <div className="grid grid-cols-1 gap-2">
                      {row.artists.map((artist) => (
                        <div
                          key={artist.id}
                          className="bg-white/5 border border-white/10 rounded p-2 space-y-2"
                        >
                          <input
                            type="text"
                            placeholder="Artist Name"
                            value={artist.name}
                            onChange={(e) =>
                              updateArtist(tier.id, rowIndex, artist.id, { name: e.target.value })
                            }
                            className="w-full bg-white/10 border border-white/20 rounded px-2 py-1 text-xs focus:outline-none"
                          />
                          <label className="block">
                            <span className="text-xs text-white/60 mb-1 block">Artist Photo</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  const url = await uploadFile(file);
                                  updateArtist(tier.id, rowIndex, artist.id, { image_url: url });
                                }
                              }}
                              className="w-full text-xs"
                            />
                          </label>
                          <label className="block">
                            <span className="text-xs text-white/60 mb-1 block">Artist Logo (optional)</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  const url = await uploadFile(file);
                                  updateArtist(tier.id, rowIndex, artist.id, { logo_url: url });
                                }
                              }}
                              className="w-full text-xs"
                            />
                            {artist.logo_url && (
                              <div className="mt-2 flex items-center gap-2">
                                <img
                                  src={artist.logo_url}
                                  alt="Logo preview"
                                  className="h-8 w-12 object-contain bg-white/10 rounded"
                                />
                                <button
                                  onClick={() => updateArtist(tier.id, rowIndex, artist.id, { logo_url: null })}
                                  className="px-2 py-1 bg-red-500/20 hover:bg-red-500/40 rounded text-xs transition"
                                >
                                  ✕
                                </button>
                              </div>
                            )}
                          </label>
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-white/60">Cols:</span>
                              <div className="flex gap-1">
                                {[1, 2, 3].map((span) => (
                                  <button
                                    key={span}
                                    onClick={() =>
                                      updateArtist(tier.id, rowIndex, artist.id, {
                                        col_span: span as 1 | 2 | 3,
                                      })
                                    }
                                    className={`px-2 py-1 text-xs rounded ${
                                      artist.col_span === span
                                        ? "bg-pink-500"
                                        : "bg-white/10 hover:bg-white/20"
                                    }`}
                                  >
                                    {span}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-white/60">Rows:</span>
                              <div className="flex gap-1">
                                {[1, 2, 3].map((span) => (
                                  <button
                                    key={span}
                                    onClick={() =>
                                      updateArtist(tier.id, rowIndex, artist.id, {
                                        row_span: span as 1 | 2 | 3,
                                      })
                                    }
                                    className={`px-2 py-1 text-xs rounded ${
                                      (artist.row_span || 1) === span
                                        ? "bg-pink-500"
                                        : "bg-white/10 hover:bg-white/20"
                                    }`}
                                  >
                                    {span}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <button
                              onClick={() => deleteArtist(tier.id, rowIndex, artist.id)}
                              className="w-full p-1 hover:bg-red-500/20 rounded text-xs transition"
                            >
                              <Trash2 size={12} className="inline mr-1" />
                              Delete Artist
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <button
                      onClick={() => addArtist(tier.id, rowIndex)}
                      className="w-full py-1 bg-white/5 hover:bg-white/10 border border-white/20 rounded text-xs transition"
                    >
                      + Add Artist
                    </button>
                  </div>
                ))}
              </div>
            ))}
          </section>

          {/* Actions */}
          <div className="flex flex-col gap-2 pt-4">
            <button
              onClick={exportPNG}
              className="flex items-center justify-center gap-2 w-full py-3 bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 rounded-lg font-bold transition"
            >
              <Download size={18} />
              Export PNG
            </button>
            {shareUrl && (
              <button
                onClick={() => {
                  navigator.clipboard.writeText(shareUrl);
                  alert("Share link copied!");
                }}
                className="flex items-center justify-center gap-2 w-full py-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg font-bold transition"
              >
                <Share2 size={18} />
                Copy Share Link
              </button>
            )}
          </div>
        </div>

        {/* Live Preview */}
        <div className="flex-1 overflow-auto p-8 flex items-center justify-center bg-black/20">
          <div
            ref={canvasRef}
            className="relative bg-gray-900 shadow-2xl max-w-full max-h-full"
            style={{
              aspectRatio: config.aspect_ratio,
              width: "min(90vw, 800px)",
              fontFamily: config.typography.font_family,
              backgroundImage: config.background.image_url
                ? `url(${config.background.image_url})`
                : undefined,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          >
            {/* Overlay */}
            <div
              className="absolute inset-0"
              style={{
                backgroundColor: config.background.overlay_color,
                opacity: config.background.overlay_opacity,
              }}
            />

            {/* Content */}
            <div className="relative z-10 h-full flex flex-col p-12">
              {/* Header */}
              <div className="flex items-start justify-between mb-8">
                <div className="text-2xl font-bold" style={{ color: config.typography.header_color }}>
                  {config.header.dates}
                </div>
                {config.header.logo_url && (
                  <img src={config.header.logo_url} alt="Logo" className="h-24 object-contain" />
                )}
                <div className="text-2xl font-bold" style={{ color: config.typography.header_color }}>
                  {config.header.venue}
                </div>
              </div>

              {/* Tiers */}
              <div className="flex-1 space-y-8 overflow-auto">
                {config.tiers.map((tier) => (
                  <div key={tier.id}>
                    <h3
                      className="text-4xl font-black mb-4 uppercase tracking-widest"
                      style={{ color: config.typography.tier_label_color }}
                    >
                      {tier.label}
                    </h3>
                    <div className="space-y-4">
                      {tier.rows.map((row, rowIndex) => (
                        <div key={rowIndex} className="grid grid-cols-3 gap-4">
                          {row.artists.map((artist) => (
                            <div
                              key={artist.id}
                              className="flex flex-col items-center"
                              style={{
                                gridColumn: `span ${artist.col_span}`,
                                gridRow: `span ${artist.row_span || 1}`
                              }}
                            >
                              {artist.image_url && (
                                <div className="relative w-full mb-2">
                                  <img
                                    src={artist.image_url}
                                    alt={artist.name}
                                    className="w-full object-cover rounded-lg"
                                    style={{ height: `${tier.height}px` }}
                                  />
                                  {artist.logo_url && (
                                    <img
                                      src={artist.logo_url}
                                      alt={`${artist.name} logo`}
                                      className="absolute left-1/2 -translate-x-1/2"
                                      style={{
                                        bottom: "0",
                                        maxHeight: "30%",
                                        maxWidth: "70%",
                                        objectFit: "contain",
                                        filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.8))",
                                      }}
                                    />
                                  )}
                                </div>
                              )}
                              <div
                                className="px-4 py-2 rounded font-bold text-center w-full"
                                style={{
                                  backgroundColor: config.typography.artist_name_bg,
                                  color: config.typography.artist_name_color,
                                }}
                              >
                                {artist.name || "Artist Name"}
                              </div>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

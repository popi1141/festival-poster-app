import { useState, useEffect, useRef } from "react";
import { Download, ExternalLink } from "lucide-react";

export default function FestivalPosterView() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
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
          logo_url?: string | null;
          col_span: 1 | 2 | 3;
          row_span?: 1 | 2 | 3;
        }>;
      }>;
    }>,
  });

  // Load session by slug
  useEffect(() => {
    const pathParts = window.location.pathname.split("/");
    const slug = pathParts[pathParts.length - 1];

    fetch(`/api/festival-poster/sessions/by-slug/${slug}`)
      .then((r) => {
        if (!r.ok) throw new Error("Not found");
        return r.json();
      })
      .then((session) => {
        setConfig({ ...session.config, aspect_ratio: session.config.aspect_ratio || "3/4" });
        setLoading(false);
      })
      .catch(() => {
        setError(true);
        setLoading(false);
      });
  }, []);

  const exportPNG = () => {
    alert("Right-click the poster and select 'Save Image As' to download!");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-pink-800 to-orange-600 flex items-center justify-center text-white">
        <div className="text-2xl font-bold">Loading poster...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-pink-800 to-orange-600 flex items-center justify-center text-white">
        <div className="text-center space-y-4">
          <div className="text-4xl font-black">404</div>
          <div className="text-xl">Poster not found</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-pink-800 to-orange-600 text-white font-sans">
      <link
        href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Space+Grotesk:wght@400;700&family=Anton&family=Oswald:wght@700&display=swap"
        rel="stylesheet"
      />

      <div className="p-8 flex flex-col items-center">
        <div className="w-full max-w-6xl mb-8 flex items-center justify-between">
          <h1 className="text-3xl font-black" style={{ fontFamily: "Bebas Neue" }}>
            FESTIVAL POSTER
          </h1>
          <div className="flex gap-4">
            <button
              onClick={exportPNG}
              className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg font-bold transition"
            >
              <Download size={18} />
              Download
            </button>
            <a
              href="/festival-poster"
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 rounded-lg font-bold transition"
            >
              <ExternalLink size={18} />
              Create Your Own
            </a>
          </div>
        </div>

        <div
          ref={canvasRef}
          className="relative bg-gray-900 shadow-2xl"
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

        <div className="mt-8 text-center text-sm text-white/60">
          <p>
            Made with Festival Poster Generator •{" "}
            <a href="/festival-poster" className="underline hover:text-white">
              Create your own
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}

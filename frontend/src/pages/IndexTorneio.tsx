import { Link } from "react-router-dom";
import {
  Trophy, Users, BarChart3, ChevronRight,
  SlidersHorizontal, RefreshCw, Layers, Download,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";

const HERO_FEATURES = [
  {
    icon: SlidersHorizontal,
    title: "Configuração completa",
    desc: "Personalize torneios, times e regras de pontuação em poucos passos.",
  },
  {
    icon: BarChart3,
    title: "Estatísticas e gestão de partidas",
    desc: "Acompanhe sets, substituições e o desempenho de cada atleta.",
  },
  {
    icon: RefreshCw,
    title: "Placar atualizado a cada ponto registrado",
    desc: "A classificação e os rankings refletem o jogo em tempo real.",
  },
  {
    icon: Layers,
    title: "Fases flexíveis",
    desc: "Racha, mata-mata ou pontos corridos — separados ou combinados.",
  },
];

export default function IndexPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      {/* ── HERO ── */}
      <section
        className="relative overflow-hidden"
        // Hero section background
        style={{ background: "linear-gradient(160deg, #0a0a0a 0%, #1a120a 55%, color-mix(in oklch, var(--primary) 40%, #0a0a0a) 100%)" }}
      >
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />
        <div
          className="absolute bottom-0 right-0 w-[600px] h-[400px] rounded-full blur-[120px] opacity-20"
          style={{ background: "var(--primary)" }}
        />

        <div className="relative container mx-auto px-4 py-24 lg:py-32 grid lg:grid-cols-2 gap-16 items-center">
          {/* Left */}
          <div>
            <div
              className="inline-flex items-center gap-2 mb-6 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-widest"
              style={{
                background: "color-mix(in oklch, var(--primary) 20%, transparent)",
                border: "1px solid color-mix(in oklch, var(--primary) 40%, transparent)",
                color: "var(--accent)",
              }}
            >
              <Trophy className="h-3 w-3" />
              Para organizadores de vôlei
            </div>

            <h1
              className="font-display font-black leading-none tracking-tight"
              style={{ color: "#ffffff", fontSize: "clamp(2.8rem, 6vw, 5.5rem)" }}
            >
              GERENCIE.<br />
              <span style={{ color: "var(--primary)" }}>COMPITA.</span>
              VENÇA.
            </h1>

            <p className="mt-6 text-base lg:text-lg leading-relaxed max-w-md" style={{ color: "rgba(255,255,255,0.60)" }}>
              Monte times, organize a escalação e registre cada ponto da partida em tempo real —
              do racha de fim de semana ao campeonato com fase de grupos e mata-mata.
            </p>

            <div className="mt-10 flex flex-wrap gap-3">
              <Button
                size="lg" asChild
                className="h-12 px-7 font-bold text-sm tracking-wide"
                style={{ background: "var(--primary)", color: "var(--primary-foreground)", border: "none" }}
              >
                <Link to="/torneios/novo">
                  Criar torneio <ChevronRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
              <Button
                size="lg" asChild
                className="h-12 px-7 font-bold text-sm"
                style={{ borderColor: "rgba(255,255,255,0.20)", background: "rgba(255,255,255,0.05)", color: "#fff" }}
                variant="outline"
              >
                <Link to="/torneios">Ver torneios</Link>
              </Button>
            </div>
            {import.meta.env.VITE_MODE!=="local" && <a
              href={"/downloads/VolleyHub-"+import.meta.env.VITE_ANDROID_VERSION+".apk"}
              download
              className="mt-5 inline-flex flex-wrap items-center gap-2 py-2 text-sm text-white hover:underline"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <strong>Baixar para Android</strong>
              <span className="text-xs text-white/75">APK de teste {import.meta.env.VITE_ANDROID_VERSION} · 27,2 MB</span>
            </a>}
          </div>

          {/* Right — card limpo com os recursos reais, sem mockups */}
          <div>
            <div
              className="rounded-2xl p-2"
              style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}
            >
              <div className="px-6 py-5">
                <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.35)" }}>
                  Tudo em um só lugar
                </p>
              </div>
              <div className="divide-y" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
                {HERO_FEATURES.map((f) => (
                  <div
                    key={f.title}
                    className="flex items-start gap-4 px-6 py-5 transition-colors hover:bg-white/[0.03]"
                  >
                    <div
                      className="h-10 w-10 rounded-lg grid place-items-center shrink-0"
                      style={{
                        background: "color-mix(in oklch, var(--primary) 18%, transparent)",
                        border: "1px solid color-mix(in oklch, var(--primary) 30%, transparent)",
                      }}
                    >
                      <f.icon className="h-5 w-5" style={{ color: "var(--accent)" }} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white leading-tight">{f.title}</p>
                      <p className="text-xs mt-1 leading-relaxed" style={{ color: "rgba(255,255,255,0.45)" }}>
                        {f.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── COMO FUNCIONA ── */}
      <section className="container mx-auto px-4 py-24 border-b border-border">
        <div className="max-w-xl mb-14">
          <p className="text-xs font-bold uppercase tracking-widest text-primary mb-3">Como funciona</p>
          <h2 className="font-display text-3xl md:text-4xl font-black text-foreground">
            Da criação ao apito final, em três etapas
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {[
            {
              n: "01",
              title: "Crie o torneio",
              desc: "Escolha o formato (racha, mata-mata ou pontos corridos), defina as regras de pontuação e convide os organizadores.",
            },
            {
              n: "02",
              title: "Monte times e escalação",
              desc: "Cadastre jogadores por link de convite, defina titulares e posicione a formação arrastando na quadra visual.",
            },
            {
              n: "03",
              title: "Registre a partida ao vivo",
              desc: "Aces, ataques, bloqueios e substituições são salvos a cada toque — a classificação e as estatísticas se atualizam sozinhas.",
            },
          ].map((step) => (
            <div key={step.n} className="relative pl-14">
              <span className="absolute left-0 top-0 font-display text-4xl font-black text-primary/25">
                {step.n}
              </span>
              <h3 className="font-display text-lg font-bold text-foreground">{step.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── FEATURES ── */}
      <section className="container mx-auto px-4 py-24">
        <div className="text-center max-w-xl mx-auto mb-14">
          <p className="text-xs font-bold uppercase tracking-widest text-primary mb-3">Por que o VolleyHub</p>
          <h2 className="font-display text-4xl md:text-5xl font-black text-foreground">
            Tudo que o torneio perfeito precisa
          </h2>
          <p className="mt-4 text-muted-foreground">
            Da inscrição à final — controle total em uma plataforma feita para quem leva o esporte a sério.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              icon: Trophy,
              title: "Criação de torneios",
              desc: "Wizard completo com fases, formatos e regras personalizáveis. Aberto, fechado ou por convite.",
              tag: "Gestão",
            },
            {
              icon: Users,
              title: "Times & jogadores",
              desc: "Cadastre elencos via link de convite, gerencie posições e número de camisa em segundos.",
              tag: "Elenco",
            },
            {
              icon: BarChart3,
              title: "Estatísticas ao vivo",
              desc: "Registre pontos, aces e bloqueios em tempo real. A classificação e os rankings se atualizam automaticamente.",
              tag: "Stats",
            },
          ].map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border bg-card p-8 hover:-translate-y-1 transition-all hover:border-primary/40 hover:shadow-lg"
              style={{ boxShadow: "var(--shadow-card)" }}
            >
              <div className="flex items-start justify-between mb-5">
                <div
                  className="h-12 w-12 rounded-xl grid place-items-center"
                  style={{ background: "var(--gradient-primary)" }}
                >
                  <f.icon className="h-6 w-6 text-white" />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-primary bg-primary/10 px-2 py-1 rounded-full">
                  {f.tag}
                </span>
              </div>
              <h3 className="font-display text-xl font-bold text-foreground mb-2">{f.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="container mx-auto px-4 pb-24">
        <div
          className="rounded-3xl relative overflow-hidden px-10 py-16 text-center"
          style={{ background: "linear-gradient(160deg, #0a0a0a 0%, color-mix(in oklch, var(--primary) 45%, #0a0a0a) 100%)" }}
        >
          ...
          <div
            className="absolute bottom-0 left-1/2 -translate-x-1/2 w-96 h-48 rounded-full blur-3xl opacity-25"
            style={{ background: "var(--primary)" }}
          />
          <div className="relative">
            <Trophy className="h-12 w-12 mx-auto mb-4" style={{ color: "var(--primary)" }} />
            ...
            <Button
              size="lg" asChild
              className="mt-8 h-12 px-10 font-bold"
              style={{ background: "var(--primary)", color: "var(--primary-foreground)", border: "none" }}
            >
              <Link to="/torneios/novo">
                Criar torneio <ChevronRight className="ml-1 h-5 w-5" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t py-8 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} VolleyHub — Gerenciamento de torneios de vôlei
      </footer>
    </div>
  );
}

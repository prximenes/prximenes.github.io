(function () {
  "use strict";

  const HORARIOS_MANHA = [
    { id: 1, nome: "1º Horário", inicioMin: 7 * 60 + 30, fimMin: 9 * 60 + 10 },
    { id: 2, nome: "2º Horário", inicioMin: 9 * 60 + 20, fimMin: 11 * 60 + 0 },
    { id: 3, nome: "3º Horário", inicioMin: 11 * 60 + 10, fimMin: 12 * 60 + 50 },
  ];

  const HORARIOS_NOITE = [
    { id: 11, nome: "1º Horário", inicioMin: 18 * 60 + 30, fimMin: 20 * 60 + 10 },
    { id: 12, nome: "2º Horário", inicioMin: 20 * 60 + 20, fimMin: 22 * 60 + 0 },
  ];

  const HORARIOS_PADRAO = HORARIOS_MANHA;
  const HORA_CORTE_NOITE = 16; // A partir das 16h usa automaticamente os 2 horários da noite

  function obterHorariosAutomaticos(agora) {
    return agora.getHours() >= HORA_CORTE_NOITE ? HORARIOS_NOITE : HORARIOS_MANHA;
  }

  const TEMAS = ["prova", "espaco", "codigo"];
  const STORAGE_KEY = "prx_relogio_config_v1";
  const FUSO_HORARIO = "America/Recife";
  const INTERVALO_RESSINC_MS = 15 * 60 * 1000; // Re-sincroniza a cada 15 min

  const TRILHA_INICIO_X = 128;
  const TRILHA_FIM_X = 872;
  const TRILHA_COMPRIMENTO = TRILHA_FIM_X - TRILHA_INICIO_X;

  let FORMATADOR_FUSO = null;
  try {
    FORMATADOR_FUSO = new Intl.DateTimeFormat("en-US", {
      timeZone: FUSO_HORARIO,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
  } catch (_) {
    FORMATADOR_FUSO = null;
  }

  /**
   * Converte um timestamp UTC (ms) para um objeto Date cujos campos locais
   * (ano, mês, dia, hora, minuto, segundo) refletem o fuso America/Recife.
   * Assim, mesmo se o PC da sala estiver com fuso errado, a hora exibida fica correta.
   */
  function dataNoFusoRecife(utcMs) {
    const d = new Date(utcMs);
    if (!FORMATADOR_FUSO) return d;
    try {
      const parts = FORMATADOR_FUSO.formatToParts(d);
      const map = {};
      for (let i = 0; i < parts.length; i++) {
        map[parts[i].type] = Number(parts[i].value);
      }
      return new Date(
        map.year,
        map.month - 1,
        map.day,
        map.hour % 24,
        map.minute,
        map.second,
        d.getMilliseconds()
      );
    } catch (_) {
      return d;
    }
  }

  async function buscarComTimeout(url, opcoes, timeoutMs) {
    const controller =
      typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller
      ? setTimeout(function () {
          controller.abort();
        }, timeoutMs)
      : null;

    try {
      const cfg = Object.assign({}, opcoes || {});
      if (controller) cfg.signal = controller.signal;
      return await fetch(url, cfg);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /**
   * Sincroniza o deslocamento (offsetMs = servidorUtcMs - Date.now()) pela internet.
   * Prioriza o próprio servidor (mesma origem, sem CORS/bloqueio) e faz fallback
   * para APIs públicas de hora caso esteja em localhost ou file://.
   */
  async function sincronizarHoraInternet() {
    if (typeof fetch !== "function" || typeof window === "undefined") {
      return null;
    }

    const proto = window.location.protocol;
    const host = window.location.hostname;
    const ehLocal =
      proto === "file:" ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1";

    const tentativas = [];

    // 1) Cabeçalho HTTP Date da própria origem (GitHub Pages / Fastly NTP)
    if (!ehLocal && (proto === "https:" || proto === "http:")) {
      tentativas.push(async function () {
        const cacheBust = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const url = `relogio.js?_sync=${cacheBust}`;
        const t0 = Date.now();
        const resp = await buscarComTimeout(
          url,
          { method: "HEAD", cache: "no-store" },
          4000
        );
        const t1 = Date.now();
        const dateHeader = resp.headers.get("Date");
        if (!resp.ok || !dateHeader) return null;

        const serverMs = Date.parse(dateHeader);
        if (Number.isNaN(serverMs)) return null;

        const rtt = Math.max(0, t1 - t0);
        // Header HTTP Date tem precisão de 1s (truncado); +500ms centraliza o erro médio
        const estimadoUtc = serverMs + 500 + rtt / 2;
        return {
          offsetMs: Math.round(estimadoUtc - t1),
          fonte: "servidor",
          rttMs: rtt,
        };
      });
    }

    // 2) Fallback: API pública timeapi.io (UTC em ms)
    tentativas.push(async function () {
      const t0 = Date.now();
      const resp = await buscarComTimeout(
        "https://timeapi.io/api/time/current/zone?timeZone=UTC",
        { cache: "no-store" },
        4000
      );
      const t1 = Date.now();
      if (!resp.ok) return null;
      const json = await resp.json();
      if (!json || !json.dateTime) return null;
      const iso = json.dateTime.endsWith("Z")
        ? json.dateTime
        : `${json.dateTime}Z`;
      const serverMs = Date.parse(iso);
      if (Number.isNaN(serverMs)) return null;
      const rtt = Math.max(0, t1 - t0);
      return {
        offsetMs: Math.round(serverMs + rtt / 2 - t1),
        fonte: "internet",
        rttMs: rtt,
      };
    });

    // 3) Fallback: API pública worldtimeapi.org (UTC)
    tentativas.push(async function () {
      const t0 = Date.now();
      const resp = await buscarComTimeout(
        "https://worldtimeapi.org/api/timezone/Etc/UTC",
        { cache: "no-store" },
        4000
      );
      const t1 = Date.now();
      if (!resp.ok) return null;
      const json = await resp.json();
      if (!json || !json.utc_datetime) return null;
      const serverMs = Date.parse(json.utc_datetime);
      if (Number.isNaN(serverMs)) return null;
      const rtt = Math.max(0, t1 - t0);
      return {
        offsetMs: Math.round(serverMs + rtt / 2 - t1),
        fonte: "internet",
        rttMs: rtt,
      };
    });

    for (let i = 0; i < tentativas.length; i++) {
      try {
        const res = await tentativas[i]();
        if (res && Number.isFinite(res.offsetMs)) {
          return res;
        }
      } catch (_) {
        // Tenta próxima fonte
      }
    }

    return null;
  }

  function pad2(n) {
    return String(Math.floor(Math.max(0, n))).padStart(2, "0");
  }

  function formatarMinutosHHMM(totalMin) {
    const h = Math.floor(totalMin / 60) % 24;
    const m = totalMin % 60;
    return `${pad2(h)}:${pad2(m)}`;
  }

  function formatarSegundosHMS(totalSeg) {
    const s = Math.max(0, Math.floor(totalSeg));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const seg = s % 60;
    return {
      h,
      m,
      s: seg,
      hhmmss: `${pad2(h)}:${pad2(m)}:${pad2(seg)}`,
      legivel:
        h > 0
          ? `${pad2(h)}h ${pad2(m)}m ${pad2(seg)}s`
          : `${pad2(m)}m ${pad2(seg)}s`,
    };
  }

  function parseHorarioTexto(texto) {
    if (!texto || typeof texto !== "string") return null;
    const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(texto.trim());
    if (!match) return null;
    const h = Number(match[1]);
    const m = Number(match[2]);
    const s = match[3] !== undefined ? Number(match[3]) : 0;
    if (h < 0 || h > 23 || m < 0 || m > 59 || s < 0 || s > 59) return null;
    return { h, m, s, totalSeg: h * 3600 + m * 60 + s, totalMin: h * 60 + m };
  }

  function obterFaseUrgencia(restanteSeg) {
    if (restanteSeg <= 5 * 60) return "urgente";
    if (restanteSeg <= 15 * 60) return "atencao";
    return "normal";
  }

  /**
   * Calcula o estado completo do relógio de prova para um determinado instante.
   * @param {Date} agora Instante atual (horário local).
   * @param {Array} horarios Lista ordenada de horários [{id, nome, inicioMin, fimMin}].
   */
  function calcularEstado(agora, horarios) {
    const lista =
      Array.isArray(horarios) && horarios.length > 0
        ? horarios
        : obterHorariosAutomaticos(agora);

    const segAtual =
      agora.getHours() * 3600 +
      agora.getMinutes() * 60 +
      agora.getSeconds() +
      agora.getMilliseconds() / 1000;

    const primeiro = lista[0];
    const ultimo = lista[lista.length - 1];
    const primeiroInicioSeg = primeiro.inicioMin * 60;
    const ultimoFimSeg = ultimo.fimMin * 60;

    // 1) Antes do primeiro horário
    if (segAtual < primeiroInicioSeg) {
      const faltaInicio = Math.ceil(primeiroInicioSeg - segAtual);
      return {
        modo: "antes",
        slotIndex: 0,
        slotAtual: primeiro,
        proximoSlot: primeiro,
        inicioTexto: formatarMinutosHHMM(primeiro.inicioMin),
        fimTexto: formatarMinutosHHMM(primeiro.fimMin),
        duracaoSeg: (primeiro.fimMin - primeiro.inicioMin) * 60,
        decorridoSeg: 0,
        restanteSeg: faltaInicio,
        progresso: 0,
        urgencia: "normal",
        tituloStatus: `Aguardando ${primeiro.nome}`,
        subtituloStatus: `A prova inicia às ${formatarMinutosHHMM(primeiro.inicioMin)} e termina às ${formatarMinutosHHMM(primeiro.fimMin)}`,
        rotuloContagem: "Começa em",
        chaveEvento: `antes-${primeiro.id}`,
      };
    }

    // 2) Dentro de um horário ou em intervalo entre horários
    for (let i = 0; i < lista.length; i++) {
      const slot = lista[i];
      const inicioSeg = slot.inicioMin * 60;
      const fimSeg = slot.fimMin * 60;

      if (segAtual >= inicioSeg && segAtual < fimSeg) {
        const duracaoSeg = Math.max(1, fimSeg - inicioSeg);
        const decorridoSeg = segAtual - inicioSeg;
        const restanteSeg = Math.max(0, Math.ceil(fimSeg - segAtual));
        const progresso = Math.min(1, Math.max(0, decorridoSeg / duracaoSeg));
        const urgencia = obterFaseUrgencia(restanteSeg);

        let subtituloStatus = "Bom foco e ótima prova!";
        if (urgencia === "atencao") {
          subtituloStatus = "Reta final — comece a revisar suas respostas.";
        } else if (urgencia === "urgente") {
          subtituloStatus = "Últimos minutos — finalize e prepare a entrega!";
        }

        return {
          modo: "em_andamento",
          slotIndex: i,
          slotAtual: slot,
          proximoSlot: lista[i + 1] || null,
          inicioTexto: formatarMinutosHHMM(slot.inicioMin),
          fimTexto: formatarMinutosHHMM(slot.fimMin),
          duracaoSeg,
          decorridoSeg,
          restanteSeg,
          progresso,
          urgencia,
          tituloStatus: `${slot.nome} • Em andamento`,
          subtituloStatus,
          rotuloContagem: "Tempo restante",
          chaveEvento: `slot-${slot.id}`,
        };
      }

      const proximo = lista[i + 1];
      if (proximo) {
        const proximoInicioSeg = proximo.inicioMin * 60;
        if (segAtual >= fimSeg && segAtual < proximoInicioSeg) {
          const duracaoIntervalo = Math.max(1, proximoInicioSeg - fimSeg);
          const decorridoIntervalo = segAtual - fimSeg;
          const restanteIntervalo = Math.max(
            0,
            Math.ceil(proximoInicioSeg - segAtual)
          );
          const progresso = Math.min(
            1,
            Math.max(0, decorridoIntervalo / duracaoIntervalo)
          );

          return {
            modo: "intervalo",
            slotIndex: i,
            slotAtual: slot,
            proximoSlot: proximo,
            inicioTexto: formatarMinutosHHMM(slot.fimMin),
            fimTexto: formatarMinutosHHMM(proximo.inicioMin),
            duracaoSeg: duracaoIntervalo,
            decorridoSeg: decorridoIntervalo,
            restanteSeg: restanteIntervalo,
            progresso,
            urgencia: "intervalo",
            tituloStatus: `Intervalo • Próximo: ${proximo.nome}`,
            subtituloStatus: `${slot.nome} encerrado • Próxima prova: ${formatarMinutosHHMM(proximo.inicioMin)} às ${formatarMinutosHHMM(proximo.fimMin)}`,
            rotuloContagem: `${proximo.nome} começa em`,
            chaveEvento: `intervalo-${slot.id}-${proximo.id}`,
          };
        }
      }
    }

    // 3) Depois do último horário
    return {
      modo: "encerrado",
      slotIndex: lista.length - 1,
      slotAtual: ultimo,
      proximoSlot: null,
      inicioTexto: formatarMinutosHHMM(ultimo.inicioMin),
      fimTexto: formatarMinutosHHMM(ultimo.fimMin),
      duracaoSeg: (ultimo.fimMin - ultimo.inicioMin) * 60,
      decorridoSeg: (ultimo.fimMin - ultimo.inicioMin) * 60,
      restanteSeg: 0,
      progresso: 1,
      urgencia: "encerrado",
      tituloStatus: "Tempo encerrado",
      subtituloStatus: `${ultimo.nome} concluído às ${formatarMinutosHHMM(ultimo.fimMin)} — entregue sua prova.`,
      rotuloContagem: "Status",
      chaveEvento: `encerrado-${ultimo.id}`,
    };
  }

  // --- Audio (Web Audio API suave, sem dependências externas) ---
  function tocarSino(tipo) {
    if (typeof window === "undefined") return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const agora = ctx.currentTime;

      const sequencias = {
        aviso: [{ freq: 587.33, inicio: 0, dur: 0.45 }], // Ré5 suave
        inicio: [
          { freq: 523.25, inicio: 0, dur: 0.28 },
          { freq: 659.25, inicio: 0.22, dur: 0.45 },
        ],
        fim: [
          { freq: 659.25, inicio: 0, dur: 0.3 },
          { freq: 523.25, inicio: 0.26, dur: 0.3 },
          { freq: 392.0, inicio: 0.52, dur: 0.65 },
        ],
      };

      const notas = sequencias[tipo] || sequencias.aviso;
      notas.forEach(function (nota) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(nota.freq, agora + nota.inicio);

        gain.gain.setValueAtTime(0.0001, agora + nota.inicio);
        gain.gain.exponentialRampToValueAtTime(0.18, agora + nota.inicio + 0.03);
        gain.gain.exponentialRampToValueAtTime(
          0.0001,
          agora + nota.inicio + nota.dur
        );

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(agora + nota.inicio);
        osc.stop(agora + nota.inicio + nota.dur + 0.05);
      });

      setTimeout(function () {
        ctx.close().catch(function () {});
      }, 1800);
    } catch (_) {
      // Ignora bloqueio de áudio do navegador
    }
  }

  function carregarConfig() {
    try {
      const bruto = localStorage.getItem(STORAGE_KEY);
      if (!bruto) return {};
      return JSON.parse(bruto) || {};
    } catch (_) {
      return {};
    }
  }

  function salvarConfig(cfg) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    } catch (_) {
      // Sem persistência em modo restrito
    }
  }

  function iniciarPagina() {
    const root = document.documentElement;
    const body = document.body;

    // Elementos principais
    const elHoraHM = document.getElementById("hora-hm");
    const elHoraSeg = document.getElementById("hora-seg");
    const elDataHoje = document.getElementById("data-hoje");
    const elBadgeStatus = document.getElementById("badge-status");
    const elBadgeTexto = document.getElementById("badge-texto");
    const elTituloProva = document.getElementById("titulo-prova");
    const elSubtitulo = document.getElementById("subtitulo-status");

    const elInicioVal = document.getElementById("valor-inicio");
    const elFimVal = document.getElementById("valor-fim");
    const elRestanteRotulo = document.getElementById("rotulo-restante");
    const elRestanteVal = document.getElementById("valor-restante");
    const elPctTexto = document.getElementById("progresso-pct");

    const elBarraFill = document.getElementById("barra-progresso-fill");
    const elTrilhaFill = document.getElementById("trilha-progresso");
    const elMarcasTrilha = document.getElementById("marcas-trilha");
    const elViajante = document.getElementById("viajante");
    const elSvgInicio = document.getElementById("svg-label-inicio");
    const elSvgFim = document.getElementById("svg-label-fim");
    const elSvgInicioSub = document.getElementById("svg-sub-inicio");
    const elSvgFimSub = document.getElementById("svg-sub-fim");
    const elListaSlots = document.getElementById("lista-horarios");
    const elAvisoSimulacao = document.getElementById("aviso-simulacao");
    const elBtnSairSimulacao = document.getElementById("btn-sair-simulacao");
    const elBannerTransicao = document.getElementById("banner-transicao");
    const elStatusSync = document.getElementById("status-sync");
    const elModalSyncInfo = document.getElementById("modal-sync-info");
    const btnRessinc = document.getElementById("btn-ressinc");

    // Botões barra superior
    const btnTema = document.getElementById("btn-tema");
    const btnModoCor = document.getElementById("btn-modo-cor");
    const btnSom = document.getElementById("btn-som");
    const btnTelaCheia = document.getElementById("btn-tela-cheia");
    const btnAjustes = document.getElementById("btn-ajustes");

    // Modal ajustes
    const modal = document.getElementById("modal-ajustes");
    const btnFecharModal = document.getElementById("btn-fechar-modal");
    const inputTitulo = document.getElementById("input-titulo");
    const radioModoAuto = document.getElementById("modo-auto");
    const radioModoCustom = document.getElementById("modo-custom");
    const boxCustom = document.getElementById("box-horario-custom");
    const inputCustomInicio = document.getElementById("custom-inicio");
    const inputCustomFim = document.getElementById("custom-fim");
    const btnAplicarCustom = document.getElementById("btn-aplicar-custom");
    const inputSimHora = document.getElementById("sim-hora");
    const selectSimVel = document.getElementById("sim-velocidade");
    const btnIniciarSim = document.getElementById("btn-iniciar-sim");
    const btnPararSim = document.getElementById("btn-parar-sim");
    const botoesPresetSim = document.querySelectorAll("[data-sim-preset]");
    const botoesTemaModal = document.querySelectorAll("[data-tema-opcao]");

    // Estado da interface
    const params = new URLSearchParams(window.location.search);
    const salvo = carregarConfig();

    const state = {
      tema: TEMAS.includes(params.get("tema"))
        ? params.get("tema")
        : TEMAS.includes(salvo.tema)
          ? salvo.tema
          : "prova",
      modoCor:
        params.get("modo") === "claro" || params.get("modo") === "escuro"
          ? params.get("modo")
          : salvo.modoCor === "claro"
            ? "claro"
            : "escuro",
      somAtivo: Boolean(salvo.somAtivo),
      tituloProva:
        params.get("titulo") ||
        salvo.tituloProva ||
        "Avaliação em Andamento",
      horarioCustom: salvo.horarioCustom || null, // { inicioMin, fimMin } ou null
      simulacao: null, // { baseSimMs, baseRealMs, velocidade }
      syncOffsetMs: 0,
      syncStatus: "sincronizando", // "sincronizando" | "ok" | "local"
      syncFonte: null,
      ultimaChaveEvento: null,
      ultimoAvisoMin: null,
      ultimaListaSlotsKey: "",
      ultimoMarcasKey: "",
    };

    // Verifica ?hora=HH:MM[:SS] e ?velocidade=N
    const paramHora = params.get("hora");
    if (paramHora) {
      const parsed = parseHorarioTexto(paramHora);
      if (parsed) {
        const vel = Math.max(
          1,
          Math.min(
            3600,
            Number(params.get("velocidade") || params.get("speed") || 1) || 1
          )
        );
        const hoje = new Date();
        const baseSim = new Date(
          hoje.getFullYear(),
          hoje.getMonth(),
          hoje.getDate(),
          parsed.h,
          parsed.m,
          parsed.s
        );
        state.simulacao = {
          baseSimMs: baseSim.getTime(),
          baseRealMs: Date.now(),
          velocidade: vel,
        };
      }
    }

    function obterAgora() {
      if (state.simulacao) {
        const deltaReal = Date.now() - state.simulacao.baseRealMs;
        return new Date(
          state.simulacao.baseSimMs + deltaReal * state.simulacao.velocidade
        );
      }
      return dataNoFusoRecife(Date.now() + state.syncOffsetMs);
    }

    function formatarDesvioSync(offsetMs) {
      const seg = offsetMs / 1000;
      const abs = Math.abs(seg);
      if (abs < 1) return "relógio da máquina em dia";
      const sinal = seg > 0 ? "+" : "-";
      if (abs < 60) return `ajuste ${sinal}${abs.toFixed(1)}s`;
      const min = Math.round(abs / 60);
      return `ajuste ${sinal}${min} min`;
    }

    function atualizarIndicadorSync() {
      let textoCurto = "Sincronizando hora...";
      let textoDetalhe = "Consultando horário oficial pela internet...";
      let estadoAttr = "sincronizando";

      if (state.syncStatus === "ok") {
        const desvio = formatarDesvioSync(state.syncOffsetMs);
        textoCurto = "Hora sincronizada (Recife)";
        textoDetalhe = `Sincronizado via ${state.syncFonte} • Fuso ${FUSO_HORARIO} (${desvio})`;
        estadoAttr = "ok";
      } else if (state.syncStatus === "local") {
        textoCurto = "Hora local (offline)";
        textoDetalhe =
          "Sem conexão para sincronizar — usando o relógio da máquina (fuso America/Recife).";
        estadoAttr = "local";
      }

      if (elStatusSync) {
        elStatusSync.textContent = textoCurto;
        elStatusSync.title = textoDetalhe;
        elStatusSync.setAttribute("data-sync", estadoAttr);
      }
      if (elModalSyncInfo) {
        elModalSyncInfo.textContent = textoDetalhe;
      }
    }

    async function executarSincronizacao() {
      state.syncStatus = "sincronizando";
      atualizarIndicadorSync();

      const res = await sincronizarHoraInternet();
      if (res) {
        state.syncOffsetMs = res.offsetMs;
        state.syncStatus = "ok";
        state.syncFonte = res.fonte;
      } else {
        state.syncStatus = "local";
        state.syncFonte = null;
      }
      atualizarIndicadorSync();
      atualizar();
    }

    function obterHorariosAtivos(agora) {
      if (state.horarioCustom) {
        return [
          {
            id: 99,
            nome: "Horário Personalizado",
            inicioMin: state.horarioCustom.inicioMin,
            fimMin: state.horarioCustom.fimMin,
          },
        ];
      }
      return obterHorariosAutomaticos(agora);
    }

    function persistir() {
      salvarConfig({
        tema: state.tema,
        modoCor: state.modoCor,
        somAtivo: state.somAtivo,
        tituloProva: state.tituloProva,
        horarioCustom: state.horarioCustom,
      });
    }

    const NOMES_TEMAS = {
      prova: { rotulo: "✏️ Prova", subInicio: "Início da prova", subFim: "Entrega" },
      espaco: { rotulo: "🚀 Espaço", subInicio: "Lançamento", subFim: "Pouso" },
      codigo: { rotulo: "👾 Código", subInicio: "main()", subFim: "return 0;" },
    };

    function aplicarPreferenciasVisuais() {
      root.setAttribute("data-tema", state.tema);
      root.setAttribute("data-modo", state.modoCor);

      if (btnTema) {
        btnTema.textContent = NOMES_TEMAS[state.tema].rotulo;
      }
      if (btnModoCor) {
        btnModoCor.textContent =
          state.modoCor === "escuro" ? "☀️ Claro" : "🌙 Escuro";
      }
      if (btnSom) {
        btnSom.textContent = state.somAtivo ? "🔔 Som ON" : "🔇 Mudo";
        btnSom.setAttribute("aria-pressed", String(state.somAtivo));
      }
      if (elTituloProva) {
        elTituloProva.textContent = state.tituloProva;
      }
      if (inputTitulo && document.activeElement !== inputTitulo) {
        inputTitulo.value = state.tituloProva;
      }

      botoesTemaModal.forEach(function (btn) {
        const ativo = btn.getAttribute("data-tema-opcao") === state.tema;
        btn.classList.toggle("ativo", ativo);
      });

      // Atualiza legendas temáticas dos extremos do SVG
      const infoTema = NOMES_TEMAS[state.tema];
      if (elSvgInicioSub) elSvgInicioSub.textContent = infoTema.subInicio;
      if (elSvgFimSub) elSvgFimSub.textContent = infoTema.subFim;
    }

    function desenharMarcasTrilha(duracaoMin, progresso, modo) {
      if (!elMarcasTrilha) return;
      const passoMin = duracaoMin <= 20 ? 2 : 10;
      const totalMarcas = Math.max(2, Math.round(duracaoMin / passoMin));
      const chave = `${totalMarcas}-${Math.round(progresso * 100)}-${modo}`;
      if (chave === state.ultimoMarcasKey) return;
      state.ultimoMarcasKey = chave;

      const svgNS = "http://www.w3.org/2000/svg";
      elMarcasTrilha.innerHTML = "";

      for (let i = 0; i <= totalMarcas; i++) {
        const frac = i / totalMarcas;
        const x = TRILHA_INICIO_X + frac * TRILHA_COMPRIMENTO;
        const passado = frac <= progresso + 0.0001;
        const extremo = i === 0 || i === totalMarcas;
        const metade = totalMarcas % 2 === 0 && i === totalMarcas / 2;

        const ponto = document.createElementNS(svgNS, "circle");
        ponto.setAttribute("cx", x.toFixed(1));
        ponto.setAttribute("cy", "140");
        ponto.setAttribute("r", extremo ? "5.5" : metade ? "4.5" : "3");
        ponto.setAttribute(
          "class",
          passado ? "marca-ponto passado" : "marca-ponto"
        );
        elMarcasTrilha.appendChild(ponto);
      }
    }

    function renderizarListaSlots(horarios, estado) {
      if (!elListaSlots) return;
      const chave =
        horarios.map((h) => `${h.id}:${h.inicioMin}-${h.fimMin}`).join("|") +
        `|${estado.modo}|${estado.slotIndex}`;
      if (chave === state.ultimaListaSlotsKey) return;
      state.ultimaListaSlotsKey = chave;

      elListaSlots.innerHTML = "";
      horarios.forEach(function (slot, idx) {
        const pill = document.createElement("div");
        pill.className = "slot-pill";

        let statusSlot = "futuro";
        if (estado.modo === "encerrado") {
          statusSlot = "concluido";
        } else if (estado.modo === "em_andamento") {
          if (idx < estado.slotIndex) statusSlot = "concluido";
          else if (idx === estado.slotIndex) statusSlot = "ativo";
        } else if (estado.modo === "intervalo") {
          if (idx <= estado.slotIndex) statusSlot = "concluido";
          else if (idx === estado.slotIndex + 1) statusSlot = "proximo";
        } else if (estado.modo === "antes" && idx === 0) {
          statusSlot = "proximo";
        }

        pill.classList.add(`slot-${statusSlot}`);

        const icone =
          statusSlot === "concluido"
            ? "✓"
            : statusSlot === "ativo"
              ? "●"
              : statusSlot === "proximo"
                ? "→"
                : "○";

        pill.innerHTML =
          `<span class="slot-icone" aria-hidden="true">${icone}</span>` +
          `<span class="slot-nome">${slot.nome}</span>` +
          `<span class="slot-hora">${formatarMinutosHHMM(slot.inicioMin)} – ${formatarMinutosHHMM(slot.fimMin)}</span>`;
        elListaSlots.appendChild(pill);
      });
    }

    let timerBanner = null;
    function mostrarBannerTransicao(texto) {
      if (!elBannerTransicao) return;
      elBannerTransicao.textContent = texto;
      elBannerTransicao.classList.add("visivel");
      if (timerBanner) clearTimeout(timerBanner);
      timerBanner = setTimeout(function () {
        elBannerTransicao.classList.remove("visivel");
      }, 6500);
    }

    function formatarDataExtenso(data) {
      try {
        const formatador = new Intl.DateTimeFormat("pt-BR", {
          weekday: "long",
          day: "2-digit",
          month: "long",
        });
        const txt = formatador.format(data);
        return txt.charAt(0).toUpperCase() + txt.slice(1);
      } catch (_) {
        return `${pad2(data.getDate())}/${pad2(data.getMonth() + 1)}/${data.getFullYear()}`;
      }
    }

    function atualizar() {
      const agora = obterAgora();
      const horarios = obterHorariosAtivos(agora);
      const estado = calcularEstado(agora, horarios);

      // Hora atual gigante
      const hh = pad2(agora.getHours());
      const mm = pad2(agora.getMinutes());
      const ss = pad2(agora.getSeconds());
      if (elHoraHM) elHoraHM.textContent = `${hh}:${mm}`;
      if (elHoraSeg) elHoraSeg.textContent = `:${ss}`;
      if (elDataHoje) elDataHoje.textContent = formatarDataExtenso(agora);

      // Estado visual global (normal / atencao / urgente / intervalo / encerrado)
      body.setAttribute("data-urgencia", estado.urgencia);
      body.setAttribute("data-modo-estado", estado.modo);

      // Badge & textos
      if (elBadgeTexto) elBadgeTexto.textContent = estado.tituloStatus;
      if (elSubtitulo) elSubtitulo.textContent = estado.subtituloStatus;
      if (elBadgeStatus) {
        elBadgeStatus.setAttribute("data-estado", estado.modo);
      }

      // Início, Restante, Fim
      if (elInicioVal) elInicioVal.textContent = estado.inicioTexto;
      if (elFimVal) elFimVal.textContent = estado.fimTexto;
      if (elRestanteRotulo) elRestanteRotulo.textContent = estado.rotuloContagem;

      if (elRestanteVal) {
        if (estado.modo === "encerrado") {
          elRestanteVal.textContent = "Finalizado";
        } else {
          const fmt = formatarSegundosHMS(estado.restanteSeg);
          elRestanteVal.textContent = fmt.legivel;
        }
      }

      // Progresso numérico e barra
      const pct = Math.round(estado.progresso * 100);
      if (elPctTexto) {
        elPctTexto.textContent =
          estado.modo === "intervalo"
            ? `Intervalo • ${pct}%`
            : `${pct}% concluído`;
      }
      if (elBarraFill) {
        elBarraFill.style.width = `${(estado.progresso * 100).toFixed(2)}%`;
      }

      // Cena SVG: extremos, trilha preenchida, marcas e viajante
      if (elSvgInicio) elSvgInicio.textContent = estado.inicioTexto;
      if (elSvgFim) elSvgFim.textContent = estado.fimTexto;

      if (elSvgInicioSub && elSvgFimSub) {
        if (estado.modo === "intervalo") {
          elSvgInicioSub.textContent = "Fim anterior";
          elSvgFimSub.textContent = estado.proximoSlot
            ? estado.proximoSlot.nome
            : "Próximo";
        } else {
          const infoTema = NOMES_TEMAS[state.tema];
          elSvgInicioSub.textContent = infoTema.subInicio;
          elSvgFimSub.textContent = infoTema.subFim;
        }
      }

      const largura = estado.progresso * TRILHA_COMPRIMENTO;
      if (elTrilhaFill) {
        elTrilhaFill.setAttribute("width", largura.toFixed(1));
      }

      const duracaoMin = Math.round(estado.duracaoSeg / 60);
      desenharMarcasTrilha(duracaoMin, estado.progresso, estado.modo);

      if (elViajante) {
        const alvoX = TRILHA_INICIO_X + largura;
        elViajante.style.transform = `translateX(${alvoX.toFixed(1)}px)`;
        const movendo =
          estado.modo === "em_andamento" || estado.modo === "intervalo";
        elViajante.classList.toggle("movendo", movendo);
        elViajante.classList.toggle("pausado", !movendo);
        elViajante.classList.toggle("urgente", estado.urgencia === "urgente");
        elViajante.classList.toggle("intervalo", estado.modo === "intervalo");
      }

      // Pills de horários
      renderizarListaSlots(horarios, estado);

      // Aviso de simulação
      if (elAvisoSimulacao) {
        const ativo = Boolean(state.simulacao);
        elAvisoSimulacao.hidden = !ativo;
        if (ativo) {
          const span = elAvisoSimulacao.querySelector(".sim-info");
          if (span) {
            span.textContent = `Simulação ativa (${state.simulacao.velocidade}x)`;
          }
        }
      }

      // Detecta transições de horário e avisos de reta final
      if (
        state.ultimaChaveEvento !== null &&
        state.ultimaChaveEvento !== estado.chaveEvento
      ) {
        if (estado.modo === "em_andamento") {
          mostrarBannerTransicao(
            `${estado.slotAtual.nome} iniciado — término às ${estado.fimTexto}`
          );
          if (state.somAtivo) tocarSino("inicio");
        } else if (estado.modo === "intervalo") {
          mostrarBannerTransicao(
            `${estado.slotAtual.nome} encerrado! Próximo horário: ${formatarMinutosHHMM(estado.proximoSlot.inicioMin)} às ${formatarMinutosHHMM(estado.proximoSlot.fimMin)}`
          );
          if (state.somAtivo) tocarSino("fim");
        } else if (estado.modo === "encerrado") {
          mostrarBannerTransicao(
            `Tempo encerrado (${estado.fimTexto}) — entregue a prova!`
          );
          if (state.somAtivo) tocarSino("fim");
        }
        state.ultimoAvisoMin = null;
      }
      state.ultimaChaveEvento = estado.chaveEvento;

      // Sino suave aos 10 min e 5 min restantes
      if (estado.modo === "em_andamento" && state.somAtivo) {
        const minRest = Math.ceil(estado.restanteSeg / 60);
        if (
          (minRest === 10 || minRest === 5) &&
          state.ultimoAvisoMin !== minRest &&
          estado.restanteSeg % 60 <= 2
        ) {
          state.ultimoAvisoMin = minRest;
          tocarSino("aviso");
        }
      }

      // Título da aba
      document.title = `${hh}:${mm} • ${estado.inicioTexto}–${estado.fimTexto} | Relógio de Prova`;
    }

    // --- Interações & Controles ---
    function alternarTema() {
      const idx = TEMAS.indexOf(state.tema);
      state.tema = TEMAS[(idx + 1) % TEMAS.length];
      persistir();
      aplicarPreferenciasVisuais();
      atualizar();
    }

    function alternarModoCor() {
      state.modoCor = state.modoCor === "escuro" ? "claro" : "escuro";
      persistir();
      aplicarPreferenciasVisuais();
    }

    function alternarSom() {
      state.somAtivo = !state.somAtivo;
      persistir();
      aplicarPreferenciasVisuais();
      if (state.somAtivo) tocarSino("aviso");
    }

    function alternarTelaCheia() {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(function () {});
      } else {
        document.exitFullscreen?.().catch(function () {});
      }
    }

    function abrirModal() {
      if (!modal) return;
      if (inputTitulo) inputTitulo.value = state.tituloProva;
      if (state.horarioCustom) {
        if (radioModoCustom) radioModoCustom.checked = true;
        if (boxCustom) boxCustom.hidden = false;
        if (inputCustomInicio)
          inputCustomInicio.value = formatarMinutosHHMM(
            state.horarioCustom.inicioMin
          );
        if (inputCustomFim)
          inputCustomFim.value = formatarMinutosHHMM(
            state.horarioCustom.fimMin
          );
      } else {
        if (radioModoAuto) radioModoAuto.checked = true;
        if (boxCustom) boxCustom.hidden = true;
      }
      modal.hidden = false;
    }

    function fecharModal() {
      if (modal) modal.hidden = true;
    }

    function iniciarSimulacao(horaStr, vel) {
      const parsed = parseHorarioTexto(horaStr);
      if (!parsed) return;
      const hoje = new Date();
      const baseSim = new Date(
        hoje.getFullYear(),
        hoje.getMonth(),
        hoje.getDate(),
        parsed.h,
        parsed.m,
        parsed.s
      );
      state.simulacao = {
        baseSimMs: baseSim.getTime(),
        baseRealMs: Date.now(),
        velocidade: Math.max(1, Number(vel) || 1),
      };
      state.ultimaChaveEvento = null;
      atualizar();
    }

    function pararSimulacao() {
      state.simulacao = null;
      state.ultimaChaveEvento = null;
      atualizar();
    }

    btnTema?.addEventListener("click", alternarTema);
    btnModoCor?.addEventListener("click", alternarModoCor);
    btnSom?.addEventListener("click", alternarSom);
    btnTelaCheia?.addEventListener("click", alternarTelaCheia);
    btnAjustes?.addEventListener("click", abrirModal);
    btnFecharModal?.addEventListener("click", fecharModal);
    elBtnSairSimulacao?.addEventListener("click", pararSimulacao);
    btnRessinc?.addEventListener("click", executarSincronizacao);

    modal?.addEventListener("click", function (ev) {
      if (ev.target === modal) fecharModal();
    });

    // Edição rápida do título da prova ao clicar nele
    elTituloProva?.addEventListener("click", function () {
      abrirModal();
      setTimeout(function () {
        inputTitulo?.focus();
        inputTitulo?.select();
      }, 40);
    });

    inputTitulo?.addEventListener("input", function () {
      const val = inputTitulo.value.trim();
      state.tituloProva = val || "Avaliação em Andamento";
      persistir();
      if (elTituloProva) elTituloProva.textContent = state.tituloProva;
    });

    botoesTemaModal.forEach(function (btn) {
      btn.addEventListener("click", function () {
        const novo = btn.getAttribute("data-tema-opcao");
        if (TEMAS.includes(novo)) {
          state.tema = novo;
          persistir();
          aplicarPreferenciasVisuais();
          atualizar();
        }
      });
    });

    radioModoAuto?.addEventListener("change", function () {
      if (radioModoAuto.checked) {
        if (boxCustom) boxCustom.hidden = true;
        state.horarioCustom = null;
        state.ultimaChaveEvento = null;
        persistir();
        atualizar();
      }
    });

    radioModoCustom?.addEventListener("change", function () {
      if (radioModoCustom.checked && boxCustom) {
        boxCustom.hidden = false;
      }
    });

    btnAplicarCustom?.addEventListener("click", function () {
      const ini = parseHorarioTexto(inputCustomInicio?.value || "");
      const fim = parseHorarioTexto(inputCustomFim?.value || "");
      if (!ini || !fim || fim.totalMin <= ini.totalMin) {
        alert("Informe um horário de fim posterior ao horário de início.");
        return;
      }
      state.horarioCustom = { inicioMin: ini.totalMin, fimMin: fim.totalMin };
      state.ultimaChaveEvento = null;
      persistir();
      atualizar();
      fecharModal();
    });

    btnIniciarSim?.addEventListener("click", function () {
      const hora = inputSimHora?.value || "08:20";
      const vel = Number(selectSimVel?.value || 1);
      iniciarSimulacao(hora, vel);
      fecharModal();
    });

    btnPararSim?.addEventListener("click", function () {
      pararSimulacao();
      fecharModal();
    });

    botoesPresetSim.forEach(function (btn) {
      btn.addEventListener("click", function () {
        const hora = btn.getAttribute("data-sim-preset");
        const vel = Number(btn.getAttribute("data-sim-vel") || 1);
        iniciarSimulacao(hora, vel);
        fecharModal();
      });
    });

    // Atalhos de teclado (exceto quando digitando em inputs)
    document.addEventListener("keydown", function (ev) {
      if (
        ev.target &&
        (ev.target.tagName === "INPUT" ||
          ev.target.tagName === "TEXTAREA" ||
          ev.target.tagName === "SELECT")
      ) {
        if (ev.key === "Escape") fecharModal();
        return;
      }

      if (ev.key === "Escape" && modal && !modal.hidden) {
        fecharModal();
      } else if (ev.key === "f" || ev.key === "F") {
        alternarTelaCheia();
      } else if (ev.key === "t" || ev.key === "T") {
        alternarTema();
      } else if (ev.key === "l" || ev.key === "L") {
        alternarModoCor();
      } else if (ev.key === "m" || ev.key === "M") {
        alternarSom();
      }
    });

    document.addEventListener("fullscreenchange", function () {
      if (btnTelaCheia) {
        btnTelaCheia.textContent = document.fullscreenElement
          ? "✕ Sair"
          : "⛶ Tela cheia";
      }
    });

    // Mantém a tela ligada durante a prova (Screen Wake Lock API)
    let wakeLock = null;
    async function manterTelaAtiva() {
      if (!("wakeLock" in navigator)) return;
      try {
        wakeLock = await navigator.wakeLock.request("screen");
        wakeLock.addEventListener("release", function () {
          wakeLock = null;
        });
      } catch (_) {
        // Permissão negada ou não suportado
      }
    }

    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") {
        if (!wakeLock) manterTelaAtiva();
        executarSincronizacao();
      }
    });

    manterTelaAtiva();
    aplicarPreferenciasVisuais();
    atualizarIndicadorSync();
    atualizar();
    executarSincronizacao();
    setInterval(atualizar, 250);
    setInterval(executarSincronizacao, INTERVALO_RESSINC_MS);
  }

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", iniciarPagina);
  }

  if (typeof module !== "undefined") {
    module.exports = {
      HORARIOS_PADRAO,
      HORARIOS_MANHA,
      HORARIOS_NOITE,
      FUSO_HORARIO,
      obterHorariosAutomaticos,
      dataNoFusoRecife,
      sincronizarHoraInternet,
      calcularEstado,
      formatarMinutosHHMM,
      formatarSegundosHMS,
      parseHorarioTexto,
    };
  }
})();

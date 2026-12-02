(function () {
  "use strict";

  const INICIO = new Date(2026, 11, 2); // 02/12/2026 (horário local)
  const FIM = new Date(2026, 11, 22);   // 22/12/2026 (horário local)
  const TOTAL_PASSOS = 20;
  const TOTAL_DIAS_JORNADA = 21;
  const MS_POR_DIA = 86400000;

  const CAMINHO_INICIO_X = 180;
  const CAMINHO_FIM_X = 820;

  /**
   * Calcula o progresso da jornada de Alexandre para uma data local.
   * @param {Date} dataBase Data de referência (horário local).
   */
  function calcular(dataBase) {
    const hoje = new Date(
      dataBase.getFullYear(),
      dataBase.getMonth(),
      dataBase.getDate()
    );
    const diffBruto = Math.round((hoje - INICIO) / MS_POR_DIA);
    const diasPassados = Math.max(0, Math.min(TOTAL_PASSOS, diffBruto));
    const diasRestantes = TOTAL_PASSOS - diasPassados;
    const progresso = diasPassados / TOTAL_PASSOS;
    const antesDoInicio = diffBruto < 0;
    const chegou = diffBruto >= TOTAL_PASSOS;
    const diaDaJornada = antesDoInicio ? 0 : diasPassados + 1;

    return {
      diasPassados,
      diasRestantes,
      progresso,
      diaDaJornada,
      totalDiasJornada: TOTAL_DIAS_JORNADA,
      antesDoInicio,
      chegou,
    };
  }

  /**
   * Faz o parse manual de ?data=AAAA-MM-DD em horário local para evitar desvios UTC.
   * @param {string} search Query string da URL.
   * @returns {Date|null}
   */
  function lerDataSimulada(search) {
    const params = new URLSearchParams(search);
    const valor = params.get("data");
    if (!valor) return null;

    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor.trim());
    if (!match) return null;

    const ano = Number(match[1]);
    const mes = Number(match[2]);
    const dia = Number(match[3]);
    const data = new Date(ano, mes - 1, dia);

    if (
      data.getFullYear() !== ano ||
      data.getMonth() !== mes - 1 ||
      data.getDate() !== dia
    ) {
      return null;
    }
    return data;
  }

  function formatarDoisDigitos(n) {
    return String(n).padStart(2, "0");
  }

  function desenharMarcas(container, diasPassados, antesDoInicio) {
    if (!container) return;
    const svgNS = "http://www.w3.org/2000/svg";
    container.innerHTML = "";

    for (let i = 0; i <= TOTAL_PASSOS; i++) {
      const x =
        CAMINHO_INICIO_X +
        (i / TOTAL_PASSOS) * (CAMINHO_FIM_X - CAMINHO_INICIO_X);
      const percorrido = !antesDoInicio && i <= diasPassados;

      const marca = document.createElementNS(svgNS, "circle");
      marca.setAttribute("cx", x.toFixed(1));
      marca.setAttribute("cy", "260");
      marca.setAttribute("r", i === 0 || i === TOTAL_PASSOS ? "5" : "3.5");
      marca.setAttribute("fill", percorrido ? "#ff6b4a" : "#ffffff");
      marca.setAttribute("stroke", percorrido ? "#c94427" : "#b89b6c");
      marca.setAttribute("stroke-width", "1.5");
      container.appendChild(marca);
    }
  }

  function ativarConfetes(container) {
    if (!container || container.childElementCount > 0) return;
    const simbolos = ["🎉", "🎓", "✨", "🎊", "⭐"];

    for (let i = 0; i < 24; i++) {
      const item = document.createElement("span");
      item.className = "confete";
      item.textContent = simbolos[i % simbolos.length];
      item.style.left = `${(i * 4.2 + (i % 3) * 1.3) % 98}%`;
      item.style.animationDuration = `${3.2 + (i % 5) * 0.7}s`;
      item.style.animationDelay = `${(i % 7) * 0.35}s`;
      container.appendChild(item);
    }
  }

  function iniciarPagina() {
    const elDestaque = document.getElementById("dias-destaque");
    const elRelogio = document.getElementById("relogio-vivo");
    const elJornada = document.getElementById("jornada-texto");
    const elBadge = document.getElementById("badge-data");
    const elMarcas = document.getElementById("marcas-dias");
    const elProgresso = document.getElementById("caminho-progresso");
    const elBoneco = document.getElementById("boneco");
    const elConfetes = document.getElementById("confetes");
    const elStatusSimulacao = document.getElementById("status-simulacao");

    const dataSimulada = lerDataSimulada(window.location.search);

    function obterAgora() {
      const real = new Date();
      if (!dataSimulada) return real;
      return new Date(
        dataSimulada.getFullYear(),
        dataSimulada.getMonth(),
        dataSimulada.getDate(),
        real.getHours(),
        real.getMinutes(),
        real.getSeconds()
      );
    }

    function atualizarCena() {
      const agora = obterAgora();
      const estado = calcular(agora);

      if (dataSimulada && elStatusSimulacao) {
        const d = formatarDoisDigitos(dataSimulada.getDate());
        const m = formatarDoisDigitos(dataSimulada.getMonth() + 1);
        const a = dataSimulada.getFullYear();
        elStatusSimulacao.textContent = `Prévia simulada: ${d}/${m}/${a}`;
      }

      desenharMarcas(elMarcas, estado.diasPassados, estado.antesDoInicio);

      const larguraProgresso =
        estado.progresso * (CAMINHO_FIM_X - CAMINHO_INICIO_X);
      if (elProgresso) {
        elProgresso.setAttribute("width", larguraProgresso.toFixed(1));
      }

      const alvoX = CAMINHO_INICIO_X + larguraProgresso;
      if (elBoneco) {
        if (estado.chegou) {
          elBoneco.classList.remove("andando");
        } else {
          elBoneco.classList.add("andando");
        }
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            elBoneco.style.transform = `translateX(${alvoX.toFixed(1)}px)`;
          });
        });
      }

      if (estado.chegou) {
        if (elDestaque) {
          elDestaque.classList.add("chegou");
          elDestaque.textContent = "Alexandre voltou! 🎉";
        }
        if (elBadge) {
          elBadge.textContent = "Chegada concluída!";
        }
        if (elJornada) {
          elJornada.textContent = `Dia ${estado.totalDiasJornada} de ${estado.totalDiasJornada} — Chegou à universidade!`;
        }
        ativarConfetes(elConfetes);
      } else {
        if (elDestaque) {
          elDestaque.classList.remove("chegou");
          const palavra = estado.diasRestantes === 1 ? "dia" : "dias";
          const verbo = estado.diasRestantes === 1 ? "falta" : "faltam";
          elDestaque.innerHTML = `${verbo} <strong id="numero-dias">${estado.diasRestantes}</strong> ${palavra}`;
        }
        if (elJornada) {
          elJornada.textContent = estado.antesDoInicio
            ? `Dia 0 de ${estado.totalDiasJornada} da caminhada`
            : `Dia ${estado.diaDaJornada} de ${estado.totalDiasJornada} da caminhada`;
        }
      }
    }

    function atualizarRelogio() {
      const agora = obterAgora();
      const estado = calcular(agora);

      if (!elRelogio) return;

      if (estado.chegou) {
        elRelogio.textContent = "Bem-vindo de volta à universidade!";
        return;
      }

      const restanteMs = Math.max(0, FIM.getTime() - agora.getTime());
      const totalSegundos = Math.floor(restanteMs / 1000);
      const dias = Math.floor(totalSegundos / 86400);
      const horas = Math.floor((totalSegundos % 86400) / 3600);
      const minutos = Math.floor((totalSegundos % 3600) / 60);
      const segundos = totalSegundos % 60;

      elRelogio.textContent =
        `${dias}d ${formatarDoisDigitos(horas)}h ` +
        `${formatarDoisDigitos(minutos)}m ${formatarDoisDigitos(segundos)}s até 22/12`;
    }

    atualizarCena();
    atualizarRelogio();
    setInterval(atualizarRelogio, 1000);
  }

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", iniciarPagina);
  }

  if (typeof module !== "undefined") {
    module.exports = { calcular };
  }
})();
